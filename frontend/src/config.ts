// Map boot (layer, country lines, which Celestrak groups load, groups dock open/closed):
// types/earth.ts — DEFAULT_EARTH_LAYER, DEFAULT_BORDER_MODE,
// DEFAULT_SELECTED_CELESTRAK_GROUPS, DEFAULT_GROUP_SIDEBAR_OPEN, PINNED_CELESTRAK_GROUPS.
// Camera drag orbit: types/camera.ts — CameraOrbitMode (target | globe | pov), DEFAULT_CAMERA_ORBIT_MODE.

import { isDeveloperToolsQueryEnabled, readDebugPixelRatio } from './debugQuery';
import sharedConstants from '@shared/constants.json';

const EARTH_RADIUS = 1;
const EARTH_SEGMENTS = 96;
const SCENE_MAX_PIXEL_RATIO = 1.5;
const SATELLITE_LOD_RESELECT_MS = 250;
const SATELLITE_LOD_RESELECT_CAMERA_DELTA = 0.02;
const EARTH_LAND_SHELL_SCALE = 1.0015;
const EARTH_BORDER_SHELL_SCALE = 1.003;
const EARTH_COUNTRY_OUTLINE_RADIUS_SCALE = 1.0025;
const EARTH_CITY_LIGHTS_SHELL_SCALE = 1.002;
const EARTH_NEON_LINE_HALO_SCALE = 1.004;
const EARTH_GRID_RADIUS_SCALE = 1.001;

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
const DEG_TO_RAD = Math.PI / 180;
const ANIMATION_POV_PITCH_MIN = -Math.PI / 2;
const ANIMATION_POV_PITCH_MAX_DEG = 89;
const ANIMATION_POV_PITCH_MAX = ANIMATION_POV_PITCH_MAX_DEG * DEG_TO_RAD;
const ANIMATION_POV_OBSERVER_PITCH_MIN = ANIMATION_POV_PITCH_MIN;
const ANIMATION_POV_OBSERVER_DEFAULT_PITCH_DEG = 55;
const ANIMATION_POV_OBSERVER_DEFAULT_PITCH =
    ANIMATION_POV_OBSERVER_DEFAULT_PITCH_DEG * DEG_TO_RAD;
const ANIMATION_POV_OBSERVER_FOV = 70;
const ANIMATION_POV_LOOK_SPEED = CONTROLS_ROTATE_SPEED_FAR;

// First-person HUD overlay (observer-sky and satellite-nadir hosts).
// Readouts publish on an interval; the rAF path only writes DOM transforms.
const POV_HUD_REFRESH_MS = 250;
const POV_HUD_PASS_REFRESH_MS = 15_000;
const POV_HUD_PASS_SPAN_MS = 6 * 60 * 60 * 1000;
const POV_HUD_PASS_MAX_RESULTS = 2;
const POV_HUD_RANGE_RATE_SAMPLE_MS = 1000;
const POV_HUD_RANGE_RATE_DEADBAND_KM_S = 0.02;
const POV_HUD_GROUND_SPEED_SAMPLE_MS = 500;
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
const POV_CAMERA_SCENE_OPACITY = 0.5;
const POV_CAMERA_SCENE_OPAQUE = 1;
const POV_CAMERA_VIDEO_OPACITY = 1;

// Observer-sky POV az/el graticule (topocentric, nothing below the horizon).
const SKY_GRID_AZIMUTH_STEP_DEG = 30;
const SKY_GRID_ELEVATION_STEP_DEG = 15;
const SKY_GRID_RADIUS_KM = 1500;
const SKY_GRID_MERIDIAN_SEGMENTS = 16;
const SKY_GRID_PARALLEL_SEGMENTS = 64;
const SKY_GRID_COLOR = 0x8aa4b8;
const SKY_GRID_OPACITY = 0.32;
const SKY_GRID_HORIZON_COLOR = 0xc5d4e0;
const SKY_GRID_HORIZON_OPACITY = 0.72;
const SKY_GRID_LABEL_COLOR = 0xc5d4e0;
const SKY_GRID_RENDER_ORDER = 6;
const SKY_GRID_ELEVATION_LABEL_DEGS = [30, 60] as const;

// Near plane must sit inside the min-zoom surface gap so close dolly does not clip the crust.
const MIN_ZOOM_SURFACE_GAP = CONTROLS_MIN_DISTANCE - EARTH_RADIUS;
const SCENE_CAMERA_NEAR = MIN_ZOOM_SURFACE_GAP * 0.5;
// Sat-hosted POV: stay outside the crust. Observer-sky uses POV_OBSERVER_EYE_CLEARANCE.
const ANIMATION_POV_MIN_EARTH_CLEARANCE = MIN_ZOOM_SURFACE_GAP;

