import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { WGS84_EARTH_RADIUS_KM } from '../../../../utils/orbit';
import { sphereGeometryLatLngToLocal } from '../earth/sphereGeometryCoords';

export const POV_ENVIRONMENT_GROUP_NAME = 'PovEnvironment';
export const POV_ENVIRONMENT_OCCLUDER_NAME = 'PovGroundOccluder';
export const POV_ENVIRONMENT_GROUND_NAME = 'PovGroundFill';
export const POV_ENVIRONMENT_GRID_NAME = 'PovSkyGrid';
export const POV_ENVIRONMENT_HORIZON_NAME = 'PovHorizonLine';
export const POV_ENVIRONMENT_LABEL_NAME_PREFIX = 'PovSkyGridLabel';

const FULL_TURN_RAD = Math.PI * 2;
const QUARTER_TURN_RAD = Math.PI / 2;
const POSITION_COMPONENTS = 3;
const ORIGIN_LENGTH_EPSILON = 1e-8;
const LOOK_AT_ORIGIN_SCALE = 2;

const HORIZON_ELEVATION_DEG = 0;
const ZENITH_ELEVATION_DEG = 90;
const FULL_TURN_DEG = 360;
const CARDINAL_AZIMUTH_STEP_DEG = 90;
const CARDINAL_LABELS = ['N', 'E', 'S', 'W'] as const;
const NORTH_AZIMUTH_DEG = 0;
const DEG_TO_RAD = Math.PI / 180;

const LABEL_RADIUS_SCALE = 1.06;
const LABEL_FONT_PX = 72;
const LABEL_FONT_WEIGHT = '700';
const LABEL_FONT_FAMILY = 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace';
const LABEL_CANVAS_WIDTH_PX = 192;
const LABEL_CANVAS_HEIGHT_PX = 128;
const LABEL_STROKE_WIDTH_PX = 6;
const LABEL_STROKE_CSS = '#000000';
const LABEL_HEIGHT_SCENE = 0.016;
const LABEL_DEGREE_SUFFIX = '\u00b0';
const LABEL_FILL_CSS = `#${new THREE.Color(CONFIG.POV_ENVIRONMENT.LABEL_COLOR).getHexString()}`;
const LABEL_ASPECT = LABEL_CANVAS_WIDTH_PX / LABEL_CANVAS_HEIGHT_PX;
const LABEL_WIDTH_SCENE = LABEL_HEIGHT_SCENE * LABEL_ASPECT;

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const kmToSceneUnits = (distanceKm: number): number =>
    distanceKm * (CONFIG.EARTH.RADIUS / WGS84_EARTH_RADIUS_KM);

const domeRadiusScene = kmToSceneUnits(CONFIG.POV_ENVIRONMENT.DOME_RADIUS_KM);

/** Observer-local ENU on the dome: +Y north, +X east, +Z zenith. */
const skyPoint = (
    azimuthDeg: number,
    elevationDeg: number,
    radius: number,
    into: THREE.Vector3,
): THREE.Vector3 => {
    const azimuthRad = azimuthDeg * DEG_TO_RAD;
    const elevationRad = elevationDeg * DEG_TO_RAD;
    const cosElevation = Math.cos(elevationRad);
    return into.set(
        radius * Math.sin(azimuthRad) * cosElevation,
        radius * Math.cos(azimuthRad) * cosElevation,
        radius * Math.sin(elevationRad),
    );
};

const pushSegment = (positions: number[], start: THREE.Vector3, end: THREE.Vector3): void => {
    positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
};

/**
 * Lower half of a sphere centred on the eye, with nadir at local -Z so it
 * matches the ENU frame the POV camera and look angles use (+Z is zenith).
 * The camera sits at the centre, so only the inside faces are ever seen.
 */
const createGroundDomeGeometry = (): THREE.SphereGeometry => {
    const geometry = new THREE.SphereGeometry(
        domeRadiusScene,
        CONFIG.POV_ENVIRONMENT.DOME_SEGMENTS,
        CONFIG.POV_ENVIRONMENT.DOME_SEGMENTS,
        0,
        FULL_TURN_RAD,
        QUARTER_TURN_RAD,
        QUARTER_TURN_RAD,
    );
    geometry.rotateX(QUARTER_TURN_RAD);
    return geometry;
};

