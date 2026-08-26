import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from '../../../../config';
import {
    PovHostKind,
    setPovLookFromAzimuthElevation,
    type PovLookAngles,
} from '../Controls';
import {
    compassAlphaOffsetDeg,
    deviceOrientationToAzimuthElevation,
    readScreenOrientationDeg,
    stabilizeGyroAzimuth,
    wrapToPi,
    type AzimuthElevationRad,
    type DeviceOrientationLike,
    type GyroAzimuthStabilizerState,
} from '../../../../utils/deviceOrientationLook';

const ENABLE_GYRO_TITLE = 'Enable gyro';
const GYRO_ON_TITLE = 'Gyro on';
const GYRO_NEEDS_HTTPS_TITLE = 'Gyro needs a secure context (HTTPS)';
const GYRO_UNSUPPORTED_TITLE = 'Gyro is not supported in this browser';
const GYRO_DENIED_TITLE = 'Gyro permission denied';

const ORIENTATION_ABSOLUTE_EVENT = 'deviceorientationabsolute';
const ORIENTATION_EVENT = 'deviceorientation';

const DEG_TO_RAD = (2 * Math.PI) / CONFIG.GYRO.FULL_TURN_DEG;

type DeviceOrientationPermissionState = 'granted' | 'denied' | 'default';

type DeviceOrientationEventStatic = {
    requestPermission?: () => Promise<DeviceOrientationPermissionState>;
};

const hasDeviceOrientationApi = (): boolean =>
    typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;

const isSecureGyroContext = (): boolean =>
    typeof window !== 'undefined' && window.isSecureContext;

const orientationEventName = (): typeof ORIENTATION_ABSOLUTE_EVENT | typeof ORIENTATION_EVENT => {
    if (typeof window === 'undefined') {
        return ORIENTATION_EVENT;
    }
    return `on${ORIENTATION_ABSOLUTE_EVENT}` in window
        ? ORIENTATION_ABSOLUTE_EVENT
        : ORIENTATION_EVENT;
};

const gyroButtonTitle = (args: {
    isSupported: boolean;
    isSecure: boolean;
    permissionDenied: boolean;
    isEnabled: boolean;
}): string => {
    if (!args.isSupported) {
        return GYRO_UNSUPPORTED_TITLE;
    }
    if (!args.isSecure) {
        return GYRO_NEEDS_HTTPS_TITLE;
    }
    if (args.permissionDenied) {
        return GYRO_DENIED_TITLE;
    }
    return args.isEnabled ? GYRO_ON_TITLE : ENABLE_GYRO_TITLE;
};

type GyroLookSample = AzimuthElevationRad & GyroAzimuthStabilizerState;

type CompassCalibration = {
    offsetDeg: number;
    sampleCount: number;
    sumSin: number;
    sumCos: number;
};

const EMPTY_COMPASS_CALIBRATION: CompassCalibration = {
    offsetDeg: 0,
    sampleCount: 0,
    sumSin: 0,
    sumCos: 0,
};

const resolveAlphaOffsetDeg = (
    orientation: DeviceOrientationLike,
    calibration: CompassCalibration,
): { alphaOffsetDeg: number; calibration: CompassCalibration } => {
    const sampleOffsetDeg = compassAlphaOffsetDeg(orientation);
    if (sampleOffsetDeg === null) {
        return { alphaOffsetDeg: calibration.offsetDeg, calibration };
    }
    if (calibration.sampleCount >= CONFIG.GYRO.COMPASS_CALIBRATION_SAMPLES) {
        return { alphaOffsetDeg: calibration.offsetDeg, calibration };
    }

    const offsetRad = sampleOffsetDeg * DEG_TO_RAD;
    const sampleCount = calibration.sampleCount + 1;
    const sumSin = calibration.sumSin + Math.sin(offsetRad);
    const sumCos = calibration.sumCos + Math.cos(offsetRad);
    const next: CompassCalibration = {
        offsetDeg: sampleOffsetDeg,
        sampleCount,
        sumSin,
        sumCos,
    };
    if (sampleCount >= CONFIG.GYRO.COMPASS_CALIBRATION_SAMPLES) {
        next.offsetDeg = Math.atan2(sumSin, sumCos) / DEG_TO_RAD;
    }
    return { alphaOffsetDeg: next.offsetDeg, calibration: next };
};

const clearSmoothedLook = (
    smoothedLookRef: React.MutableRefObject<AzimuthElevationRad | null>,
    lastSmoothMsRef: React.MutableRefObject<number | null>,
) => {
    smoothedLookRef.current = null;
    lastSmoothMsRef.current = null;
};

