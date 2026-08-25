import { CONFIG } from '../config';

const EARTH_RADIUS_KM = 6371;
const SCALE = CONFIG.EARTH.RADIUS / EARTH_RADIUS_KM;
const SCENE_RADIUS_EPSILON = 1e-12;

export const WGS84_EARTH_RADIUS_KM = 6378.137;
export const WGS84_MU_KM3_S2 = 398600.4418;
export const RADIANS_TO_DEGREES = 180 / Math.PI;
export const MINUTES_PER_DAY = 1440;
export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_DAY = MINUTES_PER_DAY * SECONDS_PER_MINUTE;
export const TWO_PI = Math.PI * 2;

export const LEO_MIN_ALTITUDE_KM = 180;
export const LEO_MAX_ALTITUDE_KM = 2000;
export const GEO_NOMINAL_ALTITUDE_KM = 35786;
export const HEO_COLOR_MAX_MULTIPLIER = 2;
export const HEO_COLOR_MAX_KM = GEO_NOMINAL_ALTITUDE_KM * HEO_COLOR_MAX_MULTIPLIER;
export const TLE_INCLINATION_MIN_DEG = 0;
export const TLE_INCLINATION_MAX_DEG = 180;
export const GEO_ALTITUDE_HALF_BAND_KM = 500;
export const GEO_MIN_ALTITUDE_KM = GEO_NOMINAL_ALTITUDE_KM - GEO_ALTITUDE_HALF_BAND_KM;
export const GEO_MAX_ALTITUDE_KM = GEO_NOMINAL_ALTITUDE_KM + GEO_ALTITUDE_HALF_BAND_KM;

export type OrbitalRegime = 'leo' | 'meo' | 'geo' | 'beyond';

export interface GeodeticPosition {
    latitude: number;
    longitude: number;
    height: number;
}

export interface SceneCoords {
    x: number;
    y: number;
    z: number;
}

/**
 * EarthPickGroup-local cartesian matching Three.js SphereGeometry / equirect UV:
 * +X = lon 0°, -Z = lon 90°E. Same axes as `sphereGeometryLatLngToLocal`.
 * World placement is this vector times EarthPickGroup's GMST yaw — do not yaw here.
 */
export function sphereGeometryCartesianFromLatLngRad(
    latitudeRad: number,
    longitudeRad: number,
    radius: number,
): SceneCoords {
    const horizontalRadius = radius * Math.cos(latitudeRad);
    return {
        x: horizontalRadius * Math.cos(longitudeRad),
        y: radius * Math.sin(latitudeRad),
        z: -horizontalRadius * Math.sin(longitudeRad),
    };
}

/**
 * TLE geodetic (satellite.js radians) → EarthPickGroup-local scene coords.
 * Same axes as SphereGeometry UV. Do not apply GMST here — the pick group yaws.
 */
export function geodeticToEarthPickLocal(geodetic: GeodeticPosition): SceneCoords {
    const radius = CONFIG.EARTH.RADIUS + (geodetic.height * SCALE);
    return sphereGeometryCartesianFromLatLngRad(
        geodetic.latitude,
        geodetic.longitude,
        radius,
    );
}

export function sceneCoordsToGeodetic(
    coords: SceneCoords,
    target?: GeodeticPosition,
): GeodeticPosition {
    const { x, y, z } = coords;
    const sceneRadius = Math.sqrt(x * x + y * y + z * z);
    if (sceneRadius < SCENE_RADIUS_EPSILON) {
        const fallback = target ?? { latitude: 0, longitude: 0, height: 0 };
        fallback.latitude = 0;
        fallback.longitude = 0;
        fallback.height = -WGS84_EARTH_RADIUS_KM;
        return fallback;
    }

    const horizontalRadius = Math.sqrt(x * x + z * z);
    const latitude = Math.atan2(y, horizontalRadius);
    const longitude = Math.atan2(-z, x);
    const height = (sceneRadius - CONFIG.EARTH.RADIUS)
        * (WGS84_EARTH_RADIUS_KM / CONFIG.EARTH.RADIUS);

    const out = target ?? { latitude: 0, longitude: 0, height: 0 };
    out.latitude = latitude;
    out.longitude = longitude;
    out.height = height;
    return out;
}

export function sceneUnitsToKm(sceneDistance: number): number {
    return sceneDistance * (WGS84_EARTH_RADIUS_KM / CONFIG.EARTH.RADIUS);
}

export function getOrbitalPeriodMinutes(meanMotionRadPerMin: number): number {
    const revolutionsPerDay = meanMotionRadPerMin * (MINUTES_PER_DAY / TWO_PI);
    return MINUTES_PER_DAY / revolutionsPerDay;
}

export function sceneAltitudeKmFromPosition(x: number, y: number, z: number): number {
    const sceneRadius = Math.sqrt(x * x + y * y + z * z);
    if (!Number.isFinite(sceneRadius) || sceneRadius < SCENE_RADIUS_EPSILON) {
        return Number.NaN;
    }
    return (sceneRadius - CONFIG.EARTH.RADIUS) * (WGS84_EARTH_RADIUS_KM / CONFIG.EARTH.RADIUS);
}

export function meanAltitudeKmFromMeanMotionRevPerDay(meanMotionRevPerDay: number): number {
    if (!Number.isFinite(meanMotionRevPerDay) || meanMotionRevPerDay <= 0) {
        return Number.NaN;
    }
    const meanMotionRadPerSec = meanMotionRevPerDay * TWO_PI / SECONDS_PER_DAY;
    const semiMajorAxisKm = Math.cbrt(WGS84_MU_KM3_S2 / (meanMotionRadPerSec * meanMotionRadPerSec));
    return semiMajorAxisKm - WGS84_EARTH_RADIUS_KM;
}

export function classifyOrbitalRegime(altitudeKm: number): OrbitalRegime | null {
    if (!Number.isFinite(altitudeKm)) {
        return null;
    }
    if (altitudeKm < LEO_MAX_ALTITUDE_KM) {
        return 'leo';
    }
    if (altitudeKm < GEO_MIN_ALTITUDE_KM) {
        return 'meo';
    }
    if (altitudeKm <= GEO_MAX_ALTITUDE_KM) {
        return 'geo';
    }
    return 'beyond';
}
