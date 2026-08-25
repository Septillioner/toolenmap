import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createOrbit, readSatellitePosition, type SatelliteEntry } from '../Satellites';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    controlsRef: React.MutableRefObject<any | null>;
}

interface SatelliteContext {
    satelliteMeshRef: React.MutableRefObject<THREE.Points | null>;
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

export const useCameraAnimation = (
    { sceneRef, cameraRef, controlsRef }: SceneContext,
    { satelliteMeshRef, satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    isSelectedInVisibleSet: boolean,
    focusRequestId: number,
    isFollowing: boolean,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
) => {
    const orbitLineRef = useRef<THREE.Line | null>(null);
    const prevFocusRequestIdRef = useRef(focusRequestId);
    const prevSelectedNoradIdRef = useRef<number | null>(null);
    const prevIsSelectedInVisibleSetRef = useRef(isSelectedInVisibleSet);
    const isFollowingRef = useRef(isFollowing);
    isFollowingRef.current = isFollowing;

    useEffect(() => {
        if (!sceneRef.current) return;

        const disposeOrbit = () => {
            if (!orbitLineRef.current || !sceneRef.current) return;
            sceneRef.current.remove(orbitLineRef.current);
            orbitLineRef.current.geometry.dispose();
            (orbitLineRef.current.material as THREE.Material).dispose();
            orbitLineRef.current = null;
        };

        disposeOrbit();

        if (selectedSatellite) {
            // Search can select a satellite that is not in the visible Points cloud.
            const orbitLine = createOrbit(selectedSatellite);
            if (orbitLine) {
                sceneRef.current.add(orbitLine);
                orbitLineRef.current = orbitLine;
            }
        }

        return () => {
            disposeOrbit();
        };
    }, [selectedSatellite, sceneRef]);

    useEffect(() => {
        const isFocusRequest = prevFocusRequestIdRef.current !== focusRequestId;
        prevFocusRequestIdRef.current = focusRequestId;

        const selectedNoradId = selectedSatellite?.noradId ?? null;
        const sameSatellite = prevSelectedNoradIdRef.current === selectedNoradId;
        const becameVisible = Boolean(
            selectedSatellite
            && sameSatellite
            && !prevIsSelectedInVisibleSetRef.current
            && isSelectedInVisibleSet,
        );
        prevSelectedNoradIdRef.current = selectedNoradId;
        prevIsSelectedInVisibleSetRef.current = isSelectedInVisibleSet;

        // Follow owns continuous tracking; skip the selection fly unless a one-shot focus was requested.
        if (isFollowingRef.current && !isFocusRequest) {
            return;
        }

        // Re-clicking the already selected sat (or hover) must not yank the camera.
        // Fly on a new selection, explicit double-click focus, or the sat appearing in view.
        if (sameSatellite && !isFocusRequest && !becameVisible) {
            return;
        }

        if (!selectedSatellite || !cameraRef.current || !controlsRef.current) return;

        const satIndex = satelliteDataRef.current.findIndex(
            s => s.noradId === selectedSatellite.noradId
        );

        if (satIndex === -1 || !satelliteMeshRef.current || !satellitePositionsRef.current) {
            return;
        }

        const targetPos = readSatellitePosition(
            satellitePositionsRef.current,
            satIndex,
            new THREE.Vector3(),
        );

        const camera = cameraRef.current;
        const controls = controlsRef.current;
        const distance = CONFIG.ANIMATION.FOCUS_DISTANCE;
        const direction = targetPos.clone().normalize();
        const cameraTargetPos = targetPos.clone().add(direction.multiplyScalar(distance));

        const startCameraPos = camera.position.clone();
        const startControlsTarget = controls.target.clone();
        const duration = CONFIG.ANIMATION.FOCUS_DURATION;
        const startTime = Date.now();
        let cancelled = false;
        focusFlightUntilMsRef.current = performance.now() + duration;

        const animateFocus = () => {
            if (cancelled) return;

            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);

            const eased = progress < 0.5
                ? 2 * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            camera.position.lerpVectors(startCameraPos, cameraTargetPos, eased);
            controls.target.lerpVectors(startControlsTarget, targetPos, eased);
            controls.update();

            if (progress < 1) {
                requestAnimationFrame(animateFocus);
            } else {
                focusFlightUntilMsRef.current = 0;
            }
        };
        animateFocus();

        return () => {
            cancelled = true;
            focusFlightUntilMsRef.current = 0;
        };
        // isSelectedInVisibleSet re-runs the fly when the sat later appears in the visible group set.
        // focusRequestId re-flies when the same noradId is already selected.
    }, [selectedSatellite, isSelectedInVisibleSet, focusRequestId, cameraRef, controlsRef, satelliteMeshRef, satellitePositionsRef, satelliteDataRef, focusFlightUntilMsRef]);
};
