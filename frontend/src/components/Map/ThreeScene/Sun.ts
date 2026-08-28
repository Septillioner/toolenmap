import * as THREE from 'three';
import { CONFIG } from '../../../config';
import { sceneSunDirection } from '../../../utils/solarDirection';

const SUN_MESH_RADIUS = 6;
const SUN_MESH_SEGMENTS = 32;
const SUN_COLOR = 0xffdd44;
const AU_SCALE = 500;

export const createSun = (scene: THREE.Scene) => {
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);

    const geometry = new THREE.SphereGeometry(SUN_MESH_RADIUS, SUN_MESH_SEGMENTS, SUN_MESH_SEGMENTS);
    const material = new THREE.MeshBasicMaterial({
        color: SUN_COLOR,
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
        sceneSunDirection(date, sunPositionScratch, AU_SCALE);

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
