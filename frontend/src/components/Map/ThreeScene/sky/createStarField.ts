import * as THREE from 'three';
// @ts-ignore
import { PointsNodeMaterial, Sprite } from 'three/webgpu';
// @ts-ignore
import { instancedDynamicBufferAttribute, shapeCircle } from 'three/tsl';
import { CONFIG } from '../../../../config';
import {
    j2000DirectionWithProperMotion,
    julianYearsSinceJ2000,
    sceneBasisFromJ2000,
} from '../../../../utils/celestialEphemeris';
import {
    starCountBrighterThan,
    type StarCatalog,
} from '../../../../utils/starCatalogSnapshot';

export const STAR_FIELD_GROUP_NAME = 'StarField';
export const STAR_FIELD_POINTS_NAME = 'StarFieldPoints';

const POSITION_COMPONENTS = 3;
const COLOR_COMPONENTS = 3;
const INSTANCE_VEC3_TSL_TYPE = 'vec3';
const INSTANCE_FLOAT_TSL_TYPE = 'float';
const STAR_MATERIAL_BASE_COLOR = 0xffffff;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const REBUILD_INTERVAL_MS = CONFIG.STARS.PROPER_MOTION_REBUILD_DAYS * MS_PER_DAY;

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const directionScratch = { x: 0, y: 0, z: 0 };
const basisScratch = new Array<number>(9).fill(0);
const basisMatrixScratch = new THREE.Matrix4();

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const mix = (from: number, to: number, amount: number): number =>
    from + (to - from) * amount;

/**
 * B-V to an RGB tint, interpolated blue -> white -> red about the solar-ish
 * neutral point. Stars with no catalog colour stay white rather than being
 * pushed to an arbitrary end of the ramp.
 */
const writeStarColor = (
    colors: Float32Array,
    slot: number,
    colorIndex: number,
    brightness: number,
): void => {
    const { COLOR_BLUE, COLOR_WHITE, COLOR_RED, COLOR_INDEX_MIN, COLOR_INDEX_MAX, COLOR_INDEX_NEUTRAL } =
        CONFIG.STARS;

    let red = COLOR_WHITE.r;
    let green = COLOR_WHITE.g;
    let blue = COLOR_WHITE.b;

    if (Number.isFinite(colorIndex)) {
        if (colorIndex < COLOR_INDEX_NEUTRAL) {
            const amount = clamp01(
                (colorIndex - COLOR_INDEX_MIN) / (COLOR_INDEX_NEUTRAL - COLOR_INDEX_MIN),
            );
            red = mix(COLOR_BLUE.r, COLOR_WHITE.r, amount);
            green = mix(COLOR_BLUE.g, COLOR_WHITE.g, amount);
            blue = mix(COLOR_BLUE.b, COLOR_WHITE.b, amount);
        } else {
            const amount = clamp01(
                (colorIndex - COLOR_INDEX_NEUTRAL) / (COLOR_INDEX_MAX - COLOR_INDEX_NEUTRAL),
            );
            red = mix(COLOR_WHITE.r, COLOR_RED.r, amount);
            green = mix(COLOR_WHITE.g, COLOR_RED.g, amount);
            blue = mix(COLOR_WHITE.b, COLOR_RED.b, amount);
        }
    }

    const offset = slot * COLOR_COMPONENTS;
    colors[offset] = red * brightness;
    colors[offset + 1] = green * brightness;
    colors[offset + 2] = blue * brightness;
};

/** Normalized 0 (brightest anchor) .. 1 (faintest the ramp covers). */
const magnitudeRamp = (magnitude: number): number =>
    clamp01((magnitude - CONFIG.STARS.BRIGHTEST_MAGNITUDE) / CONFIG.STARS.SIZE_MAGNITUDE_SPAN);

const starPointSize = (magnitude: number): number => {
    const faintness = Math.pow(magnitudeRamp(magnitude), CONFIG.STARS.SIZE_FALLOFF_EXPONENT);
    return mix(CONFIG.STARS.MAX_POINT_SIZE, CONFIG.STARS.MIN_POINT_SIZE, faintness);
};

const starBrightness = (magnitude: number): number => {
    const faintness = Math.pow(magnitudeRamp(magnitude), CONFIG.STARS.BRIGHTNESS_FALLOFF_EXPONENT);
    return mix(CONFIG.STARS.MAX_BRIGHTNESS, CONFIG.STARS.MIN_BRIGHTNESS, faintness);
};

/**
 * Rewrites every star's position for a new epoch. This is the only per-star
 * work in the whole field, and it is deliberately not per-frame: precession and
 * nutation are a rigid rotation of the sphere carried by the group transform,
 * so only proper motion — millarcseconds per year — needs the buffer touched.
 *
 * Positions stay in the J2000 (EQJ) frame. The group's matrix is what maps EQJ
 * to scene axes for the current date.
 */
const writeStarPositions = (
    positions: Float32Array,
    catalog: StarCatalog,
    yearsSinceJ2000: number,
): void => {
    const radius = CONFIG.STARS.SPHERE_RADIUS;
    for (let slot = 0; slot < catalog.starCount; slot++) {
        j2000DirectionWithProperMotion(
            catalog.raJ2000Rad[slot],
            catalog.decJ2000Rad[slot],
            catalog.pmRaRadPerYear[slot],
            catalog.pmDecRadPerYear[slot],
            yearsSinceJ2000,
            directionScratch,
        );
        const offset = slot * POSITION_COMPONENTS;
        positions[offset] = directionScratch.x * radius;
        positions[offset + 1] = directionScratch.y * radius;
        positions[offset + 2] = directionScratch.z * radius;
    }
};

