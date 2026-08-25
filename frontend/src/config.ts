// Map boot (layer, country lines, which Celestrak groups load, groups dock open/closed):
// types/earth.ts — DEFAULT_EARTH_LAYER, DEFAULT_BORDER_MODE,
// DEFAULT_SELECTED_CELESTRAK_GROUPS, DEFAULT_GROUP_SIDEBAR_OPEN, PINNED_CELESTRAK_GROUPS.
// Camera drag orbit: types/camera.ts — CameraOrbitMode (target | globe | pov), DEFAULT_CAMERA_ORBIT_MODE.

import { isDeveloperToolsQueryEnabled, readDebugPixelRatio } from './debugQuery';
import sharedConstants from '@shared/constants.json';

const EARTH_RADIUS = 1;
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
// POV: sit at the host, default look nadir (Earth origin). Left-drag yaws/pitches
// around that local frame. World +Y projected onto the zenith plane so the globe
// is not sideways; fallback +Z when zenith is aligned with +Y (poles).
const ANIMATION_POV_WORLD_UP = { x: 0, y: 1, z: 0 };
const ANIMATION_POV_UP_FALLBACK = { x: 0, y: 0, z: 1 };
const ANIMATION_POV_UP_DEGENERATE_DOT = 0.98;
const DEG_TO_RAD = Math.PI / 180;
const ANIMATION_POV_PITCH_MIN = -Math.PI / 2;
const ANIMATION_POV_PITCH_MAX_DEG = 89;
const ANIMATION_POV_PITCH_MAX = ANIMATION_POV_PITCH_MAX_DEG * DEG_TO_RAD;
const ANIMATION_POV_LOOK_SPEED = CONTROLS_ROTATE_SPEED_FAR;

// Near plane must sit inside the min-zoom surface gap so close dolly does not clip the crust.
const MIN_ZOOM_SURFACE_GAP = CONTROLS_MIN_DISTANCE - EARTH_RADIUS;
const SCENE_CAMERA_NEAR = MIN_ZOOM_SURFACE_GAP * 0.5;
// Must stay > SCENE.NEAR so a surface observer does not near-clip the crust.
const ANIMATION_POV_MIN_EARTH_CLEARANCE = MIN_ZOOM_SURFACE_GAP;

const RADAR_RING_RADII_KM = [100, 500, 1000, 2000] as const;
const RADAR_RING_SEGMENTS = 64;
// Leaf green (hue ~140°). Globe closed THREE.Line rings — not HUD accent #4db2ff and not teal #4db288.
const RADAR_RING_COLOR = 0x00cc44;
const RADAR_GUIDE_COLOR = 0x00cc44;
const RADAR_GUIDE_SHOW_KM = 1000;
const RADAR_MAX_GUIDE_LINES = 16;
const RADAR_GUIDE_OPACITY = 0.85;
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
        // Developer Tools HUD (live rAF timings). DEV, or production via ?devtools=1.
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
        SEGMENTS: 96,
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
        FLAT_MAP_PATH: '/textures/planets/earth_flat_4096.png',
        FLAT_LAND_COLOR: EARTH_FLAT_LAND_COLOR,
        LAND_MASK_EDGE_MIN: 0.18,
        LAND_MASK_EDGE_MAX: 0.58,
        LAND_SHELL_SCALE: 1.0015,
        BORDER_SHELL_SCALE: 1.003,
        COUNTRY_OUTLINE_RADIUS_SCALE: 1.0025,
        COUNTRY_OUTLINE_OPACITY: 0.25,
        COUNTRY_OUTLINE_RENDER_ORDER: 2,
        WIREFRAME_COLOR: '#3a3a3a',
        WIREFRAME_OPACITY: 0.6,
        GRID_LAT_STEP: 15,
        GRID_LON_STEP: 15,
        GRID_RADIUS_SCALE: 1.001,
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
        MAX_VISIBLE_SATELLITES: sharedConstants.MAX_VISIBLE_SATELLITES,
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
        POV_PITCH_MIN: ANIMATION_POV_PITCH_MIN,
        POV_PITCH_MAX: ANIMATION_POV_PITCH_MAX,
        POV_LOOK_SPEED: ANIMATION_POV_LOOK_SPEED,
    },

    // LERP_FACTOR stays below CONTROLS.DAMPING_FACTOR so tracking does not fight orbit damping.
    FOLLOW: {
        DISTANCE: 0.35,
        LERP_FACTOR: 0.08,
    },

    SEARCH: {
        RESULT_LIMIT: sharedConstants.SEARCH_RESULT_LIMIT,
        MIN_QUERY_LENGTH: sharedConstants.SEARCH_QUERY_MIN_LENGTH,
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
        RING_OPACITY: 0.7,
        RING_SEGMENTS: RADAR_RING_SEGMENTS,
        SURFACE_LIFT: 0.004,
        RENDER_ORDER: 997,
        LIST_REFRESH_MS: 250,
        GUIDE_SHOW_KM: RADAR_GUIDE_SHOW_KM,
        GUIDE_OPACITY: RADAR_GUIDE_OPACITY,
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

    SCENE_CLOCK: {
        RATES: [-600, -60, -10, -1, 1, 10, 60, 600] as const,
        DEFAULT_RATE: 1 as const,
        DISPLAY_TICK_MS: 1000,
        MAX_FRAME_DELTA_MS: 250,
    },
};
