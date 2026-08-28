import { CONFIG } from '../../../../config';
import type { SatellitePass } from '../../../../utils/satellitePasses';

const DEGREE_SYMBOL = '\u00b0';
const TRACK_ARROW = ' \u2192 ';
const UTC_SUFFIX = 'Z';
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MS_PER_MINUTE = MS_PER_SECOND * SECONDS_PER_MINUTE;
const MS_PER_DAY = MS_PER_MINUTE * MINUTES_PER_HOUR * HOURS_PER_DAY;
const CLOCK_PAD = 2;
const UTC_HH_MM_START = 11;
const UTC_HH_MM_END = 16;
const FULL_TURN_DEG = 360;
const MINUTE_UNIT = 'min';
const SECOND_UNIT = 's';
const HOUR_UNIT = 'h';
const MINUTE_SHORT_UNIT = 'm';
const TODAY_LABEL = 'Today';
const TOMORROW_LABEL = 'Tomorrow';

export const AZIMUTH_DECIMALS = 0;
export const ELEVATION_DECIMALS = 0;

const COMPASS_POINTS = CONFIG.PASSES.COMPASS_POINTS;
const COMPASS_SECTOR_DEG = FULL_TURN_DEG / COMPASS_POINTS.length;

const localTimeFormat = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
});
const localDateFormat = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
});
const dayHeadingFormat = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
});

export const formatLocalTime = (atMs: number): string => localTimeFormat.format(new Date(atMs));

export const formatLocalDate = (atMs: number): string => localDateFormat.format(new Date(atMs));

export const formatUtcTime = (atMs: number): string =>
    `${new Date(atMs).toISOString().slice(UTC_HH_MM_START, UTC_HH_MM_END)}${UTC_SUFFIX}`;

export const formatDuration = (durationMs: number): string => {
    const totalSeconds = Math.max(0, Math.round(durationMs / MS_PER_SECOND));
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    return `${minutes}:${String(seconds).padStart(CLOCK_PAD, '0')}`;
};

export const formatDurationLong = (durationMs: number): string => {
    const totalSeconds = Math.max(0, Math.round(durationMs / MS_PER_SECOND));
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    return `${minutes} ${MINUTE_UNIT} ${seconds} ${SECOND_UNIT}`;
};

/**
 * Coarse "hours and minutes" far out, switching to a live m:ss inside the last
 * hour where the exact second starts to matter for actually going outside.
 */
export const formatCountdown = (deltaMs: number): string => {
    const remainingMs = Math.max(0, deltaMs);
    if (remainingMs < CONFIG.PASSES.HERO_COUNTDOWN_MINUTE_THRESHOLD_MS) {
        return formatDuration(remainingMs);
    }
    const totalMinutes = Math.floor(remainingMs / MS_PER_MINUTE);
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    return `${hours}${HOUR_UNIT} ${minutes}${MINUTE_SHORT_UNIT}`;
};

export const formatDegrees = (degrees: number, decimals: number): string =>
    `${degrees.toFixed(decimals)}${DEGREE_SYMBOL}`;

/** Compass point rather than a raw bearing: "NW" is something you can act on. */
export const compassPoint = (azimuthDeg: number): string => {
    const normalized = ((azimuthDeg % FULL_TURN_DEG) + FULL_TURN_DEG) % FULL_TURN_DEG;
    const index = Math.round(normalized / COMPASS_SECTOR_DEG) % COMPASS_POINTS.length;
    return COMPASS_POINTS[index];
};

const passAzimuths = (pass: SatellitePass): number[] => [
    pass.aosAzimuthDeg,
    pass.tcaAzimuthDeg,
    pass.losAzimuthDeg,
];

export const formatAzimuthTrack = (pass: SatellitePass): string =>
    passAzimuths(pass).map(compassPoint).join(TRACK_ARROW);

/** Exact bearings, kept for tooltips where the compass point is too coarse. */
export const formatAzimuthDegrees = (pass: SatellitePass): string =>
    passAzimuths(pass)
        .map((azimuth) => formatDegrees(azimuth, AZIMUTH_DECIMALS))
        .join(TRACK_ARROW);

const startOfLocalDay = (atMs: number): number => {
    const date = new Date(atMs);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
};

export const formatDayHeading = (atMs: number, nowMs: number): string => {
    const dayOffset = Math.round((startOfLocalDay(atMs) - startOfLocalDay(nowMs)) / MS_PER_DAY);
    if (dayOffset === 0) {
        return TODAY_LABEL;
    }
    if (dayOffset === 1) {
        return TOMORROW_LABEL;
    }
    return dayHeadingFormat.format(new Date(atMs));
};

export const elevationBarFraction = (elevationDeg: number): number => {
    const fraction = elevationDeg / CONFIG.PASSES.ELEVATION_BAR_MAX_DEG;
    return Math.min(1, Math.max(0, fraction));
};
