import type { Transmitter } from '../../../types/transmitter';
import { TRANSMITTER_STATUS_ACTIVE } from '../../../types/transmitter';

/**
 * IEEE radar-band letters, the naming satellite operators actually use for these
 * allocations. The strip spans HF through Ka because that is the full extent of
 * the SatNOGS catalog (roughly 3 MHz to 40 GHz).
 */
export interface RfBand {
    id: string;
    label: string;
    startHz: number;
    endHz: number;
}

const MHZ = 1_000_000;
const GHZ = 1_000_000_000;

export const RF_BANDS: readonly RfBand[] = [
    { id: 'hf', label: 'HF', startHz: 3 * MHZ, endHz: 30 * MHZ },
    { id: 'vhf', label: 'VHF', startHz: 30 * MHZ, endHz: 300 * MHZ },
    { id: 'uhf', label: 'UHF', startHz: 300 * MHZ, endHz: 1 * GHZ },
    { id: 'l', label: 'L', startHz: 1 * GHZ, endHz: 2 * GHZ },
    { id: 's', label: 'S', startHz: 2 * GHZ, endHz: 4 * GHZ },
    { id: 'c', label: 'C', startHz: 4 * GHZ, endHz: 8 * GHZ },
    { id: 'x', label: 'X', startHz: 8 * GHZ, endHz: 12 * GHZ },
    { id: 'ku', label: 'Ku', startHz: 12 * GHZ, endHz: 18 * GHZ },
    { id: 'k', label: 'K', startHz: 18 * GHZ, endHz: 27 * GHZ },
    { id: 'ka', label: 'Ka', startHz: 27 * GHZ, endHz: 40 * GHZ },
];

const SCALE_MIN_HZ = RF_BANDS[0].startHz;
const SCALE_MAX_HZ = RF_BANDS[RF_BANDS.length - 1].endHz;
const SCALE_MIN_LOG = Math.log10(SCALE_MIN_HZ);
const SCALE_MAX_LOG = Math.log10(SCALE_MAX_HZ);
const SCALE_LOG_SPAN = SCALE_MAX_LOG - SCALE_MIN_LOG;
const FRACTION_MIN = 0;
const FRACTION_MAX = 1;

/**
 * Position as a 0..1 fraction of the strip. The scale is logarithmic because the
 * catalog spans seven orders of magnitude - on a linear axis every amateur VHF
 * and UHF payload would collapse onto the left edge.
 */
export const spectrumFraction = (hz: number): number => {
    if (!Number.isFinite(hz) || hz <= 0) {
        return FRACTION_MIN;
    }
    const fraction = (Math.log10(hz) - SCALE_MIN_LOG) / SCALE_LOG_SPAN;
    return Math.min(FRACTION_MAX, Math.max(FRACTION_MIN, fraction));
};

export const bandForFrequency = (hz: number): RfBand | null => {
    if (!Number.isFinite(hz) || hz <= 0) {
        return null;
    }
    return RF_BANDS.find((band) => hz >= band.startHz && hz < band.endHz) ?? null;
};

/** Downlink is what an observer receives, so it drives the strip; uplink-only entries fall back. */
export const transmitterFrequencyHz = (transmitter: Transmitter): number | null =>
    transmitter.downlink_low ?? transmitter.uplink_low ?? null;

export const isTransmitterActive = (transmitter: Transmitter): boolean =>
    transmitter.status === TRANSMITTER_STATUS_ACTIVE;

export interface SpectrumMark {
    uuid: string;
    fraction: number;
    isActive: boolean;
    label: string;
}

export const buildSpectrumMarks = (transmitters: readonly Transmitter[]): SpectrumMark[] => {
    const marks: SpectrumMark[] = [];
    for (const transmitter of transmitters) {
        const hz = transmitterFrequencyHz(transmitter);
        if (hz == null) {
            continue;
        }
        marks.push({
            uuid: transmitter.uuid,
            fraction: spectrumFraction(hz),
            isActive: isTransmitterActive(transmitter),
            label: transmitter.description ?? '',
        });
    }
    return marks;
};

/** Only the bands a satellite actually uses get labelled; the card is too narrow for all ten. */
export const occupiedBands = (transmitters: readonly Transmitter[]): RfBand[] => {
    const occupiedIds = new Set<string>();
    for (const transmitter of transmitters) {
        const hz = transmitterFrequencyHz(transmitter);
        if (hz == null) {
            continue;
        }
        const band = bandForFrequency(hz);
        if (band != null) {
            occupiedIds.add(band.id);
        }
    }
    return RF_BANDS.filter((band) => occupiedIds.has(band.id));
};
