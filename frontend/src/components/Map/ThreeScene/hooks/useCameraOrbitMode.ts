import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
    applyCameraOrbitLook,
    applyCameraOrbitPivot,
    applyDefaultCameraUp,
    applyPovCamera,
    bindPovLookPointer,
    createPovLookAngles,
    resetPovLookAngles,
} from '../Controls';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { earthPickGroupLatLngToWorld } from '../earth/createEarth';
import { CONFIG } from '../../../../config';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    controlsRef: React.MutableRefObject<any | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

interface ObserverAim {
    lat: number;
    lng: number;
}

const ORBIT_AIM = {
    Satellite: 'satellite',
    Observer: 'observer',
    Earth: 'earth',
} as const;

type OrbitAimKind = (typeof ORBIT_AIM)[keyof typeof ORBIT_AIM];

const POV_HOST_KEY_OBSERVER = 'observer';

const satellitePovHostKey = (noradId: number): string => `sat:${noradId}`;

interface OrbitControlsLimits {
    enablePan: boolean;
    minDistance: number;
    target: THREE.Vector3;
}

const applyOrbitLimits = (
    controls: OrbitControlsLimits,
    mode: CameraOrbitModeId,
    aimKind: OrbitAimKind,
): void => {
    const isSatPivot = mode === CameraOrbitMode.Target && aimKind === ORBIT_AIM.Satellite;
    controls.minDistance = isSatPivot
        ? CONFIG.CONTROLS.TARGET_PIVOT_MIN_DISTANCE
        : CONFIG.CONTROLS.MIN_DISTANCE;
    controls.enablePan = mode === CameraOrbitMode.Target && aimKind === ORBIT_AIM.Earth;
};

