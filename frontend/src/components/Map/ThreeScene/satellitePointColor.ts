import { getCelestrakGroupLabel } from '../../../types/celestrakGroups';
import { CONFIG } from '../../../config';
import type { Satellite, SatelliteColorMode } from '../../../types/satellite';
import {
    GEO_NOMINAL_ALTITUDE_KM,
    HEO_COLOR_MAX_KM,
    LEO_MAX_ALTITUDE_KM,
    LEO_MIN_ALTITUDE_KM,
    TLE_INCLINATION_MAX_DEG,
    TLE_INCLINATION_MIN_DEG,
    sceneAltitudeKmFromPosition,
} from '../../../utils/orbit';

export const SATELLITE_POSITION_COMPONENTS = 3;
export const SATELLITE_COLOR_COMPONENTS = 3;
export const SATELLITE_INSTANCE_COLOR_TSL_TYPE = 'vec3';

const COLOR_CHANNEL_MAX = 255;
const RGB_SHIFT_RED = 16;
const RGB_SHIFT_GREEN = 8;
const HEX_PAD_LENGTH = 6;

const SRGB_LINEAR_CUTOFF = 0.04045;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_GAMMA = 2.4;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;

export const SPECTRUM_COLOR_RED = 0xff0000;
export const SPECTRUM_COLOR_ORANGE = 0xff8000;
export const SPECTRUM_COLOR_YELLOW = 0xffff00;
export const SPECTRUM_COLOR_GREEN = 0x00ff00;
export const SPECTRUM_COLOR_CYAN = 0x00ffff;
export const SPECTRUM_COLOR_BLUE = 0x0000ff;

export const SPECTRUM_STOP_HEX = [
    SPECTRUM_COLOR_RED,
    SPECTRUM_COLOR_ORANGE,
    SPECTRUM_COLOR_YELLOW,
    SPECTRUM_COLOR_GREEN,
    SPECTRUM_COLOR_CYAN,
    SPECTRUM_COLOR_BLUE,
] as const;

export const INCLINATION_COLOR_MIN_DEG = TLE_INCLINATION_MIN_DEG;
export const INCLINATION_COLOR_MAX_DEG = TLE_INCLINATION_MAX_DEG;

export const ALTITUDE_SPECTRUM_MIN_KM = LEO_MIN_ALTITUDE_KM;
export const ALTITUDE_SPECTRUM_LEO_MAX_KM = LEO_MAX_ALTITUDE_KM;
export const ALTITUDE_SPECTRUM_GEO_KM = GEO_NOMINAL_ALTITUDE_KM;
export const ALTITUDE_SPECTRUM_HEO_MAX_KM = HEO_COLOR_MAX_KM;

const ALTITUDE_REGIME_BAND_COUNT = 3;
export const ALTITUDE_SPECTRUM_LEO_END_T = 1 / ALTITUDE_REGIME_BAND_COUNT;
export const ALTITUDE_SPECTRUM_GEO_T = 2 / ALTITUDE_REGIME_BAND_COUNT;

const RANGE_SEPARATOR = '\u2013';
const KM_UNIT_SUFFIX = ' km';
const HEO_RANGE_PREFIX = '>';
const DEGREE_SYMBOL = '\u00b0';
const INCLINATION_LEGEND_TITLE = 'Inclination';
const INCLINATION_LEGEND_MID_DEG =
    (INCLINATION_COLOR_MIN_DEG + INCLINATION_COLOR_MAX_DEG) / 2;
const INCLINATION_LEGEND_TICK_DEG = [
    INCLINATION_COLOR_MIN_DEG,
    INCLINATION_LEGEND_MID_DEG,
    INCLINATION_COLOR_MAX_DEG,
] as const;

type Rgb01 = readonly [number, number, number];

export type ColorScaleId = 'inclination' | 'altitude';

export interface ColorScaleTick {
    fraction: number;
    label: string;
}

export interface ColorScaleLegendRow {
    groupId?: string;
    label: string;
    range: string;
    swatchCss: string;
}

export interface ColorScaleLegendModel {
    title: string;
    gradientCss: string;
    ticks: ColorScaleTick[];
    rows: ColorScaleLegendRow[];
    markers: ColorScaleTick[];
}

const unpackSrgb = (hex: number): Rgb01 => [
    ((hex >> RGB_SHIFT_RED) & COLOR_CHANNEL_MAX) / COLOR_CHANNEL_MAX,
    ((hex >> RGB_SHIFT_GREEN) & COLOR_CHANNEL_MAX) / COLOR_CHANNEL_MAX,
    (hex & COLOR_CHANNEL_MAX) / COLOR_CHANNEL_MAX,
];

