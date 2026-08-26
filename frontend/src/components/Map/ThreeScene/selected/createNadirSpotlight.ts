import * as THREE from 'three';
// @ts-ignore — NodeMaterial dashOffset is the WebGPU/WebGL2 path; classic LineDashedMaterial has none.
import { LineDashedNodeMaterial } from 'three/webgpu';
import { CONFIG } from '../../../../config';
import {
    ANNULUS_POSITION_COMPONENTS,
    annulusVertexCount,
    createAnnulusIndices,
    writeAnnulusPositions,
} from '../annulusGeometry';
import { kmToSceneUnits, RING_SCALE_MIN } from '../radar/createRadarMesh';

export const NADIR_GROUP_NAME = 'SelectedNadirSpotlight';
export const NADIR_DROP_LINE_NAME = 'NadirDropLine';
export const NADIR_POOL_NAME = 'NadirPool';
export const NADIR_MARKER_NAME = 'NadirMarker';

const POSITION_COMPONENTS = 3;
const COLOR_COMPONENTS = 3;
const DROP_LINE_VERTEX_COUNT = 2;
const LINE_DISTANCE_ATTRIBUTE = 'lineDistance';
const LINE_DISTANCE_COMPONENTS = 1;
const MS_PER_SECOND = 1000;
const POLE_ALIGN_DOT = 0.99;
const INNER_RADIUS_EPSILON = 1e-5;
const STROKE_REWRITE_EPSILON = 1e-4;
const MARKER_STROKE_MAX_FRACTION = 0.45;
const UNIT_DISC_RADIUS = 1;
const POOL_CENTER_VERTEX_INDEX = 0;
const POOL_CENTER_VERTEX_COUNT = 1;
const POOL_INDICES_PER_SEGMENT = 3;
const POOL_PLANE_Z = 0;
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const MARKER_RENDER_ORDER_OFFSET = 1;
const DROP_LINE_SAT_VERTEX = 0;
const DROP_LINE_NADIR_VERTEX = 1;
const DROP_LINE_KEY = 'dropLine';
const POOL_KEY = 'pool';
const MARKER_KEY = 'marker';
const LAST_STROKE_HALF_KEY = 'nadirMarkerStrokeHalf';

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const nadirScratch = new THREE.Vector3();

const DROP_DASH_SCENE = kmToSceneUnits(CONFIG.NADIR.DASH_KM);
const DROP_GAP_SCENE = kmToSceneUnits(CONFIG.NADIR.GAP_KM);
const DROP_FLOW_SCENE = kmToSceneUnits(CONFIG.NADIR.FLOW_KM_PER_SEC);
const POOL_RADIUS_SCENE = kmToSceneUnits(CONFIG.NADIR.POOL_RADIUS_KM);
const MARKER_RADIUS_SCENE = kmToSceneUnits(CONFIG.NADIR.MARKER_RADIUS_KM);

interface NadirDashMaterial extends THREE.Material {
    dashSize: number;
    gapSize: number;
    dashOffset: number;
}

const disposeMaterial = (material: THREE.Material | THREE.Material[]): void => {
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
        return;
    }
    material.dispose();
};

const asDashMaterial = (
    material: THREE.Material | THREE.Material[],
): NadirDashMaterial | null => {
    if (Array.isArray(material)) {
        return null;
    }
    if (!('dashSize' in material) || !('gapSize' in material) || !('dashOffset' in material)) {
        return null;
    }
    return material as NadirDashMaterial;
};

const createDropDashMaterial = (): NadirDashMaterial => {
    const material = new LineDashedNodeMaterial({
        color: CONFIG.NADIR.COLOR,
        transparent: true,
        opacity: CONFIG.NADIR.DROP_OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        dashSize: DROP_DASH_SCENE * RING_SCALE_MIN,
        gapSize: DROP_GAP_SCENE * RING_SCALE_MIN,
        dashOffset: 0,
    }) as NadirDashMaterial;
    return material;
};

