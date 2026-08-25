import { useCallback, useEffect, useRef } from 'react';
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

const MAX_QUEUED_POSITION_BUFFERS = 2;

const applyPointColors = (
    created: SatellitePoints,
    colorMode: SatelliteColorMode,
    satellites: Satellite[],
): void => {
    writeSatellitePointColors(created.colors, colorMode, satellites, created.positions);
    created.instanceColors.needsUpdate = true;
};

export const useSatellites = (
    sceneRef: React.MutableRefObject<THREE.Scene | null>,
    satellites: Satellite[],
    colorMode: SatelliteColorMode = DEFAULT_SATELLITE_COLOR_MODE,
    isSceneReady: boolean = false,
) => {
    const satelliteMeshRef = useRef<THREE.Points | null>(null);
    const satelliteSceneRef = useRef<SatellitePoints | null>(null);
    const satellitePositionsRef = useRef<Float32Array | null>(null);
    const satelliteDataRef = useRef<SatelliteEntry[]>([]);

    const workerRef = useRef<Worker | null>(null);
    const currentPositionsRef = useRef<Float32Array | null>(null);
    const nextPositionsRef = useRef<Float32Array | null>(null);

    const lastUpdateTimestampRef = useRef<number>(0);
    const nextTargetTimeRef = useRef<number>(0);
    const positionQueueRef = useRef<Float32Array[]>([]);
    const lastAlphaRef = useRef<number>(-1);
    const workerIdleRef = useRef(true);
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

    const requestNextUpdateIfIdle = useCallback(() => {
        if (!workerIdleRef.current || !workerRef.current || !queueHasRoom()) return;
        workerIdleRef.current = false;
        workerRef.current.postMessage({
            type: 'UPDATE',
            payload: { date: nextTargetTimeRef.current }
        });
        nextTargetTimeRef.current += CONFIG.SATELLITE.UPDATE_INTERVAL_MS;
    }, [queueHasRoom]);

    const shiftQueuedPositions = useCallback((): Float32Array | undefined => {
        if (positionQueueRef.current.length === 0) return undefined;
        const buffer = positionQueueRef.current.shift();
        requestNextUpdateIfIdle();
        return buffer;
    }, [requestNextUpdateIfIdle]);

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current) return;

        if (satelliteSceneRef.current) {
            disposeSatellites(sceneRef.current, satelliteSceneRef.current);
            satelliteSceneRef.current = null;
            satelliteMeshRef.current = null;
        }

        if (workerRef.current) workerRef.current.terminate();
        workerRef.current = null;

        currentPositionsRef.current = null;
        nextPositionsRef.current = null;
        positionQueueRef.current = [];
        lastUpdateTimestampRef.current = 0;
        nextTargetTimeRef.current = 0;
        lastAlphaRef.current = -1;
        satellitePositionsRef.current = null;
        satelliteDataRef.current = [];
        workerIdleRef.current = true;

        if (satellites.length === 0) {
            return;
        }

        workerRef.current = new SatelliteWorker();

        workerRef.current.onmessage = (e) => {
            const { type, positions } = e.data;

            if (type === 'INIT_DONE') {
                nextTargetTimeRef.current = Date.now();
                workerIdleRef.current = true;
                requestNextUpdateIfIdle();
            } else if (type === 'UPDATE_DONE') {
                positionQueueRef.current.push(positions);
                workerIdleRef.current = true;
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
    }, [satellites, sceneRef, requestNextUpdateIfIdle, isSceneReady]);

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

        const now = Date.now();

        if (!currentPositionsRef.current) {
            const buffer = shiftQueuedPositions();
            if (!buffer) return;
            currentPositionsRef.current = buffer;
        }

        if (!nextPositionsRef.current) {
            const buffer = shiftQueuedPositions();
            if (!buffer) return;
            nextPositionsRef.current = buffer;
            lastUpdateTimestampRef.current = now;
        }

        const startTime = lastUpdateTimestampRef.current;
        const duration = CONFIG.SATELLITE.UPDATE_INTERVAL_MS;
        const elapsed = now - startTime;
        let alpha = elapsed / duration;

        if (alpha >= 1) {
            currentPositionsRef.current = nextPositionsRef.current;

            const buffer = shiftQueuedPositions();
            if (buffer) {
                nextPositionsRef.current = buffer;
                lastUpdateTimestampRef.current = startTime + duration;
                alpha = (now - lastUpdateTimestampRef.current) / duration;
            } else {
                nextPositionsRef.current = null;
                alpha = 1;
            }
        }

        if (alpha === lastAlphaRef.current && alpha >= 1 && nextPositionsRef.current === null) {
            return;
        }
        lastAlphaRef.current = alpha;

        const count = writeBuffer.length / SATELLITE_POSITION_COMPONENTS;
        const curr = currentPositionsRef.current;
        const next = nextPositionsRef.current || curr;

        for (let i = 0; i < count; i++) {
            const idx = i * SATELLITE_POSITION_COMPONENTS;
            writeBuffer[idx] = curr[idx] + (next[idx] - curr[idx]) * alpha;
            writeBuffer[idx + 1] = curr[idx + 1] + (next[idx + 1] - curr[idx + 1]) * alpha;
            writeBuffer[idx + 2] = curr[idx + 2] + (next[idx + 2] - curr[idx + 2]) * alpha;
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
    }, [shiftQueuedPositions]);

    getInterpolatedScenePositionRef.current = (noradId: number) => {
        if (!currentPositionsRef.current) return null;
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
