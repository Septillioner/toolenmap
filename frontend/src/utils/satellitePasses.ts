import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import { CONFIG } from '../config';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import type { Satellite } from '../types/satellite';
import { lookAnglesFromEcf } from './lookAngles';
import { getTLE } from './tle';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TERNARY_THIRD = 3;
const BISECTION_HALF = 2;
// 30 minutes of coarse steps: longer than any low-Earth-orbit pass.
const MAX_BACKWARD_STEPS = 60;

export interface SatellitePass {
    aosMs: number;
    tcaMs: number;
    losMs: number;
    durationMs: number;
    maxElevationDeg: number;
    aosAzimuthDeg: number;
    tcaAzimuthDeg: number;
    losAzimuthDeg: number;
    isInProgress: boolean;
}

export interface SatellitePassSearch {
    fromMs: number;
    spanMs: number;
    minElevationDeg: number;
    maxResults: number;
}

interface TopocentricSample {
    azimuthDeg: number;
    elevationDeg: number;
}

/**
 * Builds the SGP4 record once per search; every sample reuses it.
 * Returns null when the TLE cannot be parsed or SGP4 rejects it.
 */
export const createSatRec = (satelliteObj: Satellite): SatRec | null => {
    const { line1, line2 } = getTLE(satelliteObj);
    try {
        const satrec = satellite.twoline2satrec(line1, line2);
        return satrec.error === 0 ? satrec : null;
    } catch {
        return null;
    }
};

export const tleEpochAgeDays = (satelliteObj: Satellite, nowMs: number): number | null => {
    const epochMs = new Date(satelliteObj.epoch).getTime();
    if (!Number.isFinite(epochMs)) {
        return null;
    }
    return (nowMs - epochMs) / MS_PER_DAY;
};

const sampleAt = (
    satrec: SatRec,
    observer: ObserverLocation,
    atMs: number,
): TopocentricSample | null => {
    const when = new Date(atMs);
    const propagated = satellite.propagate(satrec, when);
    const positionEci = propagated?.position;
    if (!positionEci || typeof positionEci === 'boolean') {
        return null;
    }
    const positionEcf = satellite.eciToEcf(positionEci, satellite.gstime(when));
    const look = lookAnglesFromEcf(observer, positionEcf);
    if (!look) {
        return null;
    }
    return { azimuthDeg: look.azimuthDeg, elevationDeg: look.elevationDeg };
};

const elevationMarginAt = (
    satrec: SatRec,
    observer: ObserverLocation,
    atMs: number,
    minElevationDeg: number,
): number | null => {
    const sample = sampleAt(satrec, observer, atMs);
    return sample ? sample.elevationDeg - minElevationDeg : null;
};

/**
 * Bisects a bracket where the elevation margin changes sign. `belowMs` is the
 * end that sits under the threshold; the returned instant is the crossing.
 */
const refineCrossingMs = (
    satrec: SatRec,
    observer: ObserverLocation,
    minElevationDeg: number,
    belowMs: number,
    aboveMs: number,
): number => {
    let below = belowMs;
    let above = aboveMs;
    for (let i = 0; i < CONFIG.PASSES.REFINE_ITERATIONS; i++) {
        const middle = (below + above) / BISECTION_HALF;
        const margin = elevationMarginAt(satrec, observer, middle, minElevationDeg);
        if (margin == null) {
            return middle;
        }
        if (margin >= 0) {
            above = middle;
        } else {
            below = middle;
        }
    }
    return above;
};

/**
 * Walks back in coarse steps until the satellite is under the threshold, then
 * bisects. Bounded so a geostationary-like target never scans without end.
 */
const findInProgressAosMs = (
    satrec: SatRec,
    observer: ObserverLocation,
    minElevationDeg: number,
    fromMs: number,
): number => {
    const stepMs = CONFIG.PASSES.COARSE_STEP_MS;
    let aboveMs = fromMs;
    for (let i = 1; i <= MAX_BACKWARD_STEPS; i++) {
        const candidateMs = fromMs - i * stepMs;
        const margin = elevationMarginAt(satrec, observer, candidateMs, minElevationDeg);
        if (margin == null) {
            return aboveMs;
        }
        if (margin < 0) {
            return refineCrossingMs(satrec, observer, minElevationDeg, candidateMs, aboveMs);
        }
        aboveMs = candidateMs;
    }
    return aboveMs;
};

