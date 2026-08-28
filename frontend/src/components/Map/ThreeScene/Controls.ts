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
const povZenith = new THREE.Vector3();
const povNorth = new THREE.Vector3();
const povEast = new THREE.Vector3();
const povHorizon = new THREE.Vector3();
const povAim = new THREE.Vector3();
const povTargetDir = new THREE.Vector3();
const { INITIAL_CAMERA_TARGET } = CONFIG.SCENE;
const GLOBE_RADIAL_FALLBACK = { x: 0, y: 0, z: 1 };
const POINTER_PRIMARY_BUTTON = 0;
const MIN_VIEWPORT_HEIGHT_PX = 1;
const POV_LOOK_FULL_TURN_RAD = Math.PI * 2;

export const PovHostKind = {
    Satellite: 'satellite',
    Observer: 'observer',
} as const;

export type PovHostKind = (typeof PovHostKind)[keyof typeof PovHostKind];

export type PovLookAngles = {
    kind: PovHostKind;
    yaw: number;
    pitch: number;
};

export type PovAzimuthElevation = {
    azimuthRad: number;
    elevationRad: number;
};

const wrapAzimuthRad = (yaw: number): number =>
    ((yaw % POV_LOOK_FULL_TURN_RAD) + POV_LOOK_FULL_TURN_RAD) % POV_LOOK_FULL_TURN_RAD;

const pitchLimitsForKind = (kind: PovHostKind): { min: number; max: number; defaultPitch: number } => {
    if (kind === PovHostKind.Observer) {
        return {
            min: CONFIG.ANIMATION.POV_OBSERVER_PITCH_MIN,
            max: CONFIG.ANIMATION.POV_PITCH_MAX,
            defaultPitch: CONFIG.ANIMATION.POV_OBSERVER_DEFAULT_PITCH,
        };
    }
    return {
        min: CONFIG.ANIMATION.POV_PITCH_MIN,
        max: CONFIG.ANIMATION.POV_PITCH_MAX,
        defaultPitch: CONFIG.ANIMATION.POV_PITCH_MIN,
    };
};

export const createPovLookAngles = (
    kind: PovHostKind = PovHostKind.Satellite,
): PovLookAngles => {
    const look: PovLookAngles = {
        kind,
        yaw: 0,
        pitch: 0,
    };
    resetPovLookAngles(look, kind);
    return look;
};

export const resetPovLookAngles = (
    look: PovLookAngles,
    kind: PovHostKind = PovHostKind.Satellite,
): void => {
    look.kind = kind;
    look.yaw = 0;
    look.pitch = pitchLimitsForKind(kind).defaultPitch;
};

export const setPovLookFromAzimuthElevation = (
    look: PovLookAngles,
    azimuthRad: number,
    elevationRad: number,
): void => {
    const { min, max } = pitchLimitsForKind(look.kind);
    look.yaw = azimuthRad;
    look.pitch = THREE.MathUtils.clamp(elevationRad, min, max);
};

export const readPovLookAzimuthElevation = (look: PovLookAngles): PovAzimuthElevation => ({
    azimuthRad: wrapAzimuthRad(look.yaw),
    elevationRad: look.pitch,
});

export const applyPovLookPointerDelta = (
    look: PovLookAngles,
    movementX: number,
    movementY: number,
    viewportHeightPx: number,
): void => {
    const { POV_LOOK_SPEED } = CONFIG.ANIMATION;
    const { min, max } = pitchLimitsForKind(look.kind);
    const height = Math.max(viewportHeightPx, MIN_VIEWPORT_HEIGHT_PX);
    const radiansPerPixel = (POV_LOOK_FULL_TURN_RAD * POV_LOOK_SPEED) / height;
    look.yaw += radiansPerPixel * movementX;
    look.pitch -= radiansPerPixel * movementY;
    look.pitch = THREE.MathUtils.clamp(look.pitch, min, max);
};

