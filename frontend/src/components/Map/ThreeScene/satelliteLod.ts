import * as THREE from 'three';
import type { RefObject } from 'react';
import { CONFIG } from '../../../config';
import { CameraOrbitMode } from '../../../types/camera';
import type { CameraOrbitMode as CameraOrbitModeId } from '../../../types/camera';
import type { ToolId, ToolOrigin, ObserverLocation } from './tools/types';
import { sphereGeometryLatLngToLocal } from './earth/sphereGeometryCoords';
import { SATELLITE_POSITION_COMPONENTS } from './satellitePointColor';

export type SatelliteLodRankerId = 'radar' | 'pov' | 'globe';

export interface SatelliteLodDrive {
    sceneRef: RefObject<THREE.Scene | null>;
    cameraRef: RefObject<THREE.PerspectiveCamera | null>;
    cameraOrbitModeRef: RefObject<CameraOrbitModeId>;
    activeToolIdRef: RefObject<ToolId>;
    observerRef: RefObject<ObserverLocation | null>;
    homePositionRef: RefObject<ObserverLocation | null>;
    radarTargetRef: RefObject<ToolOrigin | null>;
    selectedNoradIdRef: RefObject<number | null>;
    /** Display filter: when set, the displayed set is only this satellite. */
    selectedOnlyNoradIdRef: RefObject<number | null>;
}

export interface SatelliteLodScratch {
    candidates: Uint32Array;
    distances: Float32Array;
    sourceIndices: Uint32Array;
    origin: THREE.Vector3;
    world: THREE.Vector3;
    lastOrigin: THREE.Vector3;
}

const MIDDLE_OFFSET_SHIFT = 1;
const PIN_KEY_EMPTY = '';
const PIN_KEY_SEPARATOR = ',';
const SELECTED_ONLY_KEY_PREFIX = 'only:';
const SELECTED_ONLY_DISPLAYED_COUNT = 1;

export const createSatelliteLodScratch = (loadedCount: number, displayedCount: number): SatelliteLodScratch => ({
    candidates: new Uint32Array(loadedCount),
    distances: new Float32Array(loadedCount),
    sourceIndices: new Uint32Array(displayedCount),
    origin: new THREE.Vector3(),
    world: new THREE.Vector3(),
    lastOrigin: new THREE.Vector3(),
});

export const resolveSatelliteLodRanker = (
    activeToolId: ToolId,
    cameraOrbitMode: CameraOrbitModeId,
    observer: ObserverLocation | null,
): SatelliteLodRankerId => {
    if (activeToolId === 'radar') {
        return 'radar';
    }
    if (cameraOrbitMode === CameraOrbitMode.Pov && observer) {
        return 'pov';
    }
    return 'globe';
};

export const collectLodPinNoradIds = (
    selectedNoradId: number | null,
    radarTarget: ToolOrigin | null,
): number[] => {
    const pins: number[] = [];
    if (selectedNoradId != null) {
        pins.push(selectedNoradId);
    }
    if (radarTarget?.kind === 'satellite') {
        pins.push(radarTarget.noradId);
    }
    return pins;
};

/**
 * Identity of the requested displayed set. A change forces an LOD reselect, so
 * toggling the selected-only filter republishes the displayed index space
 * immediately instead of waiting for LOD_RESELECT_MS.
 */
export const lodDisplayedSetKey = (
    noradIds: readonly number[],
    selectedOnlyNoradId: number | null,
): string => {
    const pins = noradIds.length === 0 ? PIN_KEY_EMPTY : noradIds.join(PIN_KEY_SEPARATOR);
    if (selectedOnlyNoradId == null) {
        return pins;
    }
    return `${SELECTED_ONLY_KEY_PREFIX}${selectedOnlyNoradId}${PIN_KEY_SEPARATOR}${pins}`;
};

const isFinitePosition = (positions: Float32Array, index: number): boolean => {
    const offset = index * SATELLITE_POSITION_COMPONENTS;
    const x = positions[offset];
    const y = positions[offset + 1];
    const z = positions[offset + 2];
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);
};

const distanceSquaredToOrigin = (
    positions: Float32Array,
    index: number,
    origin: THREE.Vector3,
): number => {
    const offset = index * SATELLITE_POSITION_COMPONENTS;
    const dx = positions[offset] - origin.x;
    const dy = positions[offset + 1] - origin.y;
    const dz = positions[offset + 2] - origin.z;
    return dx * dx + dy * dy + dz * dz;
};

const swapIndices = (indices: Uint32Array, left: number, right: number): void => {
    const stored = indices[left];
    indices[left] = indices[right];
    indices[right] = stored;
};

