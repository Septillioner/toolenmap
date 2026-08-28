import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import {
    ANNULUS_POSITION_COMPONENTS,
    annulusVertexCount,
    createAnnulusIndices,
    writeAnnulusPositions,
} from '../annulusGeometry';
import { kmToSceneUnits } from '../radar/createRadarMesh';

export const HOME_MARKER_GROUP_NAME = 'HomeStationMarker';

const RING_MESH_NAME = 'HomeStationMarkerRing';
const CORE_MESH_NAME = 'HomeStationMarkerCore';
const INNER_RADIUS_EPSILON = 1e-5;
const STROKE_REWRITE_EPSILON = 1e-4;
const POLE_ALIGN_DOT = 0.99;
const LAST_STROKE_HALF_KEY = 'homeMarkerStrokeHalf';

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const writeAnnulusRadii = (
    mesh: THREE.Mesh,
    innerRadius: number,
    outerRadius: number,
): void => {
    const position = mesh.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) {
        return;
    }
    writeAnnulusPositions(
        position.array as Float32Array,
        innerRadius,
        outerRadius,
        CONFIG.HOME_MARKER.SEGMENTS,
    );
    position.needsUpdate = true;
};

const createAnnulusMesh = (name: string, opacity: number): THREE.Mesh => {
    const segmentCount = CONFIG.HOME_MARKER.SEGMENTS;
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
        color: CONFIG.HOME_MARKER.COLOR,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.raycast = skipRaycast;
    mesh.renderOrder = CONFIG.HOME_MARKER.RENDER_ORDER;
    // Positions are rewritten in place; skip bounding-sphere upkeep entirely.
    mesh.frustumCulled = false;
    return mesh;
};

export const createHomeMarker = (): THREE.Group => {
    const group = new THREE.Group();
    group.name = HOME_MARKER_GROUP_NAME;
    group.visible = false;
    group.frustumCulled = false;
    group.add(createAnnulusMesh(RING_MESH_NAME, CONFIG.HOME_MARKER.OPACITY));

    const core = createAnnulusMesh(CORE_MESH_NAME, CONFIG.HOME_MARKER.CORE_OPACITY);
    writeAnnulusRadii(
        core,
        INNER_RADIUS_EPSILON,
        kmToSceneUnits(CONFIG.HOME_MARKER.CORE_RADIUS_KM),
    );
    group.add(core);

    return group;
};

export const disposeHomeMarker = (group: THREE.Group): void => {
    group.removeFromParent();
    for (const child of group.children) {
        if (!(child instanceof THREE.Mesh)) {
            continue;
        }
        child.geometry.dispose();
        if (!Array.isArray(child.material)) {
            child.material.dispose();
        }
    }
    group.clear();
};

const writeRingStroke = (group: THREE.Group, requestedStrokeHalf: number): void => {
    const ring = group.getObjectByName(RING_MESH_NAME);
    if (!(ring instanceof THREE.Mesh)) {
        return;
    }
    const strokeHalf = Math.min(
        requestedStrokeHalf,
        kmToSceneUnits(CONFIG.HOME_MARKER.RADIUS_KM)
            * CONFIG.HOME_MARKER.STROKE_HALF_MAX_RADIUS_FRACTION,
    );
    const lastHalf = ring.userData[LAST_STROKE_HALF_KEY];
    if (typeof lastHalf === 'number' && Math.abs(lastHalf - strokeHalf) < STROKE_REWRITE_EPSILON) {
        return;
    }
    ring.userData[LAST_STROKE_HALF_KEY] = strokeHalf;

    const radius = kmToSceneUnits(CONFIG.HOME_MARKER.RADIUS_KM);
    writeAnnulusRadii(
        ring,
        Math.max(radius - strokeHalf, INNER_RADIUS_EPSILON),
        radius + strokeHalf,
    );
};

const orientTowardPlanetCenter = (group: THREE.Group): void => {
    const length = group.position.length();
    if (length <= 0) {
        return;
    }
    if (Math.abs(group.position.y) / length > POLE_ALIGN_DOT) {
        group.up.set(1, 0, 0);
    } else {
        group.up.set(0, 1, 0);
    }
    group.lookAt(0, 0, 0);
};

/**
 * Places the marker on the station radial. `localOut` must already hold the
 * EarthPickGroup-local surface point; visualScale only widens the ring stroke
 * so it stays legible when zoomed out, exactly like the radar rings, and is
 * clamped against the radius so the marker never closes into a disc.
 */
export const updateHomeMarker = (
    group: THREE.Group,
    stationLocal: THREE.Vector3,
    visualScale: number,
): void => {
    group.position.copy(stationLocal);
    orientTowardPlanetCenter(group);
    writeRingStroke(group, CONFIG.HOME_MARKER.STROKE_HALF_SCENE * visualScale);
    group.visible = true;
};
