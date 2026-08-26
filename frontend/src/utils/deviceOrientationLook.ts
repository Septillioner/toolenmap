import { CONFIG } from '../config';

const DEG_TO_RAD = Math.PI / 180;

export type DeviceOrientationLike = {
    alpha: number | null;
    beta: number | null;
    gamma: number | null;
    webkitCompassHeading?: number;
};

const wrapDegrees = (degrees: number): number => {
    const fullTurn = CONFIG.GYRO.FULL_TURN_DEG;
    return ((degrees % fullTurn) + fullTurn) % fullTurn;
};

const wrapScreenAngleDeg = (degrees: number): number => wrapDegrees(degrees);

/**
 * CSS / window orientation in degrees (0, 90, 180, 270).
 * `window.orientation` uses −90 for landscape-secondary; that becomes 270.
 */
export const readScreenOrientationDeg = (): number => {
    const screenOrientation = window.screen?.orientation;
    if (screenOrientation && typeof screenOrientation.angle === 'number') {
        return wrapScreenAngleDeg(screenOrientation.angle);
    }
    const legacy = (window as Window & { orientation?: number }).orientation;
    if (typeof legacy === 'number') {
        return wrapScreenAngleDeg(legacy);
    }
    return 0;
};

export type AzimuthElevationRad = {
    azimuthRad: number;
    elevationRad: number;
};

/**
 * DeviceOrientation → observer az/el (same frame as Controls.ts POV look).
 *
 * W3C Tait–Bryan Z / X′ / Y′′ (alpha, beta, gamma). Earth: X east, Y north,
 * Z up. Device: X right, Y top of the hardware, Z toward the user.
 * Look is device −Z (out the back — phone as a sky window).
 *
 * Azimuth is atan2(east, north): 0 = north, positive toward east — same as
 * POV yaw, sky grid, and Lock POV. The W3C matrix already yields an ENU
 * look vector; do not negate east. Elevation is the −Z angle above the
 * horizon (POV pitch), later clamped to observer pitch limits (nadir to
 * near-zenith). Near zenith/nadir, `atan2(east, north)` is unstable — keep
 * `previousAzimuthRad` while `horizontal < AZIMUTH_HOLD_EPS`.
 *
 * Compass: `webkitCompassHeading` (iOS, 0 = north clockwise) replaces alpha
 * as `360 − heading`. Otherwise `alpha` minus `screen.orientation.angle` so
 * a landscape CSS frame does not yaw the heading 90°. Beta/gamma both enter
 * the matrix, so portrait and landscape tilt map to elevation without a
 * separate screen-axis swap.
 */
export const deviceOrientationToAzimuthElevation = (
    event: DeviceOrientationLike,
    screenAngleDeg: number,
    previousAzimuthRad?: number,
): AzimuthElevationRad | null => {
    const { FULL_TURN_DEG, LOOK_DEGENERATE_EPS, AZIMUTH_HOLD_EPS } = CONFIG.GYRO;
    const betaDeg = event.beta;
    const gammaDeg = event.gamma;
    if (
        betaDeg == null
        || gammaDeg == null
        || !Number.isFinite(betaDeg)
        || !Number.isFinite(gammaDeg)
    ) {
        return null;
    }

    const compassHeadingDeg = event.webkitCompassHeading;
    let alphaDeg: number;
    if (typeof compassHeadingDeg === 'number' && Number.isFinite(compassHeadingDeg)) {
        alphaDeg = FULL_TURN_DEG - compassHeadingDeg;
    } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        alphaDeg = event.alpha - screenAngleDeg;
    } else {
        return null;
    }

    const alpha = wrapDegrees(alphaDeg) * DEG_TO_RAD;
    const beta = betaDeg * DEG_TO_RAD;
    const gamma = gammaDeg * DEG_TO_RAD;

    const cosAlpha = Math.cos(alpha);
    const sinAlpha = Math.sin(alpha);
    const cosBeta = Math.cos(beta);
    const sinBeta = Math.sin(beta);
    const cosGamma = Math.cos(gamma);
    const sinGamma = Math.sin(gamma);

    // R = Rz(alpha) Rx(beta) Ry(gamma) in right-handed ENU; look = −Z.
    const deviceBackEast = -(cosAlpha * sinGamma + sinAlpha * sinBeta * cosGamma);
    const deviceBackNorth = -(sinAlpha * sinGamma - cosAlpha * sinBeta * cosGamma);
    const deviceBackUp = -(cosBeta * cosGamma);

    const horizontal = Math.hypot(deviceBackEast, deviceBackNorth);
    if (horizontal < LOOK_DEGENERATE_EPS && Math.abs(deviceBackUp) < LOOK_DEGENERATE_EPS) {
        return null;
    }

    const canHoldAzimuth = typeof previousAzimuthRad === 'number'
        && Number.isFinite(previousAzimuthRad);
    const azimuthRad = horizontal < AZIMUTH_HOLD_EPS && canHoldAzimuth
        ? previousAzimuthRad
        : Math.atan2(deviceBackEast, deviceBackNorth);

    return {
        azimuthRad,
        elevationRad: Math.atan2(deviceBackUp, horizontal),
    };
};
