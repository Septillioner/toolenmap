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
const UTC_JANUARY_MONTH_INDEX = 0;
const UTC_YEAR_START_DAY = 1;

/**
 * Mean-sun direction in Three.js Y-up (TEME X→scene X, TEME Z→scene Y, TEME Y→scene −Z).
 * Ecliptic longitude λ, latitude 0: equatorial (cos λ, sin λ cos ε, sin λ sin ε).
 */
const sunScenePositionFromSolarLongitude = (
    solarLongitudeRad: number,
    target: THREE.Vector3,
): THREE.Vector3 => {
    const sinLongitude = Math.sin(solarLongitudeRad);
    const temeX = Math.cos(solarLongitudeRad);
    const temeY = sinLongitude * Math.cos(OBLIQUITY_RAD);
    const temeZ = sinLongitude * Math.sin(OBLIQUITY_RAD);
    return target.set(temeX * AU_SCALE, temeZ * AU_SCALE, -temeY * AU_SCALE);
};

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
    let cachedUtcYear = -1;
    let startOfUtcYearMs = 0;

    const updateSun = (date: Date) => {
        const utcYear = date.getUTCFullYear();
        if (utcYear !== cachedUtcYear) {
            cachedUtcYear = utcYear;
            startOfUtcYearMs = Date.UTC(utcYear, UTC_JANUARY_MONTH_INDEX, UTC_YEAR_START_DAY);
        }

        const dayOfYear = (date.getTime() - startOfUtcYearMs) / MS_PER_DAY;
        const solarLongitude = ((dayOfYear - SPRING_EQUINOX_DAY) / DAYS_PER_YEAR) * 2 * Math.PI;
        sunScenePositionFromSolarLongitude(solarLongitude, sunPositionScratch);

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
