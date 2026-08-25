import * as THREE from 'three';
import { MOUSE } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from '../../../config';

// Orbit rotateSpeed is angular. At minDistance the globe fills the view, so the same
// radians/pixel feels twitchy. Scale by camera distance to Earth origin on every
// controls.update (damping + fly-to), not only on zoom events. zoomSpeed is unchanged.

const applyOrbitSpeedsForCameraDistance = (
    controls: OrbitControls,
    camera: THREE.Camera,
): void => {
    const {
        SPEED_NEAR_DISTANCE,
        SPEED_FAR_DISTANCE,
        ROTATE_SPEED_NEAR,
        ROTATE_SPEED_FAR,
        PAN_SPEED_NEAR,
        PAN_SPEED_FAR,
    } = CONFIG.CONTROLS;

    const distanceToEarthCenter = camera.position.length();
    const speedSpan = SPEED_FAR_DISTANCE - SPEED_NEAR_DISTANCE;
    const speedT = speedSpan <= 0
        ? 1
        : THREE.MathUtils.clamp(
            (distanceToEarthCenter - SPEED_NEAR_DISTANCE) / speedSpan,
            0,
            1,
        );

    controls.rotateSpeed = THREE.MathUtils.lerp(ROTATE_SPEED_NEAR, ROTATE_SPEED_FAR, speedT);
    controls.panSpeed = THREE.MathUtils.lerp(PAN_SPEED_NEAR, PAN_SPEED_FAR, speedT);
};

export const setupControls = (camera: THREE.PerspectiveCamera, domElement: HTMLElement) => {
    const controls = new OrbitControls(camera, domElement);
    controls.enableDamping = CONFIG.CONTROLS.ENABLE_DAMPING;
    controls.dampingFactor = CONFIG.CONTROLS.DAMPING_FACTOR;
    controls.enableZoom = CONFIG.CONTROLS.ENABLE_ZOOM;
    controls.zoomSpeed = CONFIG.CONTROLS.ZOOM_SPEED;
    controls.minDistance = CONFIG.CONTROLS.MIN_DISTANCE;
    controls.maxDistance = CONFIG.CONTROLS.MAX_DISTANCE;
    // r182 has no dblclick zoom listener; pin LEFT to rotate so it cannot dolly.
    controls.mouseButtons.LEFT = MOUSE.ROTATE;
    controls.zoomToCursor = false;

    const updateOrbit = controls.update.bind(controls);
    controls.update = (...args: Parameters<OrbitControls['update']>) => {
        applyOrbitSpeedsForCameraDistance(controls, camera);
        return updateOrbit(...args);
    };
    applyOrbitSpeedsForCameraDistance(controls, camera);

    return controls;
};
