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
import { recordThrottledWorkMs, ThrottledWork } from '../perfSnapshot';
import { nthElementByDistance } from '../satelliteLod';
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
const TIME_RADAR_WORK = CONFIG.DEBUG.DEVELOPER_TOOLS;
const SCAN_CAPACITY = CONFIG.SATELLITE.MAX_VISIBLE_SATELLITES;
const NEAREST_CAPACITY = CONFIG.RADAR.MAX_RESULTS;
const FINGERPRINT_FIELD_SEPARATOR = ':';
const FINGERPRINT_ROW_SEPARATOR = '|';

// Fixed scan buffers sized from the existing caps: the displayed set can never
// exceed MAX_VISIBLE_SATELLITES and the published list never exceeds
// MAX_RESULTS, so nothing in the rAF radar path allocates.
const scanCandidateIndices = new Uint32Array(SCAN_CAPACITY);
// Keyed by satellite index (not by candidate slot) — the layout the shared
// quickselect in satelliteLod expects.
const scanDistanceSquared = new Float32Array(SCAN_CAPACITY);
const nearestSatelliteIndices: number[] = [];
const nearestAzimuthDeg = new Float32Array(NEAREST_CAPACITY);
const nearestElevationDeg = new Float32Array(NEAREST_CAPACITY);
const radarLabelSource: RadarLabelSource = {
    isActive: false,
    count: 0,
    satelliteIndices: new Int32Array(NEAREST_CAPACITY),
    noradIds: new Int32Array(NEAREST_CAPACITY),
};
const guideLinePool: RadarGuideLine[] = Array.from(
    { length: CONFIG.RADAR.MAX_GUIDE_LINES },
    () => ({ local: new THREE.Vector3(), distanceKm: 0 }),
);

// Nearest-first with a deterministic tie-break, so equal ranges cannot swap
// HUD row order between publishes.
const EMPTY_SATELLITE_DATA: SatelliteEntry[] = [];

let sortComparatorData: SatelliteEntry[] = [];
const compareByDistanceThenNorad = (left: number, right: number): number => {
    const delta = scanDistanceSquared[left] - scanDistanceSquared[right];
    if (delta !== 0) {
        return delta;
    }
    return sortComparatorData[left].noradId - sortComparatorData[right].noradId;
};

/**
 * The in-range set handed to the scene name labels. Written only when the radar
 * scan runs (SCAN_REFRESH_MS), nearest-first, in fixed buffers so the rAF path
 * stays allocation-free. Slot indices are paired with their NORAD id because a
 * displayed slot index is only valid for the data identity it was scanned from
 * (index-space contract); the consumer revalidates before using one.
 */
export interface RadarLabelSource {
    isActive: boolean;
    count: number;
    satelliteIndices: Int32Array;
    noradIds: Int32Array;
}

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

const nearestDistanceKm = (satelliteIndex: number): number =>
    sceneUnitsToKm(Math.sqrt(scanDistanceSquared[satelliteIndex]));

const roundedAngle = (value: number): string =>
    (Number.isFinite(value) ? String(Math.round(value)) : '');

/**
 * Built from the scan buffers before anything is allocated for React, so a
 * steady list publishes nothing at all.
 */
const nearbyFingerprint = (
    originLabel: string | null,
    satLocation: RadarSatLocation | null,
    data: SatelliteEntry[],
    rowCount: number,
): string => {
    let rows = '';
    for (let row = 0; row < rowCount; row++) {
        const satelliteIndex = nearestSatelliteIndices[row];
        rows += `${FINGERPRINT_ROW_SEPARATOR}${data[satelliteIndex].noradId}`
            + `${FINGERPRINT_FIELD_SEPARATOR}${Math.round(nearestDistanceKm(satelliteIndex))}`
            + `${FINGERPRINT_FIELD_SEPARATOR}${roundedAngle(nearestAzimuthDeg[row])}`
            + `${FINGERPRINT_FIELD_SEPARATOR}${roundedAngle(nearestElevationDeg[row])}`;
    }
    return `${originLabel ?? ''}${FINGERPRINT_ROW_SEPARATOR}`
        + `${satLocationFingerprint(satLocation)}${rows}`;
};

const isFiniteVec3 = (value: THREE.Vector3): boolean =>
    Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);

/**
 * Local-space Euclidean cull followed by a top-K selection: quickselect the
 * MAX_RESULTS nearest out of up to MAX_VISIBLE_SATELLITES candidates, then sort
 * only those K. No horizon culling, no frustum drop — radar semantics unchanged.
 */
