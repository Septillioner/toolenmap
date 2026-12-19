import { MS_PER_DAY, MS_PER_HOUR } from './base';

const TOOLS_HUD_VISIBLE_ROWS = 8;
const TOOLS_HUD_WIDTH_PX = 300;
const TOOLS_LOOK_ANGLE_DECIMALS = 0;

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

// Shared observer / geolocation. Radar range lives on CONFIG.RADAR.
export const TOOLS_CONFIG = {
    DEFAULT_ID: 'none' as const,
    DEFAULT_OBSERVER_ALT_M: 0,
    HUD_VISIBLE_ROWS: TOOLS_HUD_VISIBLE_ROWS,
    HUD_WIDTH_PX: TOOLS_HUD_WIDTH_PX,
    LOOK_ANGLE_DECIMALS: TOOLS_LOOK_ANGLE_DECIMALS,
    SCENE_TIME_TICK_MS: 1000,
    GEOLOCATION_TIMEOUT_MS: 8000,
    GEOLOCATION_MAXIMUM_AGE_MS: 300000,
    GEOLOCATION_ENABLE_HIGH_ACCURACY: false,
};

// Geometric passes over homePosition: the satellite is above MIN_ELEVATION.
// Optical visibility (observer in darkness, satellite sunlit) is out of scope,
// so the HUD never claims a pass is "visible".
export const PASSES_CONFIG = {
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
};
