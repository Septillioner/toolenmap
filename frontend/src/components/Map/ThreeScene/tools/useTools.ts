import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { createToolOverlayHost, disposeToolOverlayHost } from './createToolOverlayHost';
import {
    observerToolOrigin,
    type ActiveToolId,
    type ObserverContext,
    type ObserverLocation,
    type ObserverSource,
    type ToolId,
    type ToolOrigin,
} from './types';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

export const useTools = (
    { sceneRef }: SceneContext,
    isSceneReady: boolean,
    activeToolId: ToolId,
    setActiveToolId: (toolId: ToolId) => void,
) => {
    const [observer, setObserver] = useState<ObserverContext | null>(null);
    const [radarTarget, setRadarTarget] = useState<ToolOrigin | null>(null);
    const [sceneTime, setSceneTime] = useState(() => new Date());
    const sceneTimeRef = useRef(sceneTime);
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const overlayHostRef = useRef<THREE.Group | null>(null);

    useEffect(() => {
        if (!isSceneReady) {
            return;
        }

        const scene = sceneRef.current;
        if (!scene) {
            return;
        }

        const host = createToolOverlayHost();
        scene.add(host);
        overlayHostRef.current = host;

        return () => {
            disposeToolOverlayHost(host);
            overlayHostRef.current = null;
        };
    }, [sceneRef, isSceneReady]);

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            const next = new Date();
            sceneTimeRef.current = next;
            setSceneTime(next);
        }, CONFIG.TOOLS.SCENE_TIME_TICK_MS);
        return () => {
            window.clearInterval(intervalId);
        };
    }, []);

    const syncSceneTime = useCallback((date: Date) => {
        sceneTimeRef.current = date;
    }, []);

    const setObserverLocation = useCallback((
        lat: number,
        lng: number,
        source: ObserverSource,
        altM: number = CONFIG.TOOLS.DEFAULT_OBSERVER_ALT_M,
    ) => {
        setObserver({
            lat,
            lng,
            altM,
            source,
        });
    }, []);

    const setObserverFromClick = useCallback((lat: number, lng: number) => {
        setObserverLocation(lat, lng, 'click');
    }, [setObserverLocation]);

    const setRadarTargetToSatellite = useCallback((noradId: number) => {
        setRadarTarget({ kind: 'satellite', noradId });
    }, []);

    const setRadarTargetToObserver = useCallback((location: ObserverLocation) => {
        setRadarTarget(observerToolOrigin(location));
    }, []);

    const setRadarTargetToObserverIfUnset = useCallback((location: ObserverLocation) => {
        setRadarTarget((current) => current ?? observerToolOrigin(location));
    }, []);

    useEffect(() => {
        if (activeToolId === 'none') {
            return;
        }
        setRadarTarget((current) => {
            if (current) {
                return current;
            }
            const station = observerRef.current;
            return station ? observerToolOrigin(station) : current;
        });
    }, [activeToolId]);

    const activateTool = useCallback((toolId: ActiveToolId) => {
        if (activeToolId === toolId) {
            setActiveToolId('none');
            return;
        }
        setActiveToolId(toolId);
    }, [activeToolId, setActiveToolId]);

    return {
        radarTarget,
        observer,
        sceneTime,
        sceneTimeRef,
        overlayHostRef,
        isToolHudOpen: activeToolId !== 'none',
        activateTool,
        setRadarTargetToSatellite,
        setRadarTargetToObserver,
        setRadarTargetToObserverIfUnset,
        setObserverFromClick,
        setObserverLocation,
        syncSceneTime,
    };
};
