import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { getStarCatalog } from '../../../../services/api';
import {
    CelestialKind,
    isSameCelestialTarget,
    type CelestialTarget,
} from '../../../../types/celestial';
import {
    STAR_TOPOCENTRIC_DISTANCE_SCENE,
    sceneMoonPosition,
    sceneSunDirection,
    sunDistanceSceneUnits,
} from '../../../../utils/celestialEphemeris';
import { celestialLookAngles } from '../../../../utils/celestialHorizontal';
import {
    decodeStarCatalog,
    starSlotById,
    type StarCatalog,
} from '../../../../utils/starCatalogSnapshot';
import { createStarField, type StarField } from '../sky/createStarField';
import type { ObserverLocation } from '../tools/types';

export type StarCatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

/** What the POV HUD needs to draw a celestial target, in one read. */
export interface CelestialFix {
    label: string;
    azimuthDeg: number;
    elevationDeg: number;
    worldPosition: THREE.Vector3;
}

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    rendererRef: React.MutableRefObject<{ domElement: HTMLCanvasElement } | null>;
}

const HALF = 0.5;
const MIN_CANVAS_HEIGHT_PX = 1;
const FRUSTUM_HEIGHT_FACTOR = 2;
const HORIZON_ELEVATION_DEG = 0;

const sunDirectionScratch = new THREE.Vector3();
const moonPositionScratch = new THREE.Vector3();
const starDirectionScratch = new THREE.Vector3();
const candidateDirectionScratch = new THREE.Vector3();
const rayDirectionScratch = new THREE.Vector3();
const ndcScratch = new THREE.Vector3();
const fixWorldScratch = new THREE.Vector3();

/**
 * Angular half-width of `radiusPx` screen pixels at the current FOV. Picking in
 * angle rather than world distance is what lets one tolerance cover the Sun at
 * 500 units and a star at 2000 without a per-object special case.
 */
const pickToleranceRadians = (
    camera: THREE.PerspectiveCamera,
    canvasHeightPx: number,
    radiusPx: number,
): number => {
    const height = Math.max(canvasHeightPx, MIN_CANVAS_HEIGHT_PX);
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov) * HALF;
    return Math.atan(
        (FRUSTUM_HEIGHT_FACTOR * Math.tan(halfFovRad) * radiusPx) / height,
    );
};

const HYG_PREFIX = 'HYG ';
const SUN_LABEL = 'Sun';
const MOON_LABEL = 'Moon';

/**
 * Naked-eye stars carry a designation in the snapshot metadata. Everything
 * fainter has no common name, so the stable catalog id is the honest label.
 */
const starLabelForSlot = (catalog: StarCatalog, slot: number): string => {
    const starId = catalog.starIds[slot];
    return catalog.metadata.labels[String(starId)] ?? `${HYG_PREFIX}${starId}`;
};

/**
 * Owns the star catalog and the POV star field, and renders whichever celestial
 * target the app has selected. The target itself is controlled from above so
 * one place arbitrates between a satellite target and a sky target.
 *
 * The heavy data (119k stars) never enters React state: it lives in typed
 * arrays behind a ref, and only the small status values re-render.
 */
