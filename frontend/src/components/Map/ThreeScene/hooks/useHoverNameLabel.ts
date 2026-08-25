import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { HUD_FONT } from '../ui/toolbarStyles';

const FADE_MS = 180;
const LABEL_COLOR_CSS = '#ffffff';
const LABEL_COLOR = 0xffffff;
const LABEL_NAME = 'HoverSatelliteName';
const LABEL_GAP_PX = 8;
const LABEL_ABOVE_PX = CONFIG.SATELLITE.HOVER_RING_OUTER + LABEL_GAP_PX;
const LABEL_PAD_X_PX = 4;
const LABEL_PAD_Y_PX = 2;
const LABEL_TEXTURE_MAX_PIXEL_RATIO = 2;
const LABEL_RENDER_ORDER = CONFIG.SATELLITE.HOVER_RING_RENDER_ORDER + 1;
const MIN_CANVAS_HEIGHT_PX = 1;
const PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR = 2;
const HALF_FOV = 0.5;
const OPACITY_VISIBLE_EPSILON = 0.001;
const VIEW_SPACE_IN_FRONT_Z = 0;
const WIDTH_CSS_KEY = 'labelWidthCss';
const HEIGHT_CSS_KEY = 'labelHeightCss';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

const skipRaycast: THREE.Object3D['raycast'] = () => {};

const worldSizeOfCssPixel = (
    camera: THREE.PerspectiveCamera,
    distance: number,
    canvasHeightPx: number,
): number => {
    const height = Math.max(canvasHeightPx, MIN_CANVAS_HEIGHT_PX);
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

export const useHoverNameLabel = (
    { sceneRef, cameraRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
) => {
    const spriteRef = useRef<THREE.Sprite | null>(null);
    const hoveredSatRef = useRef<Satellite | null>(null);
    const trackedNoradIdRef = useRef<number | null>(null);
    const paintedNameRef = useRef<string>('');
    const opacityRef = useRef(0);
    const lastFadeAtMsRef = useRef<number | null>(null);
    const positionScratch = useRef(new THREE.Vector3());
    const cameraUpScratch = useRef(new THREE.Vector3());
    const viewScratch = useRef(new THREE.Vector3());

    const setHoveredSatellite = useCallback((satellite: Satellite | null) => {
        hoveredSatRef.current = satellite;
    }, []);

    useEffect(() => {
        if (!sceneRef.current) {
            return;
        }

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
        sprite.name = LABEL_NAME;
        sprite.visible = false;
        sprite.renderOrder = LABEL_RENDER_ORDER;
        sprite.frustumCulled = false;
        sprite.raycast = skipRaycast;
        sprite.center.set(0.5, 0);

        sceneRef.current.add(sprite);
        spriteRef.current = sprite;

        return () => {
            if (sceneRef.current && sprite) {
                sceneRef.current.remove(sprite);
            }
            disposeSpriteMap(material);
            material.dispose();
            spriteRef.current = null;
        };
    }, [sceneRef]);

    const updateHoverNameLabel = useCallback((canvasHeightPx: number) => {
        const scene = sceneRef.current;
        const sprite = spriteRef.current;
        const camera = cameraRef.current;
        if (!sprite || !camera || !scene) {
            return;
        }

        const nowMs = performance.now();
        const lastFadeAtMs = lastFadeAtMsRef.current ?? nowMs;
        lastFadeAtMsRef.current = nowMs;
        const fadeStep = (nowMs - lastFadeAtMs) / FADE_MS;

        const hovered = hoveredSatRef.current;
        const hoveredName = hovered?.name.trim() ?? '';
        const targetOpacity = hovered && hoveredName.length > 0 ? 1 : 0;

        if (hovered && hoveredName.length > 0) {
            trackedNoradIdRef.current = hovered.noradId;
            if (hoveredName !== paintedNameRef.current) {
                if (applyNameTexture(sprite, hoveredName)) {
                    paintedNameRef.current = hoveredName;
                } else {
                    trackedNoradIdRef.current = null;
                    opacityRef.current = 0;
                    sprite.visible = false;
                    return;
                }
            }
        }

        if (opacityRef.current < targetOpacity) {
            opacityRef.current = Math.min(targetOpacity, opacityRef.current + fadeStep);
        } else if (opacityRef.current > targetOpacity) {
            opacityRef.current = Math.max(targetOpacity, opacityRef.current - fadeStep);
        }

        const material = sprite.material;
        material.opacity = opacityRef.current;

        if (opacityRef.current <= OPACITY_VISIBLE_EPSILON) {
            sprite.visible = false;
            if (targetOpacity <= 0) {
                trackedNoradIdRef.current = null;
                paintedNameRef.current = '';
            }
            return;
        }

        // Instanced sat dots have no per-sat Object3D; copy world pose from the position buffer.
        const noradId = trackedNoradIdRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (noradId === null || !positions || data.length === 0) {
            sprite.visible = false;
            return;
        }

        const index = data.findIndex((entry) => entry.noradId === noradId);
        if (index < 0) {
            sprite.visible = false;
            return;
        }

        const position = readSatelliteWorldPosition(scene, positions, index, positionScratch.current);
        if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(position.z)) {
            sprite.visible = false;
            return;
        }

        camera.updateMatrixWorld();
        if (!isInFrontOfCamera(position, camera, viewScratch.current)) {
            sprite.visible = false;
            return;
        }

        const widthCss = sprite.userData[WIDTH_CSS_KEY] as number | undefined;
        const heightCss = sprite.userData[HEIGHT_CSS_KEY] as number | undefined;
        if (!widthCss || !heightCss) {
            sprite.visible = false;
            return;
        }

        cameraUpScratch.current.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
        const distance = camera.position.distanceTo(position);
        const pixelSize = worldSizeOfCssPixel(camera, distance, canvasHeightPx);
        position.addScaledVector(cameraUpScratch.current, LABEL_ABOVE_PX * pixelSize);
        sprite.position.copy(position);
        sprite.scale.set(widthCss * pixelSize, heightCss * pixelSize, 1);
        sprite.visible = true;
    }, [cameraRef, sceneRef, satelliteDataRef, satellitePositionsRef]);

    return { setHoveredSatellite, updateHoverNameLabel };
};
