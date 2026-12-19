import sharedConstants from '@shared/constants.json';

const SATELLITE_LOD_RESELECT_MS = 250;
const SATELLITE_LOD_RESELECT_CAMERA_DELTA = 0.02;

// Name preview cadence. Deciding *which* sats get a name is an N-sat project +
// cull pass; 80 ms (12.5 Hz) is fast enough that a new sat entering the circle
// is named within one fade (FADE_MS 180) while costing a fifth of a 60 Hz scan.
// Sprite positions keep updating every frame, so labels never stutter.
const SATELLITE_FOV_NAME_SCAN_INTERVAL_MS = 80;
// Distant views: the whole globe fits inside the circle, so any populated group
// blows FOV_NAME_MAX_IN_CIRCLE anyway and the scan only pays to discover that.
// Expressed against the opening framing (ANIMATION/SCENE INITIAL_CAMERA_DISTANCE)
// rather than a second hardcoded distance; 1 = suppress from the opening shot out.
const SATELLITE_FOV_NAME_SUPPRESS_OPENING_DISTANCE_FACTOR = 1;
// Dolly noise around the threshold would fade the whole label set in and out.
const SATELLITE_FOV_NAME_SUPPRESS_DISTANCE_HYSTERESIS = 0.05;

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

export const SATELLITE_CONFIG = {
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
    FOV_NAME_SCAN_INTERVAL_MS: SATELLITE_FOV_NAME_SCAN_INTERVAL_MS,
    FOV_NAME_SUPPRESS_OPENING_DISTANCE_FACTOR: SATELLITE_FOV_NAME_SUPPRESS_OPENING_DISTANCE_FACTOR,
    FOV_NAME_SUPPRESS_DISTANCE_HYSTERESIS: SATELLITE_FOV_NAME_SUPPRESS_DISTANCE_HYSTERESIS,
    FOV_NAME_RADIUS_VIEWPORT_FRACTION: 0.48,
    FOV_NAME_CENTER_NDC_X: 0,
    FOV_NAME_CENTER_NDC_Y: 0,
    GROUP_COLORS: SATELLITE_GROUP_COLORS,
    GROUP_FALLBACK_PALETTE: SATELLITE_GROUP_FALLBACK_PALETTE,
};

export const ORBIT_CONFIG = {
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
};

// LERP_FACTOR stays below CONTROLS.DAMPING_FACTOR so tracking does not fight orbit damping.
export const FOLLOW_CONFIG = {
    DISTANCE: 0.35,
    LERP_FACTOR: 0.08,
};

export const SEARCH_CONFIG = {
    RESULT_LIMIT: sharedConstants.SEARCH_RESULT_LIMIT,
    MIN_QUERY_LENGTH: sharedConstants.SEARCH_QUERY_MIN_LENGTH,
    DEBOUNCE_MS: 300,
};
