import { DEG_TO_RAD } from './base';

// First-person HUD overlay for the ground observer.
// Readouts publish on an interval; the rAF path only writes DOM transforms.
const POV_HUD_REFRESH_MS = 250;
const POV_HUD_PASS_REFRESH_MS = 15_000;
const POV_HUD_PASS_SPAN_MS = 6 * 60 * 60 * 1000;
const POV_HUD_PASS_MAX_RESULTS = 2;
const POV_HUD_RANGE_RATE_SAMPLE_MS = 1000;
const POV_HUD_RANGE_RATE_DEADBAND_KM_S = 0.02;
// Compass band: how much azimuth fits across the strip, and tick spacing.
const POV_HUD_COMPASS_SPAN_DEG = 120;
const POV_HUD_COMPASS_TICK_STEP_DEG = 15;
const POV_HUD_COMPASS_HEIGHT_PX = 26;
const POV_HUD_COMPASS_MAX_WIDTH_PX = 520;
const POV_HUD_COMPASS_TOP_PX = 16;
// Elevation ladder on the right edge: horizon to zenith.
const POV_HUD_ELEVATION_MIN_DEG = 0;
const POV_HUD_ELEVATION_MAX_DEG = 90;
const POV_HUD_ELEVATION_TICK_STEP_DEG = 15;
const POV_HUD_ELEVATION_HEIGHT_PX = 220;
const POV_HUD_ELEVATION_WIDTH_PX = 46;
const POV_HUD_ELEVATION_EDGE_INSET_PX = 16;
const POV_HUD_TARGET_BLOCK_OFFSET_PX = 26;
const POV_HUD_STATUS_BOTTOM_PX = 16;
const POV_HUD_RETICLE_LOCKED_SCALE = 1.35;
// Off-screen indicator: pinned inside this inset, faded out as it reaches the reticle.
const POV_HUD_INDICATOR_EDGE_INSET_PX = 56;
const POV_HUD_INDICATOR_SIZE_PX = 20;
const POV_HUD_INDICATOR_MERGE_DEG = 10;
const POV_HUD_INDICATOR_MIN_OPACITY = 0;
const POV_HUD_INDICATOR_MAX_OPACITY = 1;
const POV_HUD_INDICATOR_DIRECTION_EPS = 1e-6;

// Observer-sky gyro: DeviceOrientation → az/el. Look is device −Z (out the back).
const GYRO_FULL_TURN_DEG = 360;
const GYRO_LOOK_DEGENERATE_EPS = 1e-6;
// Hold yaw when |el| is within this of zenith/nadir (horizontal = cos(el) < sin(hold)).
const GYRO_AZIMUTH_HOLD_DEG = 8;
const GYRO_AZIMUTH_HOLD_EPS = Math.sin(GYRO_AZIMUTH_HOLD_DEG * DEG_TO_RAD);
const GYRO_AZIMUTH_JUMP_DEG = 45;
const GYRO_AZIMUTH_JUMP_RAD = GYRO_AZIMUTH_JUMP_DEG * DEG_TO_RAD;
const GYRO_HORIZON_EL_DEG = 20;
const GYRO_HORIZON_EL_RAD = GYRO_HORIZON_EL_DEG * DEG_TO_RAD;
// Frame-dt exponential look smoothing. iOS north offset frozen after this many samples.
const GYRO_SMOOTHING_TIME_CONSTANT_MS = 120;
const GYRO_COMPASS_CALIBRATION_SAMPLES = 10;

// Observer-sky POV: CSS-composite the rear camera under the canvas (not true AR).
const POV_CAMERA_VIDEO_OPACITY = 1;

// Observer POV ground environment, centered on the eye and oriented to the
// local ENU frame. The dome radius must stay under the slant range of the
// lowest satellite we still want hidden (~1130 km at 100 km altitude, 0 deg
// elevation), otherwise below-horizon traffic would render in front of it.
const POV_ENVIRONMENT_DOME_RADIUS_KM = 1000;
const POV_ENVIRONMENT_DOME_SEGMENTS = 64;
const POV_ENVIRONMENT_HORIZON_SEGMENTS = 128;
const POV_ENVIRONMENT_GROUND_COLOR = 0x05080c;
const POV_ENVIRONMENT_GROUND_OPACITY = 0.92;
const POV_ENVIRONMENT_HORIZON_COLOR = 0xc5d4e0;
const POV_ENVIRONMENT_HORIZON_OPACITY = 0.72;