// 96-segment SphereGeometry chord sits this far inside the sphere (equator).
const EARTH_TESSELLATION_HALF_ANGLE = Math.PI / EARTH_SEGMENTS;
const EARTH_TESSELLATION_SAGITTA =
    EARTH_RADIUS * (1 - Math.cos(EARTH_TESSELLATION_HALF_ANGLE));
const EARTH_SURFACE_SHELL_SCALES = [
    EARTH_LAND_SHELL_SCALE,
    EARTH_BORDER_SHELL_SCALE,
    EARTH_COUNTRY_OUTLINE_RADIUS_SCALE,
    EARTH_CITY_LIGHTS_SHELL_SCALE,
    EARTH_NEON_LINE_HALO_SCALE,
    EARTH_GRID_RADIUS_SCALE,
] as const;
const EARTH_MAX_SURFACE_SHELL_SCALE = Math.max(...EARTH_SURFACE_SHELL_SCALES);
// Observer-sky POV: outside lifted shells + tessellation so the globe is not a
// faceted wall and we are not inside land/outline/neon meshes. ~29 km — not 2 m.
const ANIMATION_POV_OBSERVER_EYE_CLEARANCE =
    EARTH_RADIUS * (EARTH_MAX_SURFACE_SHELL_SCALE - 1) + EARTH_TESSELLATION_SAGITTA;
// Near plane must sit inside the eye-to-shell gap (tessellation sagitta).
const ANIMATION_POV_OBSERVER_NEAR_GAP_FRACTION = 0.5;
const ANIMATION_POV_OBSERVER_NEAR =
    EARTH_TESSELLATION_SAGITTA * ANIMATION_POV_OBSERVER_NEAR_GAP_FRACTION;

const RADAR_RING_RADII_KM = [150, 300, 500, 750] as const;
const RADAR_RING_SEGMENTS = 64;
// Leaf green (hue ~140°). Globe closed THREE.Line rings — not HUD accent #4db2ff and not teal #4db288.
const RADAR_RING_COLOR = 0x00cc44;
const RADAR_GUIDE_COLOR = 0x00cc44;
const RADAR_GUIDE_COLOR_MID = 0xffcc00;
const RADAR_GUIDE_COLOR_NEAR = 0xff3b30;
const RADAR_GUIDE_SHOW_KM = 1000;
const RADAR_MAX_GUIDE_LINES = 16;
const RADAR_GUIDE_OPACITY = 0.85;
const RADAR_GUIDE_FADE_BAND_KM = 250;
const RADAR_GUIDE_DASH_KM = 40;
const RADAR_GUIDE_GAP_KM = 24;
const RADAR_GUIDE_FLOW_KM_PER_SEC = 100;
const RADAR_GUIDE_COLOR_NEAR_KM = RADAR_RING_RADII_KM[0];
const RADAR_GUIDE_COLOR_MID_KM = RADAR_RING_RADII_KM[1];
const RADAR_GUIDE_COLOR_FAR_KM = RADAR_GUIDE_SHOW_KM;

