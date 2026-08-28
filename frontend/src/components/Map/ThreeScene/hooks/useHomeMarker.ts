import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { sphereGeometryLatLngToLocal } from '../earth/sphereGeometryCoords';
import { radarRingVisualScale } from '../radar/createRadarMesh';
import {
    createHomeMarker,
    disposeHomeMarker,
    updateHomeMarker,
} from '../tools/createHomeMarker';
import type { ObserverLocation } from '../tools/types';

const DEFAULT_VISUAL_SCALE = 1;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

/**
 * Persistent station marker: visible whenever a homePosition exists, not only
 * while a tool HUD is open. Hidden in observer-sky POV like the radar rings,
 * since the camera then sits at the station itself.
 */
export const useHomeMarker = (
    { sceneRef, cameraRef }: SceneContext,
    homePosition: ObserverLocation | null,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    skyInteriorViewRef: React.MutableRefObject<boolean>,
) => {
    const groupRef = useRef<THREE.Group | null>(null);
    const stationLocalScratch = useRef(new THREE.Vector3());

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const group = createHomeMarker();
        attachToEarthPickGroup(group, scene, overlayHostRef.current ?? scene);
        groupRef.current = group;

        return () => {
            disposeHomeMarker(group);
            groupRef.current = null;
        };
    }, [isSceneReady, sceneRef, overlayHostRef]);

    const updateHomeMarkerFrame = useCallback(() => {
        const group = groupRef.current;
        if (!group) {
            return;
        }
        const station = homePosition;
        if (!station || skyInteriorViewRef.current) {
            group.visible = false;
            return;
        }

        const scene = sceneRef.current;
        if (scene) {
            attachToEarthPickGroup(group, scene, overlayHostRef.current ?? scene);
        }

        sphereGeometryLatLngToLocal(
            station.lat,
            station.lng,
            CONFIG.EARTH.RADIUS + CONFIG.HOME_MARKER.SURFACE_LIFT,
            stationLocalScratch.current,
        );

        const camera = cameraRef.current;
        const visualScale = camera
            ? radarRingVisualScale(camera.position.length())
            : DEFAULT_VISUAL_SCALE;
        updateHomeMarker(group, stationLocalScratch.current, visualScale);
    }, [cameraRef, homePosition, overlayHostRef, sceneRef, skyInteriorViewRef]);

    return { updateHomeMarkerFrame };
};
