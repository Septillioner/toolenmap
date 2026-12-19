import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import {
    fovNameCircleCenterPx,
    fovNameCircleRadiusPx,
    isCanvasPointInsideFovCircle,
    ndcToCanvasPx,
} from '../fovNameCircle';
import { resolveEarthPickGroup } from '../earth/createEarth';
import {
    addFovNameSubstageMs,
    addWorldPositionSubstageMs,
    FovNameSubstage,
    recordThrottledWorkMs,
    ThrottledWork,
    WorldPositionSubstage,
} from '../perfSnapshot';
import { readSatellitePosition, readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { HUD_FONT } from '../ui/toolbarStyles';
import type { RadarLabelSource } from './useRadar';

const FADE_MS = 180;
const LABEL_COLOR_CSS = '#ffffff';
const LABEL_COLOR = 0xffffff;
const LABEL_GROUP_NAME = 'SatelliteNameLabels';
const LABEL_SPRITE_NAME = 'SatelliteNameLabel';
const LABEL_GAP_PX = 8;
const LABEL_ABOVE_PX = CONFIG.SATELLITE.HOVER_RING_OUTER + LABEL_GAP_PX;
const LABEL_PAD_X_PX = 4;
const LABEL_PAD_Y_PX = 2;
const LABEL_TEXTURE_MAX_PIXEL_RATIO = 2;
const LABEL_RENDER_ORDER = CONFIG.SATELLITE.HOVER_RING_RENDER_ORDER + 1;
const MIN_CANVAS_SIZE_PX = 1;
const PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR = 2;
const HALF_FOV = 0.5;
const OPACITY_VISIBLE_EPSILON = 0.001;
const VIEW_SPACE_IN_FRONT_Z = 0;
const WIDTH_CSS_KEY = 'labelWidthCss';
const HEIGHT_CSS_KEY = 'labelHeightCss';
const POSITION_COMPONENTS = 3;
const SPRITE_COUNT = CONFIG.SATELLITE.FOV_NAME_MAX_IN_CIRCLE;
const UNASSIGNED_INDEX = -1;
const EARTH_OCCLUSION_RADIUS = CONFIG.EARTH.RADIUS;
const QUADRATIC_A = 1;
const RAY_T_EPSILON = 1e-6;
const TIME_FOV_NAME_SUBSTAGES = CONFIG.DEBUG.DEVELOPER_TOOLS;
const FOV_NAME_SUBSTAGE_BATCH_SIZE = 32;
const SAT_SKIPPED = 0;
const SAT_ALIVE = 1;
const fovNameAliveFlags = new Uint8Array(CONFIG.SATELLITE.MAX_VISIBLE_SATELLITES);
const fovNameWorldBatch = new Float32Array(FOV_NAME_SUBSTAGE_BATCH_SIZE * POSITION_COMPONENTS);
const SCAN_INTERVAL_MS = CONFIG.SATELLITE.FOV_NAME_SCAN_INTERVAL_MS;
const SUPPRESS_ENTER_DISTANCE = CONFIG.SCENE.INITIAL_CAMERA_DISTANCE
    * CONFIG.SATELLITE.FOV_NAME_SUPPRESS_OPENING_DISTANCE_FACTOR;
const SUPPRESS_EXIT_DISTANCE = SUPPRESS_ENTER_DISTANCE
    * (1 - CONFIG.SATELLITE.FOV_NAME_SUPPRESS_DISTANCE_HYSTERESIS);

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

interface LabelSlot {
    sprite: THREE.Sprite;
    noradId: number | null;
    index: number;
    paintedName: string;
    opacity: number;
}

interface DesiredLabel {
    index: number;
    name: string;
}

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const worldSizeOfCssPixel = (
    camera: THREE.PerspectiveCamera,
    distance: number,
    canvasHeightPx: number,
): number => {
    const height = Math.max(canvasHeightPx, MIN_CANVAS_SIZE_PX);
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov) * HALF_FOV;
    return (PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR * Math.tan(halfFovRad) * distance) / height;
};