const srgbChannelToLinear = (channel: number): number => {
    if (channel <= SRGB_LINEAR_CUTOFF) {
        return channel / SRGB_LINEAR_DIVISOR;
    }
    return ((channel + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA;
};

const srgbToLinearRgb = (srgb: Rgb01): Rgb01 => [
    srgbChannelToLinear(srgb[0]),
    srgbChannelToLinear(srgb[1]),
    srgbChannelToLinear(srgb[2]),
];

const DEFAULT_RGB = srgbToLinearRgb(unpackSrgb(CONFIG.SATELLITE.COLOR));
const SPECTRUM_STOP_SRGB: Rgb01[] = SPECTRUM_STOP_HEX.map(unpackSrgb);
const SPECTRUM_STOP_LINEAR: Rgb01[] = SPECTRUM_STOP_SRGB.map(srgbToLinearRgb);

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const clamp01 = (value: number): number => clamp(value, 0, 1);

const interpolateChannel = (from: number, to: number, t: number): number => from + (to - from) * t;

const interpolateRgb = (from: Rgb01, to: Rgb01, t: number): Rgb01 => [
    interpolateChannel(from[0], to[0], t),
    interpolateChannel(from[1], to[1], t),
    interpolateChannel(from[2], to[2], t),
];

const spectrumStopsAtT = (t: number, stops: readonly Rgb01[]): Rgb01 => {
    const clamped = clamp01(t);
    const lastIndex = stops.length - 1;
    const scaled = clamped * lastIndex;
    const index = Math.min(Math.floor(scaled), lastIndex - 1);
    const localT = scaled - index;
    const prev = stops[index];
    const next = stops[index + 1];
    if (!prev || !next) {
        return DEFAULT_RGB;
    }
    return interpolateRgb(prev, next, localT);
};

const spectrumRgbAtT = (t: number): Rgb01 => spectrumStopsAtT(t, SPECTRUM_STOP_LINEAR);

const spectrumSrgbAtT = (t: number): Rgb01 => spectrumStopsAtT(t, SPECTRUM_STOP_SRGB);

const srgbToCss = (rgb: Rgb01): string => {
    const toByte = (channel: number): number => Math.round(clamp01(channel) * COLOR_CHANNEL_MAX);
    return `rgb(${toByte(rgb[0])}, ${toByte(rgb[1])}, ${toByte(rgb[2])})`;
};

const spectrumBandGradientCss = (startT: number, endT: number): string =>
    `linear-gradient(90deg, ${srgbToCss(spectrumSrgbAtT(startT))}, ${srgbToCss(spectrumSrgbAtT(endT))})`;

const mapRangeToT = (
    value: number,
    fromMin: number,
    fromMax: number,
    toMin: number,
    toMax: number,
): number => {
    const fromSpan = fromMax - fromMin;
    if (fromSpan <= 0) {
        return toMin;
    }
    const localT = clamp01((value - fromMin) / fromSpan);
    return toMin + (toMax - toMin) * localT;
};

const inclinationToSpectrumT = (inclinationDeg: number): number => {
    const span = INCLINATION_COLOR_MAX_DEG - INCLINATION_COLOR_MIN_DEG;
    if (span <= 0) {
        return 0;
    }
    return clamp01((inclinationDeg - INCLINATION_COLOR_MIN_DEG) / span);
};

const altitudeToSpectrumT = (altitudeKm: number): number => {
    if (altitudeKm <= ALTITUDE_SPECTRUM_MIN_KM) {
        return 0;
    }
    if (altitudeKm <= ALTITUDE_SPECTRUM_LEO_MAX_KM) {
        return mapRangeToT(
            altitudeKm,
            ALTITUDE_SPECTRUM_MIN_KM,
            ALTITUDE_SPECTRUM_LEO_MAX_KM,
            0,
            ALTITUDE_SPECTRUM_LEO_END_T,
        );
    }
    if (altitudeKm <= ALTITUDE_SPECTRUM_GEO_KM) {
        return mapRangeToT(
            altitudeKm,
            ALTITUDE_SPECTRUM_LEO_MAX_KM,
            ALTITUDE_SPECTRUM_GEO_KM,
            ALTITUDE_SPECTRUM_LEO_END_T,
            ALTITUDE_SPECTRUM_GEO_T,
        );
    }
    return mapRangeToT(
        altitudeKm,
        ALTITUDE_SPECTRUM_GEO_KM,
        ALTITUDE_SPECTRUM_HEO_MAX_KM,
        ALTITUDE_SPECTRUM_GEO_T,
        1,
    );
};

const writeRgb = (target: Float32Array, index: number, rgb: Rgb01): void => {
    const offset = index * SATELLITE_COLOR_COMPONENTS;
    target[offset] = rgb[0];
    target[offset + 1] = rgb[1];
    target[offset + 2] = rgb[2];
};

export const hexColorToCss = (hex: number): string =>
    `#${hex.toString(16).padStart(HEX_PAD_LENGTH, '0')}`;

export const SPECTRUM_CSS_GRADIENT = `linear-gradient(90deg, ${SPECTRUM_STOP_HEX.map(hexColorToCss).join(', ')})`;

const formatAltitudeKm = (altitudeKm: number): string => `${altitudeKm}`;

const formatAltitudeRangeKm = (minKm: number, maxKm: number): string =>
    `${formatAltitudeKm(minKm)}${RANGE_SEPARATOR}${formatAltitudeKm(maxKm)}${KM_UNIT_SUFFIX}`;

const formatAltitudePointKm = (altitudeKm: number): string =>
    `${formatAltitudeKm(altitudeKm)}${KM_UNIT_SUFFIX}`;

const formatAltitudeAboveKm = (altitudeKm: number): string =>
    `${HEO_RANGE_PREFIX}${formatAltitudeKm(altitudeKm)}${KM_UNIT_SUFFIX}`;

const emptyLegendExtras = {
    rows: [] as ColorScaleLegendRow[],
    markers: [] as ColorScaleTick[],
};

export const getColorScaleLegendModel = (mode: ColorScaleId): ColorScaleLegendModel => {
    if (mode === 'inclination') {
        const span = INCLINATION_COLOR_MAX_DEG - INCLINATION_COLOR_MIN_DEG;
        return {
            title: INCLINATION_LEGEND_TITLE,
            gradientCss: SPECTRUM_CSS_GRADIENT,
            ticks: INCLINATION_LEGEND_TICK_DEG.map((deg) => ({
                fraction: span <= 0 ? 0 : (deg - INCLINATION_COLOR_MIN_DEG) / span,
                label: `${deg}${DEGREE_SYMBOL}`,
            })),
            ...emptyLegendExtras,
        };
    }

    return {
        title: 'Altitude',
        gradientCss: SPECTRUM_CSS_GRADIENT,
        ticks: [],
        markers: [
            {
                fraction: ALTITUDE_SPECTRUM_GEO_T,
                label: 'GEO',
            },
        ],
        rows: [
            {
                label: 'LEO',
                range: formatAltitudeRangeKm(ALTITUDE_SPECTRUM_MIN_KM, ALTITUDE_SPECTRUM_LEO_MAX_KM),
                swatchCss: spectrumBandGradientCss(0, ALTITUDE_SPECTRUM_LEO_END_T),
            },
            {
                label: 'MEO',
                range: formatAltitudeRangeKm(ALTITUDE_SPECTRUM_LEO_MAX_KM, ALTITUDE_SPECTRUM_GEO_KM),
                swatchCss: spectrumBandGradientCss(ALTITUDE_SPECTRUM_LEO_END_T, ALTITUDE_SPECTRUM_GEO_T),
            },
            {
                label: 'GEO',
                range: formatAltitudePointKm(ALTITUDE_SPECTRUM_GEO_KM),
                swatchCss: srgbToCss(spectrumSrgbAtT(ALTITUDE_SPECTRUM_GEO_T)),
            },
            {
                label: 'HEO',
                range: formatAltitudeAboveKm(ALTITUDE_SPECTRUM_GEO_KM),
                swatchCss: spectrumBandGradientCss(ALTITUDE_SPECTRUM_GEO_T, 1),
            },
        ],
    };
};

const writeDefaultSatelliteColors = (colors: Float32Array, count: number): void => {
    for (let i = 0; i < count; i++) {
        writeRgb(colors, i, DEFAULT_RGB);
    }
};

const writeInclinationSatelliteColors = (
    colors: Float32Array,
    satellites: Satellite[],
    count: number,
): void => {
    for (let i = 0; i < count; i++) {
        const inclinationDeg = satellites[i].inclination;
        if (!Number.isFinite(inclinationDeg)) {
            writeRgb(colors, i, DEFAULT_RGB);
            continue;
        }
        writeRgb(colors, i, spectrumRgbAtT(inclinationToSpectrumT(inclinationDeg)));
    }
};

export const writeAltitudeSatelliteColors = (
    colors: Float32Array,
    positions: Float32Array,
    count: number,
): void => {
    for (let i = 0; i < count; i++) {
        const idx = i * SATELLITE_POSITION_COMPONENTS;
        const altitudeKm = sceneAltitudeKmFromPosition(
            positions[idx],
            positions[idx + 1],
            positions[idx + 2],
        );
        if (!Number.isFinite(altitudeKm)) {
            writeRgb(colors, i, DEFAULT_RGB);
            continue;
        }
        writeRgb(colors, i, spectrumRgbAtT(altitudeToSpectrumT(altitudeKm)));
    }
};

export interface SatelliteGroupColorAssignment {
    group: string;
    colorHex: number;
    satelliteCount: number;
}

/** Distinct groups in first-encounter order: pinned groups keep their fixed color, the rest cycle the fallback palette. */
export const buildSatelliteGroupColorAssignments = (
    satellites: readonly Satellite[],
): SatelliteGroupColorAssignment[] => {
    const namedColors = CONFIG.SATELLITE.GROUP_COLORS;
    const palette = CONFIG.SATELLITE.GROUP_FALLBACK_PALETTE;
    const assignmentByGroup = new Map<string, SatelliteGroupColorAssignment>();
    let fallbackIndex = 0;

    for (const sat of satellites) {
        const group = sat.group;
        if (!group) {
            continue;
        }
        const existing = assignmentByGroup.get(group);
        if (existing) {
            existing.satelliteCount += 1;
            continue;
        }
        let colorHex = namedColors[group];
        if (colorHex === undefined) {
            colorHex = palette[fallbackIndex % palette.length];
            fallbackIndex += 1;
        }
        assignmentByGroup.set(group, { group, colorHex, satelliteCount: 1 });
    }

    return [...assignmentByGroup.values()];
};

const writeGroupSatelliteColors = (
    colors: Float32Array,
    satellites: Satellite[],
    count: number,
): void => {
    const assignments = buildSatelliteGroupColorAssignments(satellites);
    const rgbByGroup = new Map<string, Rgb01>();
    for (const assignment of assignments) {
        rgbByGroup.set(assignment.group, srgbToLinearRgb(unpackSrgb(assignment.colorHex)));
    }
    for (let i = 0; i < count; i++) {
        const group = satellites[i].group;
        const rgb = group ? rgbByGroup.get(group) : undefined;
        writeRgb(colors, i, rgb ?? DEFAULT_RGB);
    }
};

export const getGroupColorLegendRows = (
    satellites: readonly Satellite[],
): ColorScaleLegendRow[] =>
    buildSatelliteGroupColorAssignments(satellites).map((assignment) => ({
        groupId: assignment.group,
        label: getCelestrakGroupLabel(assignment.group),
        range: `${assignment.satelliteCount}`,
        swatchCss: hexColorToCss(assignment.colorHex),
    }));

export const groupSwatchCssById = (
    rows: readonly ColorScaleLegendRow[],
): ReadonlyMap<string, string> => {
    const swatchById = new Map<string, string>();
    for (const row of rows) {
        if (row.groupId) {
            swatchById.set(row.groupId, row.swatchCss);
        }
    }
    return swatchById;
};

export const getGroupColorScaleLegendModel = (
    rows: ColorScaleLegendRow[],
): ColorScaleLegendModel => ({
    title: 'Group',
    gradientCss: '',
    ticks: [],
    markers: [],
    rows,
});

export const writeSatellitePointColors = (
    colors: Float32Array,
    mode: SatelliteColorMode,
    satellites: Satellite[],
    positions: Float32Array,
): void => {
    const count = Math.min(
        satellites.length,
        colors.length / SATELLITE_COLOR_COMPONENTS,
        positions.length / SATELLITE_POSITION_COMPONENTS,
    );
    if (mode === 'inclination') {
        writeInclinationSatelliteColors(colors, satellites, count);
        return;
    }
    if (mode === 'altitude') {
        writeAltitudeSatelliteColors(colors, positions, count);
        return;
    }
    if (mode === 'group') {
        writeGroupSatelliteColors(colors, satellites, count);
        return;
    }
    writeDefaultSatelliteColors(colors, count);
};

const GROUP_SWATCH_GRADIENT = `linear-gradient(90deg, ${
    Object.values(CONFIG.SATELLITE.GROUP_COLORS).map(hexColorToCss).join(', ')
})`;

export const SATELLITE_COLOR_MODE_SWATCH: Record<SatelliteColorMode, string> = {
    default: hexColorToCss(CONFIG.SATELLITE.COLOR),
    inclination: SPECTRUM_CSS_GRADIENT,
    altitude: SPECTRUM_CSS_GRADIENT,
    group: GROUP_SWATCH_GRADIENT,
};
