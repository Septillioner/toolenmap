import * as THREE from 'three';
import { CONFIG } from '../../../config';

const SUN_MESH_RADIUS = 6;
const SUN_MESH_SEGMENTS = 32;
const SUN_COLOR = 0xffdd44;
const AU_SCALE = 500;
const OBLIQUITY_RAD = 23.44 * (Math.PI / 180);
const SPRING_EQUINOX_DAY = 79;
const DAYS_PER_YEAR = 365.25;
const MS_PER_DAY = 86400000;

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
    let cachedYear = -1;
    let startOfYearMs = 0;

    const updateSun = (date: Date) => {
        const year = date.getFullYear();
        if (year !== cachedYear) {
            cachedYear = year;
            startOfYearMs = new Date(year, 0, 1).getTime();
        }

        const dayOfYear = (date.getTime() - startOfYearMs) / MS_PER_DAY;
        const solarLongitude = ((dayOfYear - SPRING_EQUINOX_DAY) / DAYS_PER_YEAR) * 2 * Math.PI;

        const x = Math.cos(solarLongitude) * AU_SCALE;
        const z = Math.sin(solarLongitude) * Math.cos(OBLIQUITY_RAD) * AU_SCALE;
        const y = Math.sin(solarLongitude) * Math.sin(OBLIQUITY_RAD) * AU_SCALE;

        sunGroup.position.set(x, y, z);
        sunLight.target.position.set(0, 0, 0);
        sunLight.target.updateMatrixWorld();

        sunDirection.set(x, y, z).normalize();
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