const disposeSpriteMap = (material: THREE.SpriteMaterial): void => {
    const map = material.map;
    if (!map) {
        return;
    }
    material.map = null;
    map.dispose();
};

const createNameTexture = (name: string): { texture: THREE.CanvasTexture; widthCss: number; heightCss: number } | null => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, LABEL_TEXTURE_MAX_PIXEL_RATIO);
    const font = `${HUD_FONT.NAME_SIZE_PX}px ${HUD_FONT.FAMILY}`;
    const measureCanvas = document.createElement('canvas');
    const measure = measureCanvas.getContext('2d');
    if (!measure) {
        return null;
    }
    measure.font = font;
    const textWidth = Math.ceil(measure.measureText(name).width);
    if (textWidth < 1) {
        return null;
    }

    const widthCss = textWidth + LABEL_PAD_X_PX * 2;
    const heightCss = HUD_FONT.NAME_SIZE_PX + LABEL_PAD_Y_PX * 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(widthCss * pixelRatio));
    canvas.height = Math.max(1, Math.ceil(heightCss * pixelRatio));
    const context = canvas.getContext('2d');
    if (!context) {
        return null;
    }

    context.scale(pixelRatio, pixelRatio);
    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = LABEL_COLOR_CSS;
    context.fillText(name, widthCss / 2, heightCss / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return { texture, widthCss, heightCss };
};

const applyNameTexture = (sprite: THREE.Sprite, name: string): boolean => {
    const created = createNameTexture(name);
    if (!created) {
        return false;
    }
    const material = sprite.material;
    disposeSpriteMap(material);
    material.map = created.texture;
    material.needsUpdate = true;
    sprite.userData[WIDTH_CSS_KEY] = created.widthCss;
    sprite.userData[HEIGHT_CSS_KEY] = created.heightCss;
    return true;
};

const isInFrontOfCamera = (worldPosition: THREE.Vector3, camera: THREE.PerspectiveCamera, viewScratch: THREE.Vector3): boolean => {
    viewScratch.copy(worldPosition).applyMatrix4(camera.matrixWorldInverse);
    return viewScratch.z < VIEW_SPACE_IN_FRONT_Z;
};