const scanNearestSatellites = (
    positions: Float32Array,
    data: SatelliteEntry[],
    originLocal: THREE.Vector3,
    excludedNoradId: number | null,
    satScratch: THREE.Vector3,
): number => {
    const rangeSquared = radarRangeSceneUnits * radarRangeSceneUnits;
    const scannableCount = Math.min(
        data.length,
        Math.floor(positions.length / POSITION_COMPONENTS),
        SCAN_CAPACITY,
    );

    let candidateCount = 0;
    for (let i = 0; i < scannableCount; i++) {
        if (excludedNoradId !== null && data[i].noradId === excludedNoradId) {
            continue;
        }
        const satLocal = readSatellitePosition(positions, i, satScratch);
        if (!isFiniteVec3(satLocal)) {
            continue;
        }
        const dx = satLocal.x - originLocal.x;
        const dy = satLocal.y - originLocal.y;
        const dz = satLocal.z - originLocal.z;
        const distanceSquared = dx * dx + dy * dy + dz * dz;
        if (distanceSquared > rangeSquared) {
            continue;
        }
        scanDistanceSquared[i] = distanceSquared;
        scanCandidateIndices[candidateCount] = i;
        candidateCount += 1;
    }

    const take = Math.min(candidateCount, NEAREST_CAPACITY);
    if (take < candidateCount) {
        nthElementByDistance(
            scanCandidateIndices,
            scanDistanceSquared,
            0,
            candidateCount - 1,
            take - 1,
        );
    }

    sortComparatorData = data;
    for (let row = 0; row < take; row++) {
        nearestSatelliteIndices[row] = scanCandidateIndices[row];
    }
    nearestSatelliteIndices.length = take;
    nearestSatelliteIndices.sort(compareByDistanceThenNorad);
    return take;
};

const writeLabelSource = (data: SatelliteEntry[], nearestCount: number): void => {
    for (let row = 0; row < nearestCount; row++) {
        const satelliteIndex = nearestSatelliteIndices[row];
        radarLabelSource.satelliteIndices[row] = satelliteIndex;
        radarLabelSource.noradIds[row] = data[satelliteIndex].noradId;
    }
    radarLabelSource.count = nearestCount;
    radarLabelSource.isActive = true;
};

const clearLabelSource = (): void => {
    radarLabelSource.count = 0;
    radarLabelSource.isActive = false;
};

/**
 * Guide geometry tracks live satellite positions, so endpoints, range colour
 * and dash flow are rewritten every frame for the <= MAX_GUIDE_LINES nearest
 * rows. Only their membership comes from the throttled scan, which can be at
 * most SCAN_REFRESH_MS stale — invisible on a dash line.
 */