const refineCulminationMs = (
    satrec: SatRec,
    observer: ObserverLocation,
    aosMs: number,
    losMs: number,
): number => {
    let low = aosMs;
    let high = losMs;
    for (let i = 0; i < CONFIG.PASSES.TCA_ITERATIONS; i++) {
        const third = (high - low) / TERNARY_THIRD;
        const leftMs = low + third;
        const rightMs = high - third;
        const left = sampleAt(satrec, observer, leftMs);
        const right = sampleAt(satrec, observer, rightMs);
        if (!left || !right) {
            break;
        }
        if (left.elevationDeg < right.elevationDeg) {
            low = leftMs;
        } else {
            high = rightMs;
        }
    }
    return (low + high) / BISECTION_HALF;
};

const buildPass = (
    satrec: SatRec,
    observer: ObserverLocation,
    aosMs: number,
    losMs: number,
    isInProgress: boolean,
): SatellitePass | null => {
    const tcaMs = refineCulminationMs(satrec, observer, aosMs, losMs);
    const aos = sampleAt(satrec, observer, aosMs);
    const tca = sampleAt(satrec, observer, tcaMs);
    const los = sampleAt(satrec, observer, losMs);
    if (!aos || !tca || !los) {
        return null;
    }
    return {
        aosMs,
        tcaMs,
        losMs,
        durationMs: losMs - aosMs,
        maxElevationDeg: tca.elevationDeg,
        aosAzimuthDeg: aos.azimuthDeg,
        tcaAzimuthDeg: tca.azimuthDeg,
        losAzimuthDeg: los.azimuthDeg,
        isInProgress,
    };
};

/**
 * Geometric passes only: intervals where the satellite stays above
 * `minElevationDeg`. A pass already underway at `fromMs` is reported with
 * `isInProgress` and its AOS refined backwards; a pass still open when the span
 * ends is clipped to the span end rather than scanned indefinitely.
 */
export const findSatellitePasses = (
    satelliteObj: Satellite,
    observer: ObserverLocation,
    { fromMs, spanMs, minElevationDeg, maxResults }: SatellitePassSearch,
): SatellitePass[] => {
    const satrec = createSatRec(satelliteObj);
    if (!satrec) {
        return [];
    }

    const stepMs = CONFIG.PASSES.COARSE_STEP_MS;
    const untilMs = fromMs + spanMs;
    const passes: SatellitePass[] = [];

    let previousMs = fromMs;
    let previousMargin = elevationMarginAt(satrec, observer, fromMs, minElevationDeg);
    let openAosMs: number | null = null;
    let openIsInProgress = false;

    if (previousMargin != null && previousMargin >= 0) {
        openAosMs = findInProgressAosMs(satrec, observer, minElevationDeg, fromMs);
        openIsInProgress = true;
    }

    for (let atMs = fromMs + stepMs; atMs <= untilMs; atMs += stepMs) {
        const margin = elevationMarginAt(satrec, observer, atMs, minElevationDeg);
        if (margin == null) {
            previousMs = atMs;
            previousMargin = null;
            continue;
        }

        if (previousMargin != null) {
            if (previousMargin < 0 && margin >= 0) {
                openAosMs = refineCrossingMs(satrec, observer, minElevationDeg, previousMs, atMs);
                openIsInProgress = false;
            } else if (previousMargin >= 0 && margin < 0 && openAosMs != null) {
                const losMs = refineCrossingMs(satrec, observer, minElevationDeg, atMs, previousMs);
                const pass = buildPass(satrec, observer, openAosMs, losMs, openIsInProgress);
                if (pass) {
                    passes.push(pass);
                }
                openAosMs = null;
                openIsInProgress = false;
                if (passes.length >= maxResults) {
                    return passes;
                }
            }
        }

        previousMs = atMs;
        previousMargin = margin;
    }

    if (openAosMs != null && previousMargin != null && previousMargin >= 0) {
        const pass = buildPass(satrec, observer, openAosMs, untilMs, openIsInProgress);
        if (pass) {
            passes.push(pass);
        }
    }

    return passes;
};
