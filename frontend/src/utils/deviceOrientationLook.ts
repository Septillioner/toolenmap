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
 * Azimuth is atan2(east, north): 0 = north, positive toward east (POV yaw).
 * Elevation is the −Z angle above the horizon (POV pitch), later clamped to
 * observer limits. W3C alpha increases toward the east; that is clockwise
 * from north, so it is the opposite of a right-handed ENU Rz — azimuth uses
 * atan2(−east, north) from that matrix.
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
): AzimuthElevationRad | null => {
    const { FULL_TURN_DEG, LOOK_DEGENERATE_EPS } = CONFIG.GYRO;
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

    return {
        azimuthRad: Math.atan2(-deviceBackEast, deviceBackNorth),
        elevationRad: Math.atan2(deviceBackUp, horizontal),
    };
};
