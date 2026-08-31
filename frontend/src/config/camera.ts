// Camera drag orbit: types/camera.ts — CameraOrbitMode (target | globe | pov), DEFAULT_CAMERA_ORBIT_MODE.

import { readDebugPixelRatio } from '../debugQuery';
import { DEG_TO_RAD, EARTH_RADIUS, sceneUnitsFromMeters } from './base';

const SCENE_MAX_PIXEL_RATIO = 1.5;

// Closest dolly: stay outside the crust. Atmosphere (ATMOSPHERE_SCALE) may still clip.
const CONTROLS_MIN_DISTANCE_RADIUS_SCALE = 1.01;
const CONTROLS_MIN_DISTANCE = EARTH_RADIUS * CONTROLS_MIN_DISTANCE_RADIUS_SCALE;
const CONTROLS_MAX_DISTANCE = 50;
// Target-mode sat pivot: stay below FOCUS_DISTANCE so a focused sat is not pushed out.
const CONTROLS_TARGET_PIVOT_MIN_DISTANCE = 0.05;
const CONTROLS_ROTATE_SPEED_NEAR = 0.2;
const CONTROLS_ROTATE_SPEED_FAR = 1;
const CONTROLS_PAN_SPEED_NEAR = 0.2;
const CONTROLS_PAN_SPEED_FAR = 1;
// Distance to Earth origin at which rotate/pan reach FAR (opening shot is INITIAL_CAMERA_DISTANCE).
const CONTROLS_SPEED_FAR_DISTANCE = 6;

// Opening shot: outside the globe, 3/4 view (elevated, not pole-on or along an axis).
const INITIAL_CAMERA_DISTANCE_RADIUS_SCALE = 3.5;
const INITIAL_CAMERA_DISTANCE = EARTH_RADIUS * INITIAL_CAMERA_DISTANCE_RADIUS_SCALE;
const INITIAL_CAMERA_HEADING_X = 4.5;
const INITIAL_CAMERA_HEADING_Y = 2;
const INITIAL_CAMERA_HEADING_Z = 3;
const INITIAL_CAMERA_HEADING_LENGTH = Math.hypot(
    INITIAL_CAMERA_HEADING_X,
    INITIAL_CAMERA_HEADING_Y,
    INITIAL_CAMERA_HEADING_Z,
);
const INITIAL_CAMERA_POSITION = {
    x: (INITIAL_CAMERA_HEADING_X / INITIAL_CAMERA_HEADING_LENGTH) * INITIAL_CAMERA_DISTANCE,
    y: (INITIAL_CAMERA_HEADING_Y / INITIAL_CAMERA_HEADING_LENGTH) * INITIAL_CAMERA_DISTANCE,
    z: (INITIAL_CAMERA_HEADING_Z / INITIAL_CAMERA_HEADING_LENGTH) * INITIAL_CAMERA_DISTANCE,
};
const INITIAL_CAMERA_TARGET = { x: 0, y: 0, z: 0 };

// Target Focus: camera offset from the sat. Globe Focus: min extra radius past the sat.
const ANIMATION_FOCUS_DISTANCE = 0.3;
const ANIMATION_GLOBE_FOCUS_CLEARANCE = ANIMATION_FOCUS_DISTANCE;
const ANIMATION_FOCUS_DURATION_MS = 1500;
// Switching Target→Globe from a close sat/observer pivot: pull out to opening globe radius.
const ANIMATION_GLOBE_ENTER_MIN_DISTANCE = INITIAL_CAMERA_DISTANCE;
const ANIMATION_HOME_FOCUS_DISTANCE = 1.2;
const ANIMATION_HOME_FOCUS_DURATION_MS = 1500;
// POV: sit at the host. Sat host defaults to nadir; observer host looks at the
// sky (north, mid elevation). Left-drag yaws/pitches around that local frame.
// World +Y projected onto the zenith plane so the globe is not sideways;
// fallback +Z when zenith is aligned with +Y (poles).
const ANIMATION_POV_WORLD_UP = { x: 0, y: 1, z: 0 };
const ANIMATION_POV_UP_FALLBACK = { x: 0, y: 0, z: 1 };
const ANIMATION_POV_UP_DEGENERATE_DOT = 0.98;
const ANIMATION_POV_PITCH_MAX_DEG = 89;
const ANIMATION_POV_PITCH_MAX = ANIMATION_POV_PITCH_MAX_DEG * DEG_TO_RAD;
// Nadir is reachable from the sky dome so the observer can look straight down.
const ANIMATION_POV_OBSERVER_PITCH_MIN = -Math.PI / 2;
const ANIMATION_POV_OBSERVER_DEFAULT_PITCH_DEG = 55;
const ANIMATION_POV_OBSERVER_DEFAULT_PITCH =
    ANIMATION_POV_OBSERVER_DEFAULT_PITCH_DEG * DEG_TO_RAD;
const ANIMATION_POV_OBSERVER_FOV = 70;
const ANIMATION_POV_LOOK_SPEED = CONTROLS_ROTATE_SPEED_FAR;

