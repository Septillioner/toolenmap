import { useEffect, useState } from 'react';
import type { MutableRefObject } from 'react';
import { CONFIG } from '../config';
import type { Satellite } from '../types/satellite';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import {
    CELESTRAK_GROUP_ALL,
    DEFAULT_CELESTRAK_GROUP,
    mapUiGroupIdsToCelestrak,
} from '../types/earth';
import { findSatellitePasses } from '../utils/satellitePasses';

const MS_PER_MINUTE = 60_000;
const HINT_REFRESH_MS = 15_000;
const HINT_LOOKAHEAD_MS = 2 * 60 * 60 * 1000;
const HINT_MIN_ELEVATION_DEG = CONFIG.PASSES.DEFAULT_MIN_ELEVATION_DEG;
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

const buildHint = (
    target: Satellite,
    observer: ObserverLocation,
    nowMs: number,
): NextPassHint | null => {
    const [pass] = findSatellitePasses(target, observer, {
        fromMs: nowMs,
        spanMs: HINT_LOOKAHEAD_MS,
        minElevationDeg: HINT_MIN_ELEVATION_DEG,
        maxResults: 1,
    });
    if (!pass) {
        return null;
    }
    return {
        noradId: target.noradId,
        name: target.name,
        displayName: isIssName(target.name) ? ISS_NAME_TOKEN : target.name,
        aosMs: pass.aosMs,
        minutesUntil: Math.max(0, Math.round((pass.aosMs - nowMs) / MS_PER_MINUTE)),
        isVisible: pass.isInProgress,
        elevationDeg: pass.maxElevationDeg,
    };
};

export const useStationsPassHint = (
    satellites: Satellite[],
    activeGroups: string[],
    observer: ObserverLocation | null,
    enabled: boolean,
    sceneTimeMsRef: MutableRefObject<number>,
): NextPassHint | null => {
    const [hint, setHint] = useState<NextPassHint | null>(null);

    useEffect(() => {
        if (!enabled || !observer || !isStationsGroupActive(activeGroups)) {
            setHint(null);
            return;
        }

        const target = pickStationsPassTarget(satellites);
        if (!target) {
            setHint(null);
            return;
        }

        const compute = () => {
            setHint(buildHint(target, observer, sceneTimeMsRef.current));
        };

        compute();
        const intervalId = window.setInterval(compute, HINT_REFRESH_MS);
        return () => {
            window.clearInterval(intervalId);
        };
    }, [satellites, activeGroups, observer, enabled, sceneTimeMsRef]);

    return hint;
};