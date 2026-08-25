import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { sceneUnitsToKm } from '../../../../utils/orbit';
import { formatObserverCoordinates } from '../../../../utils/observerLocation';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { sphereGeometryLatLngToLocal } from '../earth/sphereGeometryCoords';
import { readSatellitePosition, readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import {
    applyRadarRingVisualScale,
    createRadarMesh,
    disposeRadarMesh,
    radarRangeSceneUnits,
    radarRingVisualScale,
    writeRadarGuideLines,
    type RadarGuideLine,
} from '../radar/createRadarMesh';
import type { ObserverContext, ToolOrigin } from '../tools/types';

const ORIGIN_LENGTH_EPSILON = 1e-8;
const POLE_ALIGN_DOT = 0.99;
const POSITION_COMPONENTS = 3;
const MISSING_SATELLITE_LABEL = 'NORAD';

export interface RadarNearbySatellite {
    noradId: number;
    name: string;
    distanceKm: number;
}

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

interface RadarScanHit extends RadarNearbySatellite, RadarGuideLine {}

const satelliteLabel = (noradId: number, names: Map<number, string>): string =>
    names.get(noradId) ?? `${MISSING_SATELLITE_LABEL} ${noradId}`;

const nearbyFingerprint = (
    originLabel: string | null,
    nearby: RadarNearbySatellite[],
): string => {
    const rows = nearby
        .map((entry) => `${entry.noradId}:${Math.round(entry.distanceKm)}`)
        .join('|');
    return `${originLabel ?? ''}|${rows}`;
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
        local: new THREE.Vector3(),
    };
    pool[index] = created;
    return created;
};

