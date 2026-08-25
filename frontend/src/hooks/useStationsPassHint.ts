import { useEffect, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { Satellite } from '../types/satellite';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import {
    PASS_REFRESH_MS,
    findNextPass,
    isStationsGroupActive,
    pickStationsPassTarget,
    type NextPassHint,
} from '../utils/nextPass';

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
            setHint(findNextPass(target, observer, new Date(sceneTimeMsRef.current)));
        };

        compute();
        const intervalId = window.setInterval(compute, PASS_REFRESH_MS);
        return () => {
            window.clearInterval(intervalId);
        };
    }, [satellites, activeGroups, observer, enabled, sceneTimeMsRef]);

    return hint;
};
