// Cross-domain primitives. Everything here is read by more than one config
// domain, so it must not import from a sibling domain module.

export const EARTH_RADIUS = 1;
export const EARTH_SEGMENTS = 96;

export const DEG_TO_RAD = Math.PI / 180;

export const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

// 96-segment SphereGeometry chord sits this far inside the sphere (equator).
export const EARTH_TESSELLATION_HALF_ANGLE = Math.PI / EARTH_SEGMENTS;
export const EARTH_TESSELLATION_SAGITTA =
    EARTH_RADIUS * (1 - Math.cos(EARTH_TESSELLATION_HALF_ANGLE));
