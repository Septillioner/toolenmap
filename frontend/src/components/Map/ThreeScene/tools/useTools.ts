import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { createToolOverlayHost, disposeToolOverlayHost } from './createToolOverlayHost';
import {
    toolCatalogEntry,
    type ActiveToolId,
    type ObserverContext,
    type ObserverSource,
    type ToolId,
    type ToolOrigin,
    type ToolOriginFallback,
} from './types';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

const resolveFallbackOrigin = (
    fallback: ToolOriginFallback,
    observer: ObserverContext | null,
): ToolOrigin | null => {
    if (fallback.selectedNoradId !== null && fallback.isSelectedVisible) {
        return { kind: 'satellite', noradId: fallback.selectedNoradId };
    }
    if (observer) {
        return { kind: 'observer' };
    }
    return null;
};

export const useTools = (
    { sceneRef }: SceneContext,
    isSceneReady: boolean,
    activeToolId: ToolId,
    setActiveToolId: (toolId: ToolId) => void,
) => {
    const [observer, setObserver] = useState<ObserverContext | null>(null);
    const [origin, setOrigin] = useState<ToolOrigin | null>(null);
    const [sceneTime, setSceneTime] = useState(() => new Date());
    const sceneTimeRef = useRef(sceneTime);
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

    const bindSatelliteOrigin = useCallback((noradId: number) => {
        setOrigin({ kind: 'satellite', noradId });
    }, []);

    const bindObserverOrigin = useCallback(() => {
        setOrigin({ kind: 'observer' });
    }, []);

    const activateTool = useCallback((
        toolId: ActiveToolId,
        fallback: ToolOriginFallback,
    ) => {
        if (activeToolId === toolId) {
            setActiveToolId('none');
            return;
        }

        const catalog = toolCatalogEntry(toolId);
        if (catalog?.originPreference === 'observer') {
            if (observer) {
                setOrigin({ kind: 'observer' });
            } else {
                setOrigin(null);
            }
        } else if (!origin) {
            const nextOrigin = resolveFallbackOrigin(fallback, observer);
            if (nextOrigin) {
                setOrigin(nextOrigin);
            }
        }
        setActiveToolId(toolId);
    }, [activeToolId, origin, observer, setActiveToolId]);

    return {
        origin,
        observer,
        sceneTime,
        sceneTimeRef,
        overlayHostRef,
        isToolHudOpen: activeToolId !== 'none',
        activateTool,
        bindSatelliteOrigin,
        bindObserverOrigin,
        setObserverFromClick,
        setObserverLocation,
        syncSceneTime,
    };
};
