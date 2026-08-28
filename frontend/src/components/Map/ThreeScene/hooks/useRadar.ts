import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { sceneUnitsToKm } from '../../../../utils/orbit';
import {
    OBSERVER_COORD_DECIMALS,
    formatObserverCoordinates,
} from '../../../../utils/observerLocation';
import {
    lookAnglesFromEarthPickLocal,
    surfaceObserverFromEarthPickLocal,
} from '../../../../utils/lookAngles';
import { attachToEarthPickGroup, earthPickGroupLocalToWorld } from '../earth/createEarth';
import { sphereGeometryLatLngToLocal } from '../earth/sphereGeometryCoords';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import {
    applyRadarRingVisualScale,
    createRadarMesh,
    disposeRadarMesh,
    radarRangeSceneUnits,
    radarRingVisualScale,
    writeRadarGuideLines,
    type RadarGuideLine,
} from '../radar/createRadarMesh';
import type { ObserverLocation, ToolOrigin } from '../tools/types';

const ORIGIN_LENGTH_EPSILON = 1e-8;
const POLE_ALIGN_DOT = 0.99;
const POSITION_COMPONENTS = 3;
const MISSING_SATELLITE_LABEL = 'NORAD';

export interface RadarNearbySatellite {
    noradId: number;
    name: string;
    distanceKm: number;
    azimuthDeg: number | null;
    elevationDeg: number | null;
}

export interface RadarSatLocation {
    name: string;
    lat: number | null;
    lng: number | null;
}

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

interface RadarScanHit extends RadarNearbySatellite, RadarGuideLine {
    earthLocal: THREE.Vector3;
}

const satelliteLabel = (noradId: number, names: Map<number, string>): string =>
    names.get(noradId) ?? `${MISSING_SATELLITE_LABEL} ${noradId}`;

const satLocationFingerprint = (satLocation: RadarSatLocation | null): string => {
    if (!satLocation) {
        return '';
    }
    const latKey = satLocation.lat == null ? '' : satLocation.lat.toFixed(OBSERVER_COORD_DECIMALS);
    const lngKey = satLocation.lng == null ? '' : satLocation.lng.toFixed(OBSERVER_COORD_DECIMALS);
    return `${satLocation.name}:${latKey}:${lngKey}`;
};

const nearbyFingerprint = (
    originLabel: string | null,
    satLocation: RadarSatLocation | null,
    nearby: RadarNearbySatellite[],
): string => {
    const rows = nearby
        .map((entry) => (
            `${entry.noradId}:${Math.round(entry.distanceKm)}:`
            + `${entry.azimuthDeg == null ? '' : Math.round(entry.azimuthDeg)}:`
            + `${entry.elevationDeg == null ? '' : Math.round(entry.elevationDeg)}`
        ))
        .join('|');
    return `${originLabel ?? ''}|${satLocationFingerprint(satLocation)}|${rows}`;
};

const obtainScanHit = (pool: RadarScanHit[], index: number): RadarScanHit => {
    const existing = pool[index];
    if (existing) {
        return existing;
    }
    const created: RadarScanHit = {
        noradId: 0,
        name: '',
        distanceKm: 0,
        azimuthDeg: null,
        elevationDeg: null,
        local: new THREE.Vector3(),
        earthLocal: new THREE.Vector3(),
    };
    pool[index] = created;
    return created;
};

const isFiniteVec3 = (value: THREE.Vector3): boolean =>
    Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);

