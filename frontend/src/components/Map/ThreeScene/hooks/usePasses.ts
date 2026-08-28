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
    target: Satellite | null;
    passes: SatellitePass[];
    tleEpochAgeDays: number | null;
    isStaleTle: boolean;
}

const EMPTY_RESULT: PassesResult = {
    target: null,
    passes: [],
    tleEpochAgeDays: null,
    isStaleTle: false,
};

/**
 * Single pinned NORAD against the station snapshot. Reads the full filtered
 * catalog rather than the LOD-displayed set, so the target only disappears when
 * the user drops its group.
 */
export const usePasses = (
    targetNoradId: number | null,
    satellites: Satellite[],
    homePosition: ObserverLocation | null,
    minElevationDeg: number,
    spanMs: number,
    enabled: boolean,
    sceneTimeMsRef: MutableRefObject<number>,
): PassesResult => {
    const [result, setResult] = useState<PassesResult>(EMPTY_RESULT);

    const target = targetNoradId == null
        ? null
        : satellites.find((entry) => entry.noradId === targetNoradId) ?? null;

    useEffect(() => {
        if (!enabled || !target || !homePosition) {
            setResult(EMPTY_RESULT);
            return;
        }

        const compute = () => {
            const nowMs = sceneTimeMsRef.current;
            const ageDays = tleEpochAgeDays(target, nowMs);
            setResult({
                target,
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
