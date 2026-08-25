/**
 * Single Earth-fixed frame: SphereGeometry local (+X = lon 0°, -Z = 90°E) for
 * textured shells, country lines, observer/radar overlays, satellites, and orbits.
 * EarthPickGroup yaw is the only GMST rotation (scene/sun). Do not also yaw
 * satellite.js ECEF/TEME points — TLE geodetic is already Earth-fixed.
 */
export const EARTH_GMST_YAW_OFFSET_RAD = Math.PI;

export const earthGroupYawFromGmst = (gmstRad: number): number =>
    gmstRad - EARTH_GMST_YAW_OFFSET_RAD;
