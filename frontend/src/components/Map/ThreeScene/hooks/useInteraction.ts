import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import type { Satellite } from '../../../../types/satellite';
import { CONFIG } from '../../../../config';
import { RADIANS_TO_DEGREES } from '../../../../utils/orbit';
import { EARTH_PICK_GROUP_NAME } from '../earth/createEarth';

const HOVER_CHECK_INTERVAL_MS = 100;
const SINGLE_CLICK_DETAIL = 1;
const LATITUDE_RANGE_DEG = 180;
const LONGITUDE_RANGE_DEG = 360;
const UV_LATITUDE_OFFSET_DEG = 90;
const UV_LONGITUDE_OFFSET_DEG = 180;
const UNIT_SPHERE_CLAMP = 1;
const MIN_CANVAS_HEIGHT_PX = 1;
const PERSPECTIVE_FRUSTUM_HEIGHT_FACTOR = 2;
const HALF_FOV = 0.5;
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

const resolveSatelliteIndex = (
    index: number,
    satelliteData: SatelliteEntry[],
    satellites: Satellite[],
): Satellite | undefined => {
    if (index < 0 || index >= satelliteData.length) return undefined;
    return satellites[index]
        || satellites.find(s => s.noradId === satelliteData[index].noradId);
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
    satellites: Satellite[],
    raycaster: THREE.Raycaster,
    canvasHeightPx: number,
    radiusPx: number,
): { index: number; satellite: Satellite } | null => {
    applyPointsPickRadius(raycaster, camera, canvasHeightPx, radiusPx);
    raycaster.setFromCamera(ndc, camera);
    const intersects = raycaster.intersectObject(satelliteMesh);
    if (intersects.length === 0) return null;

    const index = intersects[0].index;
    if (index === undefined) return null;

    const satellite = resolveSatelliteIndex(index, satelliteData, satellites);
    if (!satellite) return null;

    return { index, satellite };
};

const canvasNdcFromEvent = (
    event: MouseEvent,
    domElement: HTMLElement,
    target: THREE.Vector2,
): THREE.Vector2 => {
    const rect = domElement.getBoundingClientRect();
    return target.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
};

const pickEarthIntersection = (
    scene: THREE.Scene,
    raycaster: THREE.Raycaster,
): THREE.Intersection | null => {
    const earthPickGroup = scene.getObjectByName(EARTH_PICK_GROUP_NAME);
    if (!earthPickGroup) return null;
    const earthIntersects = raycaster.intersectObject(earthPickGroup, true);
    // Ignore LineSegments (graticule). Default line threshold would snap lat/lng to 15° lines.
    for (const hit of earthIntersects) {
        if (hit.object instanceof THREE.Mesh) {
            return hit;
        }
    }
    return null;
};

const geodeticFromSphereUv = (uv: THREE.Vector2): { lat: number; lng: number } => ({
    lat: uv.y * LATITUDE_RANGE_DEG - UV_LATITUDE_OFFSET_DEG,
    lng: uv.x * LONGITUDE_RANGE_DEG - UV_LONGITUDE_OFFSET_DEG,
});

