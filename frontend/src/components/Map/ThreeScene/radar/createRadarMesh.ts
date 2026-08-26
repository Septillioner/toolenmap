import * as THREE from 'three';
// @ts-ignore — NodeMaterial dashOffset is the WebGPU/WebGL2 path; classic LineDashedMaterial has none.
import { LineDashedNodeMaterial } from 'three/webgpu';
import { CONFIG } from '../../../../config';
import { WGS84_EARTH_RADIUS_KM } from '../../../../utils/orbit';
import {
    annulusVertexCount,
    createAnnulusIndices,
    writeAnnulusPositions,
} from '../annulusGeometry';

export const RADAR_GROUP_NAME = 'RadarRange';
export const RADAR_GUIDE_LINES_NAME = 'RadarGuideLines';
export const RADAR_RANGE_RING_NAME_PREFIX = 'RadarRangeRing';
export const RADAR_RANGE_RING_LINE_NAME_PREFIX = 'RadarRangeRingLine';
export const RADAR_RANGE_RING_LABEL_NAME_PREFIX = 'RadarRangeRingLabel';
export const RING_LABEL_SPRITE_KEY = 'labelSprite';
export const RING_LABEL_BASE_SCALE_X_KEY = 'labelBaseScaleX';
export const RING_LABEL_BASE_SCALE_Y_KEY = 'labelBaseScaleY';

const POSITION_COMPONENTS = 3;
const RING_PLANE_Z = 0;
const GUIDE_LINE_VERTEX_COUNT = 2;
const LINE_DISTANCE_ATTRIBUTE = 'lineDistance';
const LINE_DISTANCE_COMPONENTS = 1;
const MS_PER_SECOND = 1000;
const RING_RADIUS_KM_KEY = 'radiusKm';
const RING_RADIUS_SCENE_KEY = 'radiusScene';
const RING_LABEL_TANGENT_Y = 0;
const RING_LABEL_UNIT_SUFFIX = ' km';
const RING_LABEL_FONT_PX = 24;
const RING_LABEL_FONT_WEIGHT = '700';
const RING_LABEL_FONT_FAMILY = 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace';
const RING_LABEL_CANVAS_WIDTH_PX = 320;
const RING_LABEL_CANVAS_HEIGHT_PX = 80;
const RING_LABEL_STROKE_WIDTH_PX = 6;
const RING_LABEL_STROKE_CSS = '#000000';
const RING_LABEL_HEIGHT_SCENE = 0.02;
const RING_LABEL_OUTWARD_LIFT = 0.0015;
const RING_LABEL_RENDER_ORDER_OFFSET = 1;
const RING_VISUAL_SCALE_KEY = 'ringVisualScale';
const RING_INNER_RADIUS_EPSILON = 1e-5;
const RING_SCALE_APPLY_EPSILON = 1e-4;
const RING_STROKE_HALF_SCENE = 0.0012;

export const RING_SCALE_MIN = 0.15;
export const RING_SCALE_MAX = 5;
export const RING_SCALE_DISTANCE_NEAR = CONFIG.CONTROLS.MIN_DISTANCE;
export const RING_SCALE_DISTANCE_FAR = CONFIG.CONTROLS.MAX_DISTANCE;

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const RING_LABEL_FILL_CSS = `#${new THREE.Color(CONFIG.RADAR.RING_COLOR).getHexString()}`;
const RING_LABEL_ASPECT = RING_LABEL_CANVAS_WIDTH_PX / RING_LABEL_CANVAS_HEIGHT_PX;
const RING_LABEL_WIDTH_SCENE = RING_LABEL_HEIGHT_SCENE * RING_LABEL_ASPECT;

export function kmToSceneUnits(distanceKm: number): number {
    return distanceKm * (CONFIG.EARTH.RADIUS / WGS84_EARTH_RADIUS_KM);
}

const RANGE_SCENE = kmToSceneUnits(CONFIG.RADAR.RANGE_KM);
const GUIDE_DASH_SCENE = kmToSceneUnits(CONFIG.RADAR.GUIDE_DASH_KM);
const GUIDE_GAP_SCENE = kmToSceneUnits(CONFIG.RADAR.GUIDE_GAP_KM);
const GUIDE_FLOW_SCENE = kmToSceneUnits(CONFIG.RADAR.GUIDE_FLOW_KM_PER_SEC);