const createLabelSprite = (): THREE.Sprite => {
    const placeholder = document.createElement('canvas');
    placeholder.width = 1;
    placeholder.height = 1;
    const placeholderTexture = new THREE.CanvasTexture(placeholder);
    const material = new THREE.SpriteMaterial({
        map: placeholderTexture,
        color: LABEL_COLOR,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        sizeAttenuation: true,
        blending: THREE.NormalBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = LABEL_SPRITE_NAME;
    sprite.visible = false;
    sprite.renderOrder = LABEL_RENDER_ORDER;
    sprite.frustumCulled = false;
    sprite.raycast = skipRaycast;
    sprite.center.set(0.5, 0);
    return sprite;
};

const cameraLocalFromWorld = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3,
): void => {
    target.copy(camera.position);
    const earthGroup = resolveEarthPickGroup(scene);
    if (!earthGroup) {
        return;
    }
    earthGroup.worldToLocal(target);
};

const isOccludedByEarth = (
    cameraLocal: THREE.Vector3,
    satLocal: THREE.Vector3,
    rayScratch: THREE.Vector3,
): boolean => {
    rayScratch.copy(satLocal).sub(cameraLocal);
    const distanceToSat = rayScratch.length();
    if (distanceToSat <= RAY_T_EPSILON) {
        return true;
    }
    // Sat dots depth-test against Earth. Counting through-globe projections
    // would keep density > cap whenever the disk fills the FOV circle.
    rayScratch.multiplyScalar(1 / distanceToSat);
    const quadraticB = 2 * cameraLocal.dot(rayScratch);
    const quadraticC = cameraLocal.lengthSq() - (EARTH_OCCLUSION_RADIUS * EARTH_OCCLUSION_RADIUS);
    const discriminant = (quadraticB * quadraticB) - (4 * QUADRATIC_A * quadraticC);
    if (discriminant <= 0) {
        return false;
    }
    const sqrtDiscriminant = Math.sqrt(discriminant);
    const hitNear = (-quadraticB - sqrtDiscriminant) / (2 * QUADRATIC_A);
    const hitFar = (-quadraticB + sqrtDiscriminant) / (2 * QUADRATIC_A);
    const firstPositiveHit = hitNear > RAY_T_EPSILON ? hitNear : hitFar;
    return firstPositiveHit > RAY_T_EPSILON && firstPositiveHit < distanceToSat;
};

const readLocalSat = (
    positions: Float32Array,
    index: number,
    target: THREE.Vector3,
): boolean => {
    const offset = index * POSITION_COMPONENTS;
    const x = positions[offset];
    const y = positions[offset + 1];
    const z = positions[offset + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        return false;
    }
    target.set(x, y, z);
    return true;
};

const writeWorldPositionsBatch = (
    scene: THREE.Scene,
    positions: Float32Array,
    batchStart: number,
    batchEnd: number,
    worldScratch: THREE.Vector3,
    timeSubstages: boolean,
): void => {
    let substageAt = timeSubstages ? performance.now() : 0;
    const earthGroup = resolveEarthPickGroup(scene);
    if (timeSubstages) {
        addWorldPositionSubstageMs(
            WorldPositionSubstage.GetObjectByName,
            performance.now() - substageAt,
        );
    }

    substageAt = timeSubstages ? performance.now() : 0;
    if (timeSubstages) {
        addWorldPositionSubstageMs(
            WorldPositionSubstage.UpdateMatrixWorld,
            performance.now() - substageAt,
        );
    }

    substageAt = timeSubstages ? performance.now() : 0;
    for (let i = batchStart; i < batchEnd; i++) {
        if (fovNameAliveFlags[i] !== SAT_ALIVE) {
            continue;
        }
        readSatellitePosition(positions, i, worldScratch);
        if (earthGroup) {
            earthGroup.localToWorld(worldScratch);
        }
        if (
            !Number.isFinite(worldScratch.x)
            || !Number.isFinite(worldScratch.y)
            || !Number.isFinite(worldScratch.z)
        ) {
            fovNameAliveFlags[i] = SAT_SKIPPED;
            continue;
        }
        const worldOffset = (i - batchStart) * POSITION_COMPONENTS;
        fovNameWorldBatch[worldOffset] = worldScratch.x;
        fovNameWorldBatch[worldOffset + 1] = worldScratch.y;
        fovNameWorldBatch[worldOffset + 2] = worldScratch.z;
    }
    if (timeSubstages) {
        addWorldPositionSubstageMs(
            WorldPositionSubstage.LocalToWorld,
            performance.now() - substageAt,
        );
    }
};

const resolveSlotIndex = (slot: LabelSlot, data: SatelliteEntry[]): number => {
    if (slot.noradId === null) {
        return UNASSIGNED_INDEX;
    }
    const cached = slot.index;
    if (cached >= 0 && cached < data.length && data[cached].noradId === slot.noradId) {
        return cached;
    }
    const found = data.findIndex((entry) => entry.noradId === slot.noradId);
    slot.index = found;
    return found;
};

const poseNameSprite = (
    sprite: THREE.Sprite,
    worldPosition: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    cameraUp: THREE.Vector3,
    canvasHeightPx: number,
): boolean => {
    const widthCss = sprite.userData[WIDTH_CSS_KEY] as number | undefined;
    const heightCss = sprite.userData[HEIGHT_CSS_KEY] as number | undefined;
    if (!widthCss || !heightCss) {
        sprite.visible = false;
        return false;
    }

    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    const distance = camera.position.distanceTo(worldPosition);
    const pixelSize = worldSizeOfCssPixel(camera, distance, canvasHeightPx);
    worldPosition.addScaledVector(cameraUp, LABEL_ABOVE_PX * pixelSize);
    sprite.position.copy(worldPosition);
    sprite.scale.set(widthCss * pixelSize, heightCss * pixelSize, 1);
    sprite.visible = true;
    return true;
};

const fadeToward = (current: number, target: number, fadeStep: number): number => {
    if (current < target) {
        return Math.min(target, current + fadeStep);
    }
    if (current > target) {
        return Math.max(target, current - fadeStep);
    }
    return current;
};

const findFreeLabelSlot = (slots: LabelSlot[], desired: Map<number, DesiredLabel>): LabelSlot | undefined => {
    let stealSlot: LabelSlot | undefined;
    for (const slot of slots) {
        if (slot.noradId !== null && desired.has(slot.noradId)) {
            continue;
        }
        if (slot.noradId === null || slot.opacity <= OPACITY_VISIBLE_EPSILON) {
            return slot;
        }
        if (!stealSlot || slot.opacity < stealSlot.opacity) {
            stealSlot = slot;
        }
    }
    return stealSlot;
};

/**
 * Crowding is already handled by FOV_NAME_MAX_IN_CIRCLE. This is the other half
 * of the rule: far out the globe fills the circle, so the scan can only ever
 * end in "too many, show nothing" — skip it instead of paying to find out.
 * Both POV hosts sit close to the surface, so first-person keeps its names.
 */
const isNameScanSuppressed = (cameraDistanceToEarthCenter: number, wasSuppressed: boolean): boolean =>
    wasSuppressed
        ? cameraDistanceToEarthCenter > SUPPRESS_EXIT_DISTANCE
        : cameraDistanceToEarthCenter > SUPPRESS_ENTER_DISTANCE;

const collectFovNameLabels = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    positions: Float32Array,
    data: SatelliteEntry[],
    canvasWidthPx: number,
    canvasHeightPx: number,
    cameraLocal: THREE.Vector3,
    satLocal: THREE.Vector3,
    rayScratch: THREE.Vector3,
    worldScratch: THREE.Vector3,
    viewScratch: THREE.Vector3,
    ndcScratch: THREE.Vector3,
    canvasPoint: { x: number; y: number },
    desired: Map<number, DesiredLabel>,
    timeSubstages: boolean,
): void => {
    desired.clear();
    const radiusPx = fovNameCircleRadiusPx(canvasWidthPx, canvasHeightPx);
    if (radiusPx <= 0) {
        return;
    }
    const center = fovNameCircleCenterPx(canvasWidthPx, canvasHeightPx);
    const densityCap = CONFIG.SATELLITE.FOV_NAME_MAX_IN_CIRCLE;
    const count = Math.min(
        data.length,
        Math.floor(positions.length / POSITION_COMPONENTS),
        fovNameAliveFlags.length,
    );
    let inCircleCount = 0;

    cameraLocalFromWorld(scene, camera, cameraLocal);

    // Batches keep performance.now() off the per-sat path. Density-cap abort
    // still runs in catalog order; leftover sats in the current batch may still
    // get a world-position read (at most BATCH_SIZE - 1 extra).
    for (let batchStart = 0; batchStart < count; batchStart += FOV_NAME_SUBSTAGE_BATCH_SIZE) {
        const batchEnd = Math.min(batchStart + FOV_NAME_SUBSTAGE_BATCH_SIZE, count);

        let substageAt = timeSubstages ? performance.now() : 0;
        for (let i = batchStart; i < batchEnd; i++) {
            fovNameAliveFlags[i] = SAT_SKIPPED;
            if (!data[i].name) {
                continue;
            }
            if (!readLocalSat(positions, i, satLocal)) {
                continue;
            }
            if (isOccludedByEarth(cameraLocal, satLocal, rayScratch)) {
                continue;
            }
            fovNameAliveFlags[i] = SAT_ALIVE;
        }
        if (timeSubstages) {
            addFovNameSubstageMs(FovNameSubstage.Occlusion, performance.now() - substageAt);
        }

        const worldPassAt = timeSubstages ? performance.now() : 0;
        writeWorldPositionsBatch(scene, positions, batchStart, batchEnd, worldScratch, timeSubstages);
        if (timeSubstages) {
            addFovNameSubstageMs(FovNameSubstage.WorldPositions, performance.now() - worldPassAt);
        }

        substageAt = timeSubstages ? performance.now() : 0;
        for (let i = batchStart; i < batchEnd; i++) {
            if (fovNameAliveFlags[i] !== SAT_ALIVE) {
                continue;
            }
            const worldOffset = (i - batchStart) * POSITION_COMPONENTS;
            worldScratch.set(
                fovNameWorldBatch[worldOffset],
                fovNameWorldBatch[worldOffset + 1],
                fovNameWorldBatch[worldOffset + 2],
            );
            if (!isInFrontOfCamera(worldScratch, camera, viewScratch)) {
                continue;
            }

            ndcScratch.copy(worldScratch).project(camera);
            if (!Number.isFinite(ndcScratch.x) || !Number.isFinite(ndcScratch.y)) {
                continue;
            }
            ndcToCanvasPx(ndcScratch.x, ndcScratch.y, canvasWidthPx, canvasHeightPx, canvasPoint);
            if (!isCanvasPointInsideFovCircle(canvasPoint.x, canvasPoint.y, center.x, center.y, radiusPx)) {
                continue;
            }

            inCircleCount += 1;
            if (inCircleCount > densityCap) {
                desired.clear();
                if (timeSubstages) {
                    addFovNameSubstageMs(
                        FovNameSubstage.ProjectAndCull,
                        performance.now() - substageAt,
                    );
                }
                return;
            }
            desired.set(data[i].noradId, { index: i, name: data[i].name });
        }
        if (timeSubstages) {
            addFovNameSubstageMs(FovNameSubstage.ProjectAndCull, performance.now() - substageAt);
        }
    }
};

