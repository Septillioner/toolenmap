import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    applyCameraOrbitLook,
    applyCameraOrbitPivot,
    applyDefaultCameraUp,
    applyPovCamera,
    applySceneCameraFov,
    bindPovLookPointer,
    createPovLookAngles,
    PovHostKind,
    povLookAnglesToWorldTarget,
    resetPovLookAngles,
    setPovLookFromAzimuthElevation,
    type PovAzimuthElevation,
} from '../Controls';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { earthPickGroupLatLngToWorld } from '../earth/createEarth';
import { CONFIG } from '../../../../config';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import { usePovGyro } from './usePovGyro';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    controlsRef: React.MutableRefObject<any | null>;
    setSkyInteriorViewRef: React.MutableRefObject<((enabled: boolean) => void) | null>;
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
    { sceneRef, cameraRef, controlsRef, setSkyInteriorViewRef }: SceneContext,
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
    const skyInteriorViewRef = useRef(false);
    const [isSkyInteriorView, setIsSkyInteriorView] = useState(false);
    const povLookLockedRef = useRef(false);
    const [isPovLookLocked, setIsPovLookLocked] = useState(false);
    const isLookDraggingRef = useRef(false);
    const {
        isGyroEnabled,
        canEnableGyro,
        gyroButtonTitle,
        toggleGyro,
        applyGyroLook,
    } = usePovGyro(
        povLookRef,
        isSkyInteriorView,
        povLookLockedRef,
        isLookDraggingRef,
    );
    const povLockSatWorldScratch = useRef(new THREE.Vector3());
    const povLockAimScratch = useRef<PovAzimuthElevation>({
        azimuthRad: 0,
        elevationRad: 0,
    });

    const clearPovLookLock = useCallback(() => {
        if (!povLookLockedRef.current) {
            return;
        }
        povLookLockedRef.current = false;
        setIsPovLookLocked(false);
    }, []);

    const setPovLookLocked = useCallback((locked: boolean) => {
        if (locked) {
            if (!skyInteriorViewRef.current || selectedNoradIdRef.current === null) {
                return;
            }
        }
        if (povLookLockedRef.current === locked) {
            return;
        }
        povLookLockedRef.current = locked;
        setIsPovLookLocked(locked);
    }, []);

    const unlockPovLookOnDrag = useCallback(() => {
        clearPovLookLock();
    }, [clearPovLookLock]);

    const syncSkyInteriorView = useCallback((enabled: boolean) => {
        if (skyInteriorViewRef.current === enabled) {
            return;
        }
        skyInteriorViewRef.current = enabled;
        setSkyInteriorViewRef.current?.(enabled);
        setIsSkyInteriorView(enabled);
        if (!enabled) {
            clearPovLookLock();
        }
    }, [setSkyInteriorViewRef, clearPovLookLock]);

    const releasePovLook = useCallback(() => {
        if (unbindPovLookRef.current) {
            unbindPovLookRef.current();
            unbindPovLookRef.current = null;
        }
        resetPovLookAngles(povLookRef.current, PovHostKind.Satellite);
        povHostKeyRef.current = null;
        isLookDraggingRef.current = false;
        syncSkyInteriorView(false);
        const camera = cameraRef.current;
        if (camera) {
            applySceneCameraFov(camera);
        }
    }, [cameraRef, syncSkyInteriorView]);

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

    // After Home, stand on the observer even if a sat is selected. Otherwise
    // selected sat, then observer. Sky look vs nadir follows the host kind.
    const resolvePovHost = useCallback((): string | null => {
        const scene = sceneRef.current;
        const host = povHostScratch.current;

        const placeObserver = (): boolean => {
            const observerHost = observerRef.current;
            if (!scene || !observerHost) {
                return false;
            }
            return earthPickGroupLatLngToWorld(
                scene,
                observerHost.lat,
                observerHost.lng,
                host,
            );
        };

        if (preferObserverAimRef.current && placeObserver()) {
            return POV_HOST_KEY_OBSERVER;
        }

        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        const noradId = selectedNoradIdRef.current;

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

        if (placeObserver()) {
            return POV_HOST_KEY_OBSERVER;
        }

        return null;
    }, [sceneRef, satellitePositionsRef, satelliteDataRef]);

    const applyLockedObserverPovLook = useCallback(() => {
        if (!povLookLockedRef.current) {
            return;
        }
        if (povLookRef.current.kind !== PovHostKind.Observer) {
            clearPovLookLock();
            return;
        }
        const scene = sceneRef.current;
        const noradId = selectedNoradIdRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (!scene || noradId === null || !positions || data.length === 0) {
            clearPovLookLock();
            return;
        }
        let index = povSatIndexRef.current;
        if (index < 0 || data[index]?.noradId !== noradId) {
            index = data.findIndex((entry) => entry.noradId === noradId);
            povSatIndexRef.current = index;
        }
        if (index < 0) {
            clearPovLookLock();
            return;
        }
        const satWorld = readSatelliteWorldPosition(
            scene,
            positions,
            index,
            povLockSatWorldScratch.current,
        );
        if (!Number.isFinite(satWorld.x) || !Number.isFinite(satWorld.y) || !Number.isFinite(satWorld.z)) {
            clearPovLookLock();
            return;
        }
        // Aim from the actual camera eye (lifted by POV_OBSERVER_EYE_CLEARANCE),
        // not from ground-observer topocentric Az/El — that parallax is what put
        // the reticle beside the satellite. HUD Az/El still reports the
        // ground-observer values.
        const aim = povLookAnglesToWorldTarget(
            povHostScratch.current,
            PovHostKind.Observer,
            satWorld,
            povLockAimScratch.current,
        );
        if (!aim) {
            clearPovLookLock();
            return;
        }
        setPovLookFromAzimuthElevation(povLookRef.current, aim.azimuthRad, aim.elevationRad);
    }, [clearPovLookLock, satelliteDataRef, satellitePositionsRef, sceneRef]);

    const applyOrbitPivot = useCallback(() => {
        const now = performance.now();
        const controls = controlsRef.current;
        const flying = now < focusFlightUntilMsRef.current;
        const isPov = modeRef.current === CameraOrbitMode.Pov;

        if (isPov) {
            skipThisFrameRef.current = Boolean(flying || !controls);
            if (skipThisFrameRef.current) {
                const hostKey = resolvePovHost();
                if (hostKey) {
                    syncSkyInteriorView(hostKey === POV_HOST_KEY_OBSERVER);
                }
                return;
            }
            const hostKey = resolvePovHost();
            if (!hostKey) {
                skipThisFrameRef.current = true;
                releasePovLook();
                controls.enabled = true;
                return;
            }
            if (povHostKeyRef.current !== hostKey) {
                povHostKeyRef.current = hostKey;
                resetPovLookAngles(
                    povLookRef.current,
                    hostKey === POV_HOST_KEY_OBSERVER
                        ? PovHostKind.Observer
                        : PovHostKind.Satellite,
                );
                clearPovLookLock();
            }
            syncSkyInteriorView(hostKey === POV_HOST_KEY_OBSERVER);
            if (!unbindPovLookRef.current) {
                unbindPovLookRef.current = bindPovLookPointer(
                    controls.domElement,
                    povLookRef.current,
                    {
                        onLookPointerDown: () => {
                            isLookDraggingRef.current = true;
                        },
                        onLookDragStart: unlockPovLookOnDrag,
                        onLookPointerUp: () => {
                            isLookDraggingRef.current = false;
                        },
                    },
                );
            }
            controls.enabled = false;
            return;
        }

        if (unbindPovLookRef.current || povHostKeyRef.current !== null) {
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
    }, [
        controlsRef,
        focusFlightUntilMsRef,
        releasePovLook,
        resolveOrbitAim,
        resolvePovHost,
        syncSkyInteriorView,
        clearPovLookLock,
        unlockPovLookOnDrag,
    ]);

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
            applyLockedObserverPovLook();
            applyGyroLook();
            applyPovCamera(camera, controls, povHostScratch.current, povLookRef.current);
            return;
        }
        applyDefaultCameraUp(camera);
        applySceneCameraFov(camera);
        applyCameraOrbitLook(camera, modeRef.current);
    }, [applyGyroLook, applyLockedObserverPovLook, cameraRef, controlsRef]);

    useEffect(() => {
        if (selectedNoradId === null) {
            clearPovLookLock();
        }
    }, [selectedNoradId, clearPovLookLock]);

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
        skyInteriorViewRef,
        povLookRef,
        isSkyInteriorView,
        isPovLookLocked,
        setPovLookLocked,
        isGyroEnabled,
        canEnableGyro,
        gyroButtonTitle,
        toggleGyro,
    };
};
