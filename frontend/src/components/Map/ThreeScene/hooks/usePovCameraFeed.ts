import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const ENABLE_CAMERA_TITLE = 'Enable camera';
const CAMERA_ON_TITLE = 'Camera on';
const CAMERA_NEEDS_HTTPS_TITLE = 'Camera needs a secure context (HTTPS)';
const CAMERA_UNSUPPORTED_TITLE = 'Camera is not supported in this browser';
const CAMERA_DENIED_TITLE = 'Camera permission denied';

const VIDEO_CONSTRAINTS: MediaStreamConstraints = {
    video: { facingMode: { ideal: 'environment' } },
    audio: false,
};

const hasGetUserMedia = (): boolean =>
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

const isSecureCameraContext = (): boolean =>
    typeof window !== 'undefined' && window.isSecureContext;

const cameraButtonTitle = (args: {
    isSupported: boolean;
    isSecure: boolean;
    permissionDenied: boolean;
    isEnabled: boolean;
}): string => {
    if (!args.isSupported) {
        return CAMERA_UNSUPPORTED_TITLE;
    }
    if (!args.isSecure) {
        return CAMERA_NEEDS_HTTPS_TITLE;
    }
    if (args.permissionDenied) {
        return CAMERA_DENIED_TITLE;
    }
    return args.isEnabled ? CAMERA_ON_TITLE : ENABLE_CAMERA_TITLE;
};

const stopMediaStream = (stream: MediaStream | null): void => {
    if (!stream) {
        return;
    }
    for (const track of stream.getTracks()) {
        track.stop();
    }
};

export const usePovCameraFeed = (isSkyInteriorView: boolean) => {
    const [isCameraEnabled, setIsCameraEnabled] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const startPromiseRef = useRef<Promise<boolean> | null>(null);
    const isCameraEnabledRef = useRef(isCameraEnabled);
    isCameraEnabledRef.current = isCameraEnabled;
    const isSkyInteriorViewRef = useRef(isSkyInteriorView);
    isSkyInteriorViewRef.current = isSkyInteriorView;

    const isSupported = hasGetUserMedia();
    const isSecure = isSecureCameraContext();
    const canEnableCamera = isSupported && isSecure;
    const isCameraFeedActive = isCameraEnabled && isSkyInteriorView && stream !== null;

    const detachStream = useCallback(() => {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        setStream(null);
        const video = videoRef.current;
        if (video) {
            video.srcObject = null;
        }
    }, []);

    const startStream = useCallback(async (): Promise<boolean> => {
        if (streamRef.current) {
            return true;
        }
        if (startPromiseRef.current) {
            return startPromiseRef.current;
        }
        if (!canEnableCamera) {
            return false;
        }
        const pending = (async (): Promise<boolean> => {
            try {
                const media = await navigator.mediaDevices.getUserMedia(VIDEO_CONSTRAINTS);
                if (!isCameraEnabledRef.current || !isSkyInteriorViewRef.current) {
                    stopMediaStream(media);
                    return false;
                }
                streamRef.current = media;
                setStream(media);
                setPermissionDenied(false);
                return true;
            } catch {
                stopMediaStream(streamRef.current);
                streamRef.current = null;
                setStream(null);
                setPermissionDenied(true);
                return false;
            } finally {
                startPromiseRef.current = null;
            }
        })();
        startPromiseRef.current = pending;
        return pending;
    }, [canEnableCamera]);

    useEffect(() => {
        if (!isCameraEnabled || !isSkyInteriorView) {
            detachStream();
            return;
        }
        void startStream();
    }, [detachStream, isCameraEnabled, isSkyInteriorView, startStream]);

    useLayoutEffect(() => {
        const video = videoRef.current;
        if (!video) {
            return;
        }
        video.srcObject = stream;
        if (stream) {
            void video.play();
        }
        return () => {
            video.srcObject = null;
        };
    }, [stream]);

    useEffect(() => () => {
        isCameraEnabledRef.current = false;
        detachStream();
    }, [detachStream]);

    const toggleCamera = useCallback(async () => {
        if (isCameraEnabled) {
            isCameraEnabledRef.current = false;
            setIsCameraEnabled(false);
            setPermissionDenied(false);
            detachStream();
            return;
        }
        if (!canEnableCamera) {
            return;
        }
        isCameraEnabledRef.current = true;
        setIsCameraEnabled(true);
        const started = await startStream();
        if (!started) {
            isCameraEnabledRef.current = false;
            setIsCameraEnabled(false);
        }
    }, [canEnableCamera, detachStream, isCameraEnabled, startStream]);

    return {
        videoRef,
        isCameraEnabled,
        isCameraFeedActive,
        canEnableCamera,
        cameraButtonTitle: cameraButtonTitle({
            isSupported,
            isSecure,
            permissionDenied,
            isEnabled: isCameraEnabled,
        }),
        toggleCamera,
    };
};
