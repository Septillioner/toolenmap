import type { SceneCoords } from './orbit';

const OBLIQUITY_RAD = 23.44 * (Math.PI / 180);
const SPRING_EQUINOX_DAY = 79;
const DAYS_PER_YEAR = 365.25;
const MS_PER_DAY = 86400000;
const UTC_JANUARY_MONTH_INDEX = 0;
const UTC_YEAR_START_DAY = 1;
const FULL_TURN_RAD = Math.PI * 2;

let cachedUtcYear = -1;
let startOfUtcYearMs = 0;

const startOfUtcYear = (date: Date): number => {
    const utcYear = date.getUTCFullYear();
    if (utcYear !== cachedUtcYear) {
        cachedUtcYear = utcYear;
        startOfUtcYearMs = Date.UTC(utcYear, UTC_JANUARY_MONTH_INDEX, UTC_YEAR_START_DAY);
    }
    return startOfUtcYearMs;
};

/** Mean-sun ecliptic longitude (no equation of time), UTC day-of-year based. */
export const solarLongitudeRad = (date: Date): number => {
    const dayOfYear = (date.getTime() - startOfUtcYear(date)) / MS_PER_DAY;
    return ((dayOfYear - SPRING_EQUINOX_DAY) / DAYS_PER_YEAR) * FULL_TURN_RAD;
};

/**
 * Mean-sun direction in Three.js Y-up (TEME X→scene X, TEME Z→scene Y, TEME Y→scene −Z).
 * Ecliptic longitude λ, latitude 0: equatorial (cos λ, sin λ cos ε, sin λ sin ε).
 * `distance` scales the returned vector; pass 1 for a unit direction.
 */
export const sceneSunDirection = <T extends SceneCoords>(
    date: Date,
    target: T,
    distance = 1,
): T => {
    const longitude = solarLongitudeRad(date);
    const sinLongitude = Math.sin(longitude);
    const temeX = Math.cos(longitude);
    const temeY = sinLongitude * Math.cos(OBLIQUITY_RAD);
    const temeZ = sinLongitude * Math.sin(OBLIQUITY_RAD);
    target.x = temeX * distance;
    target.y = temeZ * distance;
    target.z = -temeY * distance;
    return target;
};