// Az/el graticule over the upper hemisphere, on the same dome radius so the
// horizon ring lands exactly on the occluder rim. Azimuth from north toward
// east; elevation from the horizon; nothing below el 0.
const POV_ENVIRONMENT_AZIMUTH_STEP_DEG = 30;
const POV_ENVIRONMENT_ELEVATION_STEP_DEG = 15;
const POV_ENVIRONMENT_MERIDIAN_SEGMENTS = 16;
const POV_ENVIRONMENT_PARALLEL_SEGMENTS = 64;
const POV_ENVIRONMENT_GRID_COLOR = 0x8aa4b8;
const POV_ENVIRONMENT_GRID_OPACITY = 0.32;
const POV_ENVIRONMENT_LABEL_COLOR = 0xc5d4e0;
const POV_ENVIRONMENT_ELEVATION_LABEL_DEGS = [30, 60] as const;

// Depth-only dome first, then the ground fill, then grid, horizon and labels.
const POV_ENVIRONMENT_OCCLUDER_RENDER_ORDER = -1;
const POV_ENVIRONMENT_GROUND_RENDER_ORDER = 5;
const POV_ENVIRONMENT_GRID_RENDER_ORDER = 6;
const POV_ENVIRONMENT_HORIZON_RENDER_ORDER = 7;
const POV_ENVIRONMENT_LABEL_RENDER_ORDER = 8;

// DeviceOrientation → observer az/el while skyInteriorView is on.
// Permission is requested only from the toolbar button (iOS user-gesture).
export const GYRO_CONFIG = {
    FULL_TURN_DEG: GYRO_FULL_TURN_DEG,
    LOOK_DEGENERATE_EPS: GYRO_LOOK_DEGENERATE_EPS,
    AZIMUTH_HOLD_EPS: GYRO_AZIMUTH_HOLD_EPS,
    AZIMUTH_JUMP_RAD: GYRO_AZIMUTH_JUMP_RAD,
    HORIZON_EL_RAD: GYRO_HORIZON_EL_RAD,
    SMOOTHING_TIME_CONSTANT_MS: GYRO_SMOOTHING_TIME_CONSTANT_MS,
    COMPASS_CALIBRATION_SAMPLES: GYRO_COMPASS_CALIBRATION_SAMPLES,
};

// Rear-camera feed under the canvas while skyInteriorView is on. The canvas
// keeps full opacity and drops its background instead, so satellites composite
// over the feed at full brightness.
// Permission is requested only from the toolbar button (iOS user-gesture).
// Not optical AR: the phone lens FOV is never matched to POV_OBSERVER_FOV.
export const POV_CAMERA_CONFIG = {
    VIDEO_OPACITY: POV_CAMERA_VIDEO_OPACITY,
};