const writeFrameGuideLines = (
    mesh: THREE.Group,
    scene: THREE.Scene,
    positions: Float32Array,
    nearestCount: number,
    originLocal: THREE.Vector3,
    satScratch: THREE.Vector3,
    worldScratch: THREE.Vector3,
): void => {
    const showKm = CONFIG.RADAR.GUIDE_SHOW_KM;
    let guideCount = 0;
    for (let row = 0; row < nearestCount && guideCount < guideLinePool.length; row++) {
        const satLocal = readSatellitePosition(positions, nearestSatelliteIndices[row], satScratch);
        if (!isFiniteVec3(satLocal)) {
            continue;
        }
        const distanceKm = sceneUnitsToKm(satLocal.distanceTo(originLocal));
        if (distanceKm >= showKm) {
            break;
        }
        const guide = guideLinePool[guideCount];
        earthPickGroupLocalToWorld(scene, satLocal, worldScratch);
        guide.local.copy(worldScratch);
        mesh.worldToLocal(guide.local);
        guide.distanceKm = distanceKm;
        guideCount += 1;
    }
    writeRadarGuideLines(mesh, guideLinePool, guideCount);
};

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
    /**
     * Guide lines point at satellites, so they belong to that layer. The range
     * rings are the radar tool's own overlay and stay.
     */
    areGuideLinesVisible: boolean = true,
) => {
    const meshRef = useRef<THREE.Group | null>(null);
    const lastListAtMsRef = useRef(0);
    const lastScanAtMsRef = useRef(0);
    const lastRingScaleAtMsRef = useRef(0);
    const scannedDataRef = useRef<SatelliteEntry[] | null>(null);
    const nearestCountRef = useRef(0);
    const lastFingerprintRef = useRef('');
    const originScratch = useRef(new THREE.Vector3());
    const satScratch = useRef(new THREE.Vector3());
    const worldUpScratch = useRef(new THREE.Vector3(0, 1, 0));
    const lastKnownSatNoradRef = useRef<number | null>(null);
    const lastKnownSatLocalRef = useRef(new THREE.Vector3());
    const hasLastKnownSatLocalRef = useRef(false);
    const guideWorldScratch = useRef(new THREE.Vector3());
    const lookObserverScratch = useRef({ lat: 0, lng: 0, altM: 0 });
    const labelSourceRef = useRef(radarLabelSource);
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
            clearLabelSource();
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

    /**
     * The published rows cross into React, so they are plain immutable objects
     * rather than a shared mutable buffer: rows must not change under a rendered
     * DOM node without a re-render. The allocation is bounded (<= MAX_RESULTS,
     * at LIST_REFRESH_MS) and it only happens when the fingerprint — computed
     * from the scan buffers first — actually changed, so a steady list costs
     * nothing. Nothing here runs per frame.
     */
    const publishList = useCallback((
        nextLabel: string | null,
        data: SatelliteEntry[],
        rowCount: number,
        nextSatLocation: RadarSatLocation | null,
    ) => {
        const fingerprint = nearbyFingerprint(nextLabel, nextSatLocation, data, rowCount);
        if (fingerprint === lastFingerprintRef.current) {
            return;
        }
        lastFingerprintRef.current = fingerprint;

        const listed: RadarNearbySatellite[] = [];
        for (let row = 0; row < rowCount; row++) {
            const satelliteIndex = nearestSatelliteIndices[row];
            const noradId = data[satelliteIndex].noradId;
            const azimuthDeg = nearestAzimuthDeg[row];
            const elevationDeg = nearestElevationDeg[row];
            listed.push({
                noradId,
                name: satelliteLabel(noradId, namesByNorad),
                distanceKm: nearestDistanceKm(satelliteIndex),
                azimuthDeg: Number.isFinite(azimuthDeg) ? azimuthDeg : null,
                elevationDeg: Number.isFinite(elevationDeg) ? elevationDeg : null,
            });
        }
        setSatLocation(nextSatLocation);
        setNearby(listed);
    }, [namesByNorad]);

    const publishEmptyList = useCallback((
        nextLabel: string | null,
        nextSatLocation: RadarSatLocation | null,
    ) => {
        publishList(nextLabel, EMPTY_SATELLITE_DATA, 0, nextSatLocation);
    }, [publishList]);

    const hideRadar = useCallback((mesh: THREE.Group) => {
        mesh.visible = false;
        writeRadarGuideLines(mesh, guideLinePool, 0);
        clearLabelSource();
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

        const nowMs = performance.now();
        const hideSceneOverlays = skyInteriorViewRef.current;
        const camera = cameraRef.current;
        // Ring stroke and dash sizing rewrite annulus geometry, so they follow
        // the scan cadence rather than every frame; the list cadence would be
        // visibly steppy while dollying.
        if (
            camera
            && !hideSceneOverlays
            && nowMs - lastRingScaleAtMsRef.current >= CONFIG.RADAR.SCAN_REFRESH_MS
        ) {
            lastRingScaleAtMsRef.current = nowMs;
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
                writeRadarGuideLines(mesh, guideLinePool, 0);
                writeLabelSource(data, 0);
                publishEmptyList(nextLabel, { name: nextLabel, lat: null, lng: null });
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
            nearestCountRef.current = 0;
            scannedDataRef.current = null;
            writeRadarGuideLines(mesh, guideLinePool, 0);
            writeLabelSource(data, 0);
            publishEmptyList(nextLabel, nextSatLocation);
            return;
        }

        const originLocal = mesh.position;
        const lookObserver = lookObserverScratch.current;

        if (
            data !== scannedDataRef.current
            || nowMs - lastScanAtMsRef.current >= CONFIG.RADAR.SCAN_REFRESH_MS
        ) {
            const scanAt = TIME_RADAR_WORK ? performance.now() : 0;
            lastScanAtMsRef.current = nowMs;
            scannedDataRef.current = data;
            nearestCountRef.current = scanNearestSatellites(
                positions,
                data,
                originLocal,
                originNoradId,
                satScratch.current,
            );
            writeLabelSource(data, nearestCountRef.current);
            if (TIME_RADAR_WORK) {
                recordThrottledWorkMs(ThrottledWork.RadarScan, performance.now() - scanAt);
            }
        }

        const nearestCount = nearestCountRef.current;
        if (hideSceneOverlays || !areGuideLinesVisible) {
            writeRadarGuideLines(mesh, guideLinePool, 0);
        } else {
            writeFrameGuideLines(
                mesh,
                scene,
                positions,
                nearestCount,
                originLocal,
                satScratch.current,
                guideWorldScratch.current,
            );
        }

        const listIsFresh = lastFingerprintRef.current !== '';
        if (listIsFresh && nowMs - lastListAtMsRef.current < CONFIG.RADAR.LIST_REFRESH_MS) {
            return;
        }
        lastListAtMsRef.current = nowMs;

        const publishAt = TIME_RADAR_WORK ? performance.now() : 0;
        for (let row = 0; row < nearestCount; row++) {
            const satLocal = readSatellitePosition(
                positions,
                nearestSatelliteIndices[row],
                satScratch.current,
            );
            const look = lookAnglesFromEarthPickLocal(lookObserver, satLocal);
            nearestAzimuthDeg[row] = look?.azimuthDeg ?? Number.NaN;
            nearestElevationDeg[row] = look?.elevationDeg ?? Number.NaN;
        }
        publishList(nextLabel, data, nearestCount, nextSatLocation);
        if (TIME_RADAR_WORK) {
            recordThrottledWorkMs(ThrottledWork.RadarListPublish, performance.now() - publishAt);
        }
    }, [
        enabled,
        origin,
        homePosition,
        areGuideLinesVisible,
        namesByNorad,
        sceneRef,
        cameraRef,
        overlayHostRef,
        skyInteriorViewRef,
        satellitePositionsRef,
        satelliteDataRef,
        hideRadar,
        publishList,
        publishEmptyList,
        rememberSatelliteLocal,
        copyRememberedSatelliteLocal,
    ]);

    return {
        nearby,
        satLocation,
        updateRadar,
        labelSourceRef,
    };
};
