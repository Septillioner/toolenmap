import sharedConstants from '@shared/constants.json';

const STAR_CATALOG = sharedConstants.STAR_CATALOG;

// Distant shell the star field rides on. It must clear the Sun mesh (500) and
// the Moon (~60) so stars always draw behind them, and stay well inside
// SCENE.FAR so the sphere is never clipped.
const STAR_SPHERE_RADIUS = 2000;

// Rebuilding 119k directions is only worth it when proper motion has actually
// moved something. Barnard's Star, the fastest in the catalog, drifts 10.4
// arcsec/year, so 30 days is under 1 arcsec of accumulated error for every star
// while the scene clock can still run at extreme rates without thrashing.
const STAR_PROPER_MOTION_REBUILD_DAYS = 30;

// Apparent size falls off with magnitude. BRIGHTEST_MAGNITUDE anchors the top of
// the ramp (Sirius at -1.44) so the mapping is stable no matter what limit the
// user picks.
const STAR_BRIGHTEST_MAGNITUDE = -1.5;
const STAR_MIN_POINT_SIZE = 1.4;
const STAR_MAX_POINT_SIZE = 7;
const STAR_SIZE_MAGNITUDE_SPAN = 8;
const STAR_SIZE_FALLOFF_EXPONENT = 1.6;

// Faint stars fade rather than shrink below a pixel, which would alias badly.
const STAR_MIN_BRIGHTNESS = 0.32;
const STAR_MAX_BRIGHTNESS = 1;
const STAR_BRIGHTNESS_FALLOFF_EXPONENT = 0.8;

// B-V to RGB. The endpoints are the hot-blue and cool-red extremes the catalog
// actually reaches; stars without a colour index fall back to white.
const STAR_COLOR_INDEX_MIN = -0.4;
const STAR_COLOR_INDEX_MAX = 2;
const STAR_COLOR_BLUE = { r: 0.61, g: 0.71, b: 1 };
const STAR_COLOR_WHITE = { r: 1, g: 1, b: 1 };
const STAR_COLOR_RED = { r: 1, g: 0.71, b: 0.5 };
const STAR_COLOR_NEUTRAL_INDEX = 0.6;

const STAR_RENDER_ORDER = 2;
const STAR_ALPHA_TEST = 0.02;

// Angular radius a click has to land inside to select a star, in CSS pixels.
const STAR_PICK_RADIUS_PX = 14;

// Marker drawn on the selected star so it stays findable when it is fainter
// than the current limiting magnitude.
const STAR_SELECTION_MARKER_SIZE_PX = 26;

export const STAR_CONFIG = {
    SPHERE_RADIUS: STAR_SPHERE_RADIUS,
    PROPER_MOTION_REBUILD_DAYS: STAR_PROPER_MOTION_REBUILD_DAYS,
    BRIGHTEST_MAGNITUDE: STAR_BRIGHTEST_MAGNITUDE,
    MIN_POINT_SIZE: STAR_MIN_POINT_SIZE,
    MAX_POINT_SIZE: STAR_MAX_POINT_SIZE,
    SIZE_MAGNITUDE_SPAN: STAR_SIZE_MAGNITUDE_SPAN,
    SIZE_FALLOFF_EXPONENT: STAR_SIZE_FALLOFF_EXPONENT,
    MIN_BRIGHTNESS: STAR_MIN_BRIGHTNESS,
    MAX_BRIGHTNESS: STAR_MAX_BRIGHTNESS,
    BRIGHTNESS_FALLOFF_EXPONENT: STAR_BRIGHTNESS_FALLOFF_EXPONENT,
    COLOR_INDEX_MIN: STAR_COLOR_INDEX_MIN,
    COLOR_INDEX_MAX: STAR_COLOR_INDEX_MAX,
    COLOR_INDEX_NEUTRAL: STAR_COLOR_NEUTRAL_INDEX,
    COLOR_BLUE: STAR_COLOR_BLUE,
    COLOR_WHITE: STAR_COLOR_WHITE,
    COLOR_RED: STAR_COLOR_RED,
    RENDER_ORDER: STAR_RENDER_ORDER,
    ALPHA_TEST: STAR_ALPHA_TEST,
    PICK_RADIUS_PX: STAR_PICK_RADIUS_PX,
    SELECTION_MARKER_SIZE_PX: STAR_SELECTION_MARKER_SIZE_PX,
    DEFAULT_LIMITING_MAGNITUDE: STAR_CATALOG.DEFAULT_LIMITING_MAGNITUDE,
    MIN_LIMITING_MAGNITUDE: STAR_CATALOG.MIN_LIMITING_MAGNITUDE,
    MAX_LIMITING_MAGNITUDE: STAR_CATALOG.MAX_LIMITING_MAGNITUDE,
    MAX_RENDERED_STARS: STAR_CATALOG.MAX_RENDERED_STARS,
    SEARCH_RESULT_LIMIT: STAR_CATALOG.SEARCH_RESULT_LIMIT,
    SEARCH_QUERY_MIN_LENGTH: STAR_CATALOG.SEARCH_QUERY_MIN_LENGTH,
};
