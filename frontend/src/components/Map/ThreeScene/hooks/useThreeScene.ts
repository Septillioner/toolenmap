import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
// @ts-ignore
import { WebGPURenderer } from 'three/webgpu';
import { createEarth } from '../Earth';
import { createSun } from '../Sun';
import { setupControls } from '../Controls';
import { CONFIG } from '../../../../config';
import type { EarthSettings } from '../../../../types/earth';

export const useThreeScene = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    // Use 'any' type to accommodate WebGPURenderer until types are official
    const rendererRef = useRef<any | null>(null);
    const controlsRef = useRef<any | null>(null);
    const earthUpdateRef = useRef<((date: Date) => void) | null>(null);
    const setEarthSettingsRef = useRef<((settings: EarthSettings) => void) | null>(null);
    const [isSceneReady, setIsSceneReady] = useState(false);

    // Guard against rapid mounting
    const isMountedRef = useRef(false);

    useEffect(() => {
        if (!containerRef.current) return;
        isMountedRef.current = true;

        // 1. Scene
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(CONFIG.SCENE.BACKGROUND_COLOR);
        sceneRef.current = scene;

        // 2. Camera
        const camera = new THREE.PerspectiveCamera(
            CONFIG.SCENE.FOV,
            window.innerWidth / window.innerHeight,
            CONFIG.SCENE.NEAR,
            CONFIG.SCENE.FAR
        );
        camera.position.set(
            CONFIG.SCENE.INITIAL_CAMERA_POSITION.x,
            CONFIG.SCENE.INITIAL_CAMERA_POSITION.y,
            CONFIG.SCENE.INITIAL_CAMERA_POSITION.z
        );
        cameraRef.current = camera;

        // 3. Renderer (WebGPURenderer)
        // We have to use WebGPURenderer to support the TSL Earth materials
        let renderer: any;
        try {
            renderer = new WebGPURenderer({
                antialias: CONFIG.SCENE.ANTIALIAS,
                samples: CONFIG.SCENE.MSAA_SAMPLES,
                alpha: CONFIG.SCENE.ALPHA,
                forceWebGL: false,
                powerPreference: CONFIG.SCENE.POWER_PREFERENCE,
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.SCENE.MAX_PIXEL_RATIO));
            renderer.setSize(window.innerWidth, window.innerHeight);
            rendererRef.current = renderer;
        } catch (error) {
            console.error("WebGPURenderer init failed:", error);
            if (containerRef.current) {
                containerRef.current.innerHTML = '<div style="color:white; padding:20px">WebGPU not supported or disabled.</div>';
            }
            setIsSceneReady(true);
            return;
        }

        // DOM Handling
        const container = containerRef.current;
        while (container.firstChild) {
            container.removeChild(container.firstChild);
        }
        container.appendChild(renderer.domElement);

        // 4. Universe (Sun & Earth)
        const { updateSun } = createSun(scene);
        const { updateEarth, setEarthSettings } = createEarth(scene);

        setEarthSettingsRef.current = setEarthSettings;
        setEarthSettings({ layer: 'black', border: 'none', wireframe: false });

        // Coordinated Update Function
        const updateUniverse = (date: Date) => {
            const sunDirection = updateSun(date);
            updateEarth(date, sunDirection);
        };
        earthUpdateRef.current = updateUniverse;

        // 5. Controls
        const controls = setupControls(camera, renderer.domElement);
        controlsRef.current = controls;

        // 6. Resize Handler
        const onWindowResize = () => {
            if (!camera || !renderer) return;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.SCENE.MAX_PIXEL_RATIO));
            renderer.setSize(window.innerWidth, window.innerHeight);
        };
        window.addEventListener('resize', onWindowResize);
        setIsSceneReady(true);

        // Cleanup
        return () => {
            isMountedRef.current = false;
            setIsSceneReady(false);
            window.removeEventListener('resize', onWindowResize);

            if (controls) controls.dispose();

            if (renderer) {
                renderer.dispose();

                if (renderer.domElement && renderer.domElement.parentNode) {
                    renderer.domElement.parentNode.removeChild(renderer.domElement);
                }
            }

            rendererRef.current = null;
            sceneRef.current = null;
            cameraRef.current = null;
            controlsRef.current = null;
            earthUpdateRef.current = null;
            setEarthSettingsRef.current = null;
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
        isSceneReady,
    };
};
