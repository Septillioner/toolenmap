// Cross-domain primitives. Everything here is read by more than one config
// domain, so it must not import from a sibling domain module.

export const EARTH_RADIUS = 1;
export const EARTH_SEGMENTS = 96;

export const DEG_TO_RAD = Math.PI / 180;

export const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const EARTH_MEAN_RADIUS_KM = 6371;
const METERS_PER_KM = 1000;

/** Physical distance to scene units, where `EARTH_RADIUS` is the mean Earth radius. */
export const sceneUnitsFromKm = (km: number): number =>
    km * (EARTH_RADIUS / EARTH_MEAN_RADIUS_KM);

export const sceneUnitsFromMeters = (meters: number): number =>
    sceneUnitsFromKm(meters / METERS_PER_KM);
