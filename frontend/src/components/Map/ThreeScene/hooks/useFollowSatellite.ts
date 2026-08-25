import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    controlsRef: React.MutableRefObject<any | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

const DISTANCE_ARRIVE_EPSILON = CONFIG.FOLLOW.DISTANCE * 0.05;

const restorePanAndMinDistance = (
    controls: any,
    camera: THREE.PerspectiveCamera | null,
) => {
    controls.enablePan = true;
    if (!camera) {
        controls.minDistance = CONFIG.CONTROLS.MIN_DISTANCE;
        return;
    }
    const currentDistance = camera.position.distanceTo(controls.target);
    controls.minDistance = Math.min(CONFIG.CONTROLS.MIN_DISTANCE, currentDistance);
};

export const useFollowSatellite = (
    { sceneRef, cameraRef, controlsRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    isFollowing: boolean,
    focusRequestId: number | null | undefined,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
) => {
    const isFollowingRef = useRef(isFollowing);
    isFollowingRef.current = isFollowing;

    const selectedNoradIdRef = useRef<number | null>(null);
    selectedNoradIdRef.current = selectedSatellite?.noradId ?? null;

    const satIndexRef = useRef(-1);
    const approachDistanceRef = useRef(false);
    const isInteractingRef = useRef(false);
    const satPosScratch = useRef(new THREE.Vector3());
    const offsetScratch = useRef(new THREE.Vector3());
    const followResumeAtMsRef = useRef(0);
    const previousFocusRequestIdRef = useRef(focusRequestId);

    useEffect(() => {
        if (focusRequestId === undefined || focusRequestId === null) {
            previousFocusRequestIdRef.current = focusRequestId;
            return;
        }
        if (previousFocusRequestIdRef.current === focusRequestId) {
            return;
        }
        previousFocusRequestIdRef.current = focusRequestId;
        followResumeAtMsRef.current = performance.now() + CONFIG.ANIMATION.FOCUS_DURATION;
        approachDistanceRef.current = false;
    }, [focusRequestId]);

    useEffect(() => {
        satIndexRef.current = -1;
    }, [selectedSatellite?.noradId]);

    useEffect(() => {
        if (!selectedSatellite && isFollowingRef.current) {
            isFollowingRef.current = false;
            const controls = controlsRef.current;
            if (controls) {
                restorePanAndMinDistance(controls, cameraRef.current);
            }
        }
    }, [selectedSatellite, cameraRef, controlsRef]);

    useEffect(() => {
        const controls = controlsRef.current;
        if (!controls) return;

        if (isFollowing) {
            controls.enablePan = false;
            controls.minDistance = CONFIG.FOLLOW.DISTANCE;
            approachDistanceRef.current = true;
            return;
        }

        restorePanAndMinDistance(controls, cameraRef.current);
    }, [isFollowing, cameraRef, controlsRef]);

    useEffect(() => {
        const controls = controlsRef.current;
        if (!controls) return;

        const onStart = () => {
            isInteractingRef.current = true;
            approachDistanceRef.current = false;
        };
        const onEnd = () => {
            isInteractingRef.current = false;
        };
        controls.addEventListener('start', onStart);
        controls.addEventListener('end', onEnd);
        return () => {
            controls.removeEventListener('start', onStart);
            controls.removeEventListener('end', onEnd);
        };
    }, [controlsRef]);

    const stopFollowImmediately = useCallback(() => {
        isFollowingRef.current = false;
        approachDistanceRef.current = false;
        const controls = controlsRef.current;
        if (controls) {
            restorePanAndMinDistance(controls, cameraRef.current);
        }
    }, [cameraRef, controlsRef]);

    const updateFollow = useCallback(() => {
        if (!isFollowingRef.current) return;

        const now = performance.now();
        if (now < followResumeAtMsRef.current) return;
        if (now < focusFlightUntilMsRef.current) return;

        const noradId = selectedNoradIdRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (noradId === null || !scene || !camera || !controls || !positions || data.length === 0) {
            return;
        }

        let index = satIndexRef.current;
        if (index < 0 || data[index]?.noradId !== noradId) {
            index = data.findIndex((entry) => entry.noradId === noradId);
            satIndexRef.current = index;
        }
        if (index < 0) return;

        const satPos = readSatelliteWorldPosition(scene, positions, index, satPosScratch.current);
        if (!Number.isFinite(satPos.x) || !Number.isFinite(satPos.y) || !Number.isFinite(satPos.z)) {
            return;
        }

        const lerpFactor = CONFIG.FOLLOW.LERP_FACTOR;
        const offset = offsetScratch.current.copy(camera.position).sub(controls.target);

        controls.target.lerp(satPos, lerpFactor);

        if (approachDistanceRef.current && !isInteractingRef.current) {
            const currentLength = offset.length();
            if (currentLength > 0) {
                const nextLength = THREE.MathUtils.lerp(
                    currentLength,
                    CONFIG.FOLLOW.DISTANCE,
                    lerpFactor,
                );
                offset.setLength(nextLength);
                if (Math.abs(nextLength - CONFIG.FOLLOW.DISTANCE) <= DISTANCE_ARRIVE_EPSILON) {
                    approachDistanceRef.current = false;
                }
            }
        }

        camera.position.copy(controls.target).add(offset);
    }, [sceneRef, cameraRef, controlsRef, satellitePositionsRef, satelliteDataRef, focusFlightUntilMsRef]);

    return { updateFollow, stopFollowImmediately };
};
