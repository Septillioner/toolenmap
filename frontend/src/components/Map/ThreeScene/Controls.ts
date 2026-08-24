import { MOUSE } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from '../../../config';

export const setupControls = (camera: any, domElement: any) => {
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
    return controls;
};
