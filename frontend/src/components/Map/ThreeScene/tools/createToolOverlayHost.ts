import * as THREE from 'three';

export const TOOL_OVERLAY_HOST_NAME = 'ToolOverlay';

export const createToolOverlayHost = (): THREE.Group => {
    const host = new THREE.Group();
    host.name = TOOL_OVERLAY_HOST_NAME;
    host.frustumCulled = false;
    return host;
};

export const disposeToolOverlayHost = (host: THREE.Group): void => {
    host.removeFromParent();
};