export const useCelestialSky = (
    { sceneRef, cameraRef, rendererRef }: SceneContext,
    isSceneReady: boolean,
    isSkyInteriorView: boolean,
    skyInteriorViewRef: React.MutableRefObject<boolean>,
    observer: ObserverLocation | null,
    starsEnabled: boolean,
    limitingMagnitude: number,
    celestialTarget: CelestialTarget | null,
    onCelestialTargetChange: (target: CelestialTarget | null) => void,
) => {
    const [catalogStatus, setCatalogStatus] = useState<StarCatalogStatus>('idle');
    const [catalogRetryNonce, setCatalogRetryNonce] = useState(0);

    const catalogRef = useRef<StarCatalog | null>(null);
    const starFieldRef = useRef<StarField | null>(null);
    const targetRef = useRef<CelestialTarget | null>(null);
    targetRef.current = celestialTarget;
    const targetSlotRef = useRef(-1);
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const starsEnabledRef = useRef(starsEnabled);
    starsEnabledRef.current = starsEnabled;

    // Stars are only useful once the observer is standing under the sky, so the
    // 3 MB snapshot is deferred until POV is actually entered.
    const shouldLoadCatalog = isSkyInteriorView && starsEnabled;

    useEffect(() => {
        if (!shouldLoadCatalog || catalogRef.current !== null) {
            return;
        }

        const controller = new AbortController();
        let cancelled = false;
        setCatalogStatus('loading');

        const fetchCatalog = async () => {
            try {
                const response = await getStarCatalog(controller.signal);
                if (cancelled) {
                    return;
                }
                catalogRef.current = decodeStarCatalog(response.data);
                setCatalogStatus('ready');
            } catch (error) {
                if (cancelled) {
                    return;
                }
                console.error('Failed to load star catalog', error);
                setCatalogStatus('error');
            }
        };

        void fetchCatalog();
        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [shouldLoadCatalog, catalogRetryNonce]);

    useEffect(() => {
        const scene = sceneRef.current;
        const catalog = catalogRef.current;
        if (!isSceneReady || !scene || catalogStatus !== 'ready' || !catalog) {
            return;
        }

        const starField = createStarField(catalog);
        // Scene root, not EarthPickGroup: the field carries its own equator-of-
        // date orientation, so the GMST yaw would be applied twice.
        scene.add(starField.group);
        starFieldRef.current = starField;

        return () => {
            starField.dispose();
            starFieldRef.current = null;
        };
    }, [isSceneReady, catalogStatus, sceneRef]);

    useEffect(() => {
        starFieldRef.current?.setLimitingMagnitude(limitingMagnitude);
    }, [limitingMagnitude, catalogStatus]);

    useEffect(() => {
        const catalog = catalogRef.current;
        const target = celestialTarget;
        targetSlotRef.current = catalog && target?.kind === CelestialKind.Star && target.starId !== null
            ? starSlotById(catalog.starIds, target.starId)
            : -1;
    }, [celestialTarget, catalogStatus]);

    /** World-space unit direction of a target, or null when it is unavailable. */
    const readTargetDirection = useCallback((
        target: CelestialTarget,
        date: Date,
        out: THREE.Vector3,
    ): number | null => {
        if (target.kind === CelestialKind.Sun) {
            sceneSunDirection(date, sunDirectionScratch, 1);
            out.copy(sunDirectionScratch);
            return sunDistanceSceneUnits(date);
        }
        if (target.kind === CelestialKind.Moon) {
            sceneMoonPosition(date, moonPositionScratch);
            const distance = moonPositionScratch.length();
            if (distance === 0) {
                return null;
            }
            out.copy(moonPositionScratch).divideScalar(distance);
            return distance;
        }

        const starField = starFieldRef.current;
        const slot = targetSlotRef.current;
        if (!starField || slot < 0 || !starField.starWorldDirection(slot, out)) {
            return null;
        }
        return STAR_TOPOCENTRIC_DISTANCE_SCENE;
    }, []);

    /**
     * Az/Alt for the active target at the current scene time. Distances are the
     * true geocentric ones, so the Sun's compressed render shell never leaks
     * into the reported angles.
     */
    const readCelestialFixRef = useRef<((nowMs: number) => CelestialFix | null) | null>(null);
    readCelestialFixRef.current = (nowMs: number): CelestialFix | null => {
        const scene = sceneRef.current;
        const target = targetRef.current;
        const station = observerRef.current;
        if (!scene || !target || !station) {
            return null;
        }

        const date = new Date(nowMs);
        const distance = readTargetDirection(target, date, candidateDirectionScratch);
        if (distance === null) {
            return null;
        }

        const angles = celestialLookAngles(scene, station, candidateDirectionScratch, distance);
        if (!angles) {
            return null;
        }

        // Stars sit on the render sphere; the Sun and Moon are drawn where they
        // physically are, minus the Sun's compressed shell.
        const renderDistance = target.kind === CelestialKind.Star
            ? CONFIG.STARS.SPHERE_RADIUS
            : Math.min(distance, CONFIG.SUN.RENDER_DISTANCE);
        fixWorldScratch.copy(candidateDirectionScratch).multiplyScalar(renderDistance);
        if (target.kind === CelestialKind.Star) {
            const camera = cameraRef.current;
            if (camera) {
                fixWorldScratch.add(camera.position);
            }
        }

        return {
            label: target.label,
            azimuthDeg: angles.azimuthDeg,
            elevationDeg: angles.elevationDeg,
            worldPosition: fixWorldScratch,
        };
    };

    /**
     * Click-only angular picker. It runs against the Sun, the Moon and the
     * currently drawn star slots — never the whole 119k catalog, and never on
     * the hover interval.
     */
    const pickCelestialTarget = useCallback((ndcX: number, ndcY: number): CelestialTarget | null => {
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const renderer = rendererRef.current;
        const station = observerRef.current;
        if (!scene || !camera || !renderer || !station || !skyInteriorViewRef.current) {
            return null;
        }

        const date = new Date();
        const tolerance = Math.cos(pickToleranceRadians(
            camera,
            renderer.domElement.clientHeight,
            CONFIG.STARS.PICK_RADIUS_PX,
        ));

        camera.updateMatrixWorld();
        ndcScratch.set(ndcX, ndcY, HALF).unproject(camera);
        rayDirectionScratch.copy(ndcScratch).sub(camera.position).normalize();

        let best: CelestialTarget | null = null;
        let bestAlignment = tolerance;

        // A target below the geometric horizon is behind the depth-only ground
        // dome, so the ray may point at it while nothing is actually visible.
        const considerCandidate = (
            target: CelestialTarget,
            direction: THREE.Vector3,
            distanceSceneUnits: number,
            alignment: number,
        ): void => {
            if (alignment <= bestAlignment) {
                return;
            }
            const angles = celestialLookAngles(scene, station, direction, distanceSceneUnits);
            if (!angles || angles.elevationDeg < HORIZON_ELEVATION_DEG) {
                return;
            }
            bestAlignment = alignment;
            best = target;
        };

        const considerBody = (kind: CelestialKind, label: string): void => {
            const target: CelestialTarget = { kind, starId: null, label };
            const distance = readTargetDirection(target, date, candidateDirectionScratch);
            if (distance === null) {
                return;
            }
            considerCandidate(
                target,
                candidateDirectionScratch,
                distance,
                candidateDirectionScratch.dot(rayDirectionScratch),
            );
        };

        considerBody(CelestialKind.Sun, SUN_LABEL);
        considerBody(CelestialKind.Moon, MOON_LABEL);

        // One cheap dot product per drawn star finds the closest slot; only that
        // winner pays for a horizon check.
        const starField = starFieldRef.current;
        const catalog = catalogRef.current;
        if (starField && catalog && starField.group.visible) {
            let bestSlot = -1;
            let bestSlotAlignment = tolerance;
            for (let slot = 0; slot < starField.visibleCount; slot++) {
                if (!starField.starWorldDirection(slot, starDirectionScratch)) {
                    continue;
                }
                const alignment = starDirectionScratch.dot(rayDirectionScratch);
                if (alignment > bestSlotAlignment) {
                    bestSlotAlignment = alignment;
                    bestSlot = slot;
                }
            }
            if (bestSlot >= 0 && starField.starWorldDirection(bestSlot, starDirectionScratch)) {
                considerCandidate(
                    {
                        kind: CelestialKind.Star,
                        starId: catalog.starIds[bestSlot],
                        label: starLabelForSlot(catalog, bestSlot),
                    },
                    starDirectionScratch,
                    STAR_TOPOCENTRIC_DISTANCE_SCENE,
                    bestSlotAlignment,
                );
            }
        }

        return best;
    }, [sceneRef, cameraRef, rendererRef, skyInteriorViewRef, readTargetDirection]);

    const updateCelestialSky = useCallback((date: Date): void => {
        const starField = starFieldRef.current;
        const camera = cameraRef.current;
        if (!starField || !camera) {
            return;
        }
        const shouldShow = skyInteriorViewRef.current && starsEnabledRef.current;
        starField.setVisible(shouldShow);
        if (!shouldShow) {
            return;
        }
        starField.updateStarField(date, camera.position);
    }, [cameraRef, skyInteriorViewRef]);

    // Picking the active target again deselects it, so a stray click in the sky
    // is undone the same way it was made.
    const selectCelestialTarget = useCallback((target: CelestialTarget | null) => {
        onCelestialTargetChange(
            isSameCelestialTarget(targetRef.current, target) ? null : target,
        );
    }, [onCelestialTargetChange]);

    const retryCatalog = useCallback(() => {
        setCatalogRetryNonce((nonce) => nonce + 1);
    }, []);

    return {
        catalogStatus,
        catalogRef,
        selectCelestialTarget,
        pickCelestialTarget,
        readCelestialFixRef,
        updateCelestialSky,
        retryCatalog,
    };
};
