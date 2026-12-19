import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
// @ts-ignore
import SatelliteWorker from '../../../../workers/satellite.worker?worker';
import { createSatellites, disposeSatellites, type SatelliteEntry, type SatellitePoints } from '../Satellites';
import { attachToEarthPickGroup, resolveEarthPickGroup } from '../earth/createEarth';
import { CONFIG } from '../../../../config';
import {
    DEFAULT_SATELLITE_COLOR_MODE,
    type Satellite,
    type SatelliteColorMode,
} from '../../../../types/satellite';
import {
    SATELLITE_POSITION_COMPONENTS,
    writeAltitudeSatelliteColors,
    writeSatellitePointColors,
} from '../satellitePointColor';
import type { SceneClockRate } from './useSceneClock';
import {
    collectLodPinNoradIds,
    compactInterpolatedPositions,
    createSatelliteLodScratch,
    lodDisplayedSetKey,
    resolveSatelliteLodRanker,
    selectDisplayedSatelliteIndices,
    shouldReselectSatelliteLod,
    writeSatelliteLodOrigin,
    type SatelliteLodDrive,
    type SatelliteLodRankerId,
    type SatelliteLodScratch,
} from '../satelliteLod';

const MAX_QUEUED_POSITION_BUFFERS = 2;

interface PositionSample {
    positions: Float32Array;
    sceneTimeMs: number;
}

export interface SceneClockDrive {
    timeMsRef: MutableRefObject<number>;
    rateRef: MutableRefObject<SceneClockRate>;
    pausedRef: MutableRefObject<boolean>;
    generationRef: MutableRefObject<number>;
}

export type { SatelliteLodDrive };

const applyPointColors = (
    created: SatellitePoints,
    colorMode: SatelliteColorMode,
    satellites: Satellite[],
): void => {
    writeSatellitePointColors(created.colors, colorMode, satellites, created.positions);
    created.instanceColors.needsUpdate = true;
};

const satelliteEntryFromLoaded = (satellite: Satellite): SatelliteEntry => ({
    satId: satellite.id,
    noradId: satellite.noradId,
    name: satellite.name.trim(),
});

const instanceCountForLoaded = (loadedCount: number): number =>
    Math.min(loadedCount, CONFIG.SATELLITE.MAX_VISIBLE_SATELLITES);

const buildNoradIndex = (satellites: Satellite[]): Map<number, number> => {
    const indexByNorad = new Map<number, number>();
    for (let i = 0; i < satellites.length; i++) {
        indexByNorad.set(satellites[i].noradId, i);
    }
    return indexByNorad;
};

const sampleStepMs = (rate: number): number => Math.min(
    CONFIG.SATELLITE.UPDATE_INTERVAL_MS * rate,
    CONFIG.SATELLITE.MAX_SAMPLE_STEP_SCENE_MS,
);

