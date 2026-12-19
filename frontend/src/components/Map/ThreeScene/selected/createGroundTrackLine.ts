import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import {
    ORBIT_POSITION_COMPONENTS,
    sampleGroundTrackScenePoints,
} from '../../../../utils/orbitSampling';

export const GROUND_TRACK_LINE_NAME = 'SelectedGroundTrack';

const SAMPLE_POINT_CAPACITY = CONFIG.GROUND_TRACK.SAMPLES + 1;
const VERTICES_PER_SEGMENT = 2;
const ANTIMERIDIAN_JUMP_RADIANS = Math.PI;
const MIN_POINTS_FOR_TRACK = 2;

const skipRaycast: THREE.Object3D['raycast'] = () => {};

// One selected track at a time; sampling scratch is module-shared, not per-line.
const samplePointsScratch = new Float32Array(SAMPLE_POINT_CAPACITY * ORBIT_POSITION_COMPONENTS);
const sampleLongitudesScratch = new Float64Array(SAMPLE_POINT_CAPACITY);

export const createGroundTrackLine = (): THREE.LineSegments => {
    const segmentCapacity = CONFIG.GROUND_TRACK.SAMPLES;
    const positions = new Float32Array(
        segmentCapacity * VERTICES_PER_SEGMENT * ORBIT_POSITION_COMPONENTS,
    );
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, ORBIT_POSITION_COMPONENTS),
    );
    geometry.setDrawRange(0, 0);

    const material = new THREE.LineBasicMaterial({
        color: CONFIG.GROUND_TRACK.COLOR,
        transparent: true,
        opacity: CONFIG.GROUND_TRACK.OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const line = new THREE.LineSegments(geometry, material);
    line.name = GROUND_TRACK_LINE_NAME;
    line.raycast = skipRaycast;
    line.renderOrder = CONFIG.GROUND_TRACK.RENDER_ORDER;
    line.frustumCulled = false;
    return line;
};

export const disposeGroundTrackLine = (line: THREE.LineSegments): void => {
    line.removeFromParent();
    line.geometry.dispose();
    if (!Array.isArray(line.material)) {
        line.material.dispose();
    }
};

const copySamplePoint = (positions: Float32Array, vertexIndex: number, sampleIndex: number): void => {
    const src = sampleIndex * ORBIT_POSITION_COMPONENTS;
    const dst = vertexIndex * ORBIT_POSITION_COMPONENTS;
    positions[dst] = samplePointsScratch[src];
    positions[dst + 1] = samplePointsScratch[src + 1];
    positions[dst + 2] = samplePointsScratch[src + 2];
};

/**
 * Resamples the track for one full period starting at `when` and rebuilds the
 * segment list. Pairs whose normalized longitudes jump more than half a turn
 * (antimeridian crossings, or gaps left by failed propagation samples) are
 * dropped so no chord shoots across the globe.
 */
export const writeGroundTrack = (
    line: THREE.LineSegments,
    satelliteObj: Satellite,
    when: Date,
): void => {
    const pointCount = sampleGroundTrackScenePoints(
        satelliteObj,
        when,
        CONFIG.GROUND_TRACK.SAMPLES,
        CONFIG.GROUND_TRACK.SURFACE_LIFT_KM,
        samplePointsScratch,
        sampleLongitudesScratch,
    );

    if (pointCount < MIN_POINTS_FOR_TRACK) {
        line.geometry.setDrawRange(0, 0);
        line.visible = false;
        return;
    }

    const position = line.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) {
        return;
    }
    const positions = position.array as Float32Array;

    let vertexCount = 0;
    for (let i = 0; i < pointCount - 1; i++) {
        const longitudeJump = Math.abs(sampleLongitudesScratch[i + 1] - sampleLongitudesScratch[i]);
        if (longitudeJump > ANTIMERIDIAN_JUMP_RADIANS) {
            continue;
        }
        copySamplePoint(positions, vertexCount, i);
        copySamplePoint(positions, vertexCount + 1, i + 1);
        vertexCount += VERTICES_PER_SEGMENT;
    }

    position.needsUpdate = true;
    line.geometry.setDrawRange(0, vertexCount);
    line.visible = vertexCount > 0;
};
