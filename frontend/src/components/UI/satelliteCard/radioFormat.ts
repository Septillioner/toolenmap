import { MISSING_VALUE } from './satelliteCardParts';

/**
 * ISO 80000-1 number and unit typography:
 * - a space separates the value from the unit symbol (non-breaking, so a
 *   frequency never wraps away from its unit),
 * - digits are grouped in threes outward from the decimal marker using a thin
 *   space, never a comma,
 * - trailing zeros are dropped because they would claim precision the source
 *   does not have.
 *
 * Scaling is done on the digit string rather than by dividing, so an exact
 * integer count of hertz stays exact instead of picking up binary float error.
 */
const NARROW_NO_BREAK_SPACE = '\u202F';
const NO_BREAK_SPACE = '\u00A0';
const RANGE_DASH = '\u2013';
const DECIMAL_MARKER = '.';
const GROUP_SIZE = 3;
// ISO 80000-1 leaves four-digit integers ungrouped; fractions group from the marker.
const INTEGER_GROUPING_MIN_DIGITS = 5;
const FRACTION_GROUPING_MIN_DIGITS = 4;
const TRAILING_ZEROS_PATTERN = /0+$/;

const HERTZ_UNIT_SYMBOL = 'Hz';
const BAUD_UNIT_SYMBOL = 'Bd';
const BAUD_FRACTION_DIGITS = 1;

interface ScaledUnit {
    symbol: string;
    decimalExponent: number;
}

const FREQUENCY_UNITS: readonly ScaledUnit[] = [
    { symbol: 'GHz', decimalExponent: 9 },
    { symbol: 'MHz', decimalExponent: 6 },
    { symbol: 'kHz', decimalExponent: 3 },
    { symbol: HERTZ_UNIT_SYMBOL, decimalExponent: 0 },
];

const groupDigitsFromRight = (digits: string): string => {
    if (digits.length < INTEGER_GROUPING_MIN_DIGITS) {
        return digits;
    }
    const groups: string[] = [];
    for (let end = digits.length; end > 0; end -= GROUP_SIZE) {
        groups.unshift(digits.slice(Math.max(0, end - GROUP_SIZE), end));
    }
    return groups.join(NARROW_NO_BREAK_SPACE);
};

const groupDigitsFromLeft = (digits: string): string => {
    if (digits.length < FRACTION_GROUPING_MIN_DIGITS) {
        return digits;
    }
    const groups: string[] = [];
    for (let start = 0; start < digits.length; start += GROUP_SIZE) {
        groups.push(digits.slice(start, start + GROUP_SIZE));
    }
    return groups.join(NARROW_NO_BREAK_SPACE);
};

const selectFrequencyUnit = (magnitudeHz: number): ScaledUnit =>
    FREQUENCY_UNITS.find(
        (unit) => magnitudeHz >= 10 ** unit.decimalExponent,
    ) ?? FREQUENCY_UNITS[FREQUENCY_UNITS.length - 1];

/** Shifts the decimal marker left by `decimalExponent` places on the digit string. */
const splitScaledDigits = (magnitudeHz: number, decimalExponent: number) => {
    const digits = String(magnitudeHz).padStart(decimalExponent + 1, '0');
    const markerIndex = digits.length - decimalExponent;
    return {
        integerDigits: digits.slice(0, markerIndex),
        fractionDigits: digits.slice(markerIndex),
    };
};

const composeQuantity = (
    integerDigits: string,
    fractionDigits: string,
    unitSymbol: string,
    sign: string,
): string => {
    const significantFraction = fractionDigits.replace(TRAILING_ZEROS_PATTERN, '');
    const groupedInteger = groupDigitsFromRight(integerDigits);
    const value = significantFraction === ''
        ? groupedInteger
        : `${groupedInteger}${DECIMAL_MARKER}${groupDigitsFromLeft(significantFraction)}`;
    return `${sign}${value}${NO_BREAK_SPACE}${unitSymbol}`;
};

export const formatFrequencyHz = (hz: number | null): string => {
    if (hz == null || !Number.isFinite(hz)) {
        return MISSING_VALUE;
    }
    const magnitudeHz = Math.abs(Math.trunc(hz));
    const unit = selectFrequencyUnit(magnitudeHz);
    const { integerDigits, fractionDigits } = splitScaledDigits(magnitudeHz, unit.decimalExponent);
    return composeQuantity(integerDigits, fractionDigits, unit.symbol, hz < 0 ? '-' : '');
};

/**
 * A transmitter with a distinct high bound is a transponder passband, so both
 * edges matter; equal or missing bounds collapse to the single centre value.
 */
export const formatFrequencyRangeHz = (
    lowHz: number | null,
    highHz: number | null,
): string => {
    if (lowHz == null && highHz == null) {
        return MISSING_VALUE;
    }
    if (lowHz == null || highHz == null || lowHz === highHz) {
        return formatFrequencyHz(lowHz ?? highHz);
    }
    return `${formatFrequencyHz(lowHz)}${NO_BREAK_SPACE}${RANGE_DASH} ${formatFrequencyHz(highHz)}`;
};

/** Baud is a unit of symbol rate; its SI-style symbol is Bd, not bps. */
export const formatBaud = (baud: number | null): string => {
    if (baud == null || !Number.isFinite(baud) || baud <= 0) {
        return MISSING_VALUE;
    }
    if (Number.isInteger(baud)) {
        return `${groupDigitsFromRight(String(baud))}${NO_BREAK_SPACE}${BAUD_UNIT_SYMBOL}`;
    }
    const [integerDigits, fractionDigits = ''] = baud
        .toFixed(BAUD_FRACTION_DIGITS)
        .split(DECIMAL_MARKER);
    return composeQuantity(integerDigits, fractionDigits, BAUD_UNIT_SYMBOL, '');
};
