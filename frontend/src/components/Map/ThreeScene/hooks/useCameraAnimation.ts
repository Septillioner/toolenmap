import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createOrbit, disposeSelectedOrbit, readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup, earthPickGroupLatLngToWorld } from '../earth/createEarth';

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

export interface HomeFocusRequest {
    id: number;
    lat: number;
    lng: number;
}

interface OrbitFocusControls {
    target: THREE.Vector3;
    update: () => void;
}

const EASE_MIDPOINT = 0.5;

const easeInOutCubic = (progress: number): number => (
    progress < EASE_MIDPOINT
        ? 2 * progress * progress
        : 1 - ((-2 * progress + 2) ** 2) / 2
);

const flyCameraToWorldPoint = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitFocusControls,
    targetPos: THREE.Vector3,
    distance: number,
    durationMs: number,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
    cameraFlyTokenRef: React.MutableRefObject<number>,
): () => void => {
    const token = cameraFlyTokenRef.current + 1;
    cameraFlyTokenRef.current = token;
    const direction = targetPos.clone().normalize();
    const cameraTargetPos = targetPos.clone().add(direction.multiplyScalar(distance));
    const lookTarget = targetPos.clone();
    const startCameraPos = camera.position.clone();
    const startControlsTarget = controls.target.clone();
    const startTime = Date.now();
    let cancelled = false;
    focusFlightUntilMsRef.current = performance.now() + durationMs;

    const animateFocus = () => {
        if (cancelled || cameraFlyTokenRef.current !== token) {
            return;
        }

        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        const eased = easeInOutCubic(progress);

        camera.position.lerpVectors(startCameraPos, cameraTargetPos, eased);
        controls.target.lerpVectors(startControlsTarget, lookTarget, eased);
        controls.update();

        if (progress < 1) {
            requestAnimationFrame(animateFocus);
        } else if (cameraFlyTokenRef.current === token) {
            focusFlightUntilMsRef.current = 0;
        }
    };
    animateFocus();

    return () => {
        cancelled = true;
        if (cameraFlyTokenRef.current === token) {
            focusFlightUntilMsRef.current = 0;
        }
    };
};

export const useCameraAnimation = (
    { sceneRef, cameraRef, controlsRef }: SceneContext,
    { satelliteMeshRef, satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    isSelectedInVisibleSet: boolean,
    focusRequestId: number,
    isFollowing: boolean,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
    homeFocusRequest: HomeFocusRequest | null,
) => {
    const orbitLineRef = useRef<THREE.Line | null>(null);
    const prevFocusRequestIdRef = useRef(focusRequestId);
    const prevSelectedNoradIdRef = useRef<number | null>(null);
    const prevIsSelectedInVisibleSetRef = useRef(isSelectedInVisibleSet);
    const cameraFlyTokenRef = useRef(0);
    const isFollowingRef = useRef(isFollowing);
    isFollowingRef.current = isFollowing;

    useEffect(() => {
        if (!sceneRef.current) return;

        const disposeOrbit = () => {
            disposeSelectedOrbit(sceneRef.current, orbitLineRef.current);
            orbitLineRef.current = null;
        };

        disposeOrbit();

        if (selectedSatellite) {
            // Search can select a satellite that is not in the visible Points cloud.
            const orbitLine = createOrbit(selectedSatellite);
            if (orbitLine) {
                attachToEarthPickGroup(orbitLine, sceneRef.current, sceneRef.current);
                orbitLineRef.current = orbitLine;
            }
        }

        return () => {
            disposeOrbit();
        };
    }, [selectedSatellite, sceneRef]);

    useEffect(() => {
        if (!homeFocusRequest) {
            return;
        }

        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!scene || !camera || !controls) {
            return;
        }

        const targetPos = new THREE.Vector3();
        const placed = earthPickGroupLatLngToWorld(
            scene,
            homeFocusRequest.lat,
            homeFocusRequest.lng,
            targetPos,
        );
        if (!placed) {
            return;
        }

        return flyCameraToWorldPoint(
            camera,
            controls,
            targetPos,
            CONFIG.ANIMATION.HOME_FOCUS_DISTANCE,
            CONFIG.ANIMATION.HOME_FOCUS_DURATION,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
        );
    }, [homeFocusRequest, sceneRef, cameraRef, controlsRef, focusFlightUntilMsRef]);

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

        if (!selectedSatellite || !cameraRef.current || !controlsRef.current || !sceneRef.current) return;

        const satIndex = satelliteDataRef.current.findIndex(
            s => s.noradId === selectedSatellite.noradId
        );

        if (satIndex === -1 || !satelliteMeshRef.current || !satellitePositionsRef.current) {
            return;
        }

        const targetPos = readSatelliteWorldPosition(
            sceneRef.current,
            satellitePositionsRef.current,
            satIndex,
            new THREE.Vector3(),
        );

        return flyCameraToWorldPoint(
            cameraRef.current,
            controlsRef.current,
            targetPos,
            CONFIG.ANIMATION.FOCUS_DISTANCE,
            CONFIG.ANIMATION.FOCUS_DURATION,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
        );
        // isSelectedInVisibleSet re-runs the fly when the sat later appears in the visible group set.
        // focusRequestId re-flies when the same noradId is already selected.
    }, [
        selectedSatellite,
        isSelectedInVisibleSet,
        focusRequestId,
        cameraRef,
        controlsRef,
        satelliteMeshRef,
        satellitePositionsRef,
        satelliteDataRef,
        focusFlightUntilMsRef,
        sceneRef,
    ]);
};
