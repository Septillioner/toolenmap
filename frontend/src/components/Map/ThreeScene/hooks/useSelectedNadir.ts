import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { radarRingVisualScale } from '../radar/createRadarMesh';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import {
    createNadirSpotlight,
    disposeNadirSpotlight,
    updateNadirSpotlight,
} from '../selected/createNadirSpotlight';

const DEFAULT_VISUAL_SCALE = 1;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

export const useSelectedNadir = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    isNadirVisible: boolean,
) => {
    const groupRef = useRef<THREE.Group | null>(null);
    const satLocalScratch = useRef(new THREE.Vector3());
    const selectedRef = useRef(selectedSatellite);
    selectedRef.current = selectedSatellite;
    const shouldShowNadir = selectedSatellite !== null && isNadirVisible;

    useEffect(() => {
        if (!isSceneReady || !shouldShowNadir || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const group = createNadirSpotlight();
        attachToEarthPickGroup(group, scene, overlayHostRef.current ?? scene);
        groupRef.current = group;

        return () => {
            disposeNadirSpotlight(group);
            groupRef.current = null;
        };
    }, [isSceneReady, shouldShowNadir, sceneRef, overlayHostRef]);

    const updateSelectedNadir = useCallback(() => {
        const group = groupRef.current;
        if (!group) {
            return;
        }
        const selected = selectedRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (!selected || !positions || data.length === 0) {
            group.visible = false;
            return;
        }
        const index = data.findIndex((entry) => entry.noradId === selected.noradId);
        if (index < 0) {
            group.visible = false;
            return;
        }
        const satLocal = readSatellitePosition(positions, index, satLocalScratch.current);
        if (
            !Number.isFinite(satLocal.x)
            || !Number.isFinite(satLocal.y)
            || !Number.isFinite(satLocal.z)
        ) {
            group.visible = false;
            return;
        }

        const camera = cameraRef.current;
        const visualScale = camera
            ? radarRingVisualScale(camera.position.length())
            : DEFAULT_VISUAL_SCALE;
        updateNadirSpotlight(group, satLocal, visualScale);
    }, [cameraRef, satelliteDataRef, satellitePositionsRef]);

    return { updateSelectedNadir };
};