export const radarRingSceneRadii: readonly number[] = CONFIG.RADAR.RING_RADII_KM.map(kmToSceneUnits);

export const radarRingVisualScale = (distanceToEarthCenter: number): number => {
    const span = RING_SCALE_DISTANCE_FAR - RING_SCALE_DISTANCE_NEAR;
    const t = span <= 0
        ? 1
        : THREE.MathUtils.clamp(
            (distanceToEarthCenter - RING_SCALE_DISTANCE_NEAR) / span,
            0,
            1,
        );
    return THREE.MathUtils.lerp(RING_SCALE_MIN, RING_SCALE_MAX, t);
};

export interface RadarGuideLine {
    local: THREE.Vector3;
    distanceKm: number;
}

interface RadarGuideLineMaterial extends THREE.Material {
    color: THREE.Color;
    opacity: number;
    dashSize: number;
    gapSize: number;
    dashOffset: number;
}

const GUIDE_COLOR_FAR = new THREE.Color(CONFIG.RADAR.GUIDE_COLOR);
const GUIDE_COLOR_MID = new THREE.Color(CONFIG.RADAR.GUIDE_COLOR_MID);
const GUIDE_COLOR_NEAR = new THREE.Color(CONFIG.RADAR.GUIDE_COLOR_NEAR);

const disposeMaterial = (material: THREE.Material | THREE.Material[]): void => {
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
        return;
    }
    material.dispose();
};

