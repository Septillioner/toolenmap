import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { WGS84_EARTH_RADIUS_KM } from '../../../../utils/orbit';
import { sphereGeometryLatLngToLocal } from '../earth/sphereGeometryCoords';

export const SKY_GRID_GROUP_NAME = 'ObserverSkyGrid';
export const SKY_GRID_LINES_NAME = 'ObserverSkyGridLines';
export const SKY_GRID_HORIZON_NAME = 'ObserverSkyGridHorizon';
export const SKY_GRID_LABEL_NAME_PREFIX = 'ObserverSkyGridLabel';

const HORIZON_ELEVATION_DEG = 0;
const ZENITH_ELEVATION_DEG = 90;
const FULL_TURN_DEG = 360;
const CARDINAL_AZIMUTH_STEP_DEG = 90;
const CARDINAL_LABELS = ['N', 'E', 'S', 'W'] as const;
const DEG_TO_RAD = Math.PI / 180;
const POSITION_COMPONENTS = 3;
const ORIGIN_LENGTH_EPSILON = 1e-8;
const SKY_GRID_LOOK_AT_ORIGIN_SCALE = 2;
const LABEL_RENDER_ORDER_OFFSET = 1;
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

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const LABEL_FILL_CSS = `#${new THREE.Color(CONFIG.SKY_GRID.LABEL_COLOR).getHexString()}`;
const LABEL_ASPECT = LABEL_CANVAS_WIDTH_PX / LABEL_CANVAS_HEIGHT_PX;
const LABEL_WIDTH_SCENE = LABEL_HEIGHT_SCENE * LABEL_ASPECT;

const kmToSceneUnits = (distanceKm: number): number =>
    distanceKm * (CONFIG.EARTH.RADIUS / WGS84_EARTH_RADIUS_KM);

const skyGridRadiusScene = kmToSceneUnits(CONFIG.SKY_GRID.RADIUS_KM);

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

const pushSegment = (
    positions: number[],
    start: THREE.Vector3,
    end: THREE.Vector3,
): void => {
    positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
};

const buildMeridianAndParallelPositions = (radius: number): number[] => {
    const positions: number[] = [];
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    const { AZIMUTH_STEP_DEG, ELEVATION_STEP_DEG, MERIDIAN_SEGMENTS, PARALLEL_SEGMENTS } =
        CONFIG.SKY_GRID;

    for (let azimuthDeg = 0; azimuthDeg < FULL_TURN_DEG; azimuthDeg += AZIMUTH_STEP_DEG) {
        for (let i = 0; i < MERIDIAN_SEGMENTS; i++) {
            const elevation1 =
                HORIZON_ELEVATION_DEG
                + ((ZENITH_ELEVATION_DEG - HORIZON_ELEVATION_DEG) * i) / MERIDIAN_SEGMENTS;
            const elevation2 =
                HORIZON_ELEVATION_DEG
                + ((ZENITH_ELEVATION_DEG - HORIZON_ELEVATION_DEG) * (i + 1)) / MERIDIAN_SEGMENTS;
            skyPoint(azimuthDeg, elevation1, radius, start);
            skyPoint(azimuthDeg, elevation2, radius, end);
            pushSegment(positions, start, end);
        }
    }

    for (
        let elevationDeg = HORIZON_ELEVATION_DEG + ELEVATION_STEP_DEG;
        elevationDeg < ZENITH_ELEVATION_DEG;
        elevationDeg += ELEVATION_STEP_DEG
    ) {
        for (let i = 0; i < PARALLEL_SEGMENTS; i++) {
            const azimuth1 = (FULL_TURN_DEG * i) / PARALLEL_SEGMENTS;
            const azimuth2 = (FULL_TURN_DEG * (i + 1)) / PARALLEL_SEGMENTS;
            skyPoint(azimuth1, elevationDeg, radius, start);
            skyPoint(azimuth2, elevationDeg, radius, end);
            pushSegment(positions, start, end);
        }
    }

    return positions;
};

const buildHorizonPositions = (radius: number): number[] => {
    const positions: number[] = [];
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    const segmentCount = CONFIG.SKY_GRID.PARALLEL_SEGMENTS;
    for (let i = 0; i < segmentCount; i++) {
        const azimuth1 = (FULL_TURN_DEG * i) / segmentCount;
        const azimuth2 = (FULL_TURN_DEG * (i + 1)) / segmentCount;
        skyPoint(azimuth1, HORIZON_ELEVATION_DEG, radius, start);
        skyPoint(azimuth2, HORIZON_ELEVATION_DEG, radius, end);
        pushSegment(positions, start, end);
    }
    return positions;
};

