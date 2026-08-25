import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { createSkyGrid, disposeSkyGrid, placeSkyGrid } from '../sky/createSkyGrid';

const POSE_DEGREES_EPSILON = 1e-7;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

interface SkyGridObserver {
    lat: number;
    lng: number;
}

export const useSkyGrid = (
    { sceneRef }: SceneContext,
    observer: SkyGridObserver | null,
    skyInteriorViewRef: React.MutableRefObject<boolean>,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
) => {
    const meshRef = useRef<THREE.Group | null>(null);
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const lastLatRef = useRef(Number.NaN);
    const lastLngRef = useRef(Number.NaN);

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const mesh = createSkyGrid();
        attachToEarthPickGroup(mesh, scene, overlayHostRef.current ?? scene);
        meshRef.current = mesh;

        return () => {
            disposeSkyGrid(mesh);
            meshRef.current = null;
            lastLatRef.current = Number.NaN;
            lastLngRef.current = Number.NaN;
        };
    }, [isSceneReady, sceneRef, overlayHostRef]);

    const updateSkyGrid = useCallback(() => {
        const mesh = meshRef.current;
        if (!mesh) {
            return;
        }

        const station = observerRef.current;
        const shouldShow = skyInteriorViewRef.current && station !== null;
        if (!shouldShow) {
            if (mesh.visible) {
                mesh.visible = false;
            }
            return;
        }

        const latMoved = Math.abs(lastLatRef.current - station.lat) > POSE_DEGREES_EPSILON;
        const lngMoved = Math.abs(lastLngRef.current - station.lng) > POSE_DEGREES_EPSILON;
        if (!mesh.visible || latMoved || lngMoved) {
            placeSkyGrid(mesh, station.lat, station.lng);
            lastLatRef.current = station.lat;
            lastLngRef.current = station.lng;
        }
        mesh.visible = true;
    }, [skyInteriorViewRef]);

    return { updateSkyGrid };
};