const createSolidFillMaterial = (fillColor: number, opacity: number): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({
        color: fillColor,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

const asGuideLineMaterial = (
    material: THREE.Material | THREE.Material[],
): RadarGuideLineMaterial | null => {
    if (Array.isArray(material)) {
        return null;
    }
    if (
        !('color' in material)
        || !('dashSize' in material)
        || !('gapSize' in material)
        || !('dashOffset' in material)
    ) {
        return null;
    }
    return material as RadarGuideLineMaterial;
};

const applyGuideDashVisualScale = (material: RadarGuideLineMaterial, visualScale: number): void => {
    material.dashSize = GUIDE_DASH_SCENE * visualScale;
    material.gapSize = GUIDE_GAP_SCENE * visualScale;
};

const lerpGuideColorStop = (
    distanceKm: number,
    farKm: number,
    nearKm: number,
    farColor: THREE.Color,
    nearColor: THREE.Color,
    out: THREE.Color,
): THREE.Color => {
    const span = farKm - nearKm;
    if (span <= 0) {
        return out.copy(nearColor);
    }
    const t = THREE.MathUtils.clamp((farKm - distanceKm) / span, 0, 1);
    return out.copy(farColor).lerp(nearColor, t);
};

const writeGuideColor = (distanceKm: number, out: THREE.Color): THREE.Color => {
    const farKm = CONFIG.RADAR.GUIDE_COLOR_FAR_KM;
    const midKm = CONFIG.RADAR.GUIDE_COLOR_MID_KM;
    const nearKm = CONFIG.RADAR.GUIDE_COLOR_NEAR_KM;
    if (distanceKm >= farKm) {
        return out.copy(GUIDE_COLOR_FAR);
    }
    if (distanceKm >= midKm) {
        return lerpGuideColorStop(distanceKm, farKm, midKm, GUIDE_COLOR_FAR, GUIDE_COLOR_MID, out);
    }
    if (distanceKm > nearKm) {
        return lerpGuideColorStop(distanceKm, midKm, nearKm, GUIDE_COLOR_MID, GUIDE_COLOR_NEAR, out);
    }
    return out.copy(GUIDE_COLOR_NEAR);
};

const guideFadeOpacity = (distanceKm: number): number => {
    const fadeBandKm = CONFIG.RADAR.GUIDE_FADE_BAND_KM;
    if (fadeBandKm <= 0) {
        return distanceKm < CONFIG.RADAR.GUIDE_SHOW_KM ? CONFIG.RADAR.GUIDE_OPACITY : 0;
    }
    const fade = THREE.MathUtils.clamp(
        (CONFIG.RADAR.GUIDE_SHOW_KM - distanceKm) / fadeBandKm,
        0,
        1,
    );
    return CONFIG.RADAR.GUIDE_OPACITY * fade;
};

const createGuideDashMaterial = (): RadarGuideLineMaterial => {
    const material = new LineDashedNodeMaterial({
        color: CONFIG.RADAR.GUIDE_COLOR,
        transparent: true,
        opacity: CONFIG.RADAR.GUIDE_OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        dashSize: GUIDE_DASH_SCENE * RING_SCALE_MIN,
        gapSize: GUIDE_GAP_SCENE * RING_SCALE_MIN,
        dashOffset: 0,
    }) as RadarGuideLineMaterial;
    return material;
};

const strokeHalfWidth = (visualScale: number): number => RING_STROKE_HALF_SCENE * visualScale;

const writeRingStroke = (mesh: THREE.Mesh, radiusScene: number, visualScale: number): void => {
    const position = mesh.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) {
        return;
    }
    const half = strokeHalfWidth(visualScale);
    writeAnnulusPositions(
        position.array as Float32Array,
        Math.max(radiusScene - half, RING_INNER_RADIUS_EPSILON),
        radiusScene + half,
        CONFIG.RADAR.RING_SEGMENTS,
    );
    position.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
};

const formatRingLabelText = (radiusKm: number): string => `${radiusKm}${RING_LABEL_UNIT_SUFFIX}`;

const createRangeRingLabelTexture = (radiusKm: number): THREE.CanvasTexture | null => {
    const canvas = document.createElement('canvas');
    canvas.width = RING_LABEL_CANVAS_WIDTH_PX;
    canvas.height = RING_LABEL_CANVAS_HEIGHT_PX;
    const context = canvas.getContext('2d');
    if (!context) {
        return null;
    }

    const text = formatRingLabelText(radiusKm);
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = `${RING_LABEL_FONT_WEIGHT} ${RING_LABEL_FONT_PX}px ${RING_LABEL_FONT_FAMILY}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.miterLimit = 2;
    context.lineWidth = RING_LABEL_STROKE_WIDTH_PX;
    context.strokeStyle = RING_LABEL_STROKE_CSS;
    context.fillStyle = RING_LABEL_FILL_CSS;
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

const createRangeRingLabel = (radiusKm: number, radiusScene: number): THREE.Sprite | null => {
    const texture = createRangeRingLabelTexture(radiusKm);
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
    sprite.name = `${RADAR_RANGE_RING_LABEL_NAME_PREFIX}:${radiusKm}`;
    sprite.scale.set(RING_LABEL_WIDTH_SCENE, RING_LABEL_HEIGHT_SCENE, 1);
    sprite.position.set(radiusScene, RING_LABEL_TANGENT_Y, RING_PLANE_Z - RING_LABEL_OUTWARD_LIFT);
    sprite.userData[RING_LABEL_BASE_SCALE_X_KEY] = RING_LABEL_WIDTH_SCENE;
    sprite.userData[RING_LABEL_BASE_SCALE_Y_KEY] = RING_LABEL_HEIGHT_SCENE;
    sprite.raycast = skipRaycast;
    sprite.renderOrder = CONFIG.RADAR.RENDER_ORDER + RING_LABEL_RENDER_ORDER_OFFSET;
    sprite.frustumCulled = false;
    return sprite;
};

const createRangeRingLine = (radiusKm: number, radiusScene: number): THREE.Mesh => {
    const segmentCount = CONFIG.RADAR.RING_SEGMENTS;
    const positions = new Float32Array(annulusVertexCount(segmentCount) * POSITION_COMPONENTS);
    const half = strokeHalfWidth(RING_SCALE_MIN);
    writeAnnulusPositions(
        positions,
        Math.max(radiusScene - half, RING_INNER_RADIUS_EPSILON),
        radiusScene + half,
        segmentCount,
    );

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, POSITION_COMPONENTS),
    );
    geometry.setIndex(new THREE.BufferAttribute(createAnnulusIndices(segmentCount), 1));
    const ring = new THREE.Mesh(
        geometry,
        createSolidFillMaterial(CONFIG.RADAR.RING_COLOR, CONFIG.RADAR.RING_OPACITY),
    );
    ring.name = `${RADAR_RANGE_RING_LINE_NAME_PREFIX}:${radiusKm}`;
    ring.userData[RING_RADIUS_KM_KEY] = radiusKm;
    ring.userData[RING_RADIUS_SCENE_KEY] = radiusScene;
    ring.visible = true;
    ring.raycast = skipRaycast;
    ring.renderOrder = CONFIG.RADAR.RENDER_ORDER;
    ring.frustumCulled = false;
    return ring;
};

const createRangeRing = (radiusKm: number): THREE.Group => {
    const radiusScene = kmToSceneUnits(radiusKm);
    const ringGroup = new THREE.Group();
    ringGroup.name = `${RADAR_RANGE_RING_NAME_PREFIX}:${radiusKm}`;
    ringGroup.userData[RING_RADIUS_KM_KEY] = radiusKm;
    ringGroup.userData[RING_RADIUS_SCENE_KEY] = radiusScene;
    ringGroup.frustumCulled = false;
    ringGroup.add(createRangeRingLine(radiusKm, radiusScene));

    const label = createRangeRingLabel(radiusKm, radiusScene);
    if (label) {
        ringGroup.add(label);
        ringGroup.userData[RING_LABEL_SPRITE_KEY] = label;
    }
    return ringGroup;
};

const createGuideSlot = (): THREE.Line => {
    const positions = new Float32Array(GUIDE_LINE_VERTEX_COUNT * POSITION_COMPONENTS);
    const lineDistances = new Float32Array(GUIDE_LINE_VERTEX_COUNT);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, POSITION_COMPONENTS),
    );
    geometry.setAttribute(
        LINE_DISTANCE_ATTRIBUTE,
        new THREE.BufferAttribute(lineDistances, LINE_DISTANCE_COMPONENTS),
    );
    const line = new THREE.Line(geometry, createGuideDashMaterial());
    line.raycast = skipRaycast;
    line.renderOrder = CONFIG.RADAR.RENDER_ORDER;
    line.frustumCulled = false;
    line.visible = false;
    return line;
};

const createGuideLines = (maxLines: number): THREE.Group => {
    const group = new THREE.Group();
    group.name = RADAR_GUIDE_LINES_NAME;
    group.frustumCulled = false;
    const lineCount = Math.max(0, maxLines);
    for (let i = 0; i < lineCount; i++) {
        group.add(createGuideSlot());
    }
    return group;
};

const disposeGuideSlot = (line: THREE.Line): void => {
    line.geometry.dispose();
    disposeMaterial(line.material);
};

const disposeSprite = (sprite: THREE.Sprite): void => {
    const material = sprite.material;
    const map = material.map;
    material.dispose();
    map?.dispose();
};

const disposeRangeRingGroup = (ringGroup: THREE.Object3D): void => {
    const nested = [...ringGroup.children];
    for (const child of nested) {
        ringGroup.remove(child);
        if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
            child.geometry.dispose();
            disposeMaterial(child.material);
            continue;
        }
        if (child instanceof THREE.Sprite) {
            disposeSprite(child);
        }
    }
};

/** Visit each geographic range ring. Visual scale applies to stroke + label children, not km radii. */
export const forEachRadarRangeRing = (
    mesh: THREE.Group,
    visit: (ringGroup: THREE.Group, label: THREE.Sprite | null, radiusKm: number) => void,
): void => {
    const namePrefix = `${RADAR_RANGE_RING_NAME_PREFIX}:`;
    for (const child of mesh.children) {
        if (!(child instanceof THREE.Group) || !child.name.startsWith(namePrefix)) {
            continue;
        }
        const radiusKm = child.userData[RING_RADIUS_KM_KEY];
        if (typeof radiusKm !== 'number') {
            continue;
        }
        const stored = child.userData[RING_LABEL_SPRITE_KEY];
        const label = stored instanceof THREE.Sprite ? stored : null;
        visit(child, label, radiusKm);
    }
};

const applyLabelVisualScale = (sprite: THREE.Sprite, visualScale: number): void => {
    if (sprite.userData[RING_LABEL_BASE_SCALE_X_KEY] == null) {
        sprite.userData[RING_LABEL_BASE_SCALE_X_KEY] = sprite.scale.x;
        sprite.userData[RING_LABEL_BASE_SCALE_Y_KEY] = sprite.scale.y;
    }
    const baseX = Number(sprite.userData[RING_LABEL_BASE_SCALE_X_KEY]);
    const baseY = Number(sprite.userData[RING_LABEL_BASE_SCALE_Y_KEY]);
    sprite.scale.set(baseX * visualScale, baseY * visualScale, 1);
};

export const applyRadarRingVisualScale = (group: THREE.Group, visualScale: number): void => {
    const scale = THREE.MathUtils.clamp(visualScale, RING_SCALE_MIN, RING_SCALE_MAX);
    const last = group.userData[RING_VISUAL_SCALE_KEY];
    if (typeof last === 'number' && Math.abs(last - scale) < RING_SCALE_APPLY_EPSILON) {
        return;
    }
    group.userData[RING_VISUAL_SCALE_KEY] = scale;

    forEachRadarRangeRing(group, (ringGroup, label) => {
        const radiusScene = ringGroup.userData[RING_RADIUS_SCENE_KEY];
        if (typeof radiusScene === 'number') {
            for (const part of ringGroup.children) {
                if (part instanceof THREE.Mesh) {
                    writeRingStroke(part, radiusScene, scale);
                }
            }
        }
        if (label) {
            applyLabelVisualScale(label, scale);
        }
    });

    const guides = group.getObjectByName(RADAR_GUIDE_LINES_NAME);
    if (!guides) {
        return;
    }
    for (const slot of guides.children) {
        if (!(slot instanceof THREE.Line)) {
            continue;
        }
        const material = asGuideLineMaterial(slot.material);
        if (material) {
            applyGuideDashVisualScale(material, scale);
        }
    }
};

export const createRadarMesh = (): THREE.Group => {
    const group = new THREE.Group();
    group.name = RADAR_GROUP_NAME;
    group.visible = false;
    group.renderOrder = CONFIG.RADAR.RENDER_ORDER;
    group.frustumCulled = false;
    for (const radiusKm of CONFIG.RADAR.RING_RADII_KM) {
        group.add(createRangeRing(radiusKm));
    }
    group.add(createGuideLines(CONFIG.RADAR.MAX_GUIDE_LINES));
    return group;
};

export const disposeRadarMesh = (group: THREE.Group): void => {
    group.removeFromParent();
    const children = [...group.children];
    for (const child of children) {
        group.remove(child);
        if (child.name === RADAR_GUIDE_LINES_NAME) {
            const slots = [...child.children];
            for (const slot of slots) {
                child.remove(slot);
                if (slot instanceof THREE.Line) {
                    disposeGuideSlot(slot);
                }
            }
            continue;
        }
        disposeRangeRingGroup(child);
    }
};

export const writeRadarGuideLines = (
    group: THREE.Group,
    lines: readonly RadarGuideLine[],
    count: number,
): void => {
    const guides = group.getObjectByName(RADAR_GUIDE_LINES_NAME);
    if (!guides) {
        return;
    }

    const writeCount = Math.min(guides.children.length, count, lines.length);
    for (let i = 0; i < guides.children.length; i++) {
        const slot = guides.children[i];
        if (!(slot instanceof THREE.Line)) {
            continue;
        }

        if (i >= writeCount) {
            slot.visible = false;
            continue;
        }

        const line = lines[i];
        const position = slot.geometry.getAttribute('position');
        if (!(position instanceof THREE.BufferAttribute) || position.count < GUIDE_LINE_VERTEX_COUNT) {
            slot.visible = false;
            continue;
        }

        const lineLength = line.local.length();
        if (!Number.isFinite(lineLength)) {
            slot.visible = false;
            continue;
        }

        position.setXYZ(0, 0, 0, 0);
        position.setXYZ(1, line.local.x, line.local.y, line.local.z);
        position.needsUpdate = true;

        const lineDistance = slot.geometry.getAttribute(LINE_DISTANCE_ATTRIBUTE);
        if (lineDistance instanceof THREE.BufferAttribute && lineDistance.count >= GUIDE_LINE_VERTEX_COUNT) {
            lineDistance.setX(0, 0);
            lineDistance.setX(1, lineLength);
            lineDistance.needsUpdate = true;
        }

        const material = asGuideLineMaterial(slot.material);
        if (material) {
            writeGuideColor(line.distanceKm, material.color);
            material.opacity = guideFadeOpacity(line.distanceKm);
            // Cosmetic flow uses wall clock, not scene time (same as orbit gleam).
            material.dashOffset = -(performance.now() / MS_PER_SECOND) * GUIDE_FLOW_SCENE;
        }

        slot.visible = true;
    }
};

export const radarRangeSceneUnits = RANGE_SCENE;
