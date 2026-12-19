import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
// @ts-ignore
import { WebGPURenderer } from 'three/webgpu';
import { createEarth } from '../Earth';
import { createSun } from '../Sun';
import { createMoon } from '../Moon';
import { applyOpeningCameraFraming, setupControls } from '../Controls';
import { applyShareableCameraView } from '../shareableCamera';
import { CONFIG } from '../../../../config';
import { DEFAULT_CAMERA_ORBIT_MODE, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import { DEFAULT_BORDER_MODE, DEFAULT_EARTH_LAYER, type EarthSettings } from '../../../../types/earth';
import type { ShareableCameraPose } from '../../../../utils/viewUrl';

const WEBGPU_UNSUPPORTED_MESSAGE = 'WebGPU not supported or disabled.';
const WEBGPU_FAILURE_PADDING_PX = 20;
const WEBGL2_BACKEND_INFO = 'ToolenMap: WebGPU adapter unavailable, using WebGL2.';

let preferWebGlBackend = typeof navigator === 'undefined' || !('gpu' in navigator);
let didLogWebGlBackend = false;

const showWebGpuFailure = (container: HTMLElement): void => {
    const message = document.createElement('div');
    message.style.color = 'white';
    message.style.padding = `${WEBGPU_FAILURE_PADDING_PX}px`;
    message.textContent = WEBGPU_UNSUPPORTED_MESSAGE;
    container.replaceChildren(message);
};

const applyRendererSize = (
    gpuRenderer: { setPixelRatio: (ratio: number) => void; setSize: (width: number, height: number) => void },
    camera: THREE.PerspectiveCamera,
): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    gpuRenderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.SCENE.MAX_PIXEL_RATIO));
    gpuRenderer.setSize(window.innerWidth, window.innerHeight);
};

const logWebGlBackendOnce = (): void => {
    if (didLogWebGlBackend || !import.meta.env.DEV) {
        return;
    }
    didLogWebGlBackend = true;
    console.info(WEBGL2_BACKEND_INFO);
};