export interface StarField {
    group: THREE.Group;
    catalog: StarCatalog;
    /** Stars currently drawn; always the brightest `visibleCount` of the catalog. */
    readonly visibleCount: number;
    setLimitingMagnitude: (limitingMagnitude: number) => void;
    setVisible: (visible: boolean) => void;
    /**
     * Re-centres on the eye, re-orients to the equator of date and, when the
     * epoch has drifted far enough, re-applies proper motion.
     */
    updateStarField: (date: Date, eyeWorldPosition: THREE.Vector3) => void;
    /** World-space unit direction to a catalog slot, for picking and the HUD. */
    starWorldDirection: (slot: number, target: THREE.Vector3) => THREE.Vector3 | null;
    dispose: () => void;
}

export const createStarField = (catalog: StarCatalog): StarField => {
    const count = catalog.starCount;
    const positions = new Float32Array(count * POSITION_COMPONENTS);
    const colors = new Float32Array(count * COLOR_COMPONENTS);
    const sizes = new Float32Array(count);

    for (let slot = 0; slot < count; slot++) {
        const magnitude = catalog.magnitudes[slot];
        sizes[slot] = starPointSize(magnitude);
        writeStarColor(colors, slot, catalog.colorIndices[slot], starBrightness(magnitude));
    }

    let epochMs = Date.now();
    writeStarPositions(positions, catalog, julianYearsSinceJ2000(new Date(epochMs)));

    const instancePositions = new THREE.InstancedBufferAttribute(positions, POSITION_COMPONENTS);
    instancePositions.setUsage(THREE.DynamicDrawUsage);
    instancePositions.needsUpdate = true;

    const instanceColors = new THREE.InstancedBufferAttribute(colors, COLOR_COMPONENTS);
    const instanceSizes = new THREE.InstancedBufferAttribute(sizes, 1);

    const material = new PointsNodeMaterial({
        color: STAR_MATERIAL_BASE_COLOR,
        colorNode: instancedDynamicBufferAttribute(instanceColors, INSTANCE_VEC3_TSL_TYPE),
        positionNode: instancedDynamicBufferAttribute(instancePositions, INSTANCE_VEC3_TSL_TYPE),
        sizeNode: instancedDynamicBufferAttribute(instanceSizes, INSTANCE_FLOAT_TSL_TYPE),
        opacityNode: shapeCircle(),
        // Apparent stellar size is an artistic constant, not a distance cue: the
        // sphere is nominally at infinity, so attenuation would be meaningless.
        sizeAttenuation: false,
        alphaTest: CONFIG.STARS.ALPHA_TEST,
        transparent: true,
        // Depth-tested so the ground occluder hides everything below the
        // horizon, but never depth-writing: stars must not occlude each other
        // or anything nearer.
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

    const points = new Sprite(material);
    points.name = STAR_FIELD_POINTS_NAME;
    points.frustumCulled = false;
    points.renderOrder = CONFIG.STARS.RENDER_ORDER;
    points.raycast = skipRaycast;

    const group = new THREE.Group();
    group.name = STAR_FIELD_GROUP_NAME;
    group.visible = false;
    group.raycast = skipRaycast;
    group.add(points);

    const maxRenderable = Math.min(count, CONFIG.STARS.MAX_RENDERED_STARS);
    let visibleCount = Math.min(
        maxRenderable,
        starCountBrighterThan(catalog.magnitudes, CONFIG.STARS.DEFAULT_LIMITING_MAGNITUDE),
    );
    points.count = visibleCount;

    const starField: StarField = {
        group,
        catalog,
        get visibleCount() {
            return visibleCount;
        },
        setLimitingMagnitude: (limitingMagnitude) => {
            visibleCount = Math.min(
                maxRenderable,
                starCountBrighterThan(catalog.magnitudes, limitingMagnitude),
            );
            points.count = visibleCount;
        },
        setVisible: (visible) => {
            group.visible = visible;
        },
        updateStarField: (date, eyeWorldPosition) => {
            const dateMs = date.getTime();
            if (Math.abs(dateMs - epochMs) >= REBUILD_INTERVAL_MS) {
                epochMs = dateMs;
                writeStarPositions(positions, catalog, julianYearsSinceJ2000(date));
                instancePositions.needsUpdate = true;
            }

            // Centring on the eye is what removes parallax: the sphere follows
            // the camera, so translating the observer never shifts a star.
            group.position.copy(eyeWorldPosition);

            sceneBasisFromJ2000(date, basisScratch);
            basisMatrixScratch.set(
                basisScratch[0], basisScratch[1], basisScratch[2], 0,
                basisScratch[3], basisScratch[4], basisScratch[5], 0,
                basisScratch[6], basisScratch[7], basisScratch[8], 0,
                0, 0, 0, 1,
            );
            group.quaternion.setFromRotationMatrix(basisMatrixScratch);
        },
        starWorldDirection: (slot, target) => {
            if (slot < 0 || slot >= count) {
                return null;
            }
            const offset = slot * POSITION_COMPONENTS;
            target.set(positions[offset], positions[offset + 1], positions[offset + 2]);
            return target.applyQuaternion(group.quaternion).normalize();
        },
        dispose: () => {
            group.removeFromParent();
            group.clear();
            material.dispose();
        },
    };

    return starField;
};
