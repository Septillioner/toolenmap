import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
// @ts-ignore
import SatelliteWorker from '../../../../workers/satellite.worker?worker';
import { createSatellites, disposeSatellites, type SatelliteEntry, type SatellitePoints } from '../Satellites';
import { attachToEarthPickGroup } from '../earth/createEarth';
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

const applyPointColors = (
    created: SatellitePoints,
    colorMode: SatelliteColorMode,
    satellites: Satellite[],
): void => {
    writeSatellitePointColors(created.colors, colorMode, satellites, created.positions);
    created.instanceColors.needsUpdate = true;
};

// Capped so high simulation rates propagate more often per wall second instead
// of linearly interpolating across a large orbit arc (chord through the globe).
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
) => {
    const satelliteMeshRef = useRef<THREE.Points | null>(null);
    const satelliteSceneRef = useRef<SatellitePoints | null>(null);
    const satellitePositionsRef = useRef<Float32Array | null>(null);
    const satelliteDataRef = useRef<SatelliteEntry[]>([]);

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
    }, [sceneNowMs]);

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

        if (satellites.length === 0) {
            return;
        }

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

        const created = createSatellites(satellites, colorModeRef.current);
        attachToEarthPickGroup(created.group, sceneRef.current, sceneRef.current);
        satelliteSceneRef.current = created;
        satelliteMeshRef.current = created.points;
        satellitePositionsRef.current = created.positions;
        satelliteDataRef.current = created.satelliteData;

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
        if (!created) {
            return;
        }
        applyPointColors(created, colorMode, satellites);
    }, [colorMode, satellites]);

    const updateSatellites = useCallback(() => {
        const points = satelliteMeshRef.current;
        const writeBuffer = satellitePositionsRef.current;
        if (!points || !writeBuffer) return;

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

        if (alpha === lastAlphaRef.current && alpha >= 1 && nextSampleRef.current === null) {
            return;
        }
        lastAlphaRef.current = alpha;

        const count = writeBuffer.length / SATELLITE_POSITION_COMPONENTS;
        const curr = current.positions;
        const nextPositions = nextSampleRef.current?.positions ?? curr;

        for (let i = 0; i < count; i++) {
            const idx = i * SATELLITE_POSITION_COMPONENTS;
            writeBuffer[idx] = curr[idx] + (nextPositions[idx] - curr[idx]) * alpha;
            writeBuffer[idx + 1] = curr[idx + 1] + (nextPositions[idx + 1] - curr[idx + 1]) * alpha;
            writeBuffer[idx + 2] = curr[idx + 2] + (nextPositions[idx + 2] - curr[idx + 2]) * alpha;
        }

        const positionAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
        positionAttr.needsUpdate = true;
        const created = satelliteSceneRef.current;
        if (created?.instancePositions) {
            created.instancePositions.needsUpdate = true;
        }
        if (created && colorModeRef.current === 'altitude') {
            writeAltitudeSatelliteColors(created.colors, writeBuffer, count);
            created.instanceColors.needsUpdate = true;
        }
    }, [
        currentGeneration,
        flushPositionPipeline,
        requestNextUpdateIfIdle,
        sceneNowMs,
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
