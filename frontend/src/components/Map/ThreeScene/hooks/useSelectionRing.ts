import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';

const MIN_CANVAS_HEIGHT_PX = 1;
const PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR = 2;
const HALF_FOV = 0.5;
const SELECTED_RING_NAME = 'SelectedSatelliteRing';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

const worldSizeOfCssPixel = (
    camera: THREE.PerspectiveCamera,
    distance: number,
    canvasHeightPx: number,
): number => {
    const height = Math.max(canvasHeightPx, MIN_CANVAS_HEIGHT_PX);
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov) * HALF_FOV;
    return (PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR * Math.tan(halfFovRad) * distance) / height;
};

const updateRingPose = (
    mesh: THREE.Mesh,
    position: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    canvasHeightPx: number,
): void => {
    mesh.position.copy(position);
    mesh.lookAt(camera.position);
    const distance = camera.position.distanceTo(position);
    mesh.scale.setScalar(worldSizeOfCssPixel(camera, distance, canvasHeightPx));
};

export const useSelectionRing = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
) => {
    const meshRef = useRef<THREE.Mesh | null>(null);
    const positionScratch = useRef(new THREE.Vector3());
    const selectedRef = useRef(selectedSatellite);
    selectedRef.current = selectedSatellite;

    useEffect(() => {
        if (!sceneRef.current) {
            return;
        }

        const geometry = new THREE.RingGeometry(
            CONFIG.SATELLITE.SELECTED_RING_INNER,
            CONFIG.SATELLITE.SELECTED_RING_OUTER,
            CONFIG.SATELLITE.HOVER_RING_SEGMENTS,
        );
        const material = new THREE.MeshBasicMaterial({
            color: CONFIG.SATELLITE.SELECTED_RING_COLOR,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: CONFIG.SATELLITE.SELECTED_RING_OPACITY,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.NormalBlending,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = SELECTED_RING_NAME;
        mesh.visible = false;
        mesh.renderOrder = CONFIG.SATELLITE.HOVER_RING_RENDER_ORDER;
        mesh.raycast = () => {};

        sceneRef.current.add(mesh);
        meshRef.current = mesh;

        return () => {
            if (sceneRef.current && mesh) {
                sceneRef.current.remove(mesh);
                geometry.dispose();
                material.dispose();
            }
            meshRef.current = null;
        };
    }, [sceneRef]);

    const updateSelectionRing = useCallback((canvasHeightPx: number) => {
        const scene = sceneRef.current;
        const mesh = meshRef.current;
        const camera = cameraRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        const selected = selectedRef.current;
        if (!mesh || !camera || !scene) {
            return;
        }
        if (!selected || !positions || data.length === 0) {
            mesh.visible = false;
            return;
        }

        const index = data.findIndex((entry) => entry.noradId === selected.noradId);
        if (index < 0) {
            mesh.visible = false;
            return;
        }

        const position = readSatelliteWorldPosition(scene, positions, index, positionScratch.current);
        if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z)) {
            mesh.visible = false;
            return;
        }

        updateRingPose(mesh, position, camera, canvasHeightPx);
        mesh.visible = true;
    }, [cameraRef, sceneRef, satelliteDataRef, satellitePositionsRef]);

    return { updateSelectionRing };
};
