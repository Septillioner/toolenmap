import { useCallback, useRef, useState } from 'react';
import { CONFIG } from '../../../../config';

export type SceneClockRate = (typeof CONFIG.SCENE_CLOCK.RATES)[number];

export const SCENE_CLOCK_PAUSE_RATE: SceneClockRate = 0;

const DEFAULT_RATE = CONFIG.SCENE_CLOCK.DEFAULT_RATE;
const LIVE_RATE = CONFIG.SCENE_CLOCK.LIVE_RATE;
const DISPLAY_TICK_MS = CONFIG.SCENE_CLOCK.DISPLAY_TICK_MS;
const MAX_FRAME_DELTA_MS = CONFIG.SCENE_CLOCK.MAX_FRAME_DELTA_MS;

export const formatSceneClockRate = (rate: number): string => `${rate}x`;

/** Live means real time: tracking on, not paused, and running at 1x. */
export const isSceneClockLive = (
    rate: number,
    paused: boolean,
    liveTracking: boolean,
): boolean => liveTracking && !paused && rate === LIVE_RATE;

export const useSceneClock = () => {
    const timeMsRef = useRef(Date.now());
    const lastWallMsRef = useRef<number | null>(null);
    const rateRef = useRef<SceneClockRate>(DEFAULT_RATE);
    const pausedRef = useRef(false);
    const liveTrackingRef = useRef(true);
    const generationRef = useRef(0);
    const lastDisplayPublishRef = useRef(0);

    const [displayTime, setDisplayTime] = useState(() => new Date(timeMsRef.current));
    const [rate, setRateState] = useState<SceneClockRate>(DEFAULT_RATE);
    const [paused, setPausedState] = useState(false);
    const [liveTracking, setLiveTrackingState] = useState(true);
    const [clockEpoch, setClockEpoch] = useState(0);

    const setLiveTracking = useCallback((next: boolean) => {
        liveTrackingRef.current = next;
        setLiveTrackingState(next);
    }, []);

    // Every rate/pause/jump change resets the wall delta and bumps the epoch so
    // the worker pipeline and orbit/track resamplers discard stale samples.
    const commitClockChange = useCallback(() => {
        lastWallMsRef.current = null;
        generationRef.current += 1;
        setClockEpoch((value) => value + 1);
        setDisplayTime(new Date(timeMsRef.current));
    }, []);

    const tick = useCallback((wallNow: number): number => {
        if (liveTrackingRef.current) {
            timeMsRef.current = Date.now();
        } else {
            const lastWall = lastWallMsRef.current;
            lastWallMsRef.current = wallNow;
            if (lastWall != null && !pausedRef.current) {
                const delta = Math.min(Math.max(0, wallNow - lastWall), MAX_FRAME_DELTA_MS);
                timeMsRef.current += delta * rateRef.current;
            }
        }
        const timeMs = timeMsRef.current;
        if (wallNow - lastDisplayPublishRef.current >= DISPLAY_TICK_MS) {
            lastDisplayPublishRef.current = wallNow;
            setDisplayTime(new Date(timeMs));
        }
        return timeMs;
    }, []);

    const applyPreset = useCallback((preset: SceneClockRate) => {
        if (preset === SCENE_CLOCK_PAUSE_RATE) {
            if (pausedRef.current) {
                return;
            }
            pausedRef.current = true;
            setPausedState(true);
            setLiveTracking(false);
            commitClockChange();
            return;
        }
        if (!pausedRef.current && rateRef.current === preset) {
            return;
        }
        pausedRef.current = false;
        setPausedState(false);
        rateRef.current = preset;
        setRateState(preset);
        setLiveTracking(false);
        commitClockChange();
    }, [commitClockChange, setLiveTracking]);

    const goLive = useCallback(() => {
        timeMsRef.current = Date.now();
        pausedRef.current = false;
        setPausedState(false);
        rateRef.current = LIVE_RATE;
        setRateState(LIVE_RATE);
        setLiveTracking(true);
        commitClockChange();
    }, [commitClockChange, setLiveTracking]);

    return {
        displayTime,
        rate,
        paused,
        liveTracking,
        clockEpoch,
        timeMsRef,
        rateRef,
        pausedRef,
        generationRef,
        tick,
        applyPreset,
        goLive,
    };
};
