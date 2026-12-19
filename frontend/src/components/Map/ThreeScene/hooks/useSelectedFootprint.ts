import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { radarRingVisualScale } from '../radar/createRadarMesh';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import {
    createFootprintMesh,
    disposeFootprintMesh,
    updateFootprintMesh,
} from '../selected/createFootprintMesh';

const DEFAULT_VISUAL_SCALE = 1;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

export const useSelectedFootprint = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    isFootprintVisible: boolean,
) => {
    const meshRef = useRef<THREE.Mesh | null>(null);
    const satLocalScratch = useRef(new THREE.Vector3());
    const selectedRef = useRef(selectedSatellite);
    selectedRef.current = selectedSatellite;
    const shouldShowFootprint = selectedSatellite !== null && isFootprintVisible;

    useEffect(() => {
        if (!isSceneReady || !shouldShowFootprint || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const mesh = createFootprintMesh();
        attachToEarthPickGroup(mesh, scene, overlayHostRef.current ?? scene);
        meshRef.current = mesh;

        return () => {
            disposeFootprintMesh(mesh);
            meshRef.current = null;
        };
    }, [isSceneReady, shouldShowFootprint, sceneRef, overlayHostRef]);

    const updateSelectedFootprint = useCallback(() => {
        const mesh = meshRef.current;
        if (!mesh) {
            return;
        }
        const selected = selectedRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (!selected || !positions || data.length === 0) {
            mesh.visible = false;
            return;
        }
        const index = data.findIndex((entry) => entry.noradId === selected.noradId);
        if (index < 0) {
            mesh.visible = false;
            return;
        }
        const satLocal = readSatellitePosition(positions, index, satLocalScratch.current);
        if (
            !Number.isFinite(satLocal.x)
            || !Number.isFinite(satLocal.y)
            || !Number.isFinite(satLocal.z)
        ) {
            mesh.visible = false;
            return;
        }

        const camera = cameraRef.current;
        const visualScale = camera
            ? radarRingVisualScale(camera.position.length())
            : DEFAULT_VISUAL_SCALE;
        updateFootprintMesh(mesh, satLocal, visualScale);
    }, [cameraRef, satelliteDataRef, satellitePositionsRef]);

    return { updateSelectedFootprint };
};
