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
// List safety cap after RANGE_KM cull, nearest-first. Not the HUD viewport.
const RADAR_MAX_RESULTS = 512;
// Two independent radar cadences. The nearest-set rescan (N-sat cull + top-K)
// and the ring/dash visual scale run here; the HUD list + Az/El publish stays
// on LIST_REFRESH_MS. 33 ms keeps guide-line membership visually immediate
// while cutting the scan to about half of a 60 Hz frame rate.
const RADAR_SCAN_REFRESH_MS = 33;
const RADAR_LIST_REFRESH_MS = 250;
// Scene name labels for in-range satellites, nearest-first. Deliberately below
// the FOV_NAME_MAX_IN_CIRCLE sprite pool (40): outgoing labels keep their slot
// until their fade ends, so the pool needs headroom above the steady-state cap.
const RADAR_MAX_NAME_LABELS = 24;

// Selected-sat nadir overlay (not a real light). Warm spotlight, distinct from
// orbit blue, ground-track pink, footprint amber, and radar green.
const NADIR_COLOR = 0xffffff;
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

export const RADAR_CONFIG = {
    // Closed THREE.Line circles on the globe. WebGPURenderer rejects LineLoop (incl. WebGL2 fallback).
    // RANGE_KM is the outer ring (list cull). GUIDE_SHOW_KM gates origin→sat lines. Not a HUD map.
    // MAX_RESULTS is nearest-first after RANGE_KM; HUD_VISIBLE_ROWS is the scroll viewport only.
    RING_RADII_KM: RADAR_RING_RADII_KM,
    RANGE_KM: RADAR_RING_RADII_KM[RADAR_RING_RADII_KM.length - 1],
    MAX_RESULTS: RADAR_MAX_RESULTS,
    MAX_GUIDE_LINES: RADAR_MAX_GUIDE_LINES,
    MAX_NAME_LABELS: RADAR_MAX_NAME_LABELS,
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
    LIST_REFRESH_MS: RADAR_LIST_REFRESH_MS,
    SCAN_REFRESH_MS: RADAR_SCAN_REFRESH_MS,
    GUIDE_SHOW_KM: RADAR_GUIDE_SHOW_KM,
    GUIDE_OPACITY: RADAR_GUIDE_OPACITY,
    GUIDE_FADE_BAND_KM: RADAR_GUIDE_FADE_BAND_KM,
    GUIDE_DASH_KM: RADAR_GUIDE_DASH_KM,
    GUIDE_GAP_KM: RADAR_GUIDE_GAP_KM,
    GUIDE_FLOW_KM_PER_SEC: RADAR_GUIDE_FLOW_KM_PER_SEC,
};

// Station marker at homePosition. Shown whenever a station exists, not only
// while Radar is open. Geographic radius is fixed; stroke follows the radar
// camera-distance rule so it stays legible when zoomed out.
export const HOME_MARKER_CONFIG = {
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
};

// Selected-satellite coverage footprint: horizon circle at the subsatellite
// point, angular radius lambda = acos(R / (R + h)). Geographic radius is
// never scaled; only the stroke width follows camera distance (radar rule).
export const FOOTPRINT_CONFIG = {
    COLOR: 0xffb454,
    OPACITY: 0.85,
    SEGMENTS: 128,
    STROKE_HALF_SCENE: 0.0012,
    SURFACE_LIFT: 0.005,
    RENDER_ORDER: 997,
};

// Selected-satellite true ground track (per-sample GMST, Earth drift included).
// Earth-fixed once sampled, so it costs nothing per frame; resampled on the
// same scene-time cadence as the selected orbit.
export const GROUND_TRACK_CONFIG = {
    COLOR: 0xff7bd5,
    OPACITY: 0.9,
    SAMPLES: 256,
    SURFACE_LIFT_KM: 25,
    RESAMPLE_SCENE_MS: 30_000,
    RENDER_ORDER: 996,
};

// Selected-satellite nadir spotlight: overlay only, not a PointLight /
// SpotLight (black/neon shells are unlit; 8K night mix is sun-only). Drop
// line + additive pool + marker ring at the live subsatellite point.
export const NADIR_CONFIG = {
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
};

// Selected-satellite fading trail: ring buffer of recent EarthPickGroup-local
// positions; vertex colors fade to the space background toward the tail.
// Samples on wall-clock cadence so the visual length is rate-independent.
export const TRAIL_CONFIG = {
    COLOR: 0x9ad4ff,
    OPACITY: 0.9,
    POINT_COUNT: 120,
    SAMPLE_INTERVAL_MS: 100,
    RENDER_ORDER: 998,
};
