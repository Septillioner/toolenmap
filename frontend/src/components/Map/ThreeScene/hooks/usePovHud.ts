import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import type { Satellite } from '../../../../types/satellite';
import { RADIANS_TO_DEGREES } from '../../../../utils/orbit';
import { lookAnglesFromEarthPickLocal } from '../../../../utils/lookAngles';
import {
    createPovIndicatorFrame,
    resolvePovIndicatorFrame,
    type CameraBasisDirection,
    type PovIndicatorFrame,
} from '../../../../utils/povTargetIndicator';
import type { SatellitePass } from '../../../../utils/satellitePasses';
import { readSatellitePosition, readSatelliteWorldPosition, type SatelliteEntry } from '../Satellites';
import { readPovLookAzimuthElevation, type PovLookAngles } from '../Controls';
import type { CelestialFix } from './useCelestialSky';
import type { ObserverLocation } from '../tools/types';

const MS_PER_SECOND = 1000;
const HALF = 0.5;
const CAMERA_BASIS_RIGHT_OFFSET = 0;
const CAMERA_BASIS_UP_OFFSET = 4;
const CAMERA_BASIS_BACK_OFFSET = 8;

export const PovPassPhase = {
    Approaching: 'approaching',
    InProgress: 'inProgress',
} as const;

export type PovPassPhase = (typeof PovPassPhase)[keyof typeof PovPassPhase];

export interface PovPassReadout {
    phase: PovPassPhase;
    countdownMs: number;
    maxElevationDeg: number;
}

export interface PovObserverHudSnapshot {
    targetName: string | null;
    azimuthDeg: number | null;
    elevationDeg: number | null;
    rangeKm: number | null;
    rangeRateKmS: number | null;
    lookAzimuthDeg: number;
    lookElevationDeg: number;
    pass: PovPassReadout | null;
}

export interface PovIndicatorLabel {
    targetName: string;
    separationDeg: number;
    elevationDeg: number | null;
    isBelowHorizon: boolean;
}

export type PovIndicatorWriter = (frame: PovIndicatorFrame | null) => void;

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
    cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
    rendererRef: React.MutableRefObject<{ domElement: HTMLCanvasElement } | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

interface PovHudInputs {
    cameraOrbitMode: CameraOrbitModeId;
    skyInteriorViewRef: React.MutableRefObject<boolean>;
    povLookRef: React.MutableRefObject<PovLookAngles>;
    observer: ObserverLocation | null;
    selectedSatellite: Satellite | null;
    isSelectedInVisibleSet: boolean;
    passesRef: React.MutableRefObject<SatellitePass[]>;
    sceneTimeMsRef: React.MutableRefObject<number>;
    /**
     * Celestial selection is mutually exclusive with the satellite target: when
     * this reads a fix, the HUD shows the sky object instead.
     */
    readCelestialFixRef: React.MutableRefObject<((nowMs: number) => CelestialFix | null) | null>;
    hasCelestialTarget: boolean;
}

const emptyObserverSnapshot = (): PovObserverHudSnapshot => ({
    targetName: null,
    azimuthDeg: null,
    elevationDeg: null,
    rangeKm: null,
    rangeRateKmS: null,
    lookAzimuthDeg: 0,
    lookElevationDeg: 0,
    pass: null,
});

/** Current pass when one is underway, otherwise the next one in the lookahead. */
const resolvePassReadout = (
    passes: SatellitePass[],
    nowMs: number,
): PovPassReadout | null => {
    for (let i = 0; i < passes.length; i++) {
        const pass = passes[i];
        if (nowMs >= pass.aosMs && nowMs <= pass.losMs) {
            return {
                phase: PovPassPhase.InProgress,
                countdownMs: pass.losMs - nowMs,
                maxElevationDeg: pass.maxElevationDeg,
            };
        }
        if (pass.aosMs > nowMs) {
            return {
                phase: PovPassPhase.Approaching,
                countdownMs: pass.aosMs - nowMs,
                maxElevationDeg: pass.maxElevationDeg,
            };
        }
    }
    return null;
};

