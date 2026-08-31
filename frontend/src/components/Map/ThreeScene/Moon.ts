import * as THREE from 'three';
import { CONFIG } from '../../../config';
import { sceneUnitsFromKm } from '../../../config/base';
import { MOON_RADIUS_KM, sceneMoonPosition } from '../../../utils/celestialEphemeris';

export const MOON_MESH_NAME = 'Moon';

const MOON_MESH_RADIUS = sceneUnitsFromKm(MOON_RADIUS_KM);

/**
 * Unlike the Sun, the Moon fits inside SCENE.FAR at its true distance (~60
 * Earth radii), so it is placed physically rather than on a compressed shell.
 * That gives POV the real topocentric parallax for free, and the observer's
 * depth-only ground dome hides it while it is below the horizon.
 *
 * It sits at the scene root, not under EarthPickGroup: the ephemeris is already
 * in the equator-of-date frame, so applying the GMST yaw would rotate it twice.
 * Phase is geometric — the shared Sun DirectionalLight lights the near half.
 */
export const createMoon = (scene: THREE.Scene) => {
    const geometry = new THREE.SphereGeometry(
        MOON_MESH_RADIUS,
        CONFIG.MOON.MESH_SEGMENTS,
        CONFIG.MOON.MESH_SEGMENTS,
    );
    const material = new THREE.MeshStandardMaterial({
        color: CONFIG.MOON.COLOR,
        roughness: 1,
        metalness: 0,
    });
    const moonMesh = new THREE.Mesh(geometry, material);
    moonMesh.name = MOON_MESH_NAME;
    scene.add(moonMesh);

    const updateMoon = (date: Date) => {
        sceneMoonPosition(date, moonMesh.position);
    };

    updateMoon(new Date());

    let isDisposed = false;
    const dispose = () => {
        if (isDisposed) return;
        isDisposed = true;
        scene.remove(moonMesh);
        geometry.dispose();
        material.dispose();
    };

    return { moonMesh, updateMoon, dispose };
};
