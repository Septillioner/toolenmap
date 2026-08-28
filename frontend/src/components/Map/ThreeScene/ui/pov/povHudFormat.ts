const DEGREE_DECIMALS = 0;
const RANGE_DECIMALS = 0;
const ALTITUDE_DECIMALS = 0;
const SPEED_DECIMALS = 2;
const PERIOD_DECIMALS = 1;
const COORDINATE_DECIMALS = 2;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const MINUTES_PER_HOUR = 60;
const TIME_PAD_WIDTH = 2;
const TIME_PAD_CHAR = '0';
const PLACEHOLDER = '--';
const FULL_TURN_DEG = 360;

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
const COMPASS_SECTOR_DEG = FULL_TURN_DEG / COMPASS_POINTS.length;

export const wrapDegrees = (degrees: number): number =>
    ((degrees % FULL_TURN_DEG) + FULL_TURN_DEG) % FULL_TURN_DEG;

/** Shortest signed difference from `fromDeg` to `toDeg`, in (-180, 180]. */
export const shortestDegreeDelta = (fromDeg: number, toDeg: number): number => {
    const delta = wrapDegrees(toDeg - fromDeg);
    return delta > FULL_TURN_DEG / 2 ? delta - FULL_TURN_DEG : delta;
};

/** Cardinal label when the heading sits on a compass point, otherwise null. */
export const compassPointLabel = (azimuthDeg: number): string | null => {
    const wrapped = wrapDegrees(azimuthDeg);
    const sector = wrapped / COMPASS_SECTOR_DEG;
    const nearest = Math.round(sector);
    if (Math.abs(sector - nearest) > Number.EPSILON) {
        return null;
    }
    return COMPASS_POINTS[nearest % COMPASS_POINTS.length];
};

export const formatDegrees = (value: number | null): string =>
    value == null || !Number.isFinite(value)
        ? PLACEHOLDER
        : `${value.toFixed(DEGREE_DECIMALS)}\u00b0`;

export const formatAzimuth = (azimuthDeg: number | null): string =>
    azimuthDeg == null || !Number.isFinite(azimuthDeg)
        ? PLACEHOLDER
        : `${wrapDegrees(azimuthDeg).toFixed(DEGREE_DECIMALS)}\u00b0`;

export const formatRangeKm = (rangeKm: number | null): string =>
    rangeKm == null || !Number.isFinite(rangeKm)
        ? PLACEHOLDER
        : `${Math.round(rangeKm).toFixed(RANGE_DECIMALS)} km`;

export const formatAltitudeKm = (altitudeKm: number | null): string =>
    altitudeKm == null || !Number.isFinite(altitudeKm)
        ? PLACEHOLDER
        : `${altitudeKm.toFixed(ALTITUDE_DECIMALS)} km`;

export const formatSpeedKmS = (speedKmS: number | null): string =>
    speedKmS == null || !Number.isFinite(speedKmS)
        ? PLACEHOLDER
        : `${speedKmS.toFixed(SPEED_DECIMALS)} km/s`;

export const formatPeriodMinutes = (periodMinutes: number | null): string =>
    periodMinutes == null || !Number.isFinite(periodMinutes)
        ? PLACEHOLDER
        : `${periodMinutes.toFixed(PERIOD_DECIMALS)} min`;

export const formatGeodetic = (latDeg: number | null, lngDeg: number | null): string => {
    if (latDeg == null || lngDeg == null || !Number.isFinite(latDeg) || !Number.isFinite(lngDeg)) {
        return PLACEHOLDER;
    }
    const latHemisphere = latDeg >= 0 ? 'N' : 'S';
    const lngHemisphere = lngDeg >= 0 ? 'E' : 'W';
    return `${Math.abs(latDeg).toFixed(COORDINATE_DECIMALS)}\u00b0${latHemisphere} ${Math.abs(lngDeg).toFixed(COORDINATE_DECIMALS)}\u00b0${lngHemisphere}`;
};

const padTime = (value: number): string =>
    String(value).padStart(TIME_PAD_WIDTH, TIME_PAD_CHAR);

/** `MM:SS` under an hour, `H:MM:SS` above it. Negative spans clamp to zero. */
export const formatCountdown = (durationMs: number | null): string => {
    if (durationMs == null || !Number.isFinite(durationMs)) {
        return PLACEHOLDER;
    }
    const totalSeconds = Math.max(0, Math.round(durationMs / MS_PER_SECOND));
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    const totalMinutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    if (hours > 0) {
        return `${hours}:${padTime(minutes)}:${padTime(seconds)}`;
    }
    return `${padTime(minutes)}:${padTime(seconds)}`;
};

/** Coarse `12m` / `3h 05m` form for an approach that is still far away. */
export const formatCoarseCountdown = (durationMs: number | null): string => {
    if (durationMs == null || !Number.isFinite(durationMs)) {
        return PLACEHOLDER;
    }
    const totalMinutes = Math.max(
        0,
        Math.round(durationMs / (MS_PER_SECOND * SECONDS_PER_MINUTE)),
    );
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    if (hours > 0) {
        return `${hours}h ${padTime(minutes)}m`;
    }
    return `${minutes}m`;
};