const createLineSegments = (
    name: string,
    positions: number[],
    color: number,
    opacity: number,
): THREE.LineSegments => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, POSITION_COMPONENTS),
    );
    const material = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.name = name;
    mesh.renderOrder = CONFIG.SKY_GRID.RENDER_ORDER;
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

const createSkyGridLabel = (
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
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        sizeAttenuation: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `${SKY_GRID_LABEL_NAME_PREFIX}:${text}`;
    sprite.scale.set(LABEL_WIDTH_SCENE, LABEL_HEIGHT_SCENE, 1);
    skyPoint(azimuthDeg, elevationDeg, radius * LABEL_RADIUS_SCALE, sprite.position);
    sprite.raycast = skipRaycast;
    sprite.renderOrder = CONFIG.SKY_GRID.RENDER_ORDER + LABEL_RENDER_ORDER_OFFSET;
    sprite.frustumCulled = false;
    return sprite;
};

const formatElevationLabel = (elevationDeg: number): string =>
    `${elevationDeg}${LABEL_DEGREE_SUFFIX}`;

const addSkyGridLabels = (group: THREE.Group, radius: number): void => {
    for (let i = 0; i < CARDINAL_LABELS.length; i++) {
        const azimuthDeg = i * CARDINAL_AZIMUTH_STEP_DEG;
        const label = createSkyGridLabel(
            CARDINAL_LABELS[i],
            azimuthDeg,
            HORIZON_ELEVATION_DEG,
            radius,
        );
        if (label) {
            group.add(label);
        }
    }

    const northAzimuthDeg = 0;
    for (const elevationDeg of CONFIG.SKY_GRID.ELEVATION_LABEL_DEGS) {
        const label = createSkyGridLabel(
            formatElevationLabel(elevationDeg),
            northAzimuthDeg,
            elevationDeg,
            radius,
        );
        if (label) {
            group.add(label);
        }
    }
};

const disposeMaterial = (material: THREE.Material | THREE.Material[]): void => {
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
        return;
    }
    material.dispose();
};

const disposeSprite = (sprite: THREE.Sprite): void => {
    const material = sprite.material;
    const map = material.map;
    material.dispose();
    map?.dispose();
};

export const createSkyGrid = (): THREE.Group => {
    const radius = skyGridRadiusScene;
    const group = new THREE.Group();
    group.name = SKY_GRID_GROUP_NAME;
    group.visible = false;
    group.frustumCulled = false;
    group.raycast = skipRaycast;
    group.renderOrder = CONFIG.SKY_GRID.RENDER_ORDER;
    group.add(createLineSegments(
        SKY_GRID_LINES_NAME,
        buildMeridianAndParallelPositions(radius),
        CONFIG.SKY_GRID.COLOR,
        CONFIG.SKY_GRID.OPACITY,
    ));
    group.add(createLineSegments(
        SKY_GRID_HORIZON_NAME,
        buildHorizonPositions(radius),
        CONFIG.SKY_GRID.HORIZON_COLOR,
        CONFIG.SKY_GRID.HORIZON_OPACITY,
    ));
    addSkyGridLabels(group, radius);
    return group;
};

export const disposeSkyGrid = (group: THREE.Group): void => {
    group.removeFromParent();
    const children = [...group.children];
    for (const child of children) {
        group.remove(child);
        if (child instanceof THREE.LineSegments) {
            child.geometry.dispose();
            disposeMaterial(child.material);
            continue;
        }
        if (child instanceof THREE.Sprite) {
            disposeSprite(child);
        }
    }
};

const placeRadialScratch = new THREE.Vector3();
const placeWorldUpScratch = new THREE.Vector3(0, 1, 0);
const placeLookAtScratch = new THREE.Vector3();

export const placeSkyGrid = (group: THREE.Group, latDeg: number, lngDeg: number): void => {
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
    // Elevation is local +Z; lookAt(earth center) aimed +Z at nadir and hid the parallels.
    placeLookAtScratch.copy(group.position).multiplyScalar(SKY_GRID_LOOK_AT_ORIGIN_SCALE);
    if (group.parent) {
        group.parent.localToWorld(placeLookAtScratch);
    }
    group.lookAt(placeLookAtScratch);
};
