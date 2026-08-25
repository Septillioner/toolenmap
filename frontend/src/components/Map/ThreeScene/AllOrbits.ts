import * as THREE from 'three';
import * as satellite from 'satellite.js';
import { getTLE } from '../../../utils/tle';
import { geodeticToSceneCoords, getOrbitalPeriodMinutes } from '../../../utils/orbit';
import { CONFIG } from '../../../config';
import type { Satellite } from '../../../types/satellite';

export const ALL_ORBITS_OBJECT_NAME = 'AllOrbits';

const POSITION_COMPONENTS = 3;
const LINE_SEGMENT_ENDPOINTS = 2;
const MIN_ORBIT_POINTS = 2;
const MS_PER_MINUTE = 60_000;

const fillOrbitScenePoints = (
    satelliteObj: Satellite,
    now: Date,
    segments: number,
    out: Float32Array,
): number => {
    const { line1, line2 } = getTLE(satelliteObj);
    let satrec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch {
        return 0;
    }

    const referenceGmst = satellite.gstime(now);
    const orbitalPeriodMinutes = getOrbitalPeriodMinutes(satrec.no);
    const predictionSpanMinutes = orbitalPeriodMinutes * CONFIG.ORBIT.PREDICTION_MULTIPLIER;
    const maxPoints = Math.floor(out.length / POSITION_COMPONENTS);
    let written = 0;

    for (let i = 0; i <= segments && written < maxPoints; i++) {
        const minuteOffset = (i / segments) * predictionSpanMinutes;
        const timeStep = new Date(now.getTime() + minuteOffset * MS_PER_MINUTE);
        const positionAndVelocity = satellite.propagate(satrec, timeStep);
        if (!positionAndVelocity) {
            continue;
        }
        const positionEci = positionAndVelocity.position;
        if (!positionEci || typeof positionEci === 'boolean') {
            continue;
        }

        const geodetic = satellite.eciToGeodetic(positionEci, referenceGmst);
        const { x, y, z } = geodeticToSceneCoords(geodetic);
        const idx = written * POSITION_COMPONENTS;
        out[idx] = x;
        out[idx + 1] = y;
        out[idx + 2] = z;
        written += 1;
    }

    return written;
};

export const createAllOrbits = (satellites: Satellite[]): THREE.LineSegments | null => {
    const capped = satellites.slice(0, CONFIG.ORBIT.MAX_ALL_ORBITS);
    if (capped.length === 0) {
        return null;
    }

    const segments = CONFIG.ORBIT.ALL_SEGMENTS;
    const now = new Date();
    const scratch = new Float32Array((segments + 1) * POSITION_COMPONENTS);
    const maxVertices = capped.length * segments * LINE_SEGMENT_ENDPOINTS;
    const positions = new Float32Array(maxVertices * POSITION_COMPONENTS);
    let vertexCount = 0;

    for (const sat of capped) {
        const pointCount = fillOrbitScenePoints(sat, now, segments, scratch);
        if (pointCount < MIN_ORBIT_POINTS) {
            continue;
        }

        for (let i = 0; i < pointCount - 1; i++) {
            const start = i * POSITION_COMPONENTS;
            const end = (i + 1) * POSITION_COMPONENTS;
            const dest = vertexCount * POSITION_COMPONENTS;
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
    const used = positions.subarray(0, vertexCount * POSITION_COMPONENTS);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(used, POSITION_COMPONENTS));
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
    lines.raycast = () => {};
    return lines;
};

export const disposeAllOrbits = (
    scene: THREE.Scene | null,
    object: THREE.LineSegments | null,
): void => {
    if (!object) {
        return;
    }
    scene?.remove(object);
    object.geometry.dispose();
    const material = object.material;
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
    } else {
        material.dispose();
    }
};
