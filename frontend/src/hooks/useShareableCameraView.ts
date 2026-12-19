import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { CameraOrbitMode as CameraOrbitModeId } from '../types/camera';
import {
    parseShareableView,
    shareableViewPath,
    VIEW_CAMERA_SETTLE_MS,
    type ShareableCameraPose,
} from '../utils/viewUrl';
import {
    applyShareableCameraView,
    captureShareableCameraPose,
    captureWorldCameraKey,
    isOpeningCameraWorldPose,
} from '../components/Map/ThreeScene/shareableCamera';
import { applyOpeningCameraFraming } from '../components/Map/ThreeScene/Controls';

interface SceneContext {
    sceneRef: MutableRefObject<any>;
    cameraRef: MutableRefObject<any>;
    controlsRef: MutableRefObject<any>;
}

const writeCameraPoseToUrl = (cameraPose: ShareableCameraPose | null): void => {
    const nextState = {
        ...parseShareableView(window.location.search),
        cameraPose,
    };
    const nextUrl = shareableViewPath(nextState);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) {
        return;
    }
    window.history.replaceState(null, '', nextUrl);
};

export const useShareableCameraView = (
    { sceneRef, cameraRef, controlsRef }: SceneContext,
    isSceneReady: boolean,
    cameraOrbitMode: CameraOrbitModeId,
    inboundPose: ShareableCameraPose | null,
    inboundOrbitMode: CameraOrbitModeId,
    inboundGeneration: number,
): void => {
    const orbitModeRef = useRef(cameraOrbitMode);
    orbitModeRef.current = cameraOrbitMode;
    const inboundPoseRef = useRef(inboundPose);
    inboundPoseRef.current = inboundPose;
    const inboundOrbitModeRef = useRef(inboundOrbitMode);
    inboundOrbitModeRef.current = inboundOrbitMode;
    const lastWorldKeyRef = useRef<string | null>(null);
    const applyingInboundRef = useRef(false);

    useEffect(() => {
        if (!isSceneReady) {
            return;
        }
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) {
            return;
        }
        lastWorldKeyRef.current = captureWorldCameraKey(camera, controls);
    }, [isSceneReady, cameraRef, controlsRef]);

    useEffect(() => {
        if (!isSceneReady || inboundGeneration === 0) {
            return;
        }
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!scene || !camera || !controls) {
            return;
        }

        applyingInboundRef.current = true;
        const pose = inboundPoseRef.current;
        if (pose) {
            applyShareableCameraView(scene, camera, controls, pose, inboundOrbitModeRef.current);
        } else {
            applyOpeningCameraFraming(camera, controls);
        }
        lastWorldKeyRef.current = captureWorldCameraKey(camera, controls);
        applyingInboundRef.current = false;
    }, [isSceneReady, inboundGeneration, sceneRef, cameraRef, controlsRef]);

    useEffect(() => {
        if (!isSceneReady) {
            return;
        }
        const controls = controlsRef.current;
        if (!controls) {
            return;
        }

        let settleTimer: number | null = null;

        const flushPose = () => {
            if (applyingInboundRef.current) {
                return;
            }
            const scene = sceneRef.current;
            const camera = cameraRef.current;
            const liveControls = controlsRef.current;
            if (!scene || !camera || !liveControls) {
                return;
            }
            const worldKey = captureWorldCameraKey(camera, liveControls);
            if (worldKey === lastWorldKeyRef.current) {
                return;
            }
            lastWorldKeyRef.current = worldKey;
            if (isOpeningCameraWorldPose(camera, liveControls)) {
                writeCameraPoseToUrl(null);
                return;
            }
            const pose = captureShareableCameraPose(
                scene,
                camera,
                liveControls,
                orbitModeRef.current,
            );
            if (!pose) {
                return;
            }
            writeCameraPoseToUrl(pose);
        };

        const onControlsChange = () => {
            if (settleTimer != null) {
                window.clearTimeout(settleTimer);
            }
            settleTimer = window.setTimeout(() => {
                settleTimer = null;
                flushPose();
            }, VIEW_CAMERA_SETTLE_MS);
        };

        controls.addEventListener('change', onControlsChange);
        return () => {
            controls.removeEventListener('change', onControlsChange);
            if (settleTimer != null) {
                window.clearTimeout(settleTimer);
            }
        };
    }, [isSceneReady, sceneRef, cameraRef, controlsRef]);
};