// Selected-sat nadir overlay (not a real light). Warm spotlight, distinct from
// orbit blue, ground-track pink, footprint amber, and radar green.
const NADIR_COLOR =0xffffff;
const NADIR_DROP_OPACITY = 0.1;
const NADIR_POOL_RADIUS_KM = 250;
const NADIR_POOL_OPACITY = 0.05;
const NADIR_POOL_SEGMENTS = 48;
const NADIR_MARKER_RADIUS_KM = 10;
const NADIR_MARKER_STROKE_HALF_SCENE = 0.0012;
const NADIR_SURFACE_LIFT = 0.005;
const NADIR_RENDER_ORDER = 997;
const NADIR_DASH_KM = 40;
const NADIR_GAP_KM = 24;
const NADIR_FLOW_KM_PER_SEC = 400;
// Station marker on the globe. Cyan so it reads apart from radar green,
// footprint amber, ground-track pink and the blue selection accent.
const HOME_MARKER_COLOR = 0x00e5d0;
// Deliberately well inside the innermost radar ring (150 km) so the station
// reads as a pin, not as a coverage circle competing with the radar overlay.
const HOME_MARKER_RADIUS_KM = 30;
const HOME_MARKER_SEGMENTS = 48;
const HOME_MARKER_STROKE_HALF_SCENE = 0.0012;
// The stroke alone follows camera distance, so at RING_SCALE_MAX it would
// otherwise exceed the radius and fill the circle into a blob.
const HOME_MARKER_STROKE_HALF_MAX_RADIUS_FRACTION = 0.35;
const HOME_MARKER_SURFACE_LIFT = 0.006;
const HOME_MARKER_RENDER_ORDER = 998;
const HOME_MARKER_OPACITY = 0.95;
const HOME_MARKER_CORE_RADIUS_KM = 6;
const HOME_MARKER_CORE_OPACITY = 0.7;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
// Coarse horizon-crossing scan, then binary refine to sub-second AOS/LOS and a
// ternary search for the culmination. 8 halvings take a 30 s bracket to ~120 ms.
const PASSES_COARSE_STEP_MS = 30_000;
const PASSES_REFINE_ITERATIONS = 8;
const PASSES_TCA_ITERATIONS = 20;
const PASSES_MIN_ELEVATION_OPTIONS_DEG = [0, 10, 20, 30] as const;
// Written out rather than indexed into the option list: the POV and station
// hints read this same default, so reordering the presets must not move it.
const PASSES_DEFAULT_MIN_ELEVATION_DEG = 10;
// Clamp for the free-entry threshold; past the zenith there is nothing to see.
const PASSES_MIN_ELEVATION_INPUT_MIN_DEG = 0;
const PASSES_MIN_ELEVATION_INPUT_MAX_DEG = 90;
const PASSES_SPAN_OPTIONS_MS = [MS_PER_DAY, 3 * MS_PER_DAY, 7 * MS_PER_DAY] as const;
// Wide draggable panel, not the 300px tool sheet: the pass table needs room for
// AOS, max elevation, duration, three azimuths and LOS on one line.
const PASSES_PANEL_WIDTH_PX = 640;
const PASSES_DEFAULT_SORT_KEY = 'aos' as const;
const PASSES_DEFAULT_SORT_DIRECTION = 'asc' as const;
// Elevation bar is drawn against the zenith, so a pass straight overhead fills it.
const PASSES_ELEVATION_BAR_MAX_DEG = 90;
// Below this the countdown switches from "2h 14m" to a running "4:12".
const PASSES_HERO_COUNTDOWN_MINUTE_THRESHOLD_MS = MS_PER_HOUR;
const PASSES_COMPASS_POINTS = [
    'N', 'NNE', 'NE', 'ENE',
    'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW',
    'W', 'WNW', 'NW', 'NNW',
] as const;

// List safety cap after RANGE_KM cull, nearest-first. Not the HUD viewport.
const RADAR_MAX_RESULTS = 512;
const TOOLS_HUD_VISIBLE_ROWS = 8;
const TOOLS_HUD_WIDTH_PX = 300;
const TOOLS_LOOK_ANGLE_DECIMALS = 0;

// Unlit black globe (default layer): no albedo / land / limb channel may exceed this.
const EARTH_BLACK_CHANNEL_MAX = 0x12;
const RGB_CHANNEL_HEX_WIDTH = 2;

const clampEarthBlackChannel = (channel: number): number =>
    Math.min(Math.max(0, Math.round(channel)), EARTH_BLACK_CHANNEL_MAX);

const earthBlackHex = (r: number, g: number, b: number): string => {
    const toPair = (channel: number) =>
        clampEarthBlackChannel(channel).toString(16).padStart(RGB_CHANNEL_HEX_WIDTH, '0');
    return `#${toPair(r)}${toPair(g)}${toPair(b)}`;
};

// Group color mode: fixed colors for the pinned Celestrak groups; every other
// group takes the next fallback palette entry in first-encounter order.
const SATELLITE_GROUP_COLORS: Record<string, number> = {
    stations: 0xff6b6b,
    starlink: 0x4dc9ff,
    'gps-ops': 0x7ee787,
    noaa: 0xffa657,
};
const SATELLITE_GROUP_FALLBACK_PALETTE = [
    0xd2a8ff,
    0xff7bd5,
    0xffd166,
    0x56d4dd,
    0xa5d6ff,
    0xe3b341,
    0x95de64,
    0xf0883e,
] as const;

const EARTH_BLACK_MAX_BRIGHTNESS = earthBlackHex(
    EARTH_BLACK_CHANNEL_MAX,
    EARTH_BLACK_CHANNEL_MAX,
    EARTH_BLACK_CHANNEL_MAX,
);
// Pre-clamp sources: ocean #04151f, land #3a5864, limb #537d9f.
const EARTH_BLACK_OCEAN_COLOR = earthBlackHex(0x04, 0x15, 0x1f);
const EARTH_FLAT_LAND_COLOR = earthBlackHex(0x3a, 0x58, 0x64);
const EARTH_BLACK_ATMOSPHERE_COLOR = earthBlackHex(0x53, 0x7d, 0x9f);
const EARTH_BLACK_ATMOSPHERE_OPACITY = 0.55;

