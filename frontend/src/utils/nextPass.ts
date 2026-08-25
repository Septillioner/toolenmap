import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import { DEFAULT_CELESTRAK_GROUP, mapUiGroupIdsToCelestrak, CELESTRAK_GROUP_ALL } from '../types/earth';
import type { Satellite } from '../types/satellite';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import { lookAnglesFromEcf } from './lookAngles';
import { getTLE } from './tle';

export const PASS_HORIZON_DEG = 10;
export const PASS_STEP_MS = 30_000;
export const PASS_LOOKAHEAD_MS = 2 * 60 * 60 * 1000;
export const PASS_REFRESH_MS = 15_000;

const MS_PER_MINUTE = 60_000;
const ISS_NAME_TOKEN = 'ISS';
const ZARYA_NAME_TOKEN = 'ZARYA';
const NAME_TOKEN_SPLIT_PATTERN = /[^A-Z0-9]+/;

export interface NextPassHint {
    noradId: number;
    name: string;
    displayName: string;
    aosMs: number;
    minutesUntil: number;
    isVisible: boolean;
    elevationDeg: number | null;
}

const nameTokens = (name: string): string[] =>
    name.toUpperCase().split(NAME_TOKEN_SPLIT_PATTERN).filter(Boolean);

const isIssName = (name: string): boolean => {
    const tokens = nameTokens(name);
    return tokens.includes(ISS_NAME_TOKEN) || tokens.includes(ZARYA_NAME_TOKEN);
};

export const isStationsGroupActive = (groups: readonly string[]): boolean => {
    const mapped = mapUiGroupIdsToCelestrak(groups);
    return mapped.includes(CELESTRAK_GROUP_ALL) || mapped.includes(DEFAULT_CELESTRAK_GROUP);
};

export const pickStationsPassTarget = (satellites: readonly Satellite[]): Satellite | null =>
    satellites.find((entry) => isIssName(entry.name)) ?? null;

const passDisplayName = (satelliteObj: Satellite): string =>
    isIssName(satelliteObj.name) ? ISS_NAME_TOKEN : satelliteObj.name;

const elevationDegAt = (
    satrec: SatRec,
    observer: ObserverLocation,
    when: Date,
): number | null => {
    const positionAndVelocity = satellite.propagate(satrec, when);
    if (!positionAndVelocity || !positionAndVelocity.position) {
        return null;
    }
    const positionEci = positionAndVelocity.position;
    if (!positionEci || typeof positionEci === 'boolean') {
        return null;
    }
    const gmst = satellite.gstime(when);
    const positionEcf = satellite.eciToEcf(positionEci, gmst);
    return lookAnglesFromEcf(observer, positionEcf)?.elevationDeg ?? null;
};

const buildHint = (
    satelliteObj: Satellite,
    aosMs: number,
    nowMs: number,
    isVisible: boolean,
    elevationDeg: number | null,
): NextPassHint => ({
    noradId: satelliteObj.noradId,
    name: satelliteObj.name,
    displayName: passDisplayName(satelliteObj),
    aosMs,
    minutesUntil: Math.max(0, Math.round((aosMs - nowMs) / MS_PER_MINUTE)),
    isVisible,
    elevationDeg,
});

export const findNextPass = (
    satelliteObj: Satellite,
    observer: ObserverLocation,
    now: Date = new Date(),
): NextPassHint | null => {
    const { line1, line2 } = getTLE(satelliteObj);
    let satrec: SatRec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch {
        return null;
    }
    if (satrec.error !== 0) {
        return null;
    }

    const nowMs = now.getTime();
    const nowElevation = elevationDegAt(satrec, observer, now);
    if (nowElevation != null && nowElevation >= PASS_HORIZON_DEG) {
        return buildHint(satelliteObj, nowMs, nowMs, true, nowElevation);
    }

    const limitMs = nowMs + PASS_LOOKAHEAD_MS;
    for (let sampleMs = nowMs + PASS_STEP_MS; sampleMs <= limitMs; sampleMs += PASS_STEP_MS) {
        const elevation = elevationDegAt(satrec, observer, new Date(sampleMs));
        if (elevation != null && elevation >= PASS_HORIZON_DEG) {
            return buildHint(satelliteObj, sampleMs, nowMs, false, elevation);
        }
    }

    return null;
};