const partitionByDistance = (
    indices: Uint32Array,
    distances: Float32Array,
    left: number,
    right: number,
    pivotIndex: number,
): number => {
    const pivotDistance = distances[indices[pivotIndex]];
    swapIndices(indices, pivotIndex, right);
    let store = left;
    for (let i = left; i < right; i++) {
        if (distances[indices[i]] < pivotDistance) {
            swapIndices(indices, store, i);
            store += 1;
        }
    }
    swapIndices(indices, store, right);
    return store;
};

/**
 * In-place quickselect: after the call the n-th slot of `indices` holds the
 * n-th nearest entry and every slot before it is nearer. `distances` is keyed
 * by the stored index, not by slot. Shared with the radar top-K selection —
 * do not write a second selection algorithm.
 */
export const nthElementByDistance = (
    indices: Uint32Array,
    distances: Float32Array,
    left: number,
    right: number,
    n: number,
): void => {
    let lo = left;
    let hi = right;
    while (lo < hi) {
        const pivotIndex = lo + ((hi - lo) >> MIDDLE_OFFSET_SHIFT);
        const pivotNew = partitionByDistance(indices, distances, lo, hi, pivotIndex);
        if (n === pivotNew) {
            return;
        }
        if (n < pivotNew) {
            hi = pivotNew - 1;
        } else {
            lo = pivotNew + 1;
        }
    }
};

const writeRadarOriginLocal = (
    radarTarget: ToolOrigin,
    homePosition: ObserverLocation | null,
    loadedPositions: Float32Array,
    noradIndex: ReadonlyMap<number, number>,
    originOut: THREE.Vector3,
): boolean => {
    if (radarTarget.kind === 'home') {
        if (!homePosition) {
            return false;
        }
        sphereGeometryLatLngToLocal(
            homePosition.lat,
            homePosition.lng,
            CONFIG.EARTH.RADIUS + CONFIG.RADAR.SURFACE_LIFT,
            originOut,
        );
        return true;
    }
    const index = noradIndex.get(radarTarget.noradId);
    if (index === undefined || !isFinitePosition(loadedPositions, index)) {
        return false;
    }
    const offset = index * SATELLITE_POSITION_COMPONENTS;
    originOut.set(
        loadedPositions[offset],
        loadedPositions[offset + 1],
        loadedPositions[offset + 2],
    );
    return true;
};

const writeObserverEyeLocal = (
    observer: ObserverLocation,
    originOut: THREE.Vector3,
): void => {
    sphereGeometryLatLngToLocal(
        observer.lat,
        observer.lng,
        CONFIG.EARTH.RADIUS + CONFIG.ANIMATION.POV_OBSERVER_EYE_CLEARANCE,
        originOut,
    );
};

const writeCameraLocal = (
    camera: THREE.Camera,
    earthPickGroup: THREE.Object3D,
    originOut: THREE.Vector3,
    worldScratch: THREE.Vector3,
): void => {
    camera.getWorldPosition(worldScratch);
    originOut.copy(worldScratch);
    earthPickGroup.worldToLocal(originOut);
};

export const writeSatelliteLodOrigin = (
    ranker: SatelliteLodRankerId,
    camera: THREE.Camera,
    earthPickGroup: THREE.Object3D,
    observer: ObserverLocation | null,
    homePosition: ObserverLocation | null,
    radarTarget: ToolOrigin | null,
    loadedPositions: Float32Array,
    noradIndex: ReadonlyMap<number, number>,
    originOut: THREE.Vector3,
    worldScratch: THREE.Vector3,
): boolean => {
    if (ranker === 'radar' && radarTarget) {
        if (writeRadarOriginLocal(radarTarget, homePosition, loadedPositions, noradIndex, originOut)) {
            return true;
        }
    }
    if (ranker === 'pov' && observer) {
        writeObserverEyeLocal(observer, originOut);
        return true;
    }
    writeCameraLocal(camera, earthPickGroup, originOut, worldScratch);
    return true;
};

const fillIdentitySourceIndices = (out: Uint32Array, count: number): number => {
    for (let i = 0; i < count; i++) {
        out[i] = i;
    }
    return count;
};

/**
 * Resolves the single displayed slot of the selected-only filter. Returns false
 * when the satellite is not loaded or has no propagated position yet, so the
 * caller falls back to the normal set rather than displaying nothing.
 */
