import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createOrbit, disposeSelectedOrbit, readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { CONFIG } from '../../../../config';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup, earthPickGroupLatLngToWorld } from '../earth/createEarth';
import { globeRadialCameraPosition, applyDefaultCameraUp } from '../Controls';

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
const FALLBACK_FOCUS_DIRECTION = { x: 0, y: 0, z: 1 };
const { INITIAL_CAMERA_TARGET } = CONFIG.SCENE;

const easeInOutCubic = (progress: number): number => (
    progress < EASE_MIDPOINT
        ? 2 * progress * progress
        : 1 - ((-2 * progress + 2) ** 2) / 2
);

const copyEarthOrbitOrigin = (into: THREE.Vector3): THREE.Vector3 =>
    into.set(INITIAL_CAMERA_TARGET.x, INITIAL_CAMERA_TARGET.y, INITIAL_CAMERA_TARGET.z);

const radialFromWorldPoint = (targetPos: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => {
    into.copy(targetPos);
    if (into.lengthSq() === 0) {
        return into.set(
            FALLBACK_FOCUS_DIRECTION.x,
            FALLBACK_FOCUS_DIRECTION.y,
            FALLBACK_FOCUS_DIRECTION.z,
        );
    }
    return into.normalize();
};

const flyCameraToWorldPoint = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitFocusControls,
    targetPos: THREE.Vector3,
    distance: number,
    durationMs: number,
    orbitMode: CameraOrbitModeId,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
    cameraFlyTokenRef: React.MutableRefObject<number>,
    cameraEndPosition?: THREE.Vector3,
): () => void => {
    const token = cameraFlyTokenRef.current + 1;
    cameraFlyTokenRef.current = token;
    const direction = radialFromWorldPoint(targetPos, new THREE.Vector3());
    const cameraTargetPos = cameraEndPosition
        ? cameraEndPosition.clone()
        : targetPos.clone().add(direction.multiplyScalar(distance));
    const endControlsTarget = orbitMode === CameraOrbitMode.Globe
        ? copyEarthOrbitOrigin(new THREE.Vector3())
        : targetPos.clone();
    const lookAtEarthInGlobeMode = orbitMode === CameraOrbitMode.Globe;
    const startCameraPos = camera.position.clone();
    const startControlsTarget = controls.target.clone();
    const startTime = Date.now();
    let cancelled = false;
    focusFlightUntilMsRef.current = performance.now() + durationMs;
    applyDefaultCameraUp(camera);
    // CameraOrbitMode skips pivot/lookAt until this timestamp so the lerp is not overwritten.

    const animateFocus = () => {
        if (cancelled || cameraFlyTokenRef.current !== token) {
            return;
        }

        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        const eased = easeInOutCubic(progress);

        camera.position.lerpVectors(startCameraPos, cameraTargetPos, eased);
        controls.target.lerpVectors(startControlsTarget, endControlsTarget, eased);
        controls.update();
        if (lookAtEarthInGlobeMode) {
            camera.lookAt(endControlsTarget);
        }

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
    isSelectedOrbitVisible: boolean,
    focusRequestId: number,
    cameraOrbitMode: CameraOrbitModeId,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
    homeFocusRequest: HomeFocusRequest | null,
    globeEnterRequestId: number,
    targetEnterRequestId: number,
    copyOrbitAimWorld: (into: THREE.Vector3) => boolean,
    sceneTimeMsRef: React.MutableRefObject<number>,
    clockEpoch: number,
    displayTime: Date,
) => {
    const orbitLineRef = useRef<THREE.Line | null>(null);
    const lastOrbitSceneMsRef = useRef(0);
    const prevFocusRequestIdRef = useRef(focusRequestId);
    const prevGlobeEnterRequestIdRef = useRef(globeEnterRequestId);
    const prevTargetEnterRequestIdRef = useRef(targetEnterRequestId);
    const cameraFlyTokenRef = useRef(0);
    const cameraOrbitModeRef = useRef(cameraOrbitMode);
    cameraOrbitModeRef.current = cameraOrbitMode;
    const copyOrbitAimWorldRef = useRef(copyOrbitAimWorld);
    copyOrbitAimWorldRef.current = copyOrbitAimWorld;
    const globeEnterAimScratch = useRef(new THREE.Vector3());

    const cancelCameraFly = useCallback(() => {
        cameraFlyTokenRef.current += 1;
        focusFlightUntilMsRef.current = 0;
    }, [focusFlightUntilMsRef]);

    useEffect(() => {
        if (!sceneRef.current) return;

        const disposeOrbit = () => {
            disposeSelectedOrbit(sceneRef.current, orbitLineRef.current);
            orbitLineRef.current = null;
        };

        disposeOrbit();

        if (selectedSatellite && isSelectedOrbitVisible) {
            const orbitLine = createOrbit(selectedSatellite, new Date(sceneTimeMsRef.current));
            if (orbitLine) {
                attachToEarthPickGroup(orbitLine, sceneRef.current, sceneRef.current);
                orbitLineRef.current = orbitLine;
            }
        }
        lastOrbitSceneMsRef.current = sceneTimeMsRef.current;

        return () => {
            disposeOrbit();
        };
    }, [selectedSatellite, isSelectedOrbitVisible, sceneRef, sceneTimeMsRef, clockEpoch]);

    useEffect(() => {
        if (!selectedSatellite || !sceneRef.current || !orbitLineRef.current) {
            return;
        }
        const sceneMs = displayTime.getTime();
        if (Math.abs(sceneMs - lastOrbitSceneMsRef.current) < CONFIG.ORBIT.SELECTED_RESAMPLE_SCENE_MS) {
            return;
        }
        disposeSelectedOrbit(sceneRef.current, orbitLineRef.current);
        orbitLineRef.current = null;
        const orbitLine = createOrbit(selectedSatellite, displayTime);
        if (orbitLine) {
            attachToEarthPickGroup(orbitLine, sceneRef.current, sceneRef.current);
            orbitLineRef.current = orbitLine;
        }
        lastOrbitSceneMsRef.current = sceneMs;
    }, [displayTime, selectedSatellite, sceneRef]);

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
            cameraOrbitModeRef.current,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
        );
    }, [homeFocusRequest, sceneRef, cameraRef, controlsRef, focusFlightUntilMsRef]);

    useEffect(() => {
        const isGlobeEnter = prevGlobeEnterRequestIdRef.current !== globeEnterRequestId;
        prevGlobeEnterRequestIdRef.current = globeEnterRequestId;
        if (!isGlobeEnter || globeEnterRequestId === 0) {
            return;
        }

        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) {
            return;
        }

        const aimWorld = globeEnterAimScratch.current;
        if (!copyOrbitAimWorldRef.current(aimWorld)) {
            return;
        }

        const cameraEndPosition = globeRadialCameraPosition(
            camera.position,
            aimWorld,
            CONFIG.ANIMATION.GLOBE_ENTER_MIN_DISTANCE,
        );

        return flyCameraToWorldPoint(
            camera,
            controls,
            aimWorld,
            CONFIG.ANIMATION.FOCUS_DISTANCE,
            CONFIG.ANIMATION.FOCUS_DURATION,
            CameraOrbitMode.Globe,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
            cameraEndPosition,
        );
    }, [globeEnterRequestId, cameraRef, controlsRef, focusFlightUntilMsRef]);

    useEffect(() => {
        const isTargetEnter = prevTargetEnterRequestIdRef.current !== targetEnterRequestId;
        prevTargetEnterRequestIdRef.current = targetEnterRequestId;
        if (!isTargetEnter || targetEnterRequestId === 0) {
            return;
        }

        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) {
            return;
        }

        const aimWorld = globeEnterAimScratch.current;
        if (!copyOrbitAimWorldRef.current(aimWorld)) {
            return;
        }

        return flyCameraToWorldPoint(
            camera,
            controls,
            aimWorld,
            CONFIG.ANIMATION.FOCUS_DISTANCE,
            CONFIG.ANIMATION.FOCUS_DURATION,
            CameraOrbitMode.Target,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
        );
    }, [targetEnterRequestId, cameraRef, controlsRef, focusFlightUntilMsRef]);

    useEffect(() => {
        const isFocusRequest = prevFocusRequestIdRef.current !== focusRequestId;
        prevFocusRequestIdRef.current = focusRequestId;
        if (!isFocusRequest) {
            return;
        }

        if (!selectedSatellite || !cameraRef.current || !controlsRef.current || !sceneRef.current) {
            return;
        }

        const satIndex = satelliteDataRef.current.findIndex(
            (entry) => entry.noradId === selectedSatellite.noradId,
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

        const orbitMode = cameraOrbitModeRef.current;
        if (orbitMode === CameraOrbitMode.Pov) {
            return;
        }
        const cameraEndPosition = orbitMode === CameraOrbitMode.Globe
            ? globeRadialCameraPosition(cameraRef.current.position, targetPos)
            : undefined;

        return flyCameraToWorldPoint(
            cameraRef.current,
            controlsRef.current,
            targetPos,
            CONFIG.ANIMATION.FOCUS_DISTANCE,
            CONFIG.ANIMATION.FOCUS_DURATION,
            orbitMode,
            focusFlightUntilMsRef,
            cameraFlyTokenRef,
            cameraEndPosition,
        );
    }, [
        selectedSatellite,
        focusRequestId,
        cameraRef,
        controlsRef,
        satelliteMeshRef,
        satellitePositionsRef,
        satelliteDataRef,
        focusFlightUntilMsRef,
        sceneRef,
    ]);

    return { cancelCameraFly };
};