export const useRadar = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    satellites: Satellite[],
    enabled: boolean,
    origin: ToolOrigin | null,
    homePosition: ObserverLocation | null,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    skyInteriorViewRef: React.MutableRefObject<boolean>,
) => {
    const meshRef = useRef<THREE.Group | null>(null);
    const lastListAtMsRef = useRef(0);
    const lastFingerprintRef = useRef('');
    const originScratch = useRef(new THREE.Vector3());
    const satScratch = useRef(new THREE.Vector3());
    const worldUpScratch = useRef(new THREE.Vector3(0, 1, 0));
    const scanHitsRef = useRef<RadarScanHit[]>([]);
    const lastKnownSatNoradRef = useRef<number | null>(null);
    const lastKnownSatLocalRef = useRef(new THREE.Vector3());
    const hasLastKnownSatLocalRef = useRef(false);
    const guideWorldScratch = useRef(new THREE.Vector3());
    const lookObserverScratch = useRef({ lat: 0, lng: 0, altM: 0 });
    const indexByNoradRef = useRef(new Map<number, number>());
    const indexedDataRef = useRef<SatelliteEntry[] | null>(null);

    const [nearby, setNearby] = useState<RadarNearbySatellite[]>([]);
    const [satLocation, setSatLocation] = useState<RadarSatLocation | null>(null);

    const namesByNorad = useMemo(() => {
        const names = new Map<number, string>();
        for (const satellite of satellites) {
            names.set(satellite.noradId, satellite.name);
        }
        return names;
    }, [satellites]);

    useEffect(() => {
        if (!isSceneReady) {
            return;
        }

        const parent = overlayHostRef.current ?? sceneRef.current;
        if (!parent) {
            return;
        }

        const mesh = createRadarMesh();
        parent.add(mesh);
        meshRef.current = mesh;

        return () => {
            disposeRadarMesh(mesh);
            meshRef.current = null;
        };
    }, [sceneRef, overlayHostRef, isSceneReady]);

    const clearList = useCallback(() => {
        if (lastFingerprintRef.current === '') {
            return;
        }
        lastFingerprintRef.current = '';
        setNearby([]);
        setSatLocation(null);
    }, []);

    const publishList = useCallback((
        nextLabel: string | null,
        nextNearby: RadarNearbySatellite[],
        nextSatLocation: RadarSatLocation | null,
    ) => {
        const fingerprint = nearbyFingerprint(nextLabel, nextSatLocation, nextNearby);
        if (fingerprint === lastFingerprintRef.current) {
            return;
        }
        lastFingerprintRef.current = fingerprint;
        setSatLocation(nextSatLocation);
        setNearby(nextNearby);
    }, []);

    const hideRadar = useCallback((mesh: THREE.Group) => {
        mesh.visible = false;
        writeRadarGuideLines(mesh, [], 0);
        clearList();
    }, [clearList]);

    const rememberSatelliteLocal = useCallback((noradId: number, local: THREE.Vector3) => {
        lastKnownSatNoradRef.current = noradId;
        lastKnownSatLocalRef.current.copy(local);
        hasLastKnownSatLocalRef.current = true;
    }, []);

    const copyRememberedSatelliteLocal = useCallback((noradId: number, out: THREE.Vector3): boolean => {
        if (!hasLastKnownSatLocalRef.current || lastKnownSatNoradRef.current !== noradId) {
            return false;
        }
        if (!isFiniteVec3(lastKnownSatLocalRef.current)) {
            return false;
        }
        out.copy(lastKnownSatLocalRef.current);
        return true;
    }, []);

    const updateRadar = useCallback(() => {
        const mesh = meshRef.current;
        const scene = sceneRef.current;
        const overlayHost = overlayHostRef.current;
        if (!mesh || !scene) {
            return;
        }

        const hideSceneOverlays = skyInteriorViewRef.current;
        const camera = cameraRef.current;
        if (camera && !hideSceneOverlays) {
            applyRadarRingVisualScale(mesh, radarRingVisualScale(camera.position.length()));
        }

        if (!enabled || !origin) {
            hideRadar(mesh);
            return;
        }

        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        let originNoradId: number | null = null;
        let nextLabel: string | null = null;
        let nextSatLocation: RadarSatLocation | null = null;

        if (origin.kind === 'satellite') {
            originNoradId = origin.noradId;
            nextLabel = satelliteLabel(origin.noradId, namesByNorad);

            if (lastKnownSatNoradRef.current !== origin.noradId) {
                hasLastKnownSatLocalRef.current = false;
                lastKnownSatNoradRef.current = origin.noradId;
            }

            let placed = false;
            if (positions && data.length > 0) {
                if (indexedDataRef.current !== data) {
                    const indexByNorad = indexByNoradRef.current;
                    indexByNorad.clear();
                    for (let i = 0; i < data.length; i++) {
                        indexByNorad.set(data[i].noradId, i);
                    }
                    indexedDataRef.current = data;
                }
                const index = indexByNoradRef.current.get(origin.noradId);
                if (index !== undefined) {
                    const satPos = readSatellitePosition(positions, index, originScratch.current);
                    if (isFiniteVec3(satPos)) {
                        rememberSatelliteLocal(origin.noradId, satPos);
                        mesh.position.copy(satPos);
                        placed = true;
                    }
                }
            }

            if (!placed && copyRememberedSatelliteLocal(origin.noradId, mesh.position)) {
                placed = true;
            }

            if (!placed) {
                mesh.visible = false;
                writeRadarGuideLines(mesh, [], 0);
                publishList(nextLabel, [], { name: nextLabel, lat: null, lng: null });
                return;
            }

            attachToEarthPickGroup(mesh, scene, overlayHost ?? scene);
            const satGeodetic = surfaceObserverFromEarthPickLocal(
                mesh.position,
                CONFIG.TOOLS.DEFAULT_OBSERVER_ALT_M,
            );
            lookObserverScratch.current.lat = satGeodetic.lat;
            lookObserverScratch.current.lng = satGeodetic.lng;
            lookObserverScratch.current.altM = satGeodetic.altM;
            nextSatLocation = {
                name: nextLabel,
                lat: satGeodetic.lat,
                lng: satGeodetic.lng,
            };
        } else {
            if (!homePosition) {
                hideRadar(mesh);
                return;
            }
            nextLabel = formatObserverCoordinates(homePosition.lat, homePosition.lng);
            lookObserverScratch.current.lat = homePosition.lat;
            lookObserverScratch.current.lng = homePosition.lng;
            lookObserverScratch.current.altM = homePosition.altM;
            attachToEarthPickGroup(mesh, scene, overlayHost ?? scene);
            sphereGeometryLatLngToLocal(
                homePosition.lat,
                homePosition.lng,
                CONFIG.EARTH.RADIUS + CONFIG.RADAR.SURFACE_LIFT,
                mesh.position,
            );
        }

        if (mesh.position.lengthSq() > ORIGIN_LENGTH_EPSILON) {
            const worldUp = worldUpScratch.current.set(0, 1, 0);
            const radial = originScratch.current.copy(mesh.position).normalize();
            if (Math.abs(radial.dot(worldUp)) > POLE_ALIGN_DOT) {
                mesh.up.set(1, 0, 0);
            } else {
                mesh.up.set(0, 1, 0);
            }
            mesh.lookAt(0, 0, 0);
        }
        mesh.visible = !hideSceneOverlays;
        if (!hideSceneOverlays) {
            mesh.updateMatrixWorld(true);
        }

        if (!positions || data.length === 0) {
            writeRadarGuideLines(mesh, [], 0);
            publishList(nextLabel, [], nextSatLocation);
            return;
        }

        const originLocal = mesh.position;
        const rangeSq = radarRangeSceneUnits * radarRangeSceneUnits;
        const scanHits = scanHitsRef.current;
        const count = data.length;
        let hitCount = 0;
        const lookObserver = lookObserverScratch.current;

        for (let i = 0; i < count; i++) {
            if (originNoradId !== null && data[i].noradId === originNoradId) {
                continue;
            }

            const idx = i * POSITION_COMPONENTS;
            if (idx + 2 >= positions.length) {
                break;
            }

            const satLocal = readSatellitePosition(positions, i, satScratch.current);
            if (!isFiniteVec3(satLocal)) {
                continue;
            }

            const dx = satLocal.x - originLocal.x;
            const dy = satLocal.y - originLocal.y;
            const dz = satLocal.z - originLocal.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq > rangeSq) {
                continue;
            }

            const hit = obtainScanHit(scanHits, hitCount);
            const noradId = data[i].noradId;
            hit.noradId = noradId;
            hit.name = satelliteLabel(noradId, namesByNorad);
            hit.distanceKm = sceneUnitsToKm(Math.sqrt(distSq));
            hit.azimuthDeg = null;
            hit.elevationDeg = null;
            hit.earthLocal.copy(satLocal);
            hitCount += 1;
        }

        const ranked = scanHits.slice(0, hitCount);
        ranked.sort((left, right) => left.distanceKm - right.distanceKm);

        if (hideSceneOverlays) {
            writeRadarGuideLines(mesh, [], 0);
        } else {
            const showKm = CONFIG.RADAR.GUIDE_SHOW_KM;
            const maxGuides = CONFIG.RADAR.MAX_GUIDE_LINES;
            let guideCount = 0;
            const guideWorld = guideWorldScratch.current;
            for (let i = 0; i < ranked.length && guideCount < maxGuides; i++) {
                if (ranked[i].distanceKm >= showKm) {
                    break;
                }
                earthPickGroupLocalToWorld(scene, ranked[i].earthLocal, guideWorld);
                ranked[i].local.copy(guideWorld);
                mesh.worldToLocal(ranked[i].local);
                guideCount += 1;
            }
            writeRadarGuideLines(mesh, ranked, guideCount);
        }

        const now = performance.now();
        const listIsFresh = lastFingerprintRef.current !== '';
        if (listIsFresh && now - lastListAtMsRef.current < CONFIG.RADAR.LIST_REFRESH_MS) {
            return;
        }
        lastListAtMsRef.current = now;

        const listedCount = Math.min(ranked.length, CONFIG.RADAR.MAX_RESULTS);
        const listed: RadarNearbySatellite[] = [];
        for (let i = 0; i < listedCount; i++) {
            const hit = ranked[i];
            const look = lookAnglesFromEarthPickLocal(lookObserver, hit.earthLocal);
            hit.azimuthDeg = look?.azimuthDeg ?? null;
            hit.elevationDeg = look?.elevationDeg ?? null;
            listed.push({
                noradId: hit.noradId,
                name: hit.name,
                distanceKm: hit.distanceKm,
                azimuthDeg: hit.azimuthDeg,
                elevationDeg: hit.elevationDeg,
            });
        }
        publishList(nextLabel, listed, nextSatLocation);
    }, [
        enabled,
        origin,
        homePosition,
        namesByNorad,
        sceneRef,
        cameraRef,
        overlayHostRef,
        skyInteriorViewRef,
        satellitePositionsRef,
        satelliteDataRef,
        hideRadar,
        publishList,
        rememberSatelliteLocal,
        copyRememberedSatelliteLocal,
    ]);

    return {
        nearby,
        satLocation,
        updateRadar,
    };
};
