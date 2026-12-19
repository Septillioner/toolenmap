import * as THREE from 'three';
import { CONFIG } from '../../../../config';

export const TRAIL_LINE_NAME = 'SelectedSatelliteTrail';

const POSITION_COMPONENTS = 3;
const COLOR_COMPONENTS = 3;
const MIN_VISIBLE_POINTS = 2;

const skipRaycast: THREE.Object3D['raycast'] = () => {};

// Converted once through color management so the vertex buffer is linear-space.
const TRAIL_HEAD_COLOR = new THREE.Color(CONFIG.TRAIL.COLOR);

export interface TrailLine {
    line: THREE.Line;
    filled: number;
    lastCommitWallMs: number;
}

export const createTrailLine = (): TrailLine => {
    const capacity = CONFIG.TRAIL.POINT_COUNT;
    const positions = new Float32Array(capacity * POSITION_COMPONENTS);
    const colors = new Float32Array(capacity * COLOR_COMPONENTS);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, POSITION_COMPONENTS));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, COLOR_COMPONENTS));
    geometry.setDrawRange(0, 0);

    const material = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: CONFIG.TRAIL.OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const line = new THREE.Line(geometry, material);
    line.name = TRAIL_LINE_NAME;
    line.visible = false;
    line.raycast = skipRaycast;
    line.renderOrder = CONFIG.TRAIL.RENDER_ORDER;
    line.frustumCulled = false;

    return { line, filled: 0, lastCommitWallMs: 0 };
};

export const disposeTrailLine = (trail: TrailLine): void => {
    trail.line.removeFromParent();
    trail.line.geometry.dispose();
    if (!Array.isArray(trail.line.material)) {
        trail.line.material.dispose();
    }
};

export const resetTrail = (trail: TrailLine): void => {
    trail.filled = 0;
    trail.lastCommitWallMs = 0;
    trail.line.geometry.setDrawRange(0, 0);
    trail.line.visible = false;
};

const writePoint = (positions: Float32Array, slot: number, x: number, y: number, z: number): void => {
    const idx = slot * POSITION_COMPONENTS;
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
};

/** Tail (slot 0) fades to the black space background; the head is full color. */
const writeFadeColors = (colors: Float32Array, filled: number): void => {
    const lastIndex = Math.max(filled - 1, 1);
    for (let i = 0; i < filled; i++) {
        const fraction = filled === 1 ? 1 : i / lastIndex;
        const idx = i * COLOR_COMPONENTS;
        colors[idx] = TRAIL_HEAD_COLOR.r * fraction;
        colors[idx + 1] = TRAIL_HEAD_COLOR.g * fraction;
        colors[idx + 2] = TRAIL_HEAD_COLOR.b * fraction;
    }
};

const attributeOf = (trail: TrailLine, name: string): THREE.BufferAttribute | null => {
    const attribute = trail.line.geometry.getAttribute(name);
    return attribute instanceof THREE.BufferAttribute ? attribute : null;
};

/**
 * Per-frame head update. The newest slot tracks the live satellite position so
 * the trail stays glued to the dot; a slot is committed (frozen) every
 * SAMPLE_INTERVAL_MS of wall time, dropping the oldest via copyWithin once the
 * ring is full. No allocations.
 */
export const updateTrailHead = (
    trail: TrailLine,
    x: number,
    y: number,
    z: number,
    wallNowMs: number,
): void => {
    const positionAttribute = attributeOf(trail, 'position');
    const colorAttribute = attributeOf(trail, 'color');
    if (!positionAttribute || !colorAttribute) {
        return;
    }
    const positions = positionAttribute.array as Float32Array;
    const colors = colorAttribute.array as Float32Array;
    const capacity = CONFIG.TRAIL.POINT_COUNT;

    if (trail.filled === 0) {
        trail.filled = 1;
        trail.lastCommitWallMs = wallNowMs;
        writePoint(positions, 0, x, y, z);
        writeFadeColors(colors, trail.filled);
        colorAttribute.needsUpdate = true;
    } else {
        writePoint(positions, trail.filled - 1, x, y, z);
        if (wallNowMs - trail.lastCommitWallMs >= CONFIG.TRAIL.SAMPLE_INTERVAL_MS) {
            trail.lastCommitWallMs = wallNowMs;
            if (trail.filled < capacity) {
                trail.filled += 1;
                writePoint(positions, trail.filled - 1, x, y, z);
                writeFadeColors(colors, trail.filled);
                colorAttribute.needsUpdate = true;
            } else {
                positions.copyWithin(0, POSITION_COMPONENTS);
                writePoint(positions, capacity - 1, x, y, z);
            }
        }
    }

    positionAttribute.needsUpdate = true;
    trail.line.geometry.setDrawRange(0, trail.filled);
    trail.line.visible = trail.filled >= MIN_VISIBLE_POINTS;
};