export const CONFIG = {
    DEBUG: {
        PERF_LOG: import.meta.env.DEV,
        // Developer Tools HUD: DEV, or a measurement build with VITE_ENABLE_DEVTOOLS=true + ?devtools=1.
        // Default production ignores ?devtools=1.
        DEVELOPER_TOOLS: import.meta.env.DEV || isDeveloperToolsQueryEnabled(),
    },

    // Scene Settings
    SCENE: {
        BACKGROUND_COLOR: '#000000',
        FOV: 25,
        NEAR: SCENE_CAMERA_NEAR,
        FAR: 5000,
        MAX_PIXEL_RATIO: readDebugPixelRatio() ?? SCENE_MAX_PIXEL_RATIO,
        ANTIALIAS: true,
        MSAA_SAMPLES: 4,
        ALPHA: false,
        POWER_PREFERENCE: 'high-performance' as const,
        INITIAL_CAMERA_DISTANCE,
        INITIAL_CAMERA_POSITION,
        INITIAL_CAMERA_TARGET,
    },

    SUN: {
        LIGHT_INTENSITY: 2.6,
        LIGHT_COLOR: 0xfff4e5,
    },

    // Earth Settings
    EARTH: {
        RADIUS: EARTH_RADIUS,
        SEGMENTS: EARTH_SEGMENTS,
        BUMP_SCALE: 0.08,
        ROUGHNESS_LOW: 0.16,
        ROUGHNESS_HIGH: 0.42,
        CLOUD_WHITEN: 1.45,
        NIGHT_LIGHTS_BOOST: 1.75,
        DAY_TERMINATOR_MIN: -0.18,
        DAY_TERMINATOR_MAX: 0.48,
        LAYER_ANISOTROPY: { '8k': 8, '4k': 4 } as const,
        BORDER_TEXTURE_ANISOTROPY: 8,
        BORDER_OVERLAY_STRENGTH: 0.85,
        BORDER_LINE_COLOR: '#8aa4b8',
        // Black layer (default, unlit, lights-off). Do not lower SUN.LIGHT_INTENSITY (8K/4K).
        BLACK_MAX_BRIGHTNESS: EARTH_BLACK_MAX_BRIGHTNESS,
        BLACK_OCEAN_COLOR: EARTH_BLACK_OCEAN_COLOR,
        FLAT_LAND_COLOR: EARTH_FLAT_LAND_COLOR,
        LAND_MASK_EDGE_MIN: 0.18,
        LAND_MASK_EDGE_MAX: 0.58,
        LAND_SHELL_SCALE: EARTH_LAND_SHELL_SCALE,
        BORDER_SHELL_SCALE: EARTH_BORDER_SHELL_SCALE,
        COUNTRY_OUTLINE_RADIUS_SCALE: EARTH_COUNTRY_OUTLINE_RADIUS_SCALE,
        COUNTRY_OUTLINE_OPACITY: 0.25,
        COUNTRY_OUTLINE_RENDER_ORDER: 2,
        WIREFRAME_COLOR: '#3a3a3a',
        WIREFRAME_OPACITY: 0.6,
        GRID_LAT_STEP: 15,
        GRID_LON_STEP: 15,
        GRID_RADIUS_SCALE: EARTH_GRID_RADIUS_SCALE,
        GRID_RENDER_ORDER: 3,
        ATMOSPHERE_SCALE: 1.055,
        ATMOSPHERE_RENDER_ORDER: 4,
        ATMOSPHERE_DAY_COLOR: '#5b9fd4',
        ATMOSPHERE_TWILIGHT_COLOR: '#ff6a2a',
        ATMOSPHERE_FRESNEL_START: 0.55,
        ATMOSPHERE_FRESNEL_POWER: 2.1,
        ATMOSPHERE_GLOBE_MIX_POWER: 1.45,
        ATMOSPHERE_BORDER_ALPHA_SCALE: 0.85,
        BLACK_ATMOSPHERE_COLOR: EARTH_BLACK_ATMOSPHERE_COLOR,
        BLACK_ATMOSPHERE_OPACITY: EARTH_BLACK_ATMOSPHERE_OPACITY,
        BLACK_ATMOSPHERE_FRESNEL_START: 0.58,
        BLACK_ATMOSPHERE_FRESNEL_POWER: 2.2,
        BLACK_ATMOSPHERE_NIGHT_LIMB: 0.32,
        COUNTRY_LINES_LINE_BOOST: 1.2,
        // Black-layer city lights: additive night-side overlay above the flat
        // shells. Intensity stays subtle so the lights-off BLACK_MAX_BRIGHTNESS
        // design still reads. 4K night texture URL is CITY_LIGHTS_TEXTURE_PATH
        // in textureRegistry.ts (Vite-hashed), lazy-loaded on first black frame.
        CITY_LIGHTS_INTENSITY: 0.42,
        CITY_LIGHTS_NIGHT_FADE_MIN: -0.15,
        CITY_LIGHTS_NIGHT_FADE_MAX: 0.05,
        CITY_LIGHTS_SHELL_SCALE: EARTH_CITY_LIGHTS_SHELL_SCALE,
        CITY_LIGHTS_RENDER_ORDER: 2,
        // Neon layer: reuses the black ocean/land shells with these colors plus
        // additive glowing outlines. Fake glow = core pass + a slightly lifted
        // halo pass of the same line geometry (GL linewidth is ignored).
        NEON_BASE_COLOR: '#050810',
        NEON_LAND_COLOR: '#0c1626',
        NEON_LINE_COLOR: '#4db2ff',
        NEON_LINE_CORE_OPACITY: 0.95,
        NEON_LINE_HALO_OPACITY: 0.4,
        NEON_LINE_HALO_SCALE: EARTH_NEON_LINE_HALO_SCALE,
    },

    // Satellite Settings
    SATELLITE: {
        COLOR: 0xffc266,
        // Visible instanced dots: CSS pixels (star-like). Not used for raycast.
        POINT_SIZE: 3,
        // Hidden THREE.Points material size in CSS pixels. Raycast ignores this; see HOVER/CLICK pick radii.
        PICK_POINT_SIZE: 16,
        SIZE_ATTENUATION: false,
        TONE_MAPPED: false,
        RENDER_ORDER: 999,
        HOVER_RING_COLOR: 0xc5d4e0,
        // CSS-pixel radii (same space as POINT_SIZE). Distance-scaled so the outline stays tight.
        HOVER_RING_INNER: 3,
        HOVER_RING_OUTER: 4,
        HOVER_RING_SEGMENTS: 48,
        HOVER_RING_OPACITY: 0.9,
        HOVER_RING_RENDER_ORDER: 1000,
        SELECTED_RING_COLOR: 0x4db2ff,
        SELECTED_RING_INNER: 3,
        SELECTED_RING_OUTER: 5,
        SELECTED_RING_OPACITY: 1,
        UPDATE_INTERVAL_MS: 1000,
        // Worker sample step is UPDATE_INTERVAL_MS * clock rate, capped here so
        // high simulation speeds do not linearly interpolate across a large
        // orbit arc (the chord would cut through the globe). At the cap the
        // worker runs more often per wall second instead.
        MAX_SAMPLE_STEP_SCENE_MS: 60_000,
        MAX_VISIBLE_SATELLITES: sharedConstants.MAX_VISIBLE_SATELLITES,
        MAX_LOADED_SATELLITES: sharedConstants.MAX_LOADED_SATELLITES,
        LOD_RESELECT_MS: SATELLITE_LOD_RESELECT_MS,
        LOD_RESELECT_CAMERA_DELTA: SATELLITE_LOD_RESELECT_CAMERA_DELTA,
        OPACITY: 1,
        // Raycaster Points.threshold is world units (Earth radius = 1). Convert these CSS-px
        // radii at camera distance so zoom does not inflate the hit cylinder (old 0.02 world
        // was larger than the previous 0.012 hover-ring hole and stole hits across the globe).
        HOVER_PICK_RADIUS_PX: 4,
        CLICK_PICK_RADIUS_PX: 8,
        // Name preview: virtual screen-space circle at viewport center (NDC 0,0).
        // Not drawn — math cull only. Radius is this fraction of min(canvas CSS
        // width, height). Labels only for sats whose projection is inside, and
        // only when that count is <= FOV_NAME_MAX_IN_CIRCLE. Sprite pool = cap.
        FOV_NAME_MAX_IN_CIRCLE: 40,
        FOV_NAME_RADIUS_VIEWPORT_FRACTION: 0.48,
        FOV_NAME_CENTER_NDC_X: 0,
        FOV_NAME_CENTER_NDC_Y: 0,
        GROUP_COLORS: SATELLITE_GROUP_COLORS,
        GROUP_FALLBACK_PALETTE: SATELLITE_GROUP_FALLBACK_PALETTE,
    },

    // Orbit Settings
    ORBIT: {
        COLOR: 0xd4e8f5,
        SELECTED_COLOR: 0x4db2ff,
        OPACITY: 0.85,
        SEGMENTS: 360,
        PREDICTION_MULTIPLIER: 1.0,
        RENDER_ORDER: 998,
        SELECTED_RENDER_ORDER: 999,
        TONE_MAPPED: false,
        // Traveling gleam on the selected orbit only (1px overlay; GL linewidth is ignored).
        GLEAM_COLOR: 0x9ad4ff,
        GLEAM_OPACITY: 1,
        GLEAM_LENGTH_FRACTION: 0.1,
        GLEAM_LAP_SECONDS: 3,
        GLEAM_RENDER_ORDER: 1000,
        // All-visible orbits: one LineSegments mesh, not MAX_VISIBLE_SATELLITES Line objects.
        MAX_ALL_ORBITS: 500,
        ALL_SEGMENTS: 72,
        ALL_OPACITY: 0.28,
        SELECTED_RESAMPLE_SCENE_MS: 30_000,
        ALL_RESAMPLE_SCENE_MS: 900_000,
    },

    // Camera Controls
    CONTROLS: {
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
    },

    // Animation / Interaction
    ANIMATION: {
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
        POV_MIN_EARTH_CLEARANCE: ANIMATION_POV_MIN_EARTH_CLEARANCE,
        POV_OBSERVER_EYE_CLEARANCE: ANIMATION_POV_OBSERVER_EYE_CLEARANCE,
        POV_OBSERVER_NEAR: ANIMATION_POV_OBSERVER_NEAR,
        POV_PITCH_MIN: ANIMATION_POV_PITCH_MIN,
        POV_PITCH_MAX: ANIMATION_POV_PITCH_MAX,
        POV_OBSERVER_PITCH_MIN: ANIMATION_POV_OBSERVER_PITCH_MIN,
        POV_OBSERVER_DEFAULT_PITCH: ANIMATION_POV_OBSERVER_DEFAULT_PITCH,
        POV_OBSERVER_FOV: ANIMATION_POV_OBSERVER_FOV,
        POV_LOOK_SPEED: ANIMATION_POV_LOOK_SPEED,
    },

    // DeviceOrientation → observer az/el while skyInteriorView is on.
    // Permission is requested only from the toolbar button (iOS user-gesture).
    GYRO: {
        FULL_TURN_DEG: GYRO_FULL_TURN_DEG,
        LOOK_DEGENERATE_EPS: GYRO_LOOK_DEGENERATE_EPS,
        AZIMUTH_HOLD_EPS: GYRO_AZIMUTH_HOLD_EPS,
        AZIMUTH_JUMP_RAD: GYRO_AZIMUTH_JUMP_RAD,
        HORIZON_EL_RAD: GYRO_HORIZON_EL_RAD,
        SMOOTHING_TIME_CONSTANT_MS: GYRO_SMOOTHING_TIME_CONSTANT_MS,
        COMPASS_CALIBRATION_SAMPLES: GYRO_COMPASS_CALIBRATION_SAMPLES,
    },

    // Rear-camera feed under the canvas while skyInteriorView is on.
    // Permission is requested only from the toolbar button (iOS user-gesture).
    // Not optical AR: FOV is not matched; SCENE.ALPHA stays false.
    POV_CAMERA: {
        SCENE_OPACITY: POV_CAMERA_SCENE_OPACITY,
        SCENE_OPAQUE: POV_CAMERA_SCENE_OPAQUE,
        VIDEO_OPACITY: POV_CAMERA_VIDEO_OPACITY,
    },

    // First-person HUD overlay. Two distinct hosts (observer-sky pass HUD,
    // satellite-nadir flight telemetry) share these layout/refresh tokens.
    // Not AR: the phone lens FOV is never matched to POV_OBSERVER_FOV.
    POV_HUD: {
        REFRESH_MS: POV_HUD_REFRESH_MS,
        PASS_REFRESH_MS: POV_HUD_PASS_REFRESH_MS,
        PASS_SPAN_MS: POV_HUD_PASS_SPAN_MS,
        PASS_MAX_RESULTS: POV_HUD_PASS_MAX_RESULTS,
        RANGE_RATE_SAMPLE_MS: POV_HUD_RANGE_RATE_SAMPLE_MS,
        RANGE_RATE_DEADBAND_KM_S: POV_HUD_RANGE_RATE_DEADBAND_KM_S,
        GROUND_SPEED_SAMPLE_MS: POV_HUD_GROUND_SPEED_SAMPLE_MS,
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
    },

    // Local az/el dome at the geographic observer while skyInteriorView is on.
    // Azimuth from north toward east; elevation from the horizon; el < 0 omitted.
    SKY_GRID: {
        AZIMUTH_STEP_DEG: SKY_GRID_AZIMUTH_STEP_DEG,
        ELEVATION_STEP_DEG: SKY_GRID_ELEVATION_STEP_DEG,
        RADIUS_KM: SKY_GRID_RADIUS_KM,
        MERIDIAN_SEGMENTS: SKY_GRID_MERIDIAN_SEGMENTS,
        PARALLEL_SEGMENTS: SKY_GRID_PARALLEL_SEGMENTS,
        COLOR: SKY_GRID_COLOR,
        OPACITY: SKY_GRID_OPACITY,
        HORIZON_COLOR: SKY_GRID_HORIZON_COLOR,
        HORIZON_OPACITY: SKY_GRID_HORIZON_OPACITY,
        LABEL_COLOR: SKY_GRID_LABEL_COLOR,
        RENDER_ORDER: SKY_GRID_RENDER_ORDER,
        ELEVATION_LABEL_DEGS: SKY_GRID_ELEVATION_LABEL_DEGS,
    },

    // LERP_FACTOR stays below CONTROLS.DAMPING_FACTOR so tracking does not fight orbit damping.
    FOLLOW: {
        DISTANCE: 0.35,
        LERP_FACTOR: 0.08,
    },

    SEARCH: {
        RESULT_LIMIT: sharedConstants.SEARCH_RESULT_LIMIT,
        MIN_QUERY_LENGTH: sharedConstants.SEARCH_QUERY_MIN_LENGTH,
        DEBOUNCE_MS: 300,
    },

    RADAR: {
        // Closed THREE.Line circles on the globe. WebGPURenderer rejects LineLoop (incl. WebGL2 fallback).
        // RANGE_KM is the outer ring (list cull). GUIDE_SHOW_KM gates origin→sat lines. Not a HUD map.
        // MAX_RESULTS is nearest-first after RANGE_KM; HUD_VISIBLE_ROWS is the scroll viewport only.
        RING_RADII_KM: RADAR_RING_RADII_KM,
        RANGE_KM: RADAR_RING_RADII_KM[RADAR_RING_RADII_KM.length - 1],
        MAX_RESULTS: RADAR_MAX_RESULTS,
        MAX_GUIDE_LINES: RADAR_MAX_GUIDE_LINES,
        RING_COLOR: RADAR_RING_COLOR,
        GUIDE_COLOR: RADAR_GUIDE_COLOR,
        GUIDE_COLOR_MID: RADAR_GUIDE_COLOR_MID,
        GUIDE_COLOR_NEAR: RADAR_GUIDE_COLOR_NEAR,
        GUIDE_COLOR_FAR_KM: RADAR_GUIDE_COLOR_FAR_KM,
        GUIDE_COLOR_MID_KM: RADAR_GUIDE_COLOR_MID_KM,
        GUIDE_COLOR_NEAR_KM: RADAR_GUIDE_COLOR_NEAR_KM,
        RING_OPACITY: 0.7,
        RING_SEGMENTS: RADAR_RING_SEGMENTS,
        SURFACE_LIFT: 0.004,
        RENDER_ORDER: 997,
        LIST_REFRESH_MS: 250,
        GUIDE_SHOW_KM: RADAR_GUIDE_SHOW_KM,
        GUIDE_OPACITY: RADAR_GUIDE_OPACITY,
        GUIDE_FADE_BAND_KM: RADAR_GUIDE_FADE_BAND_KM,
        GUIDE_DASH_KM: RADAR_GUIDE_DASH_KM,
        GUIDE_GAP_KM: RADAR_GUIDE_GAP_KM,
        GUIDE_FLOW_KM_PER_SEC: RADAR_GUIDE_FLOW_KM_PER_SEC,
    },

    // Station marker at homePosition. Shown whenever a station exists, not only
    // while Radar is open. Geographic radius is fixed; stroke follows the radar
    // camera-distance rule so it stays legible when zoomed out.
    HOME_MARKER: {
        COLOR: HOME_MARKER_COLOR,
        OPACITY: HOME_MARKER_OPACITY,
        RADIUS_KM: HOME_MARKER_RADIUS_KM,
        SEGMENTS: HOME_MARKER_SEGMENTS,
        STROKE_HALF_SCENE: HOME_MARKER_STROKE_HALF_SCENE,
        STROKE_HALF_MAX_RADIUS_FRACTION: HOME_MARKER_STROKE_HALF_MAX_RADIUS_FRACTION,
        SURFACE_LIFT: HOME_MARKER_SURFACE_LIFT,
        RENDER_ORDER: HOME_MARKER_RENDER_ORDER,
        CORE_RADIUS_KM: HOME_MARKER_CORE_RADIUS_KM,
        CORE_OPACITY: HOME_MARKER_CORE_OPACITY,
    },

    // Selected-satellite coverage footprint: horizon circle at the subsatellite
    // point, angular radius lambda = acos(R / (R + h)). Geographic radius is
    // never scaled; only the stroke width follows camera distance (radar rule).
    FOOTPRINT: {
        COLOR: 0xffb454,
        OPACITY: 0.85,
        SEGMENTS: 128,
        STROKE_HALF_SCENE: 0.0012,
        SURFACE_LIFT: 0.005,
        RENDER_ORDER: 997,
    },

    // Selected-satellite true ground track (per-sample GMST, Earth drift included).
    // Earth-fixed once sampled, so it costs nothing per frame; resampled on the
    // same scene-time cadence as the selected orbit.
    GROUND_TRACK: {
        COLOR: 0xff7bd5,
        OPACITY: 0.9,
        SAMPLES: 256,
        SURFACE_LIFT_KM: 25,
        RESAMPLE_SCENE_MS: 30_000,
        RENDER_ORDER: 996,
    },

    // Selected-satellite nadir spotlight: overlay only, not a PointLight /
    // SpotLight (black/neon shells are unlit; 8K night mix is sun-only). Drop
    // line + additive pool + marker ring at the live subsatellite point.
    NADIR: {
        COLOR: NADIR_COLOR,
        DROP_OPACITY: NADIR_DROP_OPACITY,
        POOL_RADIUS_KM: NADIR_POOL_RADIUS_KM,
        POOL_OPACITY: NADIR_POOL_OPACITY,
        POOL_SEGMENTS: NADIR_POOL_SEGMENTS,
        MARKER_RADIUS_KM: NADIR_MARKER_RADIUS_KM,
        MARKER_STROKE_HALF_SCENE: NADIR_MARKER_STROKE_HALF_SCENE,
        SURFACE_LIFT: NADIR_SURFACE_LIFT,
        RENDER_ORDER: NADIR_RENDER_ORDER,
        DASH_KM: NADIR_DASH_KM,
        GAP_KM: NADIR_GAP_KM,
        FLOW_KM_PER_SEC: NADIR_FLOW_KM_PER_SEC,
    },

    // Selected-satellite fading trail: ring buffer of recent EarthPickGroup-local
    // positions; vertex colors fade to the space background toward the tail.
    // Samples on wall-clock cadence so the visual length is rate-independent.
    TRAIL: {
        COLOR: 0x9ad4ff,
        OPACITY: 0.9,
        POINT_COUNT: 120,
        SAMPLE_INTERVAL_MS: 100,
        RENDER_ORDER: 998,
    },

    // Shared observer / geolocation. Radar range lives on CONFIG.RADAR.
    TOOLS: {
        DEFAULT_ID: 'none' as const,
        DEFAULT_OBSERVER_ALT_M: 0,
        HUD_VISIBLE_ROWS: TOOLS_HUD_VISIBLE_ROWS,
        HUD_WIDTH_PX: TOOLS_HUD_WIDTH_PX,
        LOOK_ANGLE_DECIMALS: TOOLS_LOOK_ANGLE_DECIMALS,
        SCENE_TIME_TICK_MS: 1000,
        GEOLOCATION_TIMEOUT_MS: 8000,
        GEOLOCATION_MAXIMUM_AGE_MS: 300000,
        GEOLOCATION_ENABLE_HIGH_ACCURACY: false,
    },

    // Geometric passes over homePosition: the satellite is above MIN_ELEVATION.
    // Optical visibility (observer in darkness, satellite sunlit) is out of scope,
    // so the HUD never claims a pass is "visible".
    PASSES: {
        COARSE_STEP_MS: PASSES_COARSE_STEP_MS,
        REFINE_ITERATIONS: PASSES_REFINE_ITERATIONS,
        TCA_ITERATIONS: PASSES_TCA_ITERATIONS,
        MIN_ELEVATION_OPTIONS_DEG: PASSES_MIN_ELEVATION_OPTIONS_DEG,
        DEFAULT_MIN_ELEVATION_DEG: PASSES_DEFAULT_MIN_ELEVATION_DEG,
        MIN_ELEVATION_INPUT_MIN_DEG: PASSES_MIN_ELEVATION_INPUT_MIN_DEG,
        MIN_ELEVATION_INPUT_MAX_DEG: PASSES_MIN_ELEVATION_INPUT_MAX_DEG,
        SPAN_OPTIONS_MS: PASSES_SPAN_OPTIONS_MS,
        DEFAULT_SPAN_MS: PASSES_SPAN_OPTIONS_MS[0],
        MAX_RESULTS: 60,
        REFRESH_MS: 30_000,
        STALE_TLE_DAYS: 14,
        PANEL_WIDTH_PX: PASSES_PANEL_WIDTH_PX,
        DEFAULT_SORT_KEY: PASSES_DEFAULT_SORT_KEY,
        DEFAULT_SORT_DIRECTION: PASSES_DEFAULT_SORT_DIRECTION,
        ELEVATION_BAR_MAX_DEG: PASSES_ELEVATION_BAR_MAX_DEG,
        HERO_COUNTDOWN_MINUTE_THRESHOLD_MS: PASSES_HERO_COUNTDOWN_MINUTE_THRESHOLD_MS,
        COMPASS_POINTS: PASSES_COMPASS_POINTS,
    },

    SCENE_CLOCK: {
        // Simulation speed presets: 0 is the pause preset; Live snaps scene time
        // back to the wall clock and resumes at LIVE_RATE.
        RATES: [0, 1, 10, 60, 600, 3600] as const,
        DEFAULT_RATE: 1 as const,
        LIVE_RATE: 1 as const,
        DISPLAY_TICK_MS: 1000,
        MAX_FRAME_DELTA_MS: 250,
    },
};
