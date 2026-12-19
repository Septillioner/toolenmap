import { useEffect, useRef } from 'react';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { findSatellitePasses, type SatellitePass } from '../../../../utils/satellitePasses';
import type { ObserverLocation } from '../tools/types';

/**
 * Throttled SGP4 pass lookahead for the POV HUD. Shares the pass engine with
 * the Passes tool; only the refresh cadence and span differ. Results live in a
 * ref so the per-frame HUD publish can read them without a re-render.
 */
export const usePovPasses = (
    target: Satellite | null,
    observer: ObserverLocation | null,
    enabled: boolean,
    sceneTimeMsRef: React.MutableRefObject<number>,
): React.MutableRefObject<SatellitePass[]> => {
    const passesRef = useRef<SatellitePass[]>([]);

    useEffect(() => {
        if (!enabled || !target || !observer) {
            passesRef.current = [];
            return;
        }

        const recompute = () => {
            passesRef.current = findSatellitePasses(target, observer, {
                fromMs: sceneTimeMsRef.current,
                spanMs: CONFIG.POV_HUD.PASS_SPAN_MS,
                minElevationDeg: CONFIG.PASSES.DEFAULT_MIN_ELEVATION_DEG,
                maxResults: CONFIG.POV_HUD.PASS_MAX_RESULTS,
            });
        };

        recompute();
        const intervalId = window.setInterval(recompute, CONFIG.POV_HUD.PASS_REFRESH_MS);
        return () => {
            window.clearInterval(intervalId);
            passesRef.current = [];
        };
    }, [enabled, target, observer, sceneTimeMsRef]);

    return passesRef;
};