export const useThreeScene = (
    initialCameraPose: ShareableCameraPose | null = null,
    initialOrbitMode: CameraOrbitModeId = DEFAULT_CAMERA_ORBIT_MODE,
) => {
    const initialCameraPoseRef = useRef(initialCameraPose);
    const initialOrbitModeRef = useRef(initialOrbitMode);
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    // Use 'any' type to accommodate WebGPURenderer until types are official
    const rendererRef = useRef<any | null>(null);
    const controlsRef = useRef<any | null>(null);
    const earthUpdateRef = useRef<((date: Date) => void) | null>(null);
    const setEarthSettingsRef = useRef<((settings: EarthSettings) => void) | null>(null);
    const setSkyInteriorViewRef = useRef<((enabled: boolean) => void) | null>(null);
    const [isSceneReady, setIsSceneReady] = useState(false);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let cancelled = false;
        let renderer: any = null;
        let rendererInitialized = false;
        let controls: ReturnType<typeof setupControls> | null = null;
        let earth: ReturnType<typeof createEarth> | null = null;
        let sun: ReturnType<typeof createSun> | null = null;
        let moon: ReturnType<typeof createMoon> | null = null;
        let updateUniverse: ((date: Date) => void) | null = null;
        let setEarthSettings: ((settings: EarthSettings) => void) | null = null;
        let setSkyInteriorView: ((enabled: boolean) => void) | null = null;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(CONFIG.SCENE.BACKGROUND_COLOR);
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(
            CONFIG.SCENE.FOV,
            window.innerWidth / window.innerHeight,
            CONFIG.SCENE.NEAR,
            CONFIG.SCENE.FAR
        );
        applyOpeningCameraFraming(camera);
        cameraRef.current = camera;

        const clearOwnedRefs = () => {
            if (sceneRef.current === scene) {
                sceneRef.current = null;
            }
            if (cameraRef.current === camera) {
                cameraRef.current = null;
            }
            if (rendererRef.current === renderer) {
                rendererRef.current = null;
            }
            if (controlsRef.current === controls) {
                controlsRef.current = null;
            }
            if (updateUniverse && earthUpdateRef.current === updateUniverse) {
                earthUpdateRef.current = null;
            }
            if (setEarthSettings && setEarthSettingsRef.current === setEarthSettings) {
                setEarthSettingsRef.current = null;
            }
            if (setSkyInteriorView && setSkyInteriorViewRef.current === setSkyInteriorView) {
                setSkyInteriorViewRef.current = null;
            }
        };

        const disposeRenderer = () => {
            if (!renderer) {
                return;
            }
            renderer.setAnimationLoop(null);
            renderer.dispose();
            const canvas = renderer.domElement;
            if (canvas?.parentNode === container) {
                container.removeChild(canvas);
            }
            if (rendererRef.current === renderer) {
                rendererRef.current = null;
            }
            renderer = null;
            rendererInitialized = false;
        };

        const disposeSceneObjects = () => {
            earth?.dispose();
            earth = null;
            sun?.dispose();
            sun = null;
            moon?.dispose();
            moon = null;
            controls?.dispose();
            controls = null;
        };

        try {
            renderer = new WebGPURenderer({
                antialias: CONFIG.SCENE.ANTIALIAS,
                samples: CONFIG.SCENE.MSAA_SAMPLES,
                alpha: CONFIG.SCENE.ALPHA,
                forceWebGL: preferWebGlBackend,
                powerPreference: CONFIG.SCENE.POWER_PREFERENCE,
                trackTimestamp: CONFIG.DEBUG.DEVELOPER_TOOLS,
            });
            applyRendererSize(renderer, camera);
            renderer.domElement.style.touchAction = 'none';
            rendererRef.current = renderer;
            container.replaceChildren(renderer.domElement);
        } catch (error) {
            console.error('WebGPURenderer constructor failed:', error);
            showWebGpuFailure(container);
            setIsSceneReady(true);
            return () => {
                cancelled = true;
                setIsSceneReady(false);
                clearOwnedRefs();
            };
        }

        const onWindowResize = () => {
            if (!camera || !renderer) {
                return;
            }
            applyRendererSize(renderer, camera);
        };
        window.addEventListener('resize', onWindowResize);

        const startScene = async () => {
            try {
                await renderer.init();
                rendererInitialized = true;
            } catch (error) {
                console.error('WebGPURenderer init failed:', error);
                if (cancelled) {
                    disposeRenderer();
                    clearOwnedRefs();
                    return;
                }
                disposeRenderer();
                clearOwnedRefs();
                showWebGpuFailure(container);
                setIsSceneReady(true);
                return;
            }

            // dispose() before init() skips the GPU backend. Finish dispose after init settles.
            if (cancelled) {
                disposeRenderer();
                clearOwnedRefs();
                return;
            }

            applyRendererSize(renderer, camera);
            if (container.firstChild !== renderer.domElement) {
                container.replaceChildren(renderer.domElement);
            }

            if (renderer.backend?.isWebGLBackend) {
                preferWebGlBackend = true;
                logWebGlBackendOnce();
            }

            sun = createSun(scene);
            moon = createMoon(scene);
            earth = createEarth(scene);
            setEarthSettings = earth.setEarthSettings;
            setEarthSettingsRef.current = setEarthSettings;
            setSkyInteriorView = earth.setSkyInteriorView;
            setSkyInteriorViewRef.current = setSkyInteriorView;
            setEarthSettings({
                layer: DEFAULT_EARTH_LAYER,
                border: DEFAULT_BORDER_MODE,
                wireframe: false,
            });

            const createdSun = sun;
            const createdMoon = moon;
            const createdEarth = earth;
            // One scene Date drives every body: Sun first because the Earth
            // shells and the Moon's phase both read its direction.
            updateUniverse = (date: Date) => {
                const sunDirection = createdSun.updateSun(date);
                createdMoon.updateMoon(date);
                createdEarth.updateEarth(date, sunDirection);
            };
            earthUpdateRef.current = updateUniverse;
            updateUniverse(new Date());

            controls = setupControls(camera, renderer.domElement);
            const bootPose = initialCameraPoseRef.current;
            if (bootPose) {
                applyShareableCameraView(
                    scene,
                    camera,
                    controls,
                    bootPose,
                    initialOrbitModeRef.current,
                );
            }
            controlsRef.current = controls;
            sceneRef.current = scene;
            cameraRef.current = camera;
            rendererRef.current = renderer;

            if (cancelled) {
                disposeSceneObjects();
                disposeRenderer();
                clearOwnedRefs();
                return;
            }

            setIsSceneReady(true);
        };

        void startScene();

        return () => {
            cancelled = true;
            setIsSceneReady(false);
            window.removeEventListener('resize', onWindowResize);
            disposeSceneObjects();
            if (rendererInitialized) {
                disposeRenderer();
            }
            clearOwnedRefs();
        };
    }, []);

    return {
        containerRef,
        sceneRef,
        cameraRef,
        rendererRef,
        controlsRef,
        earthUpdateRef,
        setEarthSettingsRef,
        setSkyInteriorViewRef,
        isSceneReady,
    };
};
