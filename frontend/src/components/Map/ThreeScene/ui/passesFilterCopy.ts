import { CONFIG } from '../../../../config';

const DEGREES_UNIT = 'degrees';
const ABOVE_HORIZON_SUFFIX = 'above the horizon';

const SPAN_LABELS = ['next 24 hours', 'next 3 days', 'next 7 days'] as const;

const ELEVATION_PRESET_LABEL: Record<number, string> = {
    0: 'Anything above the horizon',
    10: 'Worth watching',
    20: 'Good',
    30: 'Excellent',
};

export const ELEVATION_PRESET_HINT: Record<number, string> = {
    0: 'Includes passes that barely clear rooftops',
    30: 'High overhead, hard to miss',
};

export const ELEVATION_UNIT_LABEL = DEGREES_UNIT;

export const spanLabel = (spanMs: number): string => {
    const index = CONFIG.PASSES.SPAN_OPTIONS_MS.findIndex((option) => option === spanMs);
    return SPAN_LABELS[index] ?? SPAN_LABELS[0];
};

export const elevationPhrase = (minElevationDeg: number): string =>
    `${minElevationDeg} ${DEGREES_UNIT} ${ABOVE_HORIZON_SUFFIX}`;

/** Named preset when the value is one, otherwise the plain phrase. */
export const elevationChoiceLabel = (minElevationDeg: number): string => {
    const presetLabel = ELEVATION_PRESET_LABEL[minElevationDeg];
    if (presetLabel == null) {
        return elevationPhrase(minElevationDeg);
    }
    return `${presetLabel} (${minElevationDeg} ${DEGREES_UNIT})`;
};
