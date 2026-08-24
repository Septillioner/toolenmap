import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import type { Satellite } from '../../../../types/satellite';
import { CONFIG } from '../../../../config';
import { RADIANS_TO_DEGREES } from '../../../../utils/orbit';
import { EARTH_PICK_GROUP_NAME } from '../earth/createEarth';

const HOVER_CHECK_INTERVAL_MS = 100;
const SINGLE_CLICK_DETAIL = 1;
const LATITUDE_POLE_DEG = 90;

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

const pickSatelliteIndex = (
    ndc: THREE.Vector2,
    camera: THREE.Camera,
    satelliteMesh: THREE.Points,
    satelliteData: SatelliteEntry[],
    satellites: Satellite[],
    raycaster: THREE.Raycaster,
): { index: number; satellite: Satellite } | null => {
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
    return earthIntersects.length > 0 ? earthIntersects[0] : null;
};

const geodeticFromEarthHit = (hit: THREE.Intersection): { lat: number; lng: number } => {
    const localPoint = hit.point.clone();
    hit.object.worldToLocal(localPoint);
    const radius = localPoint.length();
    const lat = LATITUDE_POLE_DEG - (Math.acos(localPoint.y / radius) * RADIANS_TO_DEGREES);
    const lng = Math.atan2(-localPoint.z, localPoint.x) * RADIANS_TO_DEGREES;
    return { lat, lng };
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

    useEffect(() => {
        if (!sceneRef.current) return;

        const geometry = new THREE.RingGeometry(
            CONFIG.SATELLITE.HOVER_RING_INNER,
            CONFIG.SATELLITE.HOVER_RING_OUTER,
            32,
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
        raycaster.params.Points = { threshold: CONFIG.SATELLITE.PICK_THRESHOLD };

        const onCanvasClick = (event: MouseEvent) => {
            if (!cameraRef.current || !satelliteMeshRef.current || !satelliteDataRef.current || !sceneRef.current) return;

            const mouseVec = canvasNdcFromEvent(event, domElement, clickNdcRef.current);

            const picked = pickSatelliteIndex(
                mouseVec,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellites,
                raycaster,
            );

            if (picked && onSatelliteClick) {
                onSatelliteClick(picked.satellite);
                return;
            }

            // Native dblclick also fires click with detail=2; lat/lng is single-click only.
            if (onEarthClick && event.detail === SINGLE_CLICK_DETAIL) {
                const earthHit = pickEarthIntersection(sceneRef.current, raycaster);
                if (earthHit) {
                    onEarthClick(geodeticFromEarthHit(earthHit));
                }
            }
        };

        const onCanvasDoubleClick = (event: MouseEvent) => {
            event.preventDefault();
            if (!cameraRef.current || !satelliteMeshRef.current || !satelliteDataRef.current || !sceneRef.current) return;

            const mouseVec = canvasNdcFromEvent(event, domElement, clickNdcRef.current);

            const picked = pickSatelliteIndex(
                mouseVec,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellites,
                raycaster,
            );

            if (picked) {
                if (onDoubleClickSatellite) onDoubleClickSatellite(picked.satellite);
                return;
            }

            // Empty-space miss is ignored; reset only when the ray hits Earth.
            const earthHit = pickEarthIntersection(sceneRef.current, raycaster);
            if (earthHit && onResetCamera) {
                onResetCamera();
            }
        };

        const onCanvasMouseMove = (event: MouseEvent) => {
            canvasNdcFromEvent(event, domElement, mouseRef.current);
        };

        const checkHover = () => {
            if (!cameraRef.current || !satelliteMeshRef.current || !highlightMeshRef.current || !satellitePositionsRef.current) return;

            if (Math.abs(mouseRef.current.x) > 1 || Math.abs(mouseRef.current.y) > 1) {
                if (hoveredIndexRef.current !== null) {
                    hoveredIndexRef.current = null;
                    highlightMeshRef.current.visible = false;
                    domElement.style.cursor = 'default';
                    if (onSatelliteHover) onSatelliteHover(null);
                }
                return;
            }

            const picked = pickSatelliteIndex(
                mouseRef.current,
                cameraRef.current,
                satelliteMeshRef.current,
                satelliteDataRef.current,
                satellites,
                raycaster,
            );

            if (picked) {
                const position = readSatellitePosition(
                    satellitePositionsRef.current,
                    picked.index,
                    positionScratch.current,
                );

                if (hoveredIndexRef.current !== picked.index) {
                    hoveredIndexRef.current = picked.index;
                    domElement.style.cursor = 'pointer';
                    highlightMeshRef.current.position.copy(position);
                    highlightMeshRef.current.lookAt(cameraRef.current.position);
                    highlightMeshRef.current.visible = true;
                } else {
                    highlightMeshRef.current.position.copy(position);
                }

                if (onSatelliteHover) {
                    const vector = position.clone().project(cameraRef.current);
                    const x = (vector.x + 1) * domElement.clientWidth / 2;
                    const y = -(vector.y - 1) * domElement.clientHeight / 2;
                    onSatelliteHover(picked.satellite, { x, y });
                }
            } else if (hoveredIndexRef.current !== null) {
                hoveredIndexRef.current = null;
                highlightMeshRef.current.visible = false;
                domElement.style.cursor = 'default';
                if (onSatelliteHover) onSatelliteHover(null);
            }
        };

        const intervalId = setInterval(checkHover, HOVER_CHECK_INTERVAL_MS);

        domElement.addEventListener('click', onCanvasClick);
        domElement.addEventListener('dblclick', onCanvasDoubleClick);
        domElement.addEventListener('mousemove', onCanvasMouseMove);

        return () => {
            domElement.removeEventListener('click', onCanvasClick);
            domElement.removeEventListener('dblclick', onCanvasDoubleClick);
            domElement.removeEventListener('mousemove', onCanvasMouseMove);
            clearInterval(intervalId);
        };
    }, [satellites, onSatelliteClick, onSatelliteHover, onEarthClick, onDoubleClickSatellite, onResetCamera, rendererRef, sceneRef, cameraRef, satelliteMeshRef, satellitePositionsRef, satelliteDataRef]);
};
