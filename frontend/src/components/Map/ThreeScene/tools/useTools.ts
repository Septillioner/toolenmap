import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { createToolOverlayHost, disposeToolOverlayHost } from './createToolOverlayHost';
import {
    HOME_TOOL_ORIGIN,
    satelliteToolOrigin,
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
    const [homePosition, setHomePositionState] = useState<ObserverLocation | null>(null);
    const [radarTarget, setRadarTarget] = useState<ToolOrigin | null>(null);
    // The whole record, not a NORAD id: the target may come from panel search
    // and must survive the user dropping its group from the visible catalog.
    const [passesTarget, setPassesTargetState] = useState<Satellite | null>(null);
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
        setRadarTarget(satelliteToolOrigin(noradId));
    }, []);

    const setRadarTargetToHome = useCallback(() => {
        setRadarTarget(HOME_TOOL_ORIGIN);
    }, []);

    const setHomePosition = useCallback((location: ObserverLocation) => {
        setHomePositionState({
            lat: location.lat,
            lng: location.lng,
            altM: location.altM,
        });
    }, []);

    const setHomePositionIfUnset = useCallback((location: ObserverLocation) => {
        setHomePositionState((current) => current ?? {
            lat: location.lat,
            lng: location.lng,
            altM: location.altM,
        });
    }, []);

    const setPassesTarget = useCallback((satellite: Satellite) => {
        setPassesTargetState(satellite);
    }, []);

    const clearPassesTarget = useCallback(() => {
        setPassesTargetState(null);
    }, []);

    const openPassesForSatellite = useCallback((satellite: Satellite) => {
        setPassesTargetState(satellite);
        setActiveToolId('passes');
    }, [setActiveToolId]);

    // Opening any tool freezes the current live observer as the station.
    useEffect(() => {
        if (activeToolId === 'none') {
            return;
        }
        setHomePositionState((current) => {
            if (current) {
                return current;
            }
            const station = observerRef.current;
            if (!station) {
                return current;
            }
            return { lat: station.lat, lng: station.lng, altM: station.altM };
        });
        setRadarTarget((current) => current ?? HOME_TOOL_ORIGIN);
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
        homePosition,
        passesTarget,
        observer,
        overlayHostRef,
        // Passes lives in its own wide draggable panel, not the toolbar sheet.
        isToolHudOpen: activeToolId === 'radar',
        activateTool,
        setRadarTargetToSatellite,
        setRadarTargetToHome,
        setHomePosition,
        setHomePositionIfUnset,
        setPassesTarget,
        clearPassesTarget,
        openPassesForSatellite,
        setObserverFromClick,
        setObserverLocation,
    };
};