export const usePovGyro = (
    lookRef: React.MutableRefObject<PovLookAngles>,
    isSkyInteriorView: boolean,
    povLookLockedRef: React.MutableRefObject<boolean>,
    isLookDraggingRef: React.MutableRefObject<boolean>,
) => {
    const [isGyroEnabled, setIsGyroEnabled] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const sampleRef = useRef<GyroLookSample | null>(null);
    const smoothedLookRef = useRef<AzimuthElevationRad | null>(null);
    const lastSmoothMsRef = useRef<number | null>(null);
    const isSkyInteriorViewRef = useRef(isSkyInteriorView);
    isSkyInteriorViewRef.current = isSkyInteriorView;
    const isGyroEnabledRef = useRef(isGyroEnabled);
    isGyroEnabledRef.current = isGyroEnabled;

    const isSupported = hasDeviceOrientationApi();
    const isSecure = isSecureGyroContext();
    const canEnableGyro = isSupported && isSecure;

    const applyGyroLook = useCallback(() => {
        if (!isGyroEnabledRef.current) {
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }
        if (!isSkyInteriorViewRef.current) {
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }
        if (lookRef.current.kind !== PovHostKind.Observer) {
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }
        if (povLookLockedRef.current) {
            return;
        }
        if (isLookDraggingRef.current) {
            return;
        }
        const sample = sampleRef.current;
        if (!sample) {
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }

        const nowMs = performance.now();
        const previous = smoothedLookRef.current;
        const lastMs = lastSmoothMsRef.current;
        let azimuthRad: number;
        let elevationRad: number;
        if (previous === null || lastMs === null) {
            azimuthRad = sample.azimuthRad;
            elevationRad = sample.elevationRad;
        } else {
            const dtMs = Math.max(0, nowMs - lastMs);
            const blend = 1 - Math.exp(-dtMs / CONFIG.GYRO.SMOOTHING_TIME_CONSTANT_MS);
            azimuthRad = wrapToPi(
                previous.azimuthRad + wrapToPi(sample.azimuthRad - previous.azimuthRad) * blend,
            );
            elevationRad = previous.elevationRad
                + (sample.elevationRad - previous.elevationRad) * blend;
        }
        smoothedLookRef.current = { azimuthRad, elevationRad };
        lastSmoothMsRef.current = nowMs;

        setPovLookFromAzimuthElevation(
            lookRef.current,
            azimuthRad,
            elevationRad,
        );
    }, [isLookDraggingRef, lookRef, povLookLockedRef]);

    useEffect(() => {
        if (!isGyroEnabled || !isSkyInteriorView || !isSupported) {
            sampleRef.current = null;
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }

        let lastOrientation: DeviceOrientationLike | null = null;
        let calibration: CompassCalibration = { ...EMPTY_COMPASS_CALIBRATION };

        const applySample = (orientation: DeviceOrientationLike) => {
            const previous = sampleRef.current;
            const resolved = resolveAlphaOffsetDeg(orientation, calibration);
            calibration = resolved.calibration;
            const rawSample = deviceOrientationToAzimuthElevation(
                orientation,
                readScreenOrientationDeg(),
                previous?.azimuthRad,
                resolved.alphaOffsetDeg,
            );
            if (!rawSample) {
                return;
            }
            const stabilized = stabilizeGyroAzimuth(
                rawSample.azimuthRad,
                rawSample.elevationRad,
                previous,
            );
            sampleRef.current = {
                azimuthRad: stabilized.azimuthRad,
                elevationRad: rawSample.elevationRad,
                rawAzimuthRad: stabilized.rawAzimuthRad,
                azimuthOffsetRad: stabilized.azimuthOffsetRad,
            };
        };

        const onOrientation = (event: Event) => {
            const orientation = event as DeviceOrientationEvent & DeviceOrientationLike;
            lastOrientation = orientation;
            applySample(orientation);
        };

        const onScreenOrientation = () => {
            if (lastOrientation) {
                applySample(lastOrientation);
            }
        };

        const eventName = orientationEventName();
        window.addEventListener(eventName, onOrientation);
        const screenOrientation = window.screen?.orientation;
        screenOrientation?.addEventListener('change', onScreenOrientation);

        return () => {
            window.removeEventListener(eventName, onOrientation);
            screenOrientation?.removeEventListener('change', onScreenOrientation);
            sampleRef.current = null;
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
        };
    }, [isGyroEnabled, isSkyInteriorView, isSupported]);

    const toggleGyro = useCallback(async () => {
        if (isGyroEnabled) {
            setIsGyroEnabled(false);
            setPermissionDenied(false);
            sampleRef.current = null;
            clearSmoothedLook(smoothedLookRef, lastSmoothMsRef);
            return;
        }
        if (!canEnableGyro) {
            return;
        }

        const eventStatic = DeviceOrientationEvent as unknown as DeviceOrientationEventStatic;
        if (typeof eventStatic.requestPermission === 'function') {
            try {
                const permission = await eventStatic.requestPermission();
                if (permission !== 'granted') {
                    setPermissionDenied(true);
                    return;
                }
            } catch {
                setPermissionDenied(true);
                return;
            }
        }

        setPermissionDenied(false);
        setIsGyroEnabled(true);
    }, [canEnableGyro, isGyroEnabled]);

    return {
        isGyroEnabled,
        canEnableGyro,
        gyroButtonTitle: gyroButtonTitle({
            isSupported,
            isSecure,
            permissionDenied,
            isEnabled: isGyroEnabled,
        }),
        toggleGyro,
        applyGyroLook,
    };
};