/**
 * Radar-range labels are a source swap, not an extra layer: the two sets
 * overlap heavily and a satellite may only ever hold one sprite, so while the
 * radar owns the labels the screen-centre circle rule is off. Membership comes
 * from the radar scan (already culled and nearest-first); occlusion and the
 * behind-camera drop are the same rejections the circle path uses, because a
 * name pinned to a point behind the globe is noise. No circle test: radar range
 * is the region of interest here, on or off screen centre.
 */
const collectRadarNameLabels = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    positions: Float32Array,
    data: SatelliteEntry[],
    source: RadarLabelSource,
    cameraLocal: THREE.Vector3,
    satLocal: THREE.Vector3,
    rayScratch: THREE.Vector3,
    worldScratch: THREE.Vector3,
    viewScratch: THREE.Vector3,
    desired: Map<number, DesiredLabel>,
): void => {
    desired.clear();
    const labelCap = CONFIG.RADAR.MAX_NAME_LABELS;
    const slotCount = Math.min(data.length, Math.floor(positions.length / POSITION_COMPONENTS));

    cameraLocalFromWorld(scene, camera, cameraLocal);

    for (let row = 0; row < source.count && desired.size < labelCap; row++) {
        const index = source.satelliteIndices[row];
        if (index < 0 || index >= slotCount) {
            continue;
        }
        const entry = data[index];
        // The scan can be one radar cadence old, so the slot is only trusted
        // when it still carries the NORAD it was scanned as.
        if (entry.noradId !== source.noradIds[row] || !entry.name) {
            continue;
        }
        if (!readLocalSat(positions, index, satLocal)) {
            continue;
        }
        if (isOccludedByEarth(cameraLocal, satLocal, rayScratch)) {
            continue;
        }
        readSatelliteWorldPosition(scene, positions, index, worldScratch);
        if (
            !Number.isFinite(worldScratch.x)
            || !Number.isFinite(worldScratch.y)
            || !Number.isFinite(worldScratch.z)
        ) {
            continue;
        }
        if (!isInFrontOfCamera(worldScratch, camera, viewScratch)) {
            continue;
        }
        desired.set(entry.noradId, { index, name: entry.name });
    }
};