export const useSatellites = (
    sceneRef: React.MutableRefObject<THREE.Scene | null>,
    satellites: Satellite[],
    colorMode: SatelliteColorMode = DEFAULT_SATELLITE_COLOR_MODE,
    isSceneReady: boolean = false,
    sceneClock?: SceneClockDrive,
    lodDrive?: SatelliteLodDrive,
    /**
     * Satellites layer master switch. Hides the drawn points without touching
     * the propagation pipeline, so re-enabling shows the current positions
     * rather than replaying a stale sample.
     */
    isVisible: boolean = true,
) => {
    const satelliteMeshRef = useRef<THREE.Points | null>(null);
    const satelliteSceneRef = useRef<SatellitePoints | null>(null);
    const satellitePositionsRef = useRef<Float32Array | null>(null);
    const satelliteDataRef = useRef<SatelliteEntry[]>([]);
    const loadedSatellitesRef = useRef<Satellite[]>(satellites);
    const displayedSatellitesRef = useRef<Satellite[]>([]);
    const noradIndexRef = useRef<Map<number, number>>(new Map());
    const lodScratchRef = useRef<SatelliteLodScratch | null>(null);
    const displayedCountRef = useRef(0);
    const lastRankerRef = useRef<SatelliteLodRankerId | null>(null);
    const lastDisplayedSetKeyRef = useRef('');
    const lastSelectAtMsRef = useRef(0);
    const hasLodSelectionRef = useRef(false);

    const workerRef = useRef<Worker | null>(null);
    const currentSampleRef = useRef<PositionSample | null>(null);
    const nextSampleRef = useRef<PositionSample | null>(null);

    const nextTargetTimeRef = useRef<number>(0);
    const positionQueueRef = useRef<PositionSample[]>([]);
    const lastAlphaRef = useRef<number>(-1);
    const workerIdleRef = useRef(true);
    const pendingSceneTimeRef = useRef<number | null>(null);
    const pendingGenerationRef = useRef(0);
    const appliedGenerationRef = useRef(-1);
    const colorModeRef = useRef(colorMode);
    const getInterpolatedScenePositionRef = useRef<(noradId: number) => { x: number; y: number; z: number } | null>(
        () => null,
    );

    loadedSatellitesRef.current = satellites;

    useEffect(() => {
        colorModeRef.current = colorMode;
    }, [colorMode]);

    const queueHasRoom = useCallback(() =>
        positionQueueRef.current.length < MAX_QUEUED_POSITION_BUFFERS,
    []);

    const sceneNowMs = useCallback((): number => (
        sceneClock?.timeMsRef.current ?? Date.now()
    ), [sceneClock]);

    const isPaused = useCallback((): boolean => (
        sceneClock?.pausedRef.current ?? false
    ), [sceneClock]);

    const currentRate = useCallback((): number => (
        sceneClock?.rateRef.current ?? 1
    ), [sceneClock]);

    const currentGeneration = useCallback((): number => (
        sceneClock?.generationRef.current ?? 0
    ), [sceneClock]);

    const requestNextUpdateIfIdle = useCallback(() => {
        if (isPaused() || !workerIdleRef.current || !workerRef.current || !queueHasRoom()) {
            return;
        }
        const rate = currentRate();
        if (rate === 0) {
            return;
        }
        const sampleTime = nextTargetTimeRef.current;
        workerIdleRef.current = false;
        pendingSceneTimeRef.current = sampleTime;
        pendingGenerationRef.current = currentGeneration();
        workerRef.current.postMessage({
            type: 'UPDATE',
            payload: { date: sampleTime },
        });
        nextTargetTimeRef.current = sampleTime + sampleStepMs(rate);
    }, [currentGeneration, currentRate, isPaused, queueHasRoom]);

    const shiftQueuedPositions = useCallback((): PositionSample | undefined => {
        if (positionQueueRef.current.length === 0) {
            return undefined;
        }
        const buffer = positionQueueRef.current.shift();
        requestNextUpdateIfIdle();
        return buffer;
    }, [requestNextUpdateIfIdle]);

    const flushPositionPipeline = useCallback(() => {
        positionQueueRef.current = [];
        currentSampleRef.current = null;
        nextSampleRef.current = null;
        lastAlphaRef.current = -1;
        pendingSceneTimeRef.current = null;
        workerIdleRef.current = true;
        nextTargetTimeRef.current = sceneNowMs();
        hasLodSelectionRef.current = false;
    }, [sceneNowMs]);

    /**
     * Publishes the displayed index space: slot i of satelliteData, of the
     * compacted position buffer and of the pick geometry all describe the same
     * satellite. That space is only equal to the loaded catalog order while the
     * LOD is a no-op, so consumers of a slot index (pick, labels, radar) must
     * resolve the catalog entry through the slot's NORAD id.
     */
    const applyDisplayedSet = useCallback((
        created: SatellitePoints,
        sourceIndices: Uint32Array,
        displayedCount: number,
    ) => {
        const loaded = loadedSatellitesRef.current;
        const displayed: Satellite[] = [];
        const entries: SatelliteEntry[] = [];
        for (let i = 0; i < displayedCount; i++) {
            const satellite = loaded[sourceIndices[i]];
            displayed.push(satellite);
            entries.push(satelliteEntryFromLoaded(satellite));
        }
        displayedSatellitesRef.current = displayed;
        satelliteDataRef.current = entries;
        displayedCountRef.current = displayedCount;
        created.dots.count = displayedCount;
        created.points.geometry.setDrawRange(0, displayedCount);
        applyPointColors(created, colorModeRef.current, displayed);
    }, []);

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current) return;

        if (satelliteSceneRef.current) {
            disposeSatellites(sceneRef.current, satelliteSceneRef.current);
            satelliteSceneRef.current = null;
            satelliteMeshRef.current = null;
        }

        if (workerRef.current) workerRef.current.terminate();
        workerRef.current = null;

        flushPositionPipeline();
        appliedGenerationRef.current = currentGeneration();
        satellitePositionsRef.current = null;
        satelliteDataRef.current = [];
        displayedSatellitesRef.current = [];
        displayedCountRef.current = 0;
        hasLodSelectionRef.current = false;
        lastRankerRef.current = null;

        if (satellites.length === 0) {
            noradIndexRef.current = new Map();
            lodScratchRef.current = null;
            return;
        }

        const loadedCount = satellites.length;
        const instanceCount = instanceCountForLoaded(loadedCount);
        noradIndexRef.current = buildNoradIndex(satellites);
        lodScratchRef.current = createSatelliteLodScratch(loadedCount, instanceCount);

        workerRef.current = new SatelliteWorker();

        workerRef.current.onmessage = (e) => {
            const { type, positions } = e.data;

            if (type === 'INIT_DONE') {
                nextTargetTimeRef.current = sceneNowMs();
                workerIdleRef.current = true;
                requestNextUpdateIfIdle();
            } else if (type === 'UPDATE_DONE') {
                workerIdleRef.current = true;
                if (pendingGenerationRef.current !== currentGeneration()) {
                    requestNextUpdateIfIdle();
                    return;
                }
                const sampleTime = pendingSceneTimeRef.current;
                if (sampleTime == null) {
                    requestNextUpdateIfIdle();
                    return;
                }
                positionQueueRef.current.push({
                    positions,
                    sceneTimeMs: sampleTime,
                });
                requestNextUpdateIfIdle();
            }
        };

        const created = createSatellites(satellites.slice(0, instanceCount), colorModeRef.current);
        attachToEarthPickGroup(created.group, sceneRef.current, sceneRef.current);
        satelliteSceneRef.current = created;
        satelliteMeshRef.current = created.points;
        satellitePositionsRef.current = created.positions;
        satelliteDataRef.current = created.satelliteData;
        displayedSatellitesRef.current = satellites.slice(0, instanceCount);
        displayedCountRef.current = instanceCount;

        workerRef.current.postMessage({ type: 'INIT', payload: satellites });

        return () => {
            if (workerRef.current) {
                workerRef.current.terminate();
                workerRef.current = null;
            }
            if (sceneRef.current && satelliteSceneRef.current) {
                disposeSatellites(sceneRef.current, satelliteSceneRef.current);
                satelliteSceneRef.current = null;
                satelliteMeshRef.current = null;
            }
        };
    }, [
        satellites,
        sceneRef,
        requestNextUpdateIfIdle,
        isSceneReady,
        flushPositionPipeline,
        currentGeneration,
        sceneNowMs,
    ]);

    useEffect(() => {
        const created = satelliteSceneRef.current;
        const displayed = displayedSatellitesRef.current;
        if (!created || displayed.length === 0) {
            return;
        }
        applyPointColors(created, colorMode, displayed);
    }, [colorMode]);

    // Shares the creation effect's triggers so a rebuilt group is never left
    // visible after the layer was switched off.
    useEffect(() => {
        const created = satelliteSceneRef.current;
        if (created) {
            created.group.visible = isVisible;
        }
    }, [isVisible, satellites, isSceneReady]);

    const updateSatellites = useCallback(() => {
        const points = satelliteMeshRef.current;
        const writeBuffer = satellitePositionsRef.current;
        const scratch = lodScratchRef.current;
        if (!points || !writeBuffer || !scratch) return;

        const generation = currentGeneration();
        if (appliedGenerationRef.current !== generation) {
            appliedGenerationRef.current = generation;
            flushPositionPipeline();
            requestNextUpdateIfIdle();
        }

        const sceneNow = sceneNowMs();

        if (!currentSampleRef.current) {
            const buffer = shiftQueuedPositions();
            if (!buffer) return;
            currentSampleRef.current = buffer;
        }

        if (!nextSampleRef.current) {
            const buffer = shiftQueuedPositions();
            if (!buffer) return;
            nextSampleRef.current = buffer;
        }

        let current = currentSampleRef.current;
        let next = nextSampleRef.current;
        let span = next.sceneTimeMs - current.sceneTimeMs;
        let alpha = span === 0 ? 1 : (sceneNow - current.sceneTimeMs) / span;

        while (alpha >= 1) {
            currentSampleRef.current = next;
            current = next;
            const buffer = shiftQueuedPositions();
            if (!buffer) {
                nextSampleRef.current = null;
                alpha = 1;
                break;
            }
            nextSampleRef.current = buffer;
            next = buffer;
            span = next.sceneTimeMs - current.sceneTimeMs;
            alpha = span === 0 ? 1 : (sceneNow - current.sceneTimeMs) / span;
        }

        if (alpha < 0) {
            alpha = 0;
        }

        const loadedCurrent = current.positions;
        const loadedNext = nextSampleRef.current?.positions ?? loadedCurrent;
        const loadedCount = loadedSatellitesRef.current.length;
        const expectedLength = loadedCount * SATELLITE_POSITION_COMPONENTS;
        if (loadedCurrent.length !== expectedLength) {
            return;
        }

        const drive = lodDrive;
        const scene = drive?.sceneRef.current ?? sceneRef.current;
        const camera = drive?.cameraRef.current;
        const earthPickGroup = scene ? resolveEarthPickGroup(scene) : null;
        const ranker = drive
            ? resolveSatelliteLodRanker(
                drive.activeToolIdRef.current,
                drive.cameraOrbitModeRef.current,
                drive.observerRef.current,
            )
            : 'globe';
        const pins = drive
            ? collectLodPinNoradIds(
                drive.selectedNoradIdRef.current,
                drive.radarTargetRef.current,
            )
            : [];
        const selectedOnlyNoradId = drive?.selectedOnlyNoradIdRef.current ?? null;
        const displayedSetKey = lodDisplayedSetKey(pins, selectedOnlyNoradId);

        if (camera && earthPickGroup) {
            writeSatelliteLodOrigin(
                ranker,
                camera,
                earthPickGroup,
                drive?.observerRef.current ?? null,
                drive?.homePositionRef.current ?? null,
                drive?.radarTargetRef.current ?? null,
                loadedCurrent,
                noradIndexRef.current,
                scratch.origin,
                scratch.world,
            );
        }

        const needsReselect = shouldReselectSatelliteLod(
            ranker,
            displayedSetKey,
            scratch.origin,
            sceneNow,
            lastRankerRef.current,
            lastDisplayedSetKeyRef.current,
            scratch.lastOrigin,
            lastSelectAtMsRef.current,
            hasLodSelectionRef.current,
        );

        if (needsReselect) {
            const displayedCount = selectDisplayedSatelliteIndices(
                loadedCurrent,
                loadedCount,
                CONFIG.SATELLITE.MAX_VISIBLE_SATELLITES,
                scratch.origin,
                pins,
                selectedOnlyNoradId,
                noradIndexRef.current,
                scratch,
            );
            const created = satelliteSceneRef.current;
            if (created) {
                applyDisplayedSet(created, scratch.sourceIndices, displayedCount);
            }
            lastRankerRef.current = ranker;
            lastDisplayedSetKeyRef.current = displayedSetKey;
            scratch.lastOrigin.copy(scratch.origin);
            lastSelectAtMsRef.current = sceneNow;
            hasLodSelectionRef.current = true;
            lastAlphaRef.current = -1;
        }

        const displayedCount = displayedCountRef.current;
        if (displayedCount === 0) {
            return;
        }

        if (
            alpha === lastAlphaRef.current
            && alpha >= 1
            && nextSampleRef.current === null
            && !needsReselect
        ) {
            return;
        }
        lastAlphaRef.current = alpha;

        compactInterpolatedPositions(
            loadedCurrent,
            loadedNext,
            alpha,
            scratch.sourceIndices,
            displayedCount,
            writeBuffer,
        );

        const positionAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
        positionAttr.needsUpdate = true;
        const created = satelliteSceneRef.current;
        if (created?.instancePositions) {
            created.instancePositions.needsUpdate = true;
        }
        if (created && colorModeRef.current === 'altitude') {
            writeAltitudeSatelliteColors(created.colors, writeBuffer, displayedCount);
            created.instanceColors.needsUpdate = true;
        }
    }, [
        applyDisplayedSet,
        currentGeneration,
        flushPositionPipeline,
        lodDrive,
        requestNextUpdateIfIdle,
        sceneNowMs,
        sceneRef,
        shiftQueuedPositions,
    ]);

    getInterpolatedScenePositionRef.current = (noradId: number) => {
        if (!currentSampleRef.current) return null;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (!positions || data.length === 0) return null;

        const index = data.findIndex((entry) => entry.noradId === noradId);
        if (index < 0) return null;

        const idx = index * SATELLITE_POSITION_COMPONENTS;
        if (idx + 2 >= positions.length) return null;

        const x = positions[idx];
        const y = positions[idx + 1];
        const z = positions[idx + 2];
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;

        return { x, y, z };
    };

    return {
        satelliteMeshRef,
        satellitePositionsRef,
        satelliteDataRef,
        getInterpolatedScenePositionRef,
        updateSatellites,
    };
};
