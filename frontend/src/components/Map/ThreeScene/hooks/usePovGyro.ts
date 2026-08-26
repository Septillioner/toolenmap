import { useCallback, useEffect, useRef, useState } from 'react';
import {
    PovHostKind,
    setPovLookFromAzimuthElevation,
    type PovLookAngles,
} from '../Controls';
import {
    deviceOrientationToAzimuthElevation,
    readScreenOrientationDeg,
    type AzimuthElevationRad,
    type DeviceOrientationLike,
} from '../../../../utils/deviceOrientationLook';

const ENABLE_GYRO_TITLE = 'Enable gyro';
const GYRO_ON_TITLE = 'Gyro on';
const GYRO_NEEDS_HTTPS_TITLE = 'Gyro needs a secure context (HTTPS)';
const GYRO_UNSUPPORTED_TITLE = 'Gyro is not supported in this browser';
const GYRO_DENIED_TITLE = 'Gyro permission denied';

const ORIENTATION_ABSOLUTE_EVENT = 'deviceorientationabsolute';
const ORIENTATION_EVENT = 'deviceorientation';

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

export const usePovGyro = (
    lookRef: React.MutableRefObject<PovLookAngles>,
    isSkyInteriorView: boolean,
    povLookLockedRef: React.MutableRefObject<boolean>,
    isLookDraggingRef: React.MutableRefObject<boolean>,
) => {
    const [isGyroEnabled, setIsGyroEnabled] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const sampleRef = useRef<AzimuthElevationRad | null>(null);
    const isSkyInteriorViewRef = useRef(isSkyInteriorView);
    isSkyInteriorViewRef.current = isSkyInteriorView;
    const isGyroEnabledRef = useRef(isGyroEnabled);
    isGyroEnabledRef.current = isGyroEnabled;

    const isSupported = hasDeviceOrientationApi();
    const isSecure = isSecureGyroContext();
    const canEnableGyro = isSupported && isSecure;

    const applyGyroLook = useCallback(() => {
        if (!isGyroEnabledRef.current) {
            return;
        }
        if (!isSkyInteriorViewRef.current) {
            return;
        }
        if (povLookLockedRef.current) {
            return;
        }
        if (isLookDraggingRef.current) {
            return;
        }
        if (lookRef.current.kind !== PovHostKind.Observer) {
            return;
        }
        const sample = sampleRef.current;
        if (!sample) {
            return;
        }
        setPovLookFromAzimuthElevation(
            lookRef.current,
            sample.azimuthRad,
            sample.elevationRad,
        );
    }, [isLookDraggingRef, lookRef, povLookLockedRef]);

    useEffect(() => {
        if (!isGyroEnabled || !isSkyInteriorView || !isSupported) {
            sampleRef.current = null;
            return;
        }

        let lastOrientation: DeviceOrientationLike | null = null;

        const applySample = (orientation: DeviceOrientationLike) => {
            const sample = deviceOrientationToAzimuthElevation(
                orientation,
                readScreenOrientationDeg(),
                sampleRef.current?.azimuthRad,
            );
            if (sample) {
                sampleRef.current = sample;
            }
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
        };
    }, [isGyroEnabled, isSkyInteriorView, isSupported]);

    const toggleGyro = useCallback(async () => {
        if (isGyroEnabled) {
            setIsGyroEnabled(false);
            setPermissionDenied(false);
            sampleRef.current = null;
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