const buildMeridianAndParallelPositions = (radius: number): number[] => {
    const positions: number[] = [];
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    const { AZIMUTH_STEP_DEG, ELEVATION_STEP_DEG, MERIDIAN_SEGMENTS, PARALLEL_SEGMENTS } =
        CONFIG.POV_ENVIRONMENT;
    const elevationSpanDeg = ZENITH_ELEVATION_DEG - HORIZON_ELEVATION_DEG;

    for (let azimuthDeg = 0; azimuthDeg < FULL_TURN_DEG; azimuthDeg += AZIMUTH_STEP_DEG) {
        for (let i = 0; i < MERIDIAN_SEGMENTS; i++) {
            const elevationStart =
                HORIZON_ELEVATION_DEG + (elevationSpanDeg * i) / MERIDIAN_SEGMENTS;
            const elevationEnd =
                HORIZON_ELEVATION_DEG + (elevationSpanDeg * (i + 1)) / MERIDIAN_SEGMENTS;
            skyPoint(azimuthDeg, elevationStart, radius, start);
            skyPoint(azimuthDeg, elevationEnd, radius, end);
            pushSegment(positions, start, end);
        }
    }

    for (
        let elevationDeg = HORIZON_ELEVATION_DEG + ELEVATION_STEP_DEG;
        elevationDeg < ZENITH_ELEVATION_DEG;
        elevationDeg += ELEVATION_STEP_DEG
    ) {
        for (let i = 0; i < PARALLEL_SEGMENTS; i++) {
            const azimuthStart = (FULL_TURN_DEG * i) / PARALLEL_SEGMENTS;
            const azimuthEnd = (FULL_TURN_DEG * (i + 1)) / PARALLEL_SEGMENTS;
            skyPoint(azimuthStart, elevationDeg, radius, start);
            skyPoint(azimuthEnd, elevationDeg, radius, end);
            pushSegment(positions, start, end);
        }
    }

    return positions;
};

const buildHorizonPositions = (radius: number): number[] => {
    const positions: number[] = [];
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    const segmentCount = CONFIG.POV_ENVIRONMENT.HORIZON_SEGMENTS;
    for (let i = 0; i < segmentCount; i++) {
        const azimuthStart = (FULL_TURN_DEG * i) / segmentCount;
        const azimuthEnd = (FULL_TURN_DEG * (i + 1)) / segmentCount;
        skyPoint(azimuthStart, HORIZON_ELEVATION_DEG, radius, start);
        skyPoint(azimuthEnd, HORIZON_ELEVATION_DEG, radius, end);
        pushSegment(positions, start, end);
    }
    return positions;
};

const lineGeometryFrom = (positions: number[]): THREE.BufferGeometry => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, POSITION_COMPONENTS),
    );
    return geometry;
};

/**
 * Depth-only half-space. It is independent of the visible Earth (which POV
 * hides) so below-horizon and far-side satellites stay occluded even while the
 * rear camera feed replaces the ground fill.
 */
type BasicMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

