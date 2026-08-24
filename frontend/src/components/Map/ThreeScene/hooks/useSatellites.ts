import { useEffect, useRef } from 'react';
import * as THREE from 'three';
// @ts-ignore
import SatelliteWorker from '../../../../workers/satellite.worker?worker';
import { createSatellites, type SatelliteEntry } from '../Satellites';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';

const MAX_QUEUED_POSITION_BUFFERS = 2;
const POSITION_COMPONENTS = 3;

export const useSatellites = (
    sceneRef: React.MutableRefObject<THREE.Scene | null>,
    satellites: Satellite[]
) => {
    const satelliteMeshRef = useRef<THREE.Points | null>(null);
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
    const getInterpolatedScenePositionRef = useRef<(noradId: number) => { x: number; y: number; z: number } | null>(
        () => null,
    );

    const queueHasRoom = () =>
        positionQueueRef.current.length < MAX_QUEUED_POSITION_BUFFERS;

    const requestNextUpdateIfIdle = () => {
        if (!workerIdleRef.current || !workerRef.current || !queueHasRoom()) return;
        workerIdleRef.current = false;
        workerRef.current.postMessage({
            type: 'UPDATE',
            payload: { date: nextTargetTimeRef.current }
        });
        nextTargetTimeRef.current += CONFIG.SATELLITE.UPDATE_INTERVAL_MS;
    };

    const shiftQueuedPositions = (): Float32Array | undefined => {
        if (positionQueueRef.current.length === 0) return undefined;
        const buffer = positionQueueRef.current.shift();
        requestNextUpdateIfIdle();
        return buffer;
    };

    useEffect(() => {
        if (!sceneRef.current) return;

        if (satelliteMeshRef.current) {
            sceneRef.current.remove(satelliteMeshRef.current);
            satelliteMeshRef.current.geometry?.dispose();
            const mat = satelliteMeshRef.current.material;
            if (Array.isArray(mat)) mat.forEach(m => m.dispose());
            else (mat as THREE.Material).dispose();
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

        const { points, positions, satelliteData } = createSatellites(satellites);
        sceneRef.current.add(points);
        satelliteMeshRef.current = points;
        satellitePositionsRef.current = positions;
        satelliteDataRef.current = satelliteData;

        workerRef.current.postMessage({ type: 'INIT', payload: satellites });

        return () => {
            if (workerRef.current) workerRef.current.terminate();
        };
    }, [satellites, sceneRef]);

    const updateSatellites = () => {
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

        const count = writeBuffer.length / 3;
        const curr = currentPositionsRef.current;
        const next = nextPositionsRef.current || curr;

        for (let i = 0; i < count; i++) {
            const idx = i * 3;
            writeBuffer[idx] = curr[idx] + (next[idx] - curr[idx]) * alpha;
            writeBuffer[idx + 1] = curr[idx + 1] + (next[idx + 1] - curr[idx + 1]) * alpha;
            writeBuffer[idx + 2] = curr[idx + 2] + (next[idx + 2] - curr[idx + 2]) * alpha;
        }

        const positionAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
        positionAttr.needsUpdate = true;
    };

    getInterpolatedScenePositionRef.current = (noradId: number) => {
        if (!currentPositionsRef.current) return null;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (!positions || data.length === 0) return null;

        const index = data.findIndex((entry) => entry.noradId === noradId);
        if (index < 0) return null;

        const idx = index * POSITION_COMPONENTS;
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