const createDropLine = (): THREE.Line => {
    const positions = new Float32Array(DROP_LINE_VERTEX_COUNT * POSITION_COMPONENTS);
    const lineDistances = new Float32Array(DROP_LINE_VERTEX_COUNT);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, POSITION_COMPONENTS),
    );
    geometry.setAttribute(
        LINE_DISTANCE_ATTRIBUTE,
        new THREE.BufferAttribute(lineDistances, LINE_DISTANCE_COMPONENTS),
    );

    const line = new THREE.Line(geometry, createDropDashMaterial());
    line.name = NADIR_DROP_LINE_NAME;
    line.raycast = skipRaycast;
    line.renderOrder = CONFIG.NADIR.RENDER_ORDER;
    line.frustumCulled = false;
    return line;
};

const poolVertexCount = (segmentCount: number): number =>
    POOL_CENTER_VERTEX_COUNT + segmentCount;

const writePoolDisc = (
    positions: Float32Array,
    colors: Float32Array,
    segmentCount: number,
): void => {
    positions[0] = 0;
    positions[1] = 0;
    positions[2] = POOL_PLANE_Z;
    colors[0] = 1;
    colors[1] = 1;
    colors[2] = 1;

    for (let i = 0; i < segmentCount; i++) {
        const angle = (i / segmentCount) * FULL_CIRCLE_RADIANS;
        const vertex = (POOL_CENTER_VERTEX_COUNT + i) * POSITION_COMPONENTS;
        positions[vertex] = Math.cos(angle) * UNIT_DISC_RADIUS;
        positions[vertex + 1] = Math.sin(angle) * UNIT_DISC_RADIUS;
        positions[vertex + 2] = POOL_PLANE_Z;
    }
};

const createPoolIndices = (segmentCount: number): Uint16Array => {
    const indices = new Uint16Array(segmentCount * POOL_INDICES_PER_SEGMENT);
    for (let i = 0; i < segmentCount; i++) {
        const offset = i * POOL_INDICES_PER_SEGMENT;
        const rimA = POOL_CENTER_VERTEX_COUNT + i;
        const rimB = i + 1 === segmentCount ? POOL_CENTER_VERTEX_COUNT : rimA + 1;
        indices[offset] = POOL_CENTER_VERTEX_INDEX;
        indices[offset + 1] = rimA;
        indices[offset + 2] = rimB;
    }
    return indices;
};

const createPoolMesh = (): THREE.Mesh => {
    const segmentCount = CONFIG.NADIR.POOL_SEGMENTS;
    const vertexCount = poolVertexCount(segmentCount);
    const positions = new Float32Array(vertexCount * POSITION_COMPONENTS);
    const colors = new Float32Array(vertexCount * COLOR_COMPONENTS);
    writePoolDisc(positions, colors, segmentCount);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, POSITION_COMPONENTS));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, COLOR_COMPONENTS));
    geometry.setIndex(new THREE.BufferAttribute(createPoolIndices(segmentCount), 1));

    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.NADIR.COLOR,
        vertexColors: true,
        transparent: true,
        opacity: CONFIG.NADIR.POOL_OPACITY,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = NADIR_POOL_NAME;
    mesh.raycast = skipRaycast;
    mesh.renderOrder = CONFIG.NADIR.RENDER_ORDER;
    mesh.frustumCulled = false;
    mesh.scale.setScalar(POOL_RADIUS_SCENE);
    return mesh;
};

const createMarkerMesh = (): THREE.Mesh => {
    const segmentCount = CONFIG.NADIR.POOL_SEGMENTS;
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
        color: CONFIG.NADIR.COLOR,
        transparent: true,
        opacity: CONFIG.NADIR.DROP_OPACITY,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = NADIR_MARKER_NAME;
    mesh.raycast = skipRaycast;
    mesh.renderOrder = CONFIG.NADIR.RENDER_ORDER + MARKER_RENDER_ORDER_OFFSET;
    mesh.frustumCulled = false;
    return mesh;
};

export const createNadirSpotlight = (): THREE.Group => {
    const group = new THREE.Group();
    group.name = NADIR_GROUP_NAME;
    group.visible = false;
    group.frustumCulled = false;

    const dropLine = createDropLine();
    const pool = createPoolMesh();
    const marker = createMarkerMesh();
    group.add(dropLine);
    group.add(pool);
    group.add(marker);
    group.userData[DROP_LINE_KEY] = dropLine;
    group.userData[POOL_KEY] = pool;
    group.userData[MARKER_KEY] = marker;
    return group;
};