const geodeticFromEarthHit = (hit: THREE.Intersection): { lat: number; lng: number } => {
    if (hit.uv) {
        return geodeticFromSphereUv(hit.uv);
    }

    const localPoint = hit.point.clone();
    hit.object.worldToLocal(localPoint);
    const radius = localPoint.length();
    const yNorm = THREE.MathUtils.clamp(localPoint.y / radius, -UNIT_SPHERE_CLAMP, UNIT_SPHERE_CLAMP);
    const lat = Math.asin(yNorm) * RADIANS_TO_DEGREES;
    const lng = Math.atan2(-localPoint.z, localPoint.x) * RADIANS_TO_DEGREES;
    return { lat, lng };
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
    onSatelliteHover?: (satellite: Satellite | null, screenPosition?: { x: number, y: number }) => void,
    onEarthClick?: (coords: { lat: number, lng: number }) => void,
    onDoubleClickSatellite?: (satellite: Satellite) => void,
    onResetCamera?: () => void,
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
    const satellitesRef = useRef(satellites);
    const onSatelliteClickRef = useRef(onSatelliteClick);
    const onSatelliteHoverRef = useRef(onSatelliteHover);
    const onEarthClickRef = useRef(onEarthClick);
    const onDoubleClickSatelliteRef = useRef(onDoubleClickSatellite);
    const onResetCameraRef = useRef(onResetCamera);

    useEffect(() => {
        satellitesRef.current = satellites;
        onSatelliteClickRef.current = onSatelliteClick;
        onSatelliteHoverRef.current = onSatelliteHover;
        onEarthClickRef.current = onEarthClick;
        onDoubleClickSatelliteRef.current = onDoubleClickSatellite;
        onResetCameraRef.current = onResetCamera;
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

        const onCanvasClick = (event: MouseEvent) => {
            if (didDragRef.current) {
                didDragRef.current = false;
                return;
            }
            if (!cameraRef.current || !satelliteMeshRef.current || !satelliteDataRef.current || !sceneRef.current) return;

            const mouseVec = canvasNdcFromEvent(event, domElement, clickNdcRef.current);

            const picked = pickSatelliteIndex(
                mouseVec,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellitesRef.current,
                raycaster,
                domElement.clientHeight,
                CONFIG.SATELLITE.CLICK_PICK_RADIUS_PX,
            );

            if (picked && onSatelliteClickRef.current) {
                onSatelliteClickRef.current(picked.satellite);
                return;
            }

            // Native dblclick also fires click with detail=2; lat/lng is single-click only.
            if (onEarthClickRef.current && event.detail === SINGLE_CLICK_DETAIL) {
                const earthHit = pickEarthIntersection(sceneRef.current, raycaster);
                if (earthHit) {
                    onEarthClickRef.current(geodeticFromEarthHit(earthHit));
                }
            }
        };

        const onCanvasDoubleClick = (event: MouseEvent) => {
            event.preventDefault();
            if (didDragRef.current) {
                didDragRef.current = false;
                return;
            }
            if (!cameraRef.current || !satelliteMeshRef.current || !satelliteDataRef.current || !sceneRef.current) return;

            const mouseVec = canvasNdcFromEvent(event, domElement, clickNdcRef.current);

            const picked = pickSatelliteIndex(
                mouseVec,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellitesRef.current,
                raycaster,
                domElement.clientHeight,
                CONFIG.SATELLITE.CLICK_PICK_RADIUS_PX,
            );

            if (picked) {
                onDoubleClickSatelliteRef.current?.(picked.satellite);
                return;
            }

            // Empty-space miss is ignored; reset only when the ray hits Earth.
            const earthHit = pickEarthIntersection(sceneRef.current, raycaster);
            if (earthHit && onResetCameraRef.current) {
                onResetCameraRef.current();
            }
        };

        const onPointerDown = (event: PointerEvent) => {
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

        const onPointerUp = (event: PointerEvent) => {
            pointerDownRef.current = false;
            // Click only fires if both down and up land on the canvas; otherwise drop the drag flag.
            if (event.target !== domElement) {
                didDragRef.current = false;
            }
        };

        const checkHover = () => {
            if (!cameraRef.current || !satelliteMeshRef.current || !highlightMeshRef.current || !satellitePositionsRef.current) return;

            // Hover never selects or flies the camera. Skip entirely while orbiting.
            if (pointerDownRef.current || didDragRef.current) {
                return;
            }

            if (Math.abs(mouseRef.current.x) > 1 || Math.abs(mouseRef.current.y) > 1) {
                clearHover();
                return;
            }

            const picked = pickSatelliteIndex(
                mouseRef.current,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellitesRef.current,
                raycaster,
                domElement.clientHeight,
                CONFIG.SATELLITE.HOVER_PICK_RADIUS_PX,
            );

            if (picked) {
                const position = readSatellitePosition(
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

                if (hoveredIndexRef.current !== picked.index) {
                    hoveredIndexRef.current = picked.index;
                    domElement.style.cursor = 'pointer';
                    highlightMeshRef.current.visible = true;
                }

                const hover = onSatelliteHoverRef.current;
                if (hover) {
                    const vector = position.clone().project(cameraRef.current);
                    const x = (vector.x + 1) * domElement.clientWidth / 2;
                    const y = -(vector.y - 1) * domElement.clientHeight / 2;
                    hover(picked.satellite, { x, y });
                }
            } else {
                clearHover();
            }
        };

        const intervalId = setInterval(checkHover, HOVER_CHECK_INTERVAL_MS);

        domElement.addEventListener('click', onCanvasClick);
        domElement.addEventListener('dblclick', onCanvasDoubleClick);
        domElement.addEventListener('pointerdown', onPointerDown);
        domElement.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);

        return () => {
            domElement.removeEventListener('click', onCanvasClick);
            domElement.removeEventListener('dblclick', onCanvasDoubleClick);
            domElement.removeEventListener('pointerdown', onPointerDown);
            domElement.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerUp);
            clearInterval(intervalId);
        };
    }, [rendererRef, sceneRef, cameraRef, satelliteMeshRef, satellitePositionsRef, satelliteDataRef]);
};