export const useCameraOrbitMode = (
    { sceneRef, cameraRef, controlsRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    observer: ObserverAim | null,
    mode: CameraOrbitModeId,
    isFollowing: boolean,
    focusFlightUntilMsRef: React.MutableRefObject<number>,
    selectedNoradId: number | null,
) => {
    const modeRef = useRef(mode);
    modeRef.current = mode;

    const isFollowingRef = useRef(isFollowing);
    isFollowingRef.current = isFollowing;

    const observerRef = useRef(observer);
    observerRef.current = observer;

    const selectedNoradIdRef = useRef(selectedNoradId);
    selectedNoradIdRef.current = selectedNoradId;

    const focusedNoradIdRef = useRef<number | null>(null);
    const satIndexRef = useRef(-1);
    const povSatIndexRef = useRef(-1);
    const aimWorldScratch = useRef(new THREE.Vector3());
    const povHostScratch = useRef(new THREE.Vector3());
    const povLookRef = useRef(createPovLookAngles());
    const povHostKeyRef = useRef<string | null>(null);
    const unbindPovLookRef = useRef<(() => void) | null>(null);
    const skipThisFrameRef = useRef(false);
    const preferObserverAimRef = useRef(false);

    const releasePovLook = useCallback(() => {
        if (unbindPovLookRef.current) {
            unbindPovLookRef.current();
            unbindPovLookRef.current = null;
        }
        resetPovLookAngles(povLookRef.current);
        povHostKeyRef.current = null;
    }, []);

    useEffect(() => () => {
        releasePovLook();
    }, [releasePovLook]);

    const markHomeAsOrbitTarget = useCallback(() => {
        preferObserverAimRef.current = true;
        focusedNoradIdRef.current = null;
        satIndexRef.current = -1;
    }, []);

    const markEarthAsOrbitTarget = useCallback(() => {
        preferObserverAimRef.current = false;
        focusedNoradIdRef.current = null;
        satIndexRef.current = -1;
    }, []);

    const markSatelliteAsOrbitTarget = useCallback((noradId: number) => {
        preferObserverAimRef.current = false;
        focusedNoradIdRef.current = noradId;
        satIndexRef.current = -1;
    }, []);

    const resolveOrbitAim = useCallback((): OrbitAimKind => {
        const scene = sceneRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        const noradId = focusedNoradIdRef.current;
        const aim = aimWorldScratch.current;

        // Aim follows the last focus action (sat-card Focus / Follow), not selection.
        if (scene && positions && data.length > 0 && noradId !== null) {
            let index = satIndexRef.current;
            if (index < 0 || data[index]?.noradId !== noradId) {
                index = data.findIndex((entry) => entry.noradId === noradId);
                satIndexRef.current = index;
            }
            if (index >= 0) {
                readSatelliteWorldPosition(scene, positions, index, aim);
                if (Number.isFinite(aim.x) && Number.isFinite(aim.y) && Number.isFinite(aim.z)) {
                    return ORBIT_AIM.Satellite;
                }
            }
        }

        const observerAim = observerRef.current;
        if (preferObserverAimRef.current && scene && observerAim) {
            const placed = earthPickGroupLatLngToWorld(
                scene,
                observerAim.lat,
                observerAim.lng,
                aim,
            );
            if (placed) {
                return ORBIT_AIM.Observer;
            }
        }

        return ORBIT_AIM.Earth;
    }, [sceneRef, satellitePositionsRef, satelliteDataRef]);

    // POV host is the selected sat (not orbit-aim), else the Home/radar observer.
    const resolvePovHost = useCallback((): string | null => {
        const scene = sceneRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        const noradId = selectedNoradIdRef.current;
        const host = povHostScratch.current;

        if (scene && positions && data.length > 0 && noradId !== null) {
            let index = povSatIndexRef.current;
            if (index < 0 || data[index]?.noradId !== noradId) {
                index = data.findIndex((entry) => entry.noradId === noradId);
                povSatIndexRef.current = index;
            }
            if (index >= 0) {
                readSatelliteWorldPosition(scene, positions, index, host);
                if (Number.isFinite(host.x) && Number.isFinite(host.y) && Number.isFinite(host.z)) {
                    return satellitePovHostKey(noradId);
                }
            }
        }

        const observerHost = observerRef.current;
        if (scene && observerHost) {
            const placed = earthPickGroupLatLngToWorld(
                scene,
                observerHost.lat,
                observerHost.lng,
                host,
            );
            if (placed) {
                return POV_HOST_KEY_OBSERVER;
            }
        }

        return null;
    }, [sceneRef, satellitePositionsRef, satelliteDataRef]);

    const applyOrbitPivot = useCallback(() => {
        const now = performance.now();
        const controls = controlsRef.current;
        const flying = now < focusFlightUntilMsRef.current;
        const isPov = modeRef.current === CameraOrbitMode.Pov;

        if (isPov) {
            skipThisFrameRef.current = Boolean(flying || !controls);
            if (skipThisFrameRef.current) {
                return;
            }
            const hostKey = resolvePovHost();
            if (!hostKey) {
                skipThisFrameRef.current = true;
                if (unbindPovLookRef.current) {
                    releasePovLook();
                }
                controls.enabled = true;
                return;
            }
            if (povHostKeyRef.current !== hostKey) {
                povHostKeyRef.current = hostKey;
                resetPovLookAngles(povLookRef.current);
            }
            if (!unbindPovLookRef.current) {
                unbindPovLookRef.current = bindPovLookPointer(
                    controls.domElement,
                    povLookRef.current,
                );
            }
            controls.enabled = false;
            return;
        }

        if (unbindPovLookRef.current) {
            releasePovLook();
        }
        if (controls) {
            controls.enabled = true;
        }

        skipThisFrameRef.current = Boolean(
            isFollowingRef.current || flying || !controls,
        );
        if (skipThisFrameRef.current) {
            return;
        }

        const aimKind = resolveOrbitAim();
        const aimWorld = aimKind === ORBIT_AIM.Earth ? null : aimWorldScratch.current;
        applyCameraOrbitPivot(controls, modeRef.current, aimWorld);
        applyOrbitLimits(controls, modeRef.current, aimKind);
    }, [controlsRef, focusFlightUntilMsRef, releasePovLook, resolveOrbitAim, resolvePovHost]);

    const applyOrbitLook = useCallback(() => {
        if (skipThisFrameRef.current) {
            return;
        }
        const camera = cameraRef.current;
        if (!camera) {
            return;
        }
        const controls = controlsRef.current;
        if (modeRef.current === CameraOrbitMode.Pov) {
            if (!controls) {
                return;
            }
            applyPovCamera(camera, controls, povHostScratch.current, povLookRef.current);
            return;
        }
        applyDefaultCameraUp(camera);
        applyCameraOrbitLook(camera, modeRef.current);
    }, [cameraRef, controlsRef]);

    const copyOrbitAimWorld = useCallback((into: THREE.Vector3): boolean => {
        const aimKind = resolveOrbitAim();
        if (aimKind === ORBIT_AIM.Earth) {
            return false;
        }
        into.copy(aimWorldScratch.current);
        return true;
    }, [resolveOrbitAim]);

    return {
        applyOrbitPivot,
        applyOrbitLook,
        copyOrbitAimWorld,
        markHomeAsOrbitTarget,
        markEarthAsOrbitTarget,
        markSatelliteAsOrbitTarget,
    };
};
