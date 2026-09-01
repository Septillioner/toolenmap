import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { attachToEarthPickGroup } from '../earth/createEarth';
import {
    createPovEnvironment,
    placePovEnvironment,
    type PovEnvironment,
} from '../sky/createPovEnvironment';

const POSE_DEGREES_EPSILON = 1e-7;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

interface PovEnvironmentObserver {
    lat: number;
    lng: number;
}

export const usePovEnvironment = (
    { sceneRef }: SceneContext,
    observer: PovEnvironmentObserver | null,
    skyInteriorViewRef: React.MutableRefObject<boolean>,
    isCameraFeedActive: boolean,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    isGridVisible: boolean,
) => {
    const environmentRef = useRef<PovEnvironment | null>(null);
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const lastLatRef = useRef(Number.NaN);
    const lastLngRef = useRef(Number.NaN);

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const environment = createPovEnvironment();
        attachToEarthPickGroup(environment.group, scene, overlayHostRef.current ?? scene);
        environmentRef.current = environment;

        return () => {
            environment.dispose();
            environmentRef.current = null;
            lastLatRef.current = Number.NaN;
            lastLngRef.current = Number.NaN;
        };
    }, [isSceneReady, sceneRef, overlayHostRef]);

    // The live feed already shows the real ground, so the dark fill steps aside.
    // The depth occluder and the az/el grid are never touched here — occlusion
    // must keep working and the grid is the bearing reference over the feed.
    useEffect(() => {
        environmentRef.current?.setGroundFillVisible(!isCameraFeedActive);
    }, [isSceneReady, isCameraFeedActive]);

    useEffect(() => {
        environmentRef.current?.setGridVisible(isGridVisible);
    }, [isSceneReady, isGridVisible]);

    const updatePovEnvironment = useCallback(() => {
        const environment = environmentRef.current;
        if (!environment) {
            return;
        }

        const station = observerRef.current;
        const shouldShow = skyInteriorViewRef.current && station !== null;
        if (!shouldShow) {
            if (environment.group.visible) {
                environment.group.visible = false;
            }
            return;
        }

        const latMoved = Math.abs(lastLatRef.current - station.lat) > POSE_DEGREES_EPSILON;
        const lngMoved = Math.abs(lastLngRef.current - station.lng) > POSE_DEGREES_EPSILON;
        if (!environment.group.visible || latMoved || lngMoved) {
            placePovEnvironment(environment.group, station.lat, station.lng);
            lastLatRef.current = station.lat;
            lastLngRef.current = station.lng;
        }
        environment.group.visible = true;
    }, [skyInteriorViewRef]);

    return { updatePovEnvironment };
};