// Near plane must sit inside the min-zoom surface gap so close dolly does not clip the crust.
const MIN_ZOOM_SURFACE_GAP = CONTROLS_MIN_DISTANCE - EARTH_RADIUS;
const SCENE_CAMERA_NEAR = MIN_ZOOM_SURFACE_GAP * 0.5;

// Observer POV eye: a person standing on the ground, not an aerial view. 2 m is
// too close to float32 resolution at EARTH_RADIUS 1; at 100 m the curvature is
// still imperceptible. Nothing is drawn between the eye and the horizon dome,
// so the globe shells no longer set this height — POV hides them instead.
const ANIMATION_POV_OBSERVER_EYE_HEIGHT_M = 100;
const ANIMATION_POV_OBSERVER_EYE_CLEARANCE = sceneUnitsFromMeters(
    ANIMATION_POV_OBSERVER_EYE_HEIGHT_M,
);
// Near plane stays below the eye so ground-level geometry can never clip.
const ANIMATION_POV_OBSERVER_NEAR_HEIGHT_FRACTION = 0.5;
const ANIMATION_POV_OBSERVER_NEAR = sceneUnitsFromMeters(
    ANIMATION_POV_OBSERVER_EYE_HEIGHT_M * ANIMATION_POV_OBSERVER_NEAR_HEIGHT_FRACTION,
);

export const SCENE_CONFIG = {
    BACKGROUND_COLOR: '#000000',
    FOV: 25,
    NEAR: SCENE_CAMERA_NEAR,
    FAR: 5000,
    MAX_PIXEL_RATIO: readDebugPixelRatio() ?? SCENE_MAX_PIXEL_RATIO,
    ANTIALIAS: true,
    MSAA_SAMPLES: 4,
    // POV drops scene.background so the rear camera feed shows through.
    ALPHA: true,
    POWER_PREFERENCE: 'high-performance' as const,
    INITIAL_CAMERA_DISTANCE,
    INITIAL_CAMERA_POSITION,
    INITIAL_CAMERA_TARGET,
};

export const CONTROLS_CONFIG = {
    MIN_DISTANCE: CONTROLS_MIN_DISTANCE,
    MAX_DISTANCE: CONTROLS_MAX_DISTANCE,
    ENABLE_DAMPING: true,
    DAMPING_FACTOR: 0.05,
    ENABLE_ZOOM: true,
    ZOOM_SPEED: 1.2,
    ROTATE_SPEED_NEAR: CONTROLS_ROTATE_SPEED_NEAR,
    ROTATE_SPEED_FAR: CONTROLS_ROTATE_SPEED_FAR,
    PAN_SPEED_NEAR: CONTROLS_PAN_SPEED_NEAR,
    PAN_SPEED_FAR: CONTROLS_PAN_SPEED_FAR,
    SPEED_NEAR_DISTANCE: CONTROLS_MIN_DISTANCE,
    SPEED_FAR_DISTANCE: CONTROLS_SPEED_FAR_DISTANCE,
    TARGET_PIVOT_MIN_DISTANCE: CONTROLS_TARGET_PIVOT_MIN_DISTANCE,
};

export const ANIMATION_CONFIG = {
    FOCUS_DURATION: ANIMATION_FOCUS_DURATION_MS,
    FOCUS_DISTANCE: ANIMATION_FOCUS_DISTANCE,
    GLOBE_FOCUS_CLEARANCE: ANIMATION_GLOBE_FOCUS_CLEARANCE,
    GLOBE_ENTER_MIN_DISTANCE: ANIMATION_GLOBE_ENTER_MIN_DISTANCE,
    // Home: fly to the geographic observer (EarthPickGroup lat/lng), not planet center.
    HOME_FOCUS_DURATION: ANIMATION_HOME_FOCUS_DURATION_MS,
    HOME_FOCUS_DISTANCE: ANIMATION_HOME_FOCUS_DISTANCE,
    POV_WORLD_UP: ANIMATION_POV_WORLD_UP,
    POV_UP_FALLBACK: ANIMATION_POV_UP_FALLBACK,
    POV_UP_DEGENERATE_DOT: ANIMATION_POV_UP_DEGENERATE_DOT,
    POV_OBSERVER_EYE_CLEARANCE: ANIMATION_POV_OBSERVER_EYE_CLEARANCE,
    POV_OBSERVER_NEAR: ANIMATION_POV_OBSERVER_NEAR,
    POV_PITCH_MAX: ANIMATION_POV_PITCH_MAX,
    POV_OBSERVER_PITCH_MIN: ANIMATION_POV_OBSERVER_PITCH_MIN,
    POV_OBSERVER_DEFAULT_PITCH: ANIMATION_POV_OBSERVER_DEFAULT_PITCH,
    POV_OBSERVER_FOV: ANIMATION_POV_OBSERVER_FOV,
    POV_LOOK_SPEED: ANIMATION_POV_LOOK_SPEED,
};
