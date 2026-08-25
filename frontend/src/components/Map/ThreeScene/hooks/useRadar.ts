import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { sceneUnitsToKm } from '../../../../utils/orbit';
import { EARTH_PICK_GROUP_NAME } from '../earth/createEarth';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import {
    createRadarMesh,
    disposeRadarMesh,
    radarRangeSceneUnits,
} from '../radar/createRadarMesh';

const ORIGIN_COORD_DECIMALS = 4;
const ORIGIN_LENGTH_EPSILON = 1e-8;
const POLE_ALIGN_DOT = 0.99;
const POSITION_COMPONENTS = 3;
const MISSING_SATELLITE_LABEL = 'NORAD';

export type RadarAnchor =
    | { kind: 'satellite'; noradId: number }
    | { kind: 'location'; lat: number; lng: number };

export interface RadarNearbySatellite {
    noradId: number;
    name: string;
    distanceKm: number;
}

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

const earthLocalFromLatLng = (
    latDeg: number,
    lngDeg: number,
    radius: number,
    target: THREE.Vector3,
): THREE.Vector3 => {
    const lat = THREE.MathUtils.degToRad(latDeg);
    const lon = THREE.MathUtils.degToRad(lngDeg);
    const horiz = radius * Math.cos(lat);
    // Same SphereGeometry frame as earth click / graticule: +X = 0°, -Z = 90°E.
    return target.set(
        horiz * Math.cos(lon),
        radius * Math.sin(lat),
        -horiz * Math.sin(lon),
    );
};

const formatLocationLabel = (lat: number, lng: number): string =>
    `${lat.toFixed(ORIGIN_COORD_DECIMALS)}°, ${lng.toFixed(ORIGIN_COORD_DECIMALS)}°`;

const satelliteLabel = (noradId: number, names: Map<number, string>): string =>
    names.get(noradId) ?? `${MISSING_SATELLITE_LABEL} ${noradId}`;

const nearbyFingerprint = (
    originLabel: string | null,
    nearby: RadarNearbySatellite[],
): string => {
    const rows = nearby
        .map((entry) => `${entry.noradId}:${Math.round(entry.distanceKm)}`)
        .join('|');
    return `${originLabel ?? ''}|${rows}`;
};

