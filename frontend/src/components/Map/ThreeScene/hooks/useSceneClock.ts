import { useCallback, useRef, useState } from 'react';
import { CONFIG } from '../../../../config';

export type SceneClockRate = (typeof CONFIG.SCENE_CLOCK.RATES)[number];

const DEFAULT_RATE = CONFIG.SCENE_CLOCK.DEFAULT_RATE;
const DISPLAY_TICK_MS = CONFIG.SCENE_CLOCK.DISPLAY_TICK_MS;
const MAX_FRAME_DELTA_MS = CONFIG.SCENE_CLOCK.MAX_FRAME_DELTA_MS;
const CLOCK_RATES = CONFIG.SCENE_CLOCK.RATES;

export const formatSceneClockRate = (rate: number): string => `${rate}x`;

export const useSceneClock = () => {
    const timeMsRef = useRef(Date.now());
    const lastWallMsRef = useRef<number | null>(null);
    const rateRef = useRef<SceneClockRate>(DEFAULT_RATE);
    const pausedRef = useRef(false);
    const generationRef = useRef(0);
    const lastDisplayPublishRef = useRef(0);

    const [displayTime, setDisplayTime] = useState(() => new Date(timeMsRef.current));
    const [rate, setRateState] = useState<SceneClockRate>(DEFAULT_RATE);
    const [paused, setPausedState] = useState(false);
    const [clockEpoch, setClockEpoch] = useState(0);

    const bumpGeneration = useCallback(() => {
        generationRef.current += 1;
        setClockEpoch((value) => value + 1);
    }, []);

    const tick = useCallback((wallNow: number): number => {
        const lastWall = lastWallMsRef.current;
        lastWallMsRef.current = wallNow;
        if (lastWall != null && !pausedRef.current) {
            const delta = Math.min(Math.max(0, wallNow - lastWall), MAX_FRAME_DELTA_MS);
            timeMsRef.current += delta * rateRef.current;
        }
        const timeMs = timeMsRef.current;
        if (wallNow - lastDisplayPublishRef.current >= DISPLAY_TICK_MS) {
            lastDisplayPublishRef.current = wallNow;
            setDisplayTime(new Date(timeMs));
        }
        return timeMs;
    }, []);

    const setPaused = useCallback((next: boolean) => {
        if (pausedRef.current === next) {
            return;
        }
        pausedRef.current = next;
        setPausedState(next);
        lastWallMsRef.current = null;
        bumpGeneration();
        setDisplayTime(new Date(timeMsRef.current));
    }, [bumpGeneration]);

    const setRate = useCallback((next: SceneClockRate) => {
        if (rateRef.current === next) {
            return;
        }
        rateRef.current = next;
        setRateState(next);
        lastWallMsRef.current = null;
        bumpGeneration();
        setDisplayTime(new Date(timeMsRef.current));
    }, [bumpGeneration]);

    const cycleRate = useCallback((direction: -1 | 1) => {
        const index = CLOCK_RATES.indexOf(rateRef.current);
        const nextIndex = Math.min(CLOCK_RATES.length - 1, Math.max(0, index + direction));
        setRate(CLOCK_RATES[nextIndex]);
    }, [setRate]);

    const jumpToNow = useCallback(() => {
        timeMsRef.current = Date.now();
        lastWallMsRef.current = null;
        bumpGeneration();
        setDisplayTime(new Date(timeMsRef.current));
    }, [bumpGeneration]);

    const rateIndex = CLOCK_RATES.indexOf(rate);

    return {
        displayTime,
        rate,
        paused,
        clockEpoch,
        timeMsRef,
        rateRef,
        pausedRef,
        generationRef,
        tick,
        setPaused,
        cycleRate,
        jumpToNow,
        canSlowDown: rateIndex > 0,
        canSpeedUp: rateIndex >= 0 && rateIndex < CLOCK_RATES.length - 1,
    };
};
