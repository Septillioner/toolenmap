/**
 * Single Earth-fixed frame: SphereGeometry local (+X = lon 0°, -Z = 90°E) for
 * textured shells, country lines, observer/radar overlays, satellites, and orbits.
 * EarthPickGroup yaw is the only GMST rotation (scene/sun). Do not also yaw
 * satellite.js ECEF/TEME points — TLE geodetic is already Earth-fixed.
 *
 * Three.js Y-up TEME maps Greenwich (local +X) to (cos(gmst), 0, -sin(gmst)),
 * which is Object3D.rotation.y = gmst. Do not add a π offset — that inverts
 * the sunlit hemisphere without moving sats on the texture.
 */
export const earthGroupYawFromGmst = (gmstRad: number): number => gmstRad;