export const useRadar = (
    { sceneRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    satellites: Satellite[],
    enabled: boolean,
    anchor: RadarAnchor | null,
) => {
    const meshRef = useRef<THREE.Group | null>(null);
    const lastListAtMsRef = useRef(0);
    const lastFingerprintRef = useRef('');
    const originScratch = useRef(new THREE.Vector3());
    const satScratch = useRef(new THREE.Vector3());
    const worldOriginScratch = useRef(new THREE.Vector3());
    const worldUpScratch = useRef(new THREE.Vector3(0, 1, 0));

    const [nearby, setNearby] = useState<RadarNearbySatellite[]>([]);
    const [originLabel, setOriginLabel] = useState<string | null>(null);

    const namesByNorad = useMemo(() => {
        const names = new Map<number, string>();
        for (const satellite of satellites) {
            names.set(satellite.noradId, satellite.name);
        }
        return names;
    }, [satellites]);

    useEffect(() => {
        if (!sceneRef.current) {
            return;
        }

        const mesh = createRadarMesh();
        sceneRef.current.add(mesh);
        meshRef.current = mesh;

        return () => {
            disposeRadarMesh(mesh);
            meshRef.current = null;
        };
    }, [sceneRef]);

    const clearList = useCallback(() => {
        if (lastFingerprintRef.current === '') {
            return;
        }
        lastFingerprintRef.current = '';
        setNearby([]);
        setOriginLabel(null);
    }, []);

    const publishList = useCallback((
        nextLabel: string | null,
        nextNearby: RadarNearbySatellite[],
    ) => {
        const fingerprint = nearbyFingerprint(nextLabel, nextNearby);
        if (fingerprint === lastFingerprintRef.current) {
            return;
        }
        lastFingerprintRef.current = fingerprint;
        setOriginLabel(nextLabel);
        setNearby(nextNearby);
    }, []);

    const updateRadar = useCallback(() => {
        const mesh = meshRef.current;
        const scene = sceneRef.current;
        if (!mesh || !scene) {
            return;
        }

        if (!enabled || !anchor) {
            mesh.visible = false;
            clearList();
            return;
        }

        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        let originNoradId: number | null = null;
        let nextLabel: string | null = null;

        if (anchor.kind === 'satellite') {
            originNoradId = anchor.noradId;
            nextLabel = satelliteLabel(anchor.noradId, namesByNorad);
            if (!positions || data.length === 0) {
                mesh.visible = false;
                publishList(nextLabel, []);
                return;
            }

            const index = data.findIndex((entry) => entry.noradId === anchor.noradId);
            if (index < 0) {
                mesh.visible = false;
                publishList(nextLabel, []);
                return;
            }

            const satPos = readSatellitePosition(positions, index, originScratch.current);
            if (!Number.isFinite(satPos.x) || !Number.isFinite(satPos.y) || !Number.isFinite(satPos.z)) {
                mesh.visible = false;
                publishList(nextLabel, []);
                return;
            }

            if (mesh.parent !== scene) {
                scene.add(mesh);
            }
            mesh.position.copy(satPos);
        } else {
            nextLabel = formatLocationLabel(anchor.lat, anchor.lng);
            const earthGroup = scene.getObjectByName(EARTH_PICK_GROUP_NAME);
            const parent = earthGroup ?? scene;
            if (mesh.parent !== parent) {
                parent.add(mesh);
            }
            earthLocalFromLatLng(
                anchor.lat,
                anchor.lng,
                CONFIG.EARTH.RADIUS + CONFIG.RADAR.SURFACE_LIFT,
                mesh.position,
            );
        }

        if (mesh.position.lengthSq() > ORIGIN_LENGTH_EPSILON) {
            const worldPos = mesh.getWorldPosition(worldOriginScratch.current);
            const worldUp = worldUpScratch.current.set(0, 1, 0);
            if (Math.abs(worldPos.normalize().dot(worldUp)) > POLE_ALIGN_DOT) {
                mesh.up.set(1, 0, 0);
            } else {
                mesh.up.set(0, 1, 0);
            }
            mesh.lookAt(0, 0, 0);
        }
        mesh.visible = true;

        const now = performance.now();
        const listIsFresh = lastFingerprintRef.current !== '';
        if (listIsFresh && now - lastListAtMsRef.current < CONFIG.RADAR.LIST_REFRESH_MS) {
            return;
        }
        lastListAtMsRef.current = now;

        if (!positions || data.length === 0) {
            publishList(nextLabel, []);
            return;
        }

        const originWorld = mesh.getWorldPosition(worldOriginScratch.current);
        const rangeSq = radarRangeSceneUnits * radarRangeSceneUnits;
        const hits: RadarNearbySatellite[] = [];
        const count = data.length;

        for (let i = 0; i < count; i++) {
            if (originNoradId !== null && data[i].noradId === originNoradId) {
                continue;
            }

            const idx = i * POSITION_COMPONENTS;
            if (idx + 2 >= positions.length) {
                break;
            }

            const satPos = readSatellitePosition(positions, i, satScratch.current);
            if (!Number.isFinite(satPos.x) || !Number.isFinite(satPos.y) || !Number.isFinite(satPos.z)) {
                continue;
            }

            const dx = satPos.x - originWorld.x;
            const dy = satPos.y - originWorld.y;
            const dz = satPos.z - originWorld.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq > rangeSq) {
                continue;
            }

            hits.push({
                noradId: data[i].noradId,
                name: satelliteLabel(data[i].noradId, namesByNorad),
                distanceKm: sceneUnitsToKm(Math.sqrt(distSq)),
            });
        }

        hits.sort((a, b) => a.distanceKm - b.distanceKm);
        publishList(nextLabel, hits.slice(0, CONFIG.RADAR.MAX_RESULTS));
    }, [
        enabled,
        anchor,
        namesByNorad,
        sceneRef,
        satellitePositionsRef,
        satelliteDataRef,
        clearList,
        publishList,
    ]);

    return {
        nearby,
        originLabel,
        updateRadar,
    };
};
