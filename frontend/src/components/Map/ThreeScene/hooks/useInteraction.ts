import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import type { Satellite } from '../../../../types/satellite';
import { CONFIG } from '../../../../config';
import { EARTH_PICK_GROUP_NAME, pickEarthPickGroupFrontHit } from '../earth/createEarth';
import {
    sphereGeometryLocalToLatLng,
    sphereGeometryUvToLatLng,
} from '../earth/sphereGeometryCoords';

const HOVER_CHECK_INTERVAL_MS = 100;
const MIN_CANVAS_HEIGHT_PX = 1;
const PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR = 2;
const HALF_FOV = 0.5;
const POINTER_PRIMARY_BUTTON = 0;
const NDC_LIMIT = 1;
// Three.js defaults Line.threshold to 1; on a unit-radius Earth that is the whole globe.
const LINE_PICK_THRESHOLD = 0.001;
// Pointer travel that counts as camera orbit, not a satellite/earth click.
const DRAG_THRESHOLD_PX = 4;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    rendererRef: React.MutableRefObject<any | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
}

interface SatelliteContext {
    satelliteMeshRef: React.MutableRefObject<THREE.Points | null>;
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

/**
 * Index-space invariant: a raycast hit indexes the DISPLAYED set (pick geometry
 * slot == satelliteData slot == compacted position slot). That is a different
 * index space from the loaded catalog whenever the LOD selects a subset, so the
 * catalog entry must be resolved through the slot's NORAD id, never by reusing
 * the slot number as a catalog index.
 */
const resolveDisplayedSatellite = (
    index: number,
    satelliteData: SatelliteEntry[],
    satelliteByNorad: Map<number, Satellite>,
): Satellite | undefined => {
    if (index < 0 || index >= satelliteData.length) return undefined;
    return satelliteByNorad.get(satelliteData[index].noradId);
};

const applyPointsPickRadius = (
    raycaster: THREE.Raycaster,
    camera: THREE.PerspectiveCamera,
    canvasHeightPx: number,
    radiusPx: number,
): void => {
    const distance = camera.position.length();
    raycaster.params.Points = {
        threshold: worldSizeOfCssPixel(camera, distance, canvasHeightPx) * radiusPx,
    };
};

const pickSatelliteIndex = (
    ndc: THREE.Vector2,
    camera: THREE.PerspectiveCamera,
    satelliteMesh: THREE.Points,
    satelliteData: SatelliteEntry[],
    satelliteByNorad: Map<number, Satellite>,
    raycaster: THREE.Raycaster,
    canvasHeightPx: number,
    radiusPx: number,
): { index: number; satellite: Satellite; distance: number } | null => {
    applyPointsPickRadius(raycaster, camera, canvasHeightPx, radiusPx);
    raycaster.setFromCamera(ndc, camera);
    const intersects = raycaster.intersectObject(satelliteMesh);
    if (intersects.length === 0) return null;

    const index = intersects[0].index;
    if (index === undefined) return null;

    const satellite = resolveDisplayedSatellite(index, satelliteData, satelliteByNorad);
    if (!satellite) return null;

    return { index, satellite, distance: intersects[0].distance };
};

const satelliteIsNearerThanEarth = (
    satelliteDistance: number,
    earthHit: THREE.Intersection | null,
): boolean => {
    if (!earthHit) {
        return true;
    }
    return satelliteDistance < earthHit.distance;
};

const canvasNdcFromEvent = (
    event: Pick<PointerEvent, 'clientX' | 'clientY'>,
    domElement: HTMLElement,
    target: THREE.Vector2,
): THREE.Vector2 => {
    const rect = domElement.getBoundingClientRect();
    return target.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
};

const earthPickFrameFromHit = (object: THREE.Object3D): THREE.Object3D => {
    let current: THREE.Object3D | null = object;
    while (current) {
        if (current.name === EARTH_PICK_GROUP_NAME) {
            return current;
        }
        current = current.parent;
    }
    return object;
};

const geodeticFromEarthHit = (hit: THREE.Intersection): { lat: number; lng: number } => {
    if (hit.uv) {
        return sphereGeometryUvToLatLng(hit.uv.x, hit.uv.y);
    }

    const localPoint = hit.point.clone();
    earthPickFrameFromHit(hit.object).worldToLocal(localPoint);
    return sphereGeometryLocalToLatLng(localPoint);
};

const worldSizeOfCssPixel = (
    camera: THREE.PerspectiveCamera,
    distance: number,
    canvasHeightPx: number,
): number => {
    const height = Math.max(canvasHeightPx, MIN_CANVAS_HEIGHT_PX);
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov) * HALF_FOV;
    return (PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR * Math.tan(halfFovRad) * distance) / height;
};

