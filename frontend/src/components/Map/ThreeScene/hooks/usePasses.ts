import { useEffect, useState } from 'react';
import type { MutableRefObject } from 'react';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import {
    findSatellitePasses,
    tleEpochAgeDays,
    type SatellitePass,
} from '../../../../utils/satellitePasses';
import type { ObserverLocation } from '../tools/types';

export interface PassesResult {
    passes: SatellitePass[];
    tleEpochAgeDays: number | null;
    isStaleTle: boolean;
}

const EMPTY_RESULT: PassesResult = {
    passes: [],
    tleEpochAgeDays: null,
    isStaleTle: false,
};

/**
 * Geometric passes for one pinned satellite record against the station
 * snapshot. The caller owns the record, so the result is independent of which
 * groups are currently loaded.
 */
export const usePasses = (
    target: Satellite | null,
    homePosition: ObserverLocation | null,
    minElevationDeg: number,
    spanMs: number,
    enabled: boolean,
    sceneTimeMsRef: MutableRefObject<number>,
): PassesResult => {
    const [result, setResult] = useState<PassesResult>(EMPTY_RESULT);

    useEffect(() => {
        if (!enabled || !target || !homePosition) {
            setResult(EMPTY_RESULT);
            return;
        }

        const compute = () => {
            const nowMs = sceneTimeMsRef.current;
            const ageDays = tleEpochAgeDays(target, nowMs);
            setResult({
                passes: findSatellitePasses(target, homePosition, {
                    fromMs: nowMs,
                    spanMs,
                    minElevationDeg,
                    maxResults: CONFIG.PASSES.MAX_RESULTS,
                }),
                tleEpochAgeDays: ageDays,
                isStaleTle: ageDays != null && ageDays > CONFIG.PASSES.STALE_TLE_DAYS,
            });
        };

        compute();
        const intervalId = window.setInterval(compute, CONFIG.PASSES.REFRESH_MS);
        return () => {
            window.clearInterval(intervalId);
        };
    }, [enabled, target, homePosition, minElevationDeg, spanMs, sceneTimeMsRef]);

    return result;
};