export const useRadar = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    satellites: Satellite[],
    enabled: boolean,
    origin: ToolOrigin | null,
    observer: ObserverContext | null,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
) => {
    const meshRef = useRef<THREE.Group | null>(null);
    const lastListAtMsRef = useRef(0);
    const lastFingerprintRef = useRef('');
    const originScratch = useRef(new THREE.Vector3());
    const satScratch = useRef(new THREE.Vector3());
    const worldOriginScratch = useRef(new THREE.Vector3());
    const worldUpScratch = useRef(new THREE.Vector3(0, 1, 0));
    const scanHitsRef = useRef<RadarScanHit[]>([]);

    const [nearby, setNearby] = useState<RadarNearbySatellite[]>([]);
    const [originLabel, setOriginLabel] = useState<string | null>(null);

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
        setOriginLabel(null);
    }, []);

    const publishList = useCallback((
        nextLabel: string | null,
        nextNearby: RadarNearbySatellite[],
    ) => {
        const fingerprint = nearbyFingerprint(nextLabel, nextNearby);
        if (fingerprint === lastFingerprintRef.current) {
            return;
        }
        lastFingerprintRef.current = fingerprint;
        setOriginLabel(nextLabel);
        setNearby(nextNearby);
    }, []);

    const hideRadar = useCallback((mesh: THREE.Group) => {
        mesh.visible = false;
        writeRadarGuideLines(mesh, [], 0);
        clearList();
    }, [clearList]);

    const updateRadar = useCallback(() => {
        const mesh = meshRef.current;
        const scene = sceneRef.current;
        const overlayHost = overlayHostRef.current;
        if (!mesh || !scene) {
            return;
        }

        const camera = cameraRef.current;
        if (camera) {
            applyRadarRingVisualScale(mesh, radarRingVisualScale(camera.position.length()));
        }

        const locationOrigin = origin?.kind === 'observer' ? observer : null;
        const hasOrigin = origin?.kind === 'satellite' || Boolean(locationOrigin);

        if (!enabled || !origin || !hasOrigin) {
            hideRadar(mesh);
            return;
        }

        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        let originNoradId: number | null = null;
        let nextLabel: string | null = null;

        if (origin.kind === 'satellite') {
            originNoradId = origin.noradId;
            nextLabel = satelliteLabel(origin.noradId, namesByNorad);
            if (!positions || data.length === 0) {
                mesh.visible = false;
                writeRadarGuideLines(mesh, [], 0);
                publishList(nextLabel, []);
                return;
            }

            const index = data.findIndex((entry) => entry.noradId === origin.noradId);
            if (index < 0) {
                mesh.visible = false;
                writeRadarGuideLines(mesh, [], 0);
                publishList(nextLabel, []);
                return;
            }

            const satPos = readSatellitePosition(positions, index, originScratch.current);
            if (!Number.isFinite(satPos.x) || !Number.isFinite(satPos.y) || !Number.isFinite(satPos.z)) {
                mesh.visible = false;
                writeRadarGuideLines(mesh, [], 0);
                publishList(nextLabel, []);
                return;
            }

            attachToEarthPickGroup(mesh, scene, overlayHost ?? scene);
            mesh.position.copy(satPos);
        } else {
            if (!locationOrigin) {
                hideRadar(mesh);
                return;
            }

            nextLabel = formatObserverCoordinates(locationOrigin.lat, locationOrigin.lng);
            attachToEarthPickGroup(mesh, scene, overlayHost ?? scene);
            sphereGeometryLatLngToLocal(
                locationOrigin.lat,
                locationOrigin.lng,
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
        mesh.visible = true;
        mesh.updateMatrixWorld(true);

        if (!positions || data.length === 0) {
            writeRadarGuideLines(mesh, [], 0);
            publishList(nextLabel, []);
            return;
        }

        const originWorld = mesh.getWorldPosition(worldOriginScratch.current);
        const rangeSq = radarRangeSceneUnits * radarRangeSceneUnits;
        const scanHits = scanHitsRef.current;
        const count = data.length;
        let hitCount = 0;

        for (let i = 0; i < count; i++) {
            if (originNoradId !== null && data[i].noradId === originNoradId) {
                continue;
            }

            const idx = i * POSITION_COMPONENTS;
            if (idx + 2 >= positions.length) {
                break;
            }

            const satLocal = readSatellitePosition(positions, i, satScratch.current);
            if (!Number.isFinite(satLocal.x) || !Number.isFinite(satLocal.y) || !Number.isFinite(satLocal.z)) {
                continue;
            }

            readSatelliteWorldPosition(scene, positions, i, satScratch.current);
            const satWorld = satScratch.current;

            const dx = satWorld.x - originWorld.x;
            const dy = satWorld.y - originWorld.y;
            const dz = satWorld.z - originWorld.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq > rangeSq) {
                continue;
            }

            const hit = obtainScanHit(scanHits, hitCount);
            const noradId = data[i].noradId;
            hit.noradId = noradId;
            hit.name = satelliteLabel(noradId, namesByNorad);
            hit.distanceKm = sceneUnitsToKm(Math.sqrt(distSq));
            hit.local.copy(satWorld);
            mesh.worldToLocal(hit.local);
            hitCount += 1;
        }

        const ranked = scanHits.slice(0, hitCount);
        ranked.sort((left, right) => left.distanceKm - right.distanceKm);

        const showKm = CONFIG.RADAR.GUIDE_SHOW_KM;
        const maxGuides = CONFIG.RADAR.MAX_GUIDE_LINES;
        let guideCount = 0;
        for (let i = 0; i < ranked.length && guideCount < maxGuides; i++) {
            if (ranked[i].distanceKm >= showKm) {
                break;
            }
            guideCount += 1;
        }
        writeRadarGuideLines(mesh, ranked, guideCount);

        const now = performance.now();
        const listIsFresh = lastFingerprintRef.current !== '';
        if (listIsFresh && now - lastListAtMsRef.current < CONFIG.RADAR.LIST_REFRESH_MS) {
            return;
        }
        lastListAtMsRef.current = now;
        publishList(
            nextLabel,
            ranked.slice(0, CONFIG.RADAR.MAX_RESULTS).map((hit) => ({
                noradId: hit.noradId,
                name: hit.name,
                distanceKm: hit.distanceKm,
            })),
        );
    }, [
        enabled,
        origin,
        observer,
        namesByNorad,
        sceneRef,
        cameraRef,
        overlayHostRef,
        satellitePositionsRef,
        satelliteDataRef,
        hideRadar,
        publishList,
    ]);

    return {
        nearby,
        originLabel,
        updateRadar,
    };
};
