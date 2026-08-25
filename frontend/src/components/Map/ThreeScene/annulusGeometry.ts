/**
 * Flat annulus (ring stroke) geometry shared by the radar range rings and the
 * selected-satellite coverage footprint. Vertices live in the local XY plane
 * (z = 0); the owner orients the plane via lookAt(0,0,0) on the parent group.
 */

export const ANNULUS_POSITION_COMPONENTS = 3;
export const ANNULUS_VERTEX_PAIRS = 2;
export const ANNULUS_INDICES_PER_SEGMENT = 6;

const FULL_CIRCLE_RADIANS = Math.PI * 2;
const ANNULUS_PLANE_Z = 0;

export const annulusVertexCount = (segmentCount: number): number =>
    (segmentCount + 1) * ANNULUS_VERTEX_PAIRS;

export const createAnnulusIndices = (segmentCount: number): Uint16Array => {
    const indices = new Uint16Array(segmentCount * ANNULUS_INDICES_PER_SEGMENT);
    for (let i = 0; i < segmentCount; i++) {
        const innerA = i * ANNULUS_VERTEX_PAIRS;
        const outerA = innerA + 1;
        const innerB = innerA + ANNULUS_VERTEX_PAIRS;
        const outerB = outerA + ANNULUS_VERTEX_PAIRS;
        const offset = i * ANNULUS_INDICES_PER_SEGMENT;
        indices[offset] = innerA;
        indices[offset + 1] = outerA;
        indices[offset + 2] = innerB;
        indices[offset + 3] = outerA;
        indices[offset + 4] = outerB;
        indices[offset + 5] = innerB;
    }
    return indices;
};

export const writeAnnulusPositions = (
    positions: Float32Array,
    innerRadius: number,
    outerRadius: number,
    segmentCount: number,
): void => {
    for (let i = 0; i <= segmentCount; i++) {
        const angle = (i / segmentCount) * FULL_CIRCLE_RADIANS;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const vertex = i * ANNULUS_VERTEX_PAIRS * ANNULUS_POSITION_COMPONENTS;
        positions[vertex] = cos * innerRadius;
        positions[vertex + 1] = sin * innerRadius;
        positions[vertex + 2] = ANNULUS_PLANE_Z;
        positions[vertex + ANNULUS_POSITION_COMPONENTS] = cos * outerRadius;
        positions[vertex + ANNULUS_POSITION_COMPONENTS + 1] = sin * outerRadius;
        positions[vertex + ANNULUS_POSITION_COMPONENTS + 2] = ANNULUS_PLANE_Z;
    }
};
