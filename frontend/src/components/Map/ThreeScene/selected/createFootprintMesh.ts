import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import {
    ANNULUS_POSITION_COMPONENTS,
    annulusVertexCount,
    createAnnulusIndices,
    writeAnnulusPositions,
} from '../annulusGeometry';

export const FOOTPRINT_MESH_NAME = 'SelectedCoverageFootprint';

const INNER_RADIUS_EPSILON = 1e-5;
const STROKE_REWRITE_EPSILON = 1e-4;
const POLE_ALIGN_DOT = 0.99;
const LAST_PLANAR_RADIUS_KEY = 'footprintPlanarRadius';
const LAST_STROKE_HALF_KEY = 'footprintStrokeHalf';

const skipRaycast: THREE.Object3D['raycast'] = () => {};

export const createFootprintMesh = (): THREE.Mesh => {
    const segmentCount = CONFIG.FOOTPRINT.SEGMENTS;
    const positions = new Float32Array(
        annulusVertexCount(segmentCount) * ANNULUS_POSITION_COMPONENTS,
    );
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, ANNULUS_POSITION_COMPONENTS),
    );
    geometry.setIndex(new THREE.BufferAttribute(createAnnulusIndices(segmentCount), 1));

    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.FOOTPRINT.COLOR,
        transparent: true,
        opacity: CONFIG.FOOTPRINT.OPACITY,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = FOOTPRINT_MESH_NAME;
    mesh.visible = false;
    mesh.raycast = skipRaycast;
    mesh.renderOrder = CONFIG.FOOTPRINT.RENDER_ORDER;
    // Positions are rewritten in place; skip bounding-sphere upkeep entirely.
    mesh.frustumCulled = false;
    return mesh;
};

export const disposeFootprintMesh = (mesh: THREE.Mesh): void => {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    if (!Array.isArray(mesh.material)) {
        mesh.material.dispose();
    }
};

const writeFootprintStroke = (
    mesh: THREE.Mesh,
    planarRadius: number,
    strokeHalf: number,
): void => {
    const lastRadius = mesh.userData[LAST_PLANAR_RADIUS_KEY];
    const lastHalf = mesh.userData[LAST_STROKE_HALF_KEY];
    if (
        typeof lastRadius === 'number'
        && typeof lastHalf === 'number'
        && Math.abs(lastRadius - planarRadius) < STROKE_REWRITE_EPSILON
        && Math.abs(lastHalf - strokeHalf) < STROKE_REWRITE_EPSILON
    ) {
        return;
    }
    mesh.userData[LAST_PLANAR_RADIUS_KEY] = planarRadius;
    mesh.userData[LAST_STROKE_HALF_KEY] = strokeHalf;

    const position = mesh.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) {
        return;
    }
    writeAnnulusPositions(
        position.array as Float32Array,
        Math.max(planarRadius - strokeHalf, INNER_RADIUS_EPSILON),
        planarRadius + strokeHalf,
        CONFIG.FOOTPRINT.SEGMENTS,
    );
    position.needsUpdate = true;
};

const orientTowardPlanetCenter = (mesh: THREE.Mesh): void => {
    const length = mesh.position.length();
    if (length <= 0) {
        return;
    }
    if (Math.abs(mesh.position.y) / length > POLE_ALIGN_DOT) {
        mesh.up.set(1, 0, 0);
    } else {
        mesh.up.set(0, 1, 0);
    }
    mesh.lookAt(0, 0, 0);
};

/**
 * Places the horizon circle at the subsatellite point. satLocal is the
 * satellite's EarthPickGroup-local position; the ring lies in the chord plane
 * at centerDistance = surfaceRadius * cos(lambda). The geographic radius is
 * exact; visualScale only widens the stroke so it stays legible when zoomed out.
 */
export const updateFootprintMesh = (
    mesh: THREE.Mesh,
    satLocal: THREE.Vector3,
    visualScale: number,
): void => {
    const satRadius = satLocal.length();
    const surfaceRadius = CONFIG.EARTH.RADIUS + CONFIG.FOOTPRINT.SURFACE_LIFT;
    if (!Number.isFinite(satRadius) || satRadius <= surfaceRadius) {
        mesh.visible = false;
        return;
    }

    // Horizon half-angle: cos(lambda) = R / (R + h).
    const cosLambda = CONFIG.EARTH.RADIUS / satRadius;
    const sinLambda = Math.sqrt(Math.max(0, 1 - cosLambda * cosLambda));
    const planarRadius = surfaceRadius * sinLambda;
    const centerDistance = surfaceRadius * cosLambda;

    mesh.position.copy(satLocal).multiplyScalar(centerDistance / satRadius);
    orientTowardPlanetCenter(mesh);
    writeFootprintStroke(mesh, planarRadius, CONFIG.FOOTPRINT.STROKE_HALF_SCENE * visualScale);
    mesh.visible = true;
};
