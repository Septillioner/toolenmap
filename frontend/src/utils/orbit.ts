import { CONFIG } from '../config';

const EARTH_RADIUS_KM = 6371;
const SCALE = CONFIG.EARTH.RADIUS / EARTH_RADIUS_KM;
const SCENE_RADIUS_EPSILON = 1e-12;

export const WGS84_EARTH_RADIUS_KM = 6378.137;
export const RADIANS_TO_DEGREES = 180 / Math.PI;
export const MINUTES_PER_DAY = 1440;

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

export function geodeticToSceneCoords(geodetic: GeodeticPosition): SceneCoords {
    const r = CONFIG.EARTH.RADIUS + (geodetic.height * SCALE);
    const phi = geodetic.latitude;
    const theta = geodetic.longitude;

    return {
        x: r * Math.cos(phi) * Math.sin(theta),
        y: r * Math.sin(phi),
        z: r * Math.cos(phi) * Math.cos(theta),
    };
}

export function sceneCoordsToGeodetic(coords: SceneCoords): GeodeticPosition {
    const { x, y, z } = coords;
    const sceneRadius = Math.sqrt(x * x + y * y + z * z);
    if (sceneRadius < SCENE_RADIUS_EPSILON) {
        return {
            latitude: 0,
            longitude: 0,
            height: -WGS84_EARTH_RADIUS_KM,
        };
    }

    const latitude = Math.atan2(y, Math.sqrt(x * x + z * z));
    const longitude = Math.atan2(x, z);
    // WGS84 equatorial radius for display km; scene SCALE still uses mean radius.
    const height = (sceneRadius - CONFIG.EARTH.RADIUS)
        * (WGS84_EARTH_RADIUS_KM / CONFIG.EARTH.RADIUS);

    return { latitude, longitude, height };
}

export function sceneUnitsToKm(sceneDistance: number): number {
    return sceneDistance * (WGS84_EARTH_RADIUS_KM / CONFIG.EARTH.RADIUS);
}

export function getOrbitalPeriodMinutes(meanMotionRadPerMin: number): number {
    const revolutionsPerDay = meanMotionRadPerMin * (MINUTES_PER_DAY / (2 * Math.PI));
    return MINUTES_PER_DAY / revolutionsPerDay;
}