const updateHoverRingPose = (
    mesh: THREE.Mesh,
    position: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    canvasHeightPx: number,
): void => {
    mesh.position.copy(position);
    mesh.lookAt(camera.position);
    const distance = camera.position.distanceTo(position);
    mesh.scale.setScalar(worldSizeOfCssPixel(camera, distance, canvasHeightPx));
};

const pointerTravelExceedsDrag = (
    startX: number,
    startY: number,
    clientX: number,
    clientY: number,
): boolean => {
    const deltaX = clientX - startX;
    const deltaY = clientY - startY;
    return (deltaX * deltaX) + (deltaY * deltaY) >= DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX;
};

export const useInteraction = (
    { sceneRef, rendererRef, cameraRef }: SceneContext,
    { satelliteMeshRef, satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    satellites: Satellite[],
    onSatelliteClick?: (satellite: Satellite) => void,
    onSatelliteHover?: (satellite: Satellite | null) => void,
    onEarthClick?: (coords: { lat: number, lng: number }) => void,
    selectedNoradId?: number | null,
    /**
     * Angular sky pick, evaluated only when no satellite was hit. Returning
     * true means the click was consumed and must not fall through to the Earth.
     */
    onCelestialClick?: (ndcX: number, ndcY: number) => boolean,
    /** Hidden satellites are not click or hover targets. */
    areSatellitesPickable: boolean = true,
) => {
    const mouseRef = useRef(new THREE.Vector2(-1, -1));
    const clickNdcRef = useRef(new THREE.Vector2());
    const raycasterRef = useRef(new THREE.Raycaster());
    const hoveredIndexRef = useRef<number | null>(null);
    const highlightMeshRef = useRef<THREE.Mesh | null>(null);
    const positionScratch = useRef(new THREE.Vector3());
    const pointerDownRef = useRef(false);
    const didDragRef = useRef(false);
    const pointerDownClientXRef = useRef(0);
    const pointerDownClientYRef = useRef(0);
    const satelliteByNoradRef = useRef(new Map<number, Satellite>());
    const indexedSatellitesRef = useRef<Satellite[] | null>(null);
    const onSatelliteClickRef = useRef(onSatelliteClick);
    const onSatelliteHoverRef = useRef(onSatelliteHover);
    const onEarthClickRef = useRef(onEarthClick);
    const onCelestialClickRef = useRef(onCelestialClick);
    const selectedNoradIdRef = useRef(selectedNoradId);
    const areSatellitesPickableRef = useRef(areSatellitesPickable);

    useEffect(() => {
        if (indexedSatellitesRef.current !== satellites) {
            const byNorad = satelliteByNoradRef.current;
            byNorad.clear();
            for (const satellite of satellites) {
                byNorad.set(satellite.noradId, satellite);
            }
            indexedSatellitesRef.current = satellites;
        }
        onSatelliteClickRef.current = onSatelliteClick;
        onSatelliteHoverRef.current = onSatelliteHover;
        onEarthClickRef.current = onEarthClick;
        onCelestialClickRef.current = onCelestialClick;
        selectedNoradIdRef.current = selectedNoradId;
        areSatellitesPickableRef.current = areSatellitesPickable;
    });

    useEffect(() => {
        if (!sceneRef.current) return;

        const geometry = new THREE.RingGeometry(
            CONFIG.SATELLITE.HOVER_RING_INNER,
            CONFIG.SATELLITE.HOVER_RING_OUTER,
            CONFIG.SATELLITE.HOVER_RING_SEGMENTS,
        );
        const material = new THREE.MeshBasicMaterial({
            color: CONFIG.SATELLITE.HOVER_RING_COLOR,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: CONFIG.SATELLITE.HOVER_RING_OPACITY,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.NormalBlending,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.visible = false;
        mesh.renderOrder = CONFIG.SATELLITE.HOVER_RING_RENDER_ORDER;
        mesh.raycast = () => {};

        sceneRef.current.add(mesh);
        highlightMeshRef.current = mesh;

        return () => {
            if (sceneRef.current && mesh) {
                sceneRef.current.remove(mesh);
                geometry.dispose();
                material.dispose();
            }
        };
    }, [sceneRef]);

    useEffect(() => {
        if (!rendererRef.current) return;
        const domElement = rendererRef.current.domElement;
        if (!domElement) return;

        const raycaster = raycasterRef.current;
        raycaster.params.Line = { threshold: LINE_PICK_THRESHOLD };

        const clearHover = () => {
            if (hoveredIndexRef.current === null && !highlightMeshRef.current?.visible) {
                return;
            }
            hoveredIndexRef.current = null;
            if (highlightMeshRef.current) {
                highlightMeshRef.current.visible = false;
            }
            domElement.style.cursor = 'default';
            onSatelliteHoverRef.current?.(null);
        };

        /**
         * POV look calls preventDefault() on pointerdown so the browser never
         * synthesizes a click. Pick on the matching pointerup instead: a tap
         * still selects, a look-drag still does not.
         */
        const pickFromPointer = (event: PointerEvent) => {
            if (!cameraRef.current || !satelliteMeshRef.current || !satelliteDataRef.current || !sceneRef.current) {
                return;
            }

            const mouseVec = canvasNdcFromEvent(event, domElement, clickNdcRef.current);
            if (Math.abs(mouseVec.x) > NDC_LIMIT || Math.abs(mouseVec.y) > NDC_LIMIT) {
                return;
            }

            const picked = areSatellitesPickableRef.current && pickSatelliteIndex(
                mouseVec,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satelliteByNoradRef.current,
                raycaster,
                domElement.clientHeight,
                CONFIG.SATELLITE.CLICK_PICK_RADIUS_PX,
            );
            const earthHit = pickEarthPickGroupFrontHit(sceneRef.current, raycaster);

            if (
                picked
                && satelliteIsNearerThanEarth(picked.distance, earthHit)
                && onSatelliteClickRef.current
            ) {
                onSatelliteClickRef.current(picked.satellite);
                return;
            }

            // Satellites are the nearer, more specific target, so the sky only
            // gets the tap once they have passed on it.
            if (onCelestialClickRef.current?.(mouseVec.x, mouseVec.y)) {
                return;
            }

            if (onEarthClickRef.current && earthHit) {
                onEarthClickRef.current(geodeticFromEarthHit(earthHit));
            }
        };

        const onPointerDown = (event: PointerEvent) => {
            if (event.button !== POINTER_PRIMARY_BUTTON) {
                return;
            }
            pointerDownRef.current = true;
            didDragRef.current = false;
            pointerDownClientXRef.current = event.clientX;
            pointerDownClientYRef.current = event.clientY;
            clearHover();
        };

        const onPointerMove = (event: PointerEvent) => {
            canvasNdcFromEvent(event, domElement, mouseRef.current);
            if (!pointerDownRef.current || didDragRef.current) {
                return;
            }
            if (pointerTravelExceedsDrag(
                pointerDownClientXRef.current,
                pointerDownClientYRef.current,
                event.clientX,
                event.clientY,
            )) {
                didDragRef.current = true;
                clearHover();
            }
        };

        const endPointer = () => {
            pointerDownRef.current = false;
            didDragRef.current = false;
        };

        const onPointerUp = (event: PointerEvent) => {
            const wasPressed = pointerDownRef.current;
            const wasDrag = didDragRef.current;
            endPointer();
            if (event.button !== POINTER_PRIMARY_BUTTON || !wasPressed || wasDrag) {
                return;
            }
            pickFromPointer(event);
        };

        const onPointerCancel = () => {
            endPointer();
        };

        const checkHover = () => {
            if (!cameraRef.current || !satelliteMeshRef.current || !highlightMeshRef.current || !satellitePositionsRef.current) return;

            // Hover never selects or flies the camera. Skip entirely while orbiting.
            if (pointerDownRef.current || didDragRef.current) {
                return;
            }

            if (
                !areSatellitesPickableRef.current
                || Math.abs(mouseRef.current.x) > 1
                || Math.abs(mouseRef.current.y) > 1
            ) {
                clearHover();
                return;
            }

            const picked = pickSatelliteIndex(
                mouseRef.current,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satelliteByNoradRef.current,
                raycaster,
                domElement.clientHeight,
                CONFIG.SATELLITE.HOVER_PICK_RADIUS_PX,
            );
            const scene = sceneRef.current;
            const earthHit = scene ? pickEarthPickGroupFrontHit(scene, raycaster) : null;

            if (picked && satelliteIsNearerThanEarth(picked.distance, earthHit)) {
                const isSelectedHover = picked.satellite.noradId === selectedNoradIdRef.current;

                if (!isSelectedHover && scene) {
                    const position = readSatelliteWorldPosition(
                        scene,
                        satellitePositionsRef.current,
                        picked.index,
                        positionScratch.current,
                    );
                    updateHoverRingPose(
                        highlightMeshRef.current,
                        position,
                        cameraRef.current,
                        domElement.clientHeight,
                    );
                    highlightMeshRef.current.visible = true;
                } else if (highlightMeshRef.current) {
                    highlightMeshRef.current.visible = false;
                }

                hoveredIndexRef.current = picked.index;
                domElement.style.cursor = 'pointer';
                onSatelliteHoverRef.current?.(picked.satellite);
            } else {
                clearHover();
            }
        };

        const intervalId = setInterval(checkHover, HOVER_CHECK_INTERVAL_MS);

        domElement.addEventListener('pointerdown', onPointerDown);
        domElement.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);

        return () => {
            domElement.removeEventListener('pointerdown', onPointerDown);
            domElement.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);
            clearInterval(intervalId);
        };
    }, [rendererRef, sceneRef, cameraRef, satelliteMeshRef, satellitePositionsRef, satelliteDataRef]);
};