export const useHoverNameLabel = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    radarLabelSourceRef?: React.MutableRefObject<RadarLabelSource>,
    /** Names belong to the satellites layer and fade out with it. */
    areLabelsVisible: boolean = true,
) => {
    const slotsRef = useRef<LabelSlot[]>([]);
    const lastFadeAtMsRef = useRef<number | null>(null);
    const positionScratch = useRef(new THREE.Vector3());
    const cameraUpScratch = useRef(new THREE.Vector3());
    const viewScratch = useRef(new THREE.Vector3());
    const ndcScratch = useRef(new THREE.Vector3());
    const cameraLocalScratch = useRef(new THREE.Vector3());
    const satLocalScratch = useRef(new THREE.Vector3());
    const rayScratch = useRef(new THREE.Vector3());
    const canvasPointScratch = useRef({ x: 0, y: 0 });
    const desiredRef = useRef<Map<number, DesiredLabel>>(new Map());
    const lastScanAtMsRef = useRef(0);
    const scannedDataRef = useRef<SatelliteEntry[] | null>(null);
    const isSuppressedRef = useRef(false);
    const areLabelsVisibleRef = useRef(areLabelsVisible);

    useEffect(() => {
        areLabelsVisibleRef.current = areLabelsVisible;
    }, [areLabelsVisible]);

    useEffect(() => {
        if (!sceneRef.current) {
            return;
        }

        const group = new THREE.Group();
        group.name = LABEL_GROUP_NAME;
        const slots: LabelSlot[] = [];
        for (let i = 0; i < SPRITE_COUNT; i++) {
            const sprite = createLabelSprite();
            group.add(sprite);
            slots.push({
                sprite,
                noradId: null,
                index: UNASSIGNED_INDEX,
                paintedName: '',
                opacity: 0,
            });
        }
        sceneRef.current.add(group);
        slotsRef.current = slots;

        return () => {
            group.removeFromParent();
            for (const slot of slots) {
                const material = slot.sprite.material;
                disposeSpriteMap(material);
                material.dispose();
            }
            slotsRef.current = [];
        };
    }, [sceneRef]);

    const updateHoverNameLabel = useCallback((canvasWidthPx: number, canvasHeightPx: number) => {
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const slots = slotsRef.current;
        if (!camera || !scene || slots.length === 0) {
            return;
        }

        const nowMs = performance.now();
        const lastFadeAtMs = lastFadeAtMsRef.current ?? nowMs;
        lastFadeAtMsRef.current = nowMs;
        const fadeStep = (nowMs - lastFadeAtMs) / FADE_MS;

        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        const desired = desiredRef.current;

        camera.updateMatrixWorld();

        const isSuppressed = isNameScanSuppressed(
            camera.position.length(),
            isSuppressedRef.current,
        );
        isSuppressedRef.current = isSuppressed;

        const hasScannableFrame = areLabelsVisibleRef.current
            && positions !== null
            && data.length > 0
            && canvasWidthPx >= MIN_CANVAS_SIZE_PX
            && canvasHeightPx >= MIN_CANVAS_SIZE_PX;

        const radarSource = radarLabelSourceRef?.current ?? null;
        const isRadarLabelSourceActive = radarSource !== null && radarSource.isActive;

        // Distance suppression exists only because the circle would always be
        // over its density cap far out. The radar set is capped by range and by
        // MAX_NAME_LABELS instead, so it keeps its names at any camera distance.
        if (!hasScannableFrame || (isSuppressed && !isRadarLabelSourceActive)) {
            desired.clear();
            scannedDataRef.current = null;
        } else if (
            data !== scannedDataRef.current
            || nowMs - lastScanAtMsRef.current >= SCAN_INTERVAL_MS
        ) {
            // The labelled set is re-decided here; sprite poses below still run
            // every frame, so throttling this does not make labels stutter.
            const scanAt = TIME_FOV_NAME_SUBSTAGES ? performance.now() : 0;
            lastScanAtMsRef.current = nowMs;
            scannedDataRef.current = data;
            if (isRadarLabelSourceActive) {
                collectRadarNameLabels(
                    scene,
                    camera,
                    positions as Float32Array,
                    data,
                    radarSource,
                    cameraLocalScratch.current,
                    satLocalScratch.current,
                    rayScratch.current,
                    positionScratch.current,
                    viewScratch.current,
                    desired,
                );
            } else {
                collectFovNameLabels(
                    scene,
                    camera,
                    positions as Float32Array,
                    data,
                    canvasWidthPx,
                    canvasHeightPx,
                    cameraLocalScratch.current,
                    satLocalScratch.current,
                    rayScratch.current,
                    positionScratch.current,
                    viewScratch.current,
                    ndcScratch.current,
                    canvasPointScratch.current,
                    desired,
                    TIME_FOV_NAME_SUBSTAGES,
                );
            }
            if (TIME_FOV_NAME_SUBSTAGES) {
                recordThrottledWorkMs(ThrottledWork.FovNameScan, performance.now() - scanAt);
            }
        }

        const labelWriteAt = TIME_FOV_NAME_SUBSTAGES ? performance.now() : 0;
        const assignedNorads = new Set<number>();
        for (const slot of slots) {
            if (slot.noradId !== null && desired.has(slot.noradId)) {
                assignedNorads.add(slot.noradId);
            }
        }

        for (const [noradId, label] of desired) {
            if (assignedNorads.has(noradId)) {
                continue;
            }
            const freeSlot = findFreeLabelSlot(slots, desired);
            if (!freeSlot) {
                continue;
            }
            freeSlot.noradId = noradId;
            freeSlot.index = label.index;
            freeSlot.opacity = 0;
            assignedNorads.add(noradId);
        }

        for (const slot of slots) {
            const sprite = slot.sprite;
            const assigned = slot.noradId !== null ? desired.get(slot.noradId) : undefined;
            const targetOpacity = assigned ? 1 : 0;

            if (assigned && assigned.name !== slot.paintedName) {
                if (applyNameTexture(sprite, assigned.name)) {
                    slot.paintedName = assigned.name;
                    slot.index = assigned.index;
                } else {
                    slot.noradId = null;
                    slot.index = UNASSIGNED_INDEX;
                    slot.opacity = 0;
                    slot.paintedName = '';
                    sprite.visible = false;
                    continue;
                }
            }

            slot.opacity = fadeToward(slot.opacity, targetOpacity, fadeStep);
            sprite.material.opacity = slot.opacity;

            if (slot.opacity <= OPACITY_VISIBLE_EPSILON) {
                sprite.visible = false;
                if (targetOpacity <= 0) {
                    slot.noradId = null;
                    slot.index = UNASSIGNED_INDEX;
                    slot.paintedName = '';
                }
                continue;
            }

            if (!positions || data.length === 0) {
                sprite.visible = false;
                continue;
            }

            // Always revalidate: the desired set can be up to one scan interval
            // old, and an LOD reselect in between would move the sat's index.
            const index = resolveSlotIndex(slot, data);
            if (index < 0) {
                sprite.visible = false;
                continue;
            }

            const worldPosition = readSatelliteWorldPosition(scene, positions, index, positionScratch.current);
            if (!Number.isFinite(worldPosition.x) || !Number.isFinite(worldPosition.y) || !Number.isFinite(worldPosition.z)) {
                sprite.visible = false;
                continue;
            }

            if (!isInFrontOfCamera(worldPosition, camera, viewScratch.current)) {
                sprite.visible = false;
                continue;
            }

            poseNameSprite(sprite, worldPosition, camera, cameraUpScratch.current, canvasHeightPx);
        }
        if (TIME_FOV_NAME_SUBSTAGES) {
            addFovNameSubstageMs(FovNameSubstage.LabelWrite, performance.now() - labelWriteAt);
        }
    }, [cameraRef, sceneRef, satelliteDataRef, satellitePositionsRef, radarLabelSourceRef]);

    return { updateHoverNameLabel };
};
