import * as THREE from 'three';
import { CONFIG } from '../../../config';
import type { Satellite } from '../../../types/satellite';
import { ORBIT_POSITION_COMPONENTS, sampleOrbitScenePoints } from '../../../utils/orbitSampling';

export const ALL_ORBITS_OBJECT_NAME = 'AllOrbits';

const LINE_SEGMENT_ENDPOINTS = 2;
const MIN_ORBIT_POINTS = 2;
const skipRaycast: THREE.LineSegments['raycast'] = () => {};

export const createAllOrbits = (satellites: Satellite[]): THREE.LineSegments | null => {
    const capped = satellites.slice(0, CONFIG.ORBIT.MAX_ALL_ORBITS);
    if (capped.length === 0) {
        return null;
    }

    const segments = CONFIG.ORBIT.ALL_SEGMENTS;
    const now = new Date();
    const scratch = new Float32Array((segments + 1) * ORBIT_POSITION_COMPONENTS);
    const maxVertices = capped.length * segments * LINE_SEGMENT_ENDPOINTS;
    const positions = new Float32Array(maxVertices * ORBIT_POSITION_COMPONENTS);
    let vertexCount = 0;

    for (const sat of capped) {
        const pointCount = sampleOrbitScenePoints(sat, now, segments, scratch);
        if (pointCount < MIN_ORBIT_POINTS) {
            continue;
        }

        for (let i = 0; i < pointCount - 1; i++) {
            const start = i * ORBIT_POSITION_COMPONENTS;
            const end = (i + 1) * ORBIT_POSITION_COMPONENTS;
            const dest = vertexCount * ORBIT_POSITION_COMPONENTS;
            positions[dest] = scratch[start];
            positions[dest + 1] = scratch[start + 1];
            positions[dest + 2] = scratch[start + 2];
            positions[dest + 3] = scratch[end];
            positions[dest + 4] = scratch[end + 1];
            positions[dest + 5] = scratch[end + 2];
            vertexCount += LINE_SEGMENT_ENDPOINTS;
        }
    }

    if (vertexCount === 0) {
        return null;
    }

    const geometry = new THREE.BufferGeometry();
    const used = positions.subarray(0, vertexCount * ORBIT_POSITION_COMPONENTS);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(used, ORBIT_POSITION_COMPONENTS));
    geometry.computeBoundingSphere();

    const material = new THREE.LineBasicMaterial({
        color: CONFIG.ORBIT.COLOR,
        transparent: true,
        opacity: CONFIG.ORBIT.ALL_OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: CONFIG.ORBIT.TONE_MAPPED,
    });

    const lines = new THREE.LineSegments(geometry, material);
    lines.name = ALL_ORBITS_OBJECT_NAME;
    lines.renderOrder = CONFIG.ORBIT.RENDER_ORDER;
    // Default Line.threshold is Earth-radius scale; skip picking so orbits do not steal clicks.
    lines.raycast = skipRaycast;
    return lines;
};

export const disposeAllOrbits = (
    _scene: THREE.Scene | null,
    object: THREE.LineSegments | null,
): void => {
    if (!object) {
        return;
    }
    object.removeFromParent();
    object.geometry.dispose();
    const material = object.material;
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
    } else {
        material.dispose();
    }
};