const createOccluderMesh = (geometry: THREE.BufferGeometry): BasicMesh => {
    const material = new THREE.MeshBasicMaterial({
        side: THREE.BackSide,
        colorWrite: false,
        depthWrite: true,
        depthTest: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = POV_ENVIRONMENT_OCCLUDER_NAME;
    mesh.renderOrder = CONFIG.POV_ENVIRONMENT.OCCLUDER_RENDER_ORDER;
    mesh.frustumCulled = false;
    mesh.raycast = skipRaycast;
    return mesh;
};

const createGroundFillMesh = (geometry: THREE.BufferGeometry): BasicMesh => {
    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.POV_ENVIRONMENT.GROUND_COLOR,
        side: THREE.BackSide,
        transparent: true,
        opacity: CONFIG.POV_ENVIRONMENT.GROUND_OPACITY,
        depthWrite: false,
        depthTest: true,
        toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = POV_ENVIRONMENT_GROUND_NAME;
    mesh.renderOrder = CONFIG.POV_ENVIRONMENT.GROUND_RENDER_ORDER;
    mesh.frustumCulled = false;
    mesh.raycast = skipRaycast;
    return mesh;
};

type LineMesh = THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;

interface LineMeshOptions {
    name: string;
    color: number;
    opacity: number;
    renderOrder: number;
    /** The horizon ring straddles the occluder rim, so it opts out of depth. */
    depthTest: boolean;
}

const createLineMesh = (geometry: THREE.BufferGeometry, options: LineMeshOptions): LineMesh => {
    const material = new THREE.LineBasicMaterial({
        color: options.color,
        transparent: true,
        opacity: options.opacity,
        depthWrite: false,
        depthTest: options.depthTest,
        toneMapped: false,
    });
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.name = options.name;
    mesh.renderOrder = options.renderOrder;
    mesh.frustumCulled = false;
    mesh.raycast = skipRaycast;
    return mesh;
};

const createLabelTexture = (text: string): THREE.CanvasTexture | null => {
    const canvas = document.createElement('canvas');
    canvas.width = LABEL_CANVAS_WIDTH_PX;
    canvas.height = LABEL_CANVAS_HEIGHT_PX;
    const context = canvas.getContext('2d');
    if (!context) {
        return null;
    }

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = `${LABEL_FONT_WEIGHT} ${LABEL_FONT_PX}px ${LABEL_FONT_FAMILY}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.miterLimit = 2;
    context.lineWidth = LABEL_STROKE_WIDTH_PX;
    context.strokeStyle = LABEL_STROKE_CSS;
    context.fillStyle = LABEL_FILL_CSS;
    context.strokeText(text, centerX, centerY);
    context.fillText(text, centerX, centerY);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
};

/**
 * Labels sit just outside the dome, so the cardinals at el 0 would be half
 * clipped by the occluder rim. They are annotations, not geometry — depth test
 * off keeps them readable.
 */
const createGridLabel = (
    text: string,
    azimuthDeg: number,
    elevationDeg: number,
    radius: number,
): THREE.Sprite | null => {
    const texture = createLabelTexture(text);
    if (!texture) {
        return null;
    }

    const material = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        sizeAttenuation: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `${POV_ENVIRONMENT_LABEL_NAME_PREFIX}:${text}`;
    sprite.scale.set(LABEL_WIDTH_SCENE, LABEL_HEIGHT_SCENE, 1);
    skyPoint(azimuthDeg, elevationDeg, radius * LABEL_RADIUS_SCALE, sprite.position);
    sprite.raycast = skipRaycast;
    sprite.renderOrder = CONFIG.POV_ENVIRONMENT.LABEL_RENDER_ORDER;
    sprite.frustumCulled = false;
    return sprite;
};

const formatElevationLabel = (elevationDeg: number): string =>
    `${elevationDeg}${LABEL_DEGREE_SUFFIX}`;

const createGridLabels = (radius: number): THREE.Sprite[] => {
    const labels: THREE.Sprite[] = [];
    for (let i = 0; i < CARDINAL_LABELS.length; i++) {
        const label = createGridLabel(
            CARDINAL_LABELS[i],
            i * CARDINAL_AZIMUTH_STEP_DEG,
            HORIZON_ELEVATION_DEG,
            radius,
        );
        if (label) {
            labels.push(label);
        }
    }
    for (const elevationDeg of CONFIG.POV_ENVIRONMENT.ELEVATION_LABEL_DEGS) {
        const label = createGridLabel(
            formatElevationLabel(elevationDeg),
            NORTH_AZIMUTH_DEG,
            elevationDeg,
            radius,
        );
        if (label) {
            labels.push(label);
        }
    }
    return labels;
};

const disposeSprite = (sprite: THREE.Sprite): void => {
    const map = sprite.material.map;
    sprite.material.dispose();
    map?.dispose();
};

export interface PovEnvironment {
    group: THREE.Group;
    /**
     * The rear camera feed already shows real ground, so the dark fill hides.
     * The depth occluder and the az/el graticule are unaffected — the grid is
     * the observer's bearing reference in both states.
     */
    setGroundFillVisible: (visible: boolean) => void;
    /**
     * Sky layer master switch. Only the graticule, the horizon line and their
     * labels answer to it: the depth occluder keeps hiding whatever is below
     * the horizon whether or not the observer wants to see the grid.
     */
    setGridVisible: (visible: boolean) => void;
    dispose: () => void;
}

export const createPovEnvironment = (): PovEnvironment => {
    const group = new THREE.Group();
    group.name = POV_ENVIRONMENT_GROUP_NAME;
    group.visible = false;
    group.frustumCulled = false;
    group.raycast = skipRaycast;

    const domeGeometry = createGroundDomeGeometry();
    const gridGeometry = lineGeometryFrom(buildMeridianAndParallelPositions(domeRadiusScene));
    const horizonGeometry = lineGeometryFrom(buildHorizonPositions(domeRadiusScene));

    const occluder = createOccluderMesh(domeGeometry);
    const groundFill = createGroundFillMesh(domeGeometry);
    const grid = createLineMesh(gridGeometry, {
        name: POV_ENVIRONMENT_GRID_NAME,
        color: CONFIG.POV_ENVIRONMENT.GRID_COLOR,
        opacity: CONFIG.POV_ENVIRONMENT.GRID_OPACITY,
        renderOrder: CONFIG.POV_ENVIRONMENT.GRID_RENDER_ORDER,
        depthTest: true,
    });
    const horizon = createLineMesh(horizonGeometry, {
        name: POV_ENVIRONMENT_HORIZON_NAME,
        color: CONFIG.POV_ENVIRONMENT.HORIZON_COLOR,
        opacity: CONFIG.POV_ENVIRONMENT.HORIZON_OPACITY,
        renderOrder: CONFIG.POV_ENVIRONMENT.HORIZON_RENDER_ORDER,
        depthTest: false,
    });
    const labels = createGridLabels(domeRadiusScene);

    group.add(occluder);
    group.add(groundFill);
    group.add(grid);
    group.add(horizon);
    for (const label of labels) {
        group.add(label);
    }

    return {
        group,
        setGroundFillVisible: (visible) => {
            groundFill.visible = visible;
        },
        setGridVisible: (visible) => {
            grid.visible = visible;
            horizon.visible = visible;
            for (const label of labels) {
                label.visible = visible;
            }
        },
        dispose: () => {
            group.removeFromParent();
            group.clear();
            domeGeometry.dispose();
            gridGeometry.dispose();
            horizonGeometry.dispose();
            occluder.material.dispose();
            groundFill.material.dispose();
            grid.material.dispose();
            horizon.material.dispose();
            for (const label of labels) {
                disposeSprite(label);
            }
        },
    };
};

const placeRadialScratch = new THREE.Vector3();
const placeWorldUpScratch = new THREE.Vector3(0, 1, 0);
const placeLookAtScratch = new THREE.Vector3();

export const placePovEnvironment = (
    group: THREE.Group,
    latDeg: number,
    lngDeg: number,
): void => {
    const originRadius = CONFIG.EARTH.RADIUS + CONFIG.ANIMATION.POV_OBSERVER_EYE_CLEARANCE;
    sphereGeometryLatLngToLocal(latDeg, lngDeg, originRadius, group.position);
    if (group.position.lengthSq() <= ORIGIN_LENGTH_EPSILON) {
        return;
    }
    const worldUp = placeWorldUpScratch.set(
        CONFIG.ANIMATION.POV_WORLD_UP.x,
        CONFIG.ANIMATION.POV_WORLD_UP.y,
        CONFIG.ANIMATION.POV_WORLD_UP.z,
    );
    const radial = placeRadialScratch.copy(group.position).normalize();
    if (Math.abs(radial.dot(worldUp)) > CONFIG.ANIMATION.POV_UP_DEGENERATE_DOT) {
        group.up.set(
            CONFIG.ANIMATION.POV_UP_FALLBACK.x,
            CONFIG.ANIMATION.POV_UP_FALLBACK.y,
            CONFIG.ANIMATION.POV_UP_FALLBACK.z,
        );
    } else {
        group.up.copy(worldUp);
    }
    // Elevation is local +Z; lookAt(earth center) would aim +Z at nadir and put
    // the ground dome over the sky.
    placeLookAtScratch.copy(group.position).multiplyScalar(LOOK_AT_ORIGIN_SCALE);
    if (group.parent) {
        group.parent.localToWorld(placeLookAtScratch);
    }
    group.lookAt(placeLookAtScratch);
};
