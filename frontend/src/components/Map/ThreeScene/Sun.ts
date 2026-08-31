import * as THREE from 'three';
import { CONFIG } from '../../../config';
import {
    ASTRONOMICAL_UNIT_KM,
    SUN_RADIUS_KM,
    sceneSunDirection,
} from '../../../utils/celestialEphemeris';

// Drawn at CONFIG.SUN.RENDER_DISTANCE instead of 1 AU, so the mesh is sized to
// preserve the real ~0.53 deg apparent diameter. Mean distance is good enough:
// the annual +-1.7% swing is well under a pixel at this angular size.
const SUN_MESH_RADIUS =
    CONFIG.SUN.RENDER_DISTANCE * Math.tan(Math.asin(SUN_RADIUS_KM / ASTRONOMICAL_UNIT_KM));

export const createSun = (scene: THREE.Scene) => {
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);

    const geometry = new THREE.SphereGeometry(
        SUN_MESH_RADIUS,
        CONFIG.SUN.MESH_SEGMENTS,
        CONFIG.SUN.MESH_SEGMENTS,
    );
    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.SUN.MESH_COLOR,
        toneMapped: false,
    });
    const sunMesh = new THREE.Mesh(geometry, material);
    sunGroup.add(sunMesh);

    const sunLight = new THREE.DirectionalLight(
        CONFIG.SUN.LIGHT_COLOR,
        CONFIG.SUN.LIGHT_INTENSITY,
    );
    sunGroup.add(sunLight);

    const sunDirection = new THREE.Vector3(1, 0, 0);
    const sunPositionScratch = new THREE.Vector3();

    const updateSun = (date: Date) => {
        sceneSunDirection(date, sunPositionScratch, CONFIG.SUN.RENDER_DISTANCE);

        sunGroup.position.copy(sunPositionScratch);
        sunLight.target.position.set(0, 0, 0);
        sunLight.target.updateMatrixWorld();

        sunDirection.copy(sunPositionScratch).normalize();
        return sunDirection;
    };

    updateSun(new Date());

    let isDisposed = false;
    const dispose = () => {
        if (isDisposed) return;
        isDisposed = true;
        scene.remove(sunGroup);
        geometry.dispose();
        material.dispose();
        sunLight.dispose();
    };

    return { sunGroup, sunLight, updateSun, dispose };
};