/**
 * POV HUD telemetry. The rAF path only reads scene state and writes the
 * off-screen indicator transform through a registered DOM writer; numeric
 * readouts publish on `POV_HUD.REFRESH_MS` so there is no per-frame setState.
 */
export const usePovHud = (
    { sceneRef, cameraRef, rendererRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    {
        cameraOrbitMode,
        skyInteriorViewRef,
        povLookRef,
        observer,
        selectedSatellite,
        isSelectedInVisibleSet,
        passesRef,
        sceneTimeMsRef,
        readCelestialFixRef,
        hasCelestialTarget,
    }: PovHudInputs,
) => {
    const [observerSnapshot, setObserverSnapshot] = useState<PovObserverHudSnapshot>(
        emptyObserverSnapshot,
    );
    const [indicatorLabel, setIndicatorLabel] = useState<PovIndicatorLabel | null>(null);
    const indicatorWriterRef = useRef<PovIndicatorWriter | null>(null);

    const isPovRef = useRef(cameraOrbitMode === CameraOrbitMode.Pov);
    isPovRef.current = cameraOrbitMode === CameraOrbitMode.Pov;
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const targetRef = useRef<Satellite | null>(null);
    targetRef.current = isSelectedInVisibleSet ? selectedSatellite : null;
    const hasCelestialTargetRef = useRef(hasCelestialTarget);
    hasCelestialTargetRef.current = hasCelestialTarget;

    const satIndexRef = useRef(-1);
    const satLocalScratch = useRef(new THREE.Vector3());
    const satWorldScratch = useRef(new THREE.Vector3());
    const toTargetScratch = useRef(new THREE.Vector3());
    const cameraDirectionScratch = useRef<CameraBasisDirection>({ right: 0, up: 0, forward: 0 });
    const indicatorFrameRef = useRef<PovIndicatorFrame>(createPovIndicatorFrame());

    const lastPublishMsRef = useRef(0);
    const lastLookRef = useRef({ azimuthDeg: 0, elevationDeg: 0, rangeKm: 0 });
    const rangeSampleRef = useRef({ rangeKm: Number.NaN, atMs: Number.NaN });
    const rangeRateRef = useRef<number | null>(null);

    const resetSamples = useCallback(() => {
        rangeSampleRef.current.atMs = Number.NaN;
        rangeRateRef.current = null;
        satIndexRef.current = -1;
    }, []);

    useEffect(() => {
        resetSamples();
    }, [selectedSatellite, cameraOrbitMode, resetSamples]);

    useEffect(() => {
        if (cameraOrbitMode === CameraOrbitMode.Pov) {
            return;
        }
        setObserverSnapshot(emptyObserverSnapshot);
        setIndicatorLabel(null);
        indicatorWriterRef.current?.(null);
    }, [cameraOrbitMode]);

    const resolveSatelliteIndex = useCallback((noradId: number): number => {
        const data = satelliteDataRef.current;
        let index = satIndexRef.current;
        if (index < 0 || data[index]?.noradId !== noradId) {
            index = data.findIndex((entry) => entry.noradId === noradId);
            satIndexRef.current = index;
        }
        return index;
    }, [satelliteDataRef]);

    const readTargetPositions = useCallback((noradId: number): boolean => {
        const scene = sceneRef.current;
        const positions = satellitePositionsRef.current;
        if (!scene || !positions) {
            return false;
        }
        const index = resolveSatelliteIndex(noradId);
        if (index < 0) {
            return false;
        }
        readSatellitePosition(positions, index, satLocalScratch.current);
        readSatelliteWorldPosition(scene, positions, index, satWorldScratch.current);
        return Number.isFinite(satWorldScratch.current.x)
            && Number.isFinite(satWorldScratch.current.y)
            && Number.isFinite(satWorldScratch.current.z);
    }, [resolveSatelliteIndex, sceneRef, satellitePositionsRef]);

    const writeIndicatorFrame = useCallback((camera: THREE.PerspectiveCamera): void => {
        const writer = indicatorWriterRef.current;
        const renderer = rendererRef.current;
        if (!writer || !renderer) {
            return;
        }
        camera.updateMatrixWorld();
        const direction = toTargetScratch.current
            .copy(satWorldScratch.current)
            .sub(camera.position);
        if (direction.lengthSq() === 0) {
            writer(null);
            return;
        }
        direction.normalize();

        const basis = camera.matrixWorld.elements;
        const cameraDirection = cameraDirectionScratch.current;
        cameraDirection.right = direction.x * basis[CAMERA_BASIS_RIGHT_OFFSET]
            + direction.y * basis[CAMERA_BASIS_RIGHT_OFFSET + 1]
            + direction.z * basis[CAMERA_BASIS_RIGHT_OFFSET + 2];
        cameraDirection.up = direction.x * basis[CAMERA_BASIS_UP_OFFSET]
            + direction.y * basis[CAMERA_BASIS_UP_OFFSET + 1]
            + direction.z * basis[CAMERA_BASIS_UP_OFFSET + 2];
        cameraDirection.forward = -(direction.x * basis[CAMERA_BASIS_BACK_OFFSET]
            + direction.y * basis[CAMERA_BASIS_BACK_OFFSET + 1]
            + direction.z * basis[CAMERA_BASIS_BACK_OFFSET + 2]);

        writer(resolvePovIndicatorFrame(
            cameraDirection,
            {
                widthPx: renderer.domElement.clientWidth,
                heightPx: renderer.domElement.clientHeight,
                insetPx: CONFIG.POV_HUD.INDICATOR_EDGE_INSET_PX,
                tanHalfFovY: Math.tan(THREE.MathUtils.degToRad(camera.fov) * HALF),
                aspect: camera.aspect,
            },
            indicatorFrameRef.current,
        ));
    }, [rendererRef]);

    const sampleRangeRate = useCallback((rangeKm: number, nowMs: number): void => {
        const sample = rangeSampleRef.current;
        if (!Number.isFinite(sample.atMs)) {
            sample.rangeKm = rangeKm;
            sample.atMs = nowMs;
            return;
        }
        const elapsedMs = nowMs - sample.atMs;
        if (Math.abs(elapsedMs) < CONFIG.POV_HUD.RANGE_RATE_SAMPLE_MS) {
            return;
        }
        rangeRateRef.current = (rangeKm - sample.rangeKm) / (elapsedMs / MS_PER_SECOND);
        sample.rangeKm = rangeKm;
        sample.atMs = nowMs;
    }, []);

    const publishObserverSnapshot = useCallback((
        look: { azimuthRad: number; elevationRad: number },
        target: Satellite | null,
        hasFix: boolean,
        nowMs: number,
    ): void => {
        const rangeRate = rangeRateRef.current;
        setObserverSnapshot({
            targetName: target?.name ?? null,
            azimuthDeg: hasFix ? lastLookRef.current.azimuthDeg : null,
            elevationDeg: hasFix ? lastLookRef.current.elevationDeg : null,
            rangeKm: hasFix ? lastLookRef.current.rangeKm : null,
            rangeRateKmS: hasFix && rangeRate != null
                && Math.abs(rangeRate) > CONFIG.POV_HUD.RANGE_RATE_DEADBAND_KM_S
                ? rangeRate
                : null,
            lookAzimuthDeg: look.azimuthRad * RADIANS_TO_DEGREES,
            lookElevationDeg: look.elevationRad * RADIANS_TO_DEGREES,
            pass: resolvePassReadout(passesRef.current, nowMs),
        });
    }, [passesRef]);

    /**
     * Sky objects have no range, range rate or pass window, so those readouts
     * publish as null rather than carrying stale satellite values.
     */
    const publishCelestialSnapshot = useCallback((
        look: { azimuthRad: number; elevationRad: number },
        fix: CelestialFix,
    ): void => {
        setObserverSnapshot({
            targetName: fix.label,
            azimuthDeg: fix.azimuthDeg,
            elevationDeg: fix.elevationDeg,
            rangeKm: null,
            rangeRateKmS: null,
            lookAzimuthDeg: look.azimuthRad * RADIANS_TO_DEGREES,
            lookElevationDeg: look.elevationRad * RADIANS_TO_DEGREES,
            pass: null,
        });
    }, []);

    const updateCelestialHost = useCallback((
        camera: THREE.PerspectiveCamera,
        nowMs: number,
        shouldPublish: boolean,
    ): boolean => {
        const fix = readCelestialFixRef.current?.(nowMs) ?? null;
        if (!fix) {
            return false;
        }

        satWorldScratch.current.copy(fix.worldPosition);
        writeIndicatorFrame(camera);

        if (shouldPublish) {
            publishCelestialSnapshot(readPovLookAzimuthElevation(povLookRef.current), fix);
            setIndicatorLabel({
                targetName: fix.label,
                separationDeg: indicatorFrameRef.current.separationDeg,
                elevationDeg: fix.elevationDeg,
                isBelowHorizon: fix.elevationDeg < 0,
            });
        }
        return true;
    }, [povLookRef, publishCelestialSnapshot, readCelestialFixRef, writeIndicatorFrame]);

    const updateObserverHost = useCallback((
        camera: THREE.PerspectiveCamera,
        nowMs: number,
        shouldPublish: boolean,
    ): void => {
        if (hasCelestialTargetRef.current && updateCelestialHost(camera, nowMs, shouldPublish)) {
            return;
        }
        const station = observerRef.current;
        const target = targetRef.current;
        const look = readPovLookAzimuthElevation(povLookRef.current);

        let hasFix = false;
        if (station && target && readTargetPositions(target.noradId)) {
            const angles = lookAnglesFromEarthPickLocal(station, satLocalScratch.current);
            if (angles) {
                lastLookRef.current.azimuthDeg = angles.azimuthDeg;
                lastLookRef.current.elevationDeg = angles.elevationDeg;
                lastLookRef.current.rangeKm = angles.rangeKm;
                sampleRangeRate(angles.rangeKm, nowMs);
                hasFix = true;
            }
            writeIndicatorFrame(camera);
        } else {
            indicatorWriterRef.current?.(null);
        }

        if (!shouldPublish) {
            return;
        }
        publishObserverSnapshot(look, hasFix ? target : null, hasFix, nowMs);
        setIndicatorLabel(hasFix && target
            ? {
                targetName: target.name,
                separationDeg: indicatorFrameRef.current.separationDeg,
                elevationDeg: lastLookRef.current.elevationDeg,
                isBelowHorizon: lastLookRef.current.elevationDeg < 0,
            }
            : null);
    }, [
        povLookRef,
        publishObserverSnapshot,
        readTargetPositions,
        sampleRangeRate,
        updateCelestialHost,
        writeIndicatorFrame,
    ]);

    const updatePovHud = useCallback((): void => {
        if (!isPovRef.current) {
            return;
        }
        const camera = cameraRef.current;
        if (!camera) {
            return;
        }
        const nowMs = sceneTimeMsRef.current;
        const wallNowMs = performance.now();
        const shouldPublish = wallNowMs - lastPublishMsRef.current >= CONFIG.POV_HUD.REFRESH_MS;
        if (shouldPublish) {
            lastPublishMsRef.current = wallNowMs;
        }

        if (!skyInteriorViewRef.current) {
            indicatorWriterRef.current?.(null);
            return;
        }
        updateObserverHost(camera, nowMs, shouldPublish);
    }, [
        cameraRef,
        sceneTimeMsRef,
        skyInteriorViewRef,
        updateObserverHost,
    ]);

    return {
        updatePovHud,
        observerSnapshot,
        indicatorLabel,
        indicatorWriterRef,
    };
};