// First-person HUD overlay. Two distinct hosts (observer-sky pass HUD,
// satellite-nadir flight telemetry) share these layout/refresh tokens.
// Not AR: the phone lens FOV is never matched to POV_OBSERVER_FOV.
export const POV_HUD_CONFIG = {
    REFRESH_MS: POV_HUD_REFRESH_MS,
    PASS_REFRESH_MS: POV_HUD_PASS_REFRESH_MS,
    PASS_SPAN_MS: POV_HUD_PASS_SPAN_MS,
    PASS_MAX_RESULTS: POV_HUD_PASS_MAX_RESULTS,
    RANGE_RATE_SAMPLE_MS: POV_HUD_RANGE_RATE_SAMPLE_MS,
    RANGE_RATE_DEADBAND_KM_S: POV_HUD_RANGE_RATE_DEADBAND_KM_S,
    COMPASS_SPAN_DEG: POV_HUD_COMPASS_SPAN_DEG,
    COMPASS_TICK_STEP_DEG: POV_HUD_COMPASS_TICK_STEP_DEG,
    COMPASS_HEIGHT_PX: POV_HUD_COMPASS_HEIGHT_PX,
    COMPASS_MAX_WIDTH_PX: POV_HUD_COMPASS_MAX_WIDTH_PX,
    COMPASS_TOP_PX: POV_HUD_COMPASS_TOP_PX,
    ELEVATION_MIN_DEG: POV_HUD_ELEVATION_MIN_DEG,
    ELEVATION_MAX_DEG: POV_HUD_ELEVATION_MAX_DEG,
    ELEVATION_TICK_STEP_DEG: POV_HUD_ELEVATION_TICK_STEP_DEG,
    ELEVATION_HEIGHT_PX: POV_HUD_ELEVATION_HEIGHT_PX,
    ELEVATION_WIDTH_PX: POV_HUD_ELEVATION_WIDTH_PX,
    ELEVATION_EDGE_INSET_PX: POV_HUD_ELEVATION_EDGE_INSET_PX,
    TARGET_BLOCK_OFFSET_PX: POV_HUD_TARGET_BLOCK_OFFSET_PX,
    STATUS_BOTTOM_PX: POV_HUD_STATUS_BOTTOM_PX,
    RETICLE_LOCKED_SCALE: POV_HUD_RETICLE_LOCKED_SCALE,
    INDICATOR_EDGE_INSET_PX: POV_HUD_INDICATOR_EDGE_INSET_PX,
    INDICATOR_SIZE_PX: POV_HUD_INDICATOR_SIZE_PX,
    INDICATOR_MERGE_DEG: POV_HUD_INDICATOR_MERGE_DEG,
    INDICATOR_MIN_OPACITY: POV_HUD_INDICATOR_MIN_OPACITY,
    INDICATOR_MAX_OPACITY: POV_HUD_INDICATOR_MAX_OPACITY,
    INDICATOR_DIRECTION_EPS: POV_HUD_INDICATOR_DIRECTION_EPS,
};

// Observer environment while POV is on: az/el graticule, horizon ring and
// cardinal / elevation labels over a depth-only ground half-space. The occluder
// dome always writes depth and the grid always draws; only the dark ground fill
// steps aside while the rear camera feed is showing the real ground.
export const POV_ENVIRONMENT_CONFIG = {
    DOME_RADIUS_KM: POV_ENVIRONMENT_DOME_RADIUS_KM,
    DOME_SEGMENTS: POV_ENVIRONMENT_DOME_SEGMENTS,
    HORIZON_SEGMENTS: POV_ENVIRONMENT_HORIZON_SEGMENTS,
    GROUND_COLOR: POV_ENVIRONMENT_GROUND_COLOR,
    GROUND_OPACITY: POV_ENVIRONMENT_GROUND_OPACITY,
    HORIZON_COLOR: POV_ENVIRONMENT_HORIZON_COLOR,
    HORIZON_OPACITY: POV_ENVIRONMENT_HORIZON_OPACITY,
    AZIMUTH_STEP_DEG: POV_ENVIRONMENT_AZIMUTH_STEP_DEG,
    ELEVATION_STEP_DEG: POV_ENVIRONMENT_ELEVATION_STEP_DEG,
    MERIDIAN_SEGMENTS: POV_ENVIRONMENT_MERIDIAN_SEGMENTS,
    PARALLEL_SEGMENTS: POV_ENVIRONMENT_PARALLEL_SEGMENTS,
    GRID_COLOR: POV_ENVIRONMENT_GRID_COLOR,
    GRID_OPACITY: POV_ENVIRONMENT_GRID_OPACITY,
    LABEL_COLOR: POV_ENVIRONMENT_LABEL_COLOR,
    ELEVATION_LABEL_DEGS: POV_ENVIRONMENT_ELEVATION_LABEL_DEGS,
    OCCLUDER_RENDER_ORDER: POV_ENVIRONMENT_OCCLUDER_RENDER_ORDER,
    GROUND_RENDER_ORDER: POV_ENVIRONMENT_GROUND_RENDER_ORDER,
    GRID_RENDER_ORDER: POV_ENVIRONMENT_GRID_RENDER_ORDER,
    HORIZON_RENDER_ORDER: POV_ENVIRONMENT_HORIZON_RENDER_ORDER,
    LABEL_RENDER_ORDER: POV_ENVIRONMENT_LABEL_RENDER_ORDER,
};