export const applySceneCameraFov = (camera: THREE.PerspectiveCamera): void => {
    const fovMatches = camera.fov === CONFIG.SCENE.FOV;
    const nearMatches = camera.near === CONFIG.SCENE.NEAR;
    if (fovMatches && nearMatches) {
        return;
    }
    camera.fov = CONFIG.SCENE.FOV;
    camera.near = CONFIG.SCENE.NEAR;
    camera.updateProjectionMatrix();
};

const applyPovCameraLens = (camera: THREE.PerspectiveCamera, kind: PovHostKind): void => {
    const wantedFov = kind === PovHostKind.Observer
        ? CONFIG.ANIMATION.POV_OBSERVER_FOV
        : CONFIG.SCENE.FOV;
    const wantedNear = kind === PovHostKind.Observer
        ? CONFIG.ANIMATION.POV_OBSERVER_NEAR
        : CONFIG.SCENE.NEAR;
    if (camera.fov === wantedFov && camera.near === wantedNear) {
        return;
    }
    camera.fov = wantedFov;
    camera.near = wantedNear;
    camera.updateProjectionMatrix();
};

export type PovLookPointerCallbacks = {
    onLookPointerDown?: () => void;
    onLookDragStart?: () => void;
    onLookPointerUp?: () => void;
};

export const bindPovLookPointer = (
    domElement: HTMLElement,
    look: PovLookAngles,
    callbacks: PovLookPointerCallbacks = {},
): (() => void) => {
    let isDragging = false;
    let lastClientX = 0;
    let lastClientY = 0;
    let activePointerId: number | null = null;
    let didNotifyLookDrag = false;

    const onPointerDown = (event: PointerEvent) => {
        if (event.button !== POINTER_PRIMARY_BUTTON) {
            return;
        }
        isDragging = true;
        lastClientX = event.clientX;
        lastClientY = event.clientY;
        didNotifyLookDrag = false;
        activePointerId = event.pointerId;
        event.preventDefault();
        domElement.setPointerCapture(event.pointerId);
        callbacks.onLookPointerDown?.();
    };

    const onPointerMove = (event: PointerEvent) => {
        if (!isDragging || event.pointerId !== activePointerId) {
            return;
        }
        const movementX = event.clientX - lastClientX;
        const movementY = event.clientY - lastClientY;
        if (movementX === 0 && movementY === 0) {
            return;
        }
        if (!didNotifyLookDrag) {
            didNotifyLookDrag = true;
            callbacks.onLookDragStart?.();
        }
        applyPovLookPointerDelta(
            look,
            movementX,
            movementY,
            domElement.clientHeight,
        );
        lastClientX = event.clientX;
        lastClientY = event.clientY;
    };

    const endDrag = (event: PointerEvent) => {
        if (event.pointerId !== activePointerId) {
            return;
        }
        isDragging = false;
        activePointerId = null;
        if (domElement.hasPointerCapture(event.pointerId)) {
            domElement.releasePointerCapture(event.pointerId);
        }
        callbacks.onLookPointerUp?.();
    };

    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerup', endDrag);
    domElement.addEventListener('pointercancel', endDrag);

    return () => {
        isDragging = false;
        if (activePointerId !== null && domElement.hasPointerCapture(activePointerId)) {
            domElement.releasePointerCapture(activePointerId);
        }
        activePointerId = null;
        domElement.removeEventListener('pointerdown', onPointerDown);
        domElement.removeEventListener('pointermove', onPointerMove);
        domElement.removeEventListener('pointerup', endDrag);
        domElement.removeEventListener('pointercancel', endDrag);
    };
};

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
 * First-person at hostWorld. Sat host default (pitch = POV_PITCH_MIN, yaw = 0)
 * is nadir. Observer host default is north at POV_OBSERVER_DEFAULT_PITCH
 * (sky). Left-drag offsets yaw around zenith (azimuth from north toward east)
 * and pitch as elevation. Up is world +Y projected onto the zenith plane so
 * the globe is not sideways; poles use +Z. Call after controls.update() so
 * OrbitControls cannot overwrite the lock.
 */