export const disposeNadirSpotlight = (group: THREE.Group): void => {
    group.removeFromParent();
    for (const child of group.children) {
        if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
            child.geometry.dispose();
            disposeMaterial(child.material);
        }
    }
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

const writeMarkerStroke = (mesh: THREE.Mesh, strokeHalf: number): void => {
    const lastHalf = mesh.userData[LAST_STROKE_HALF_KEY];
    if (typeof lastHalf === 'number' && Math.abs(lastHalf - strokeHalf) < STROKE_REWRITE_EPSILON) {
        return;
    }
    mesh.userData[LAST_STROKE_HALF_KEY] = strokeHalf;

    const position = mesh.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) {
        return;
    }
    writeAnnulusPositions(
        position.array as Float32Array,
        Math.max(MARKER_RADIUS_SCENE - strokeHalf, INNER_RADIUS_EPSILON),
        MARKER_RADIUS_SCENE + strokeHalf,
        CONFIG.NADIR.POOL_SEGMENTS,
    );
    position.needsUpdate = true;
};

const markerStrokeHalf = (visualScale: number): number => {
    const scaled = CONFIG.NADIR.MARKER_STROKE_HALF_SCENE * visualScale;
    const maxStroke = MARKER_RADIUS_SCENE * MARKER_STROKE_MAX_FRACTION;
    return Math.min(scaled, maxStroke);
};

const writeDropLine = (
    line: THREE.Line,
    satLocal: THREE.Vector3,
    nadir: THREE.Vector3,
    visualScale: number,
): void => {
    const position = line.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute) || position.count < DROP_LINE_VERTEX_COUNT) {
        return;
    }

    position.setXYZ(DROP_LINE_SAT_VERTEX, satLocal.x, satLocal.y, satLocal.z);
    position.setXYZ(DROP_LINE_NADIR_VERTEX, nadir.x, nadir.y, nadir.z);
    position.needsUpdate = true;

    const lineLength = satLocal.distanceTo(nadir);
    const lineDistance = line.geometry.getAttribute(LINE_DISTANCE_ATTRIBUTE);
    if (lineDistance instanceof THREE.BufferAttribute && lineDistance.count >= DROP_LINE_VERTEX_COUNT) {
        lineDistance.setX(DROP_LINE_SAT_VERTEX, 0);
        lineDistance.setX(DROP_LINE_NADIR_VERTEX, lineLength);
        lineDistance.needsUpdate = true;
    }

    const material = asDashMaterial(line.material);
    if (!material) {
        return;
    }
    material.dashSize = DROP_DASH_SCENE * visualScale;
    material.gapSize = DROP_GAP_SCENE * visualScale;
    material.dashOffset = -(performance.now() / MS_PER_SECOND) * DROP_FLOW_SCENE;
};

/**
 * Places the spotlight at the live subsatellite point. satLocal is
 * EarthPickGroup-local. Pool geographic radius is never scaled; only the
 * marker stroke and drop-line dash follow camera distance (radar rule).
 */
export const updateNadirSpotlight = (
    group: THREE.Group,
    satLocal: THREE.Vector3,
    visualScale: number,
): void => {
    const satRadius = satLocal.length();
    const surfaceRadius = CONFIG.EARTH.RADIUS + CONFIG.NADIR.SURFACE_LIFT;
    if (!Number.isFinite(satRadius) || satRadius <= surfaceRadius) {
        group.visible = false;
        return;
    }

    const dropLine = group.userData[DROP_LINE_KEY];
    const pool = group.userData[POOL_KEY];
    const marker = group.userData[MARKER_KEY];
    if (
        !(dropLine instanceof THREE.Line)
        || !(pool instanceof THREE.Mesh)
        || !(marker instanceof THREE.Mesh)
    ) {
        group.visible = false;
        return;
    }

    nadirScratch.copy(satLocal).multiplyScalar(surfaceRadius / satRadius);
    writeDropLine(dropLine, satLocal, nadirScratch, visualScale);

    pool.position.copy(nadirScratch);
    orientTowardPlanetCenter(pool);

    marker.position.copy(nadirScratch);
    orientTowardPlanetCenter(marker);
    writeMarkerStroke(marker, markerStrokeHalf(visualScale));

    group.visible = true;
};