const trySelectOnlySatellite = (
    loadedPositions: Float32Array,
    loadedCount: number,
    selectedOnlyNoradId: number,
    noradIndex: ReadonlyMap<number, number>,
    scratch: SatelliteLodScratch,
): boolean => {
    const index = noradIndex.get(selectedOnlyNoradId);
    if (index === undefined || index >= loadedCount || !isFinitePosition(loadedPositions, index)) {
        return false;
    }
    scratch.sourceIndices[0] = index;
    return true;
};

export const selectDisplayedSatelliteIndices = (
    loadedPositions: Float32Array,
    loadedCount: number,
    maxVisible: number,
    origin: THREE.Vector3,
    pinNoradIds: readonly number[],
    selectedOnlyNoradId: number | null,
    noradIndex: ReadonlyMap<number, number>,
    scratch: SatelliteLodScratch,
): number => {
    if (
        selectedOnlyNoradId != null
        && trySelectOnlySatellite(loadedPositions, loadedCount, selectedOnlyNoradId, noradIndex, scratch)
    ) {
        return SELECTED_ONLY_DISPLAYED_COUNT;
    }

    if (loadedCount <= maxVisible) {
        return fillIdentitySourceIndices(scratch.sourceIndices, loadedCount);
    }

    const distances = scratch.distances;
    const candidates = scratch.candidates;
    const pinned = new Set<number>();
    for (const noradId of pinNoradIds) {
        const index = noradIndex.get(noradId);
        if (index === undefined || index >= loadedCount) {
            continue;
        }
        if (!isFinitePosition(loadedPositions, index)) {
            continue;
        }
        pinned.add(index);
    }

    let displayed = 0;
    for (const index of pinned) {
        if (displayed >= maxVisible) {
            break;
        }
        scratch.sourceIndices[displayed] = index;
        displayed += 1;
    }

    const remaining = maxVisible - displayed;
    if (remaining <= 0) {
        return displayed;
    }

    let candidateCount = 0;
    for (let i = 0; i < loadedCount; i++) {
        if (pinned.has(i) || !isFinitePosition(loadedPositions, i)) {
            continue;
        }
        distances[i] = distanceSquaredToOrigin(loadedPositions, i, origin);
        candidates[candidateCount] = i;
        candidateCount += 1;
    }

    if (candidateCount === 0) {
        return displayed;
    }

    const take = Math.min(remaining, candidateCount);
    if (take < candidateCount) {
        nthElementByDistance(candidates, distances, 0, candidateCount - 1, take - 1);
    }
    for (let i = 0; i < take; i++) {
        scratch.sourceIndices[displayed] = candidates[i];
        displayed += 1;
    }
    return displayed;
};

export const compactInterpolatedPositions = (
    loadedCurrent: Float32Array,
    loadedNext: Float32Array,
    alpha: number,
    sourceIndices: Uint32Array,
    displayedCount: number,
    out: Float32Array,
): void => {
    const instanceSlots = out.length / SATELLITE_POSITION_COMPONENTS;
    for (let i = 0; i < displayedCount; i++) {
        const src = sourceIndices[i] * SATELLITE_POSITION_COMPONENTS;
        const dst = i * SATELLITE_POSITION_COMPONENTS;
        out[dst] = loadedCurrent[src] + (loadedNext[src] - loadedCurrent[src]) * alpha;
        out[dst + 1] = loadedCurrent[src + 1] + (loadedNext[src + 1] - loadedCurrent[src + 1]) * alpha;
        out[dst + 2] = loadedCurrent[src + 2] + (loadedNext[src + 2] - loadedCurrent[src + 2]) * alpha;
    }
    for (let i = displayedCount; i < instanceSlots; i++) {
        const dst = i * SATELLITE_POSITION_COMPONENTS;
        out[dst] = Number.NaN;
        out[dst + 1] = Number.NaN;
        out[dst + 2] = Number.NaN;
    }
};

export const shouldReselectSatelliteLod = (
    ranker: SatelliteLodRankerId,
    displayedSetKey: string,
    origin: THREE.Vector3,
    nowMs: number,
    lastRanker: SatelliteLodRankerId | null,
    lastDisplayedSetKey: string,
    lastOrigin: THREE.Vector3,
    lastSelectAtMs: number,
    hasSelection: boolean,
): boolean => {
    if (!hasSelection) {
        return true;
    }
    if (ranker !== lastRanker || displayedSetKey !== lastDisplayedSetKey) {
        return true;
    }
    const delta = origin.distanceTo(lastOrigin);
    if (delta >= CONFIG.SATELLITE.LOD_RESELECT_CAMERA_DELTA) {
        return true;
    }
    return nowMs - lastSelectAtMs >= CONFIG.SATELLITE.LOD_RESELECT_MS;
};