const resolvePovEyeAndFrame = (
    hostWorld: THREE.Vector3,
    kind: PovHostKind,
): boolean => {
    const {
        POV_MIN_EARTH_CLEARANCE,
        POV_OBSERVER_EYE_CLEARANCE,
        POV_WORLD_UP,
        POV_UP_FALLBACK,
        POV_UP_DEGENERATE_DOT,
    } = CONFIG.ANIMATION;
    const earthOrigin = copyEarthOrbitOrigin(earthOrbitOrigin);
    const eyeClearance = kind === PovHostKind.Observer
        ? POV_OBSERVER_EYE_CLEARANCE
        : POV_MIN_EARTH_CLEARANCE;
    const minRadius = CONFIG.EARTH.RADIUS + eyeClearance;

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

    povZenith.copy(povEye).sub(earthOrigin);
    if (povZenith.lengthSq() === 0) {
        return false;
    }
    povZenith.normalize();

    povWorldUp.set(POV_WORLD_UP.x, POV_WORLD_UP.y, POV_WORLD_UP.z);
    if (Math.abs(povZenith.dot(povWorldUp)) > POV_UP_DEGENERATE_DOT) {
        povWorldUp.set(POV_UP_FALLBACK.x, POV_UP_FALLBACK.y, POV_UP_FALLBACK.z);
    }

    povNorth.copy(povWorldUp).addScaledVector(povZenith, -povZenith.dot(povWorldUp));
    if (povNorth.lengthSq() === 0) {
        povNorth.set(POV_UP_FALLBACK.x, POV_UP_FALLBACK.y, POV_UP_FALLBACK.z);
    } else {
        povNorth.normalize();
    }

    povEast.crossVectors(povNorth, povZenith);
    if (povEast.lengthSq() === 0) {
        return false;
    }
    povEast.normalize();
    return true;
};

/**
 * Exact inverse of the aiming math below, in the same eye-centred scene ENU
 * frame. Topocentric Az/El at the ground observer is the wrong aim for the POV
 * camera: the eye sits POV_OBSERVER_EYE_CLEARANCE above the surface (globe
 * tessellation clearance) and the frame is spherical, not WGS84 — both leave a
 * parallax/tilt residual. Reported Az/El stays the true ground-observer value.
 */
export const povLookAnglesToWorldTarget = (
    hostWorld: THREE.Vector3,
    kind: PovHostKind,
    targetWorld: THREE.Vector3,
    into: PovAzimuthElevation,
): PovAzimuthElevation | null => {
    if (!resolvePovEyeAndFrame(hostWorld, kind)) {
        return null;
    }
    povTargetDir.copy(targetWorld).sub(povEye);
    if (povTargetDir.lengthSq() === 0) {
        return null;
    }
    povTargetDir.normalize();
    into.azimuthRad = wrapAzimuthRad(
        Math.atan2(povTargetDir.dot(povEast), povTargetDir.dot(povNorth)),
    );
    into.elevationRad = Math.asin(
        THREE.MathUtils.clamp(povTargetDir.dot(povZenith), -1, 1),
    );
    return into;
};

export const applyPovCamera = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitControls,
    hostWorld: THREE.Vector3,
    look: PovLookAngles,
): void => {
    applyPovCameraLens(camera, look.kind);

    if (!resolvePovEyeAndFrame(hostWorld, look.kind)) {
        return;
    }

    const cosPitch = Math.cos(look.pitch);
    const sinPitch = Math.sin(look.pitch);
    povHorizon.copy(povNorth).multiplyScalar(Math.cos(look.yaw)).addScaledVector(
        povEast,
        Math.sin(look.yaw),
    );
    povLookDir.copy(povHorizon).multiplyScalar(cosPitch).addScaledVector(povZenith, sinPitch);
    if (povLookDir.lengthSq() === 0) {
        return;
    }
    povLookDir.normalize();

    povUp.copy(povHorizon).multiplyScalar(-sinPitch).addScaledVector(povZenith, cosPitch);
    if (povUp.lengthSq() === 0) {
        povUp.copy(povNorth);
    } else {
        povUp.normalize();
    }

    povAim.copy(povEye).add(povLookDir);
    camera.position.copy(povEye);
    camera.up.copy(povUp);
    camera.lookAt(povAim);
    controls.target.copy(copyEarthOrbitOrigin(earthOrbitOrigin));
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
