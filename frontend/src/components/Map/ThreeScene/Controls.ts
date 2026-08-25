import * as THREE from 'three';
import { MOUSE } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from '../../../config';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../types/camera';

const openingLookTarget = new THREE.Vector3();
const earthOrbitOrigin = new THREE.Vector3();
const povEye = new THREE.Vector3();
const povLookDir = new THREE.Vector3();
const povUp = new THREE.Vector3();
const povWorldUp = new THREE.Vector3();
const { INITIAL_CAMERA_TARGET } = CONFIG.SCENE;
const GLOBE_RADIAL_FALLBACK = { x: 0, y: 0, z: 1 };

const copyEarthOrbitOrigin = (into: THREE.Vector3): THREE.Vector3 =>
    into.set(INITIAL_CAMERA_TARGET.x, INITIAL_CAMERA_TARGET.y, INITIAL_CAMERA_TARGET.z);

const radialFromWorldPoint = (aimWorld: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => {
    into.copy(aimWorld);
    if (into.lengthSq() === 0) {
        return into.set(
            GLOBE_RADIAL_FALLBACK.x,
            GLOBE_RADIAL_FALLBACK.y,
            GLOBE_RADIAL_FALLBACK.z,
        );
    }
    return into.normalize();
};

/**
 * Globe framing: camera on the aim's Earth radial, looking at the planet.
 * Sat/observer stay in view because they sit on that line — not because we pivot on them.
 */
export const globeRadialCameraPosition = (
    cameraPosition: THREE.Vector3,
    aimWorld: THREE.Vector3,
    extraMinRadius: number = 0,
): THREE.Vector3 => {
    const radial = radialFromWorldPoint(aimWorld, new THREE.Vector3());
    const minRadius = Math.max(
        CONFIG.CONTROLS.MIN_DISTANCE,
        aimWorld.length() + CONFIG.ANIMATION.GLOBE_FOCUS_CLEARANCE,
        extraMinRadius,
    );
    const endRadius = THREE.MathUtils.clamp(
        Math.max(cameraPosition.length(), minRadius),
        CONFIG.CONTROLS.MIN_DISTANCE,
        CONFIG.CONTROLS.MAX_DISTANCE,
    );
    return radial.multiplyScalar(endRadius);
};

/**
 * Before controls.update(): set the drag pivot.
 * Target: OrbitControls.target = aim (sat / Home observer / earth origin).
 * Globe: target stays earth origin so rotate orbits the globe.
 */
export const applyCameraOrbitPivot = (
    controls: OrbitControls,
    mode: CameraOrbitModeId,
    aimWorld: THREE.Vector3 | null,
): void => {
    if (mode === CameraOrbitMode.Globe || !aimWorld) {
        controls.target.copy(copyEarthOrbitOrigin(earthOrbitOrigin));
        return;
    }
    controls.target.copy(aimWorld);
};

/**
 * After controls.update(): Globe looks at Earth origin.
 * Framing a sat is done by putting the camera on its radial, not lookAt(sat)
 * — that kept the sat/radar station screen-centered (Target-like).
 * Do not call controls.update() after this.
 */
export const applyCameraOrbitLook = (
    camera: THREE.PerspectiveCamera,
    mode: CameraOrbitModeId,
): void => {
    if (mode !== CameraOrbitMode.Globe) {
        return;
    }
    camera.lookAt(copyEarthOrbitOrigin(earthOrbitOrigin));
};

export const applyDefaultCameraUp = (camera: THREE.PerspectiveCamera): void => {
    const { POV_WORLD_UP } = CONFIG.ANIMATION;
    camera.up.set(POV_WORLD_UP.x, POV_WORLD_UP.y, POV_WORLD_UP.z);
};

/**
 * First-person at hostWorld: look at Earth origin (nadir).
 * Up is world +Y projected onto the plane perpendicular to the look so the
 * globe is not sideways. When the look is aligned with +Y (poles), use +Z.
 * Call after controls.update() so OrbitControls cannot overwrite the lock.
 */
export const applyPovCamera = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls,
    hostWorld: THREE.Vector3,
): void => {
    const {
        POV_MIN_EARTH_CLEARANCE,
        POV_WORLD_UP,
        POV_UP_FALLBACK,
        POV_UP_DEGENERATE_DOT,
    } = CONFIG.ANIMATION;
    const lookTarget = copyEarthOrbitOrigin(earthOrbitOrigin);
    const minRadius = CONFIG.EARTH.RADIUS + POV_MIN_EARTH_CLEARANCE;

    povEye.copy(hostWorld);
    if (povEye.lengthSq() === 0) {
        povEye.set(
            GLOBE_RADIAL_FALLBACK.x,
            GLOBE_RADIAL_FALLBACK.y,
            GLOBE_RADIAL_FALLBACK.z,
        ).setLength(minRadius);
    } else if (povEye.length() < minRadius) {
        povEye.setLength(minRadius);
    }

    povLookDir.copy(lookTarget).sub(povEye);
    if (povLookDir.lengthSq() === 0) {
        return;
    }
    povLookDir.normalize();

    povWorldUp.set(POV_WORLD_UP.x, POV_WORLD_UP.y, POV_WORLD_UP.z);
    if (Math.abs(povLookDir.dot(povWorldUp)) > POV_UP_DEGENERATE_DOT) {
        povWorldUp.set(POV_UP_FALLBACK.x, POV_UP_FALLBACK.y, POV_UP_FALLBACK.z);
    }

    povUp.copy(povWorldUp).addScaledVector(povLookDir, -povLookDir.dot(povWorldUp));
    if (povUp.lengthSq() === 0) {
        povUp.set(POV_UP_FALLBACK.x, POV_UP_FALLBACK.y, POV_UP_FALLBACK.z);
    } else {
        povUp.normalize();
    }

    camera.position.copy(povEye);
    camera.up.copy(povUp);
    camera.lookAt(lookTarget);
    controls.target.copy(lookTarget);
    controls.enabled = false;
};

export const applyOpeningCameraFraming = (
    camera: THREE.PerspectiveCamera,
    controls?: OrbitControls,
): void => {
    const { INITIAL_CAMERA_POSITION, INITIAL_CAMERA_TARGET } = CONFIG.SCENE;
    camera.position.set(
        INITIAL_CAMERA_POSITION.x,
        INITIAL_CAMERA_POSITION.y,
        INITIAL_CAMERA_POSITION.z,
    );
    openingLookTarget.set(
        INITIAL_CAMERA_TARGET.x,
        INITIAL_CAMERA_TARGET.y,
        INITIAL_CAMERA_TARGET.z,
    );
    camera.lookAt(openingLookTarget);
    if (!controls) {
        return;
    }
    controls.target.copy(openingLookTarget);
    controls.update();
    controls.saveState();
};

/**
 * Focus Earth: re-assert the opening snapshot, then reset so leftover
 * OrbitControls drag/damping state cannot keep a sat or observer pivot.
 */
export const resetToOpeningCameraFraming = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls,
): void => {
    applyOpeningCameraFraming(camera, controls);
    controls.reset();
};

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
    applyOpeningCameraFraming(camera, controls);

    return controls;
};
