import { CONFIG } from '../config';
import { RADIANS_TO_DEGREES } from './orbit';

const HALF = 0.5;
const MIN_VIEWPORT_PX = 1;

/**
 * Direction to the target expressed in the camera basis (unit length):
 * `right`/`up` are the screen axes, `forward` is the reticle axis.
 */
export interface CameraBasisDirection {
    right: number;
    up: number;
    forward: number;
}

export interface PovIndicatorViewport {
    widthPx: number;
    heightPx: number;
    insetPx: number;
    tanHalfFovY: number;
    aspect: number;
}

export interface PovIndicatorFrame {
    xPx: number;
    yPx: number;
    arrowRad: number;
    opacity: number;
    separationDeg: number;
    isOffscreen: boolean;
}

const clamp = (value: number, min: number, max: number): number =>
    Math.min(Math.max(value, min), max);

/**
 * Distance from the center to the safe-area rectangle along `(dirX, dirY)`
 * in screen pixels, where the direction is already normalized.
 */
const edgeDistancePx = (
    dirX: number,
    dirY: number,
    halfWidthPx: number,
    halfHeightPx: number,
): number => {
    const eps = CONFIG.POV_HUD.INDICATOR_DIRECTION_EPS;
    const horizontal = Math.abs(dirX) > eps ? halfWidthPx / Math.abs(dirX) : Number.POSITIVE_INFINITY;
    const vertical = Math.abs(dirY) > eps ? halfHeightPx / Math.abs(dirY) : Number.POSITIVE_INFINITY;
    return Math.min(horizontal, vertical);
};

/**
 * Places the off-screen target marker. In front of the camera and inside the
 * safe rectangle the marker sits on the projected point and fades out as it
 * converges on the reticle, so it merges into the center instead of popping.
 * Behind the camera the screen direction is mirrored so the arrow still points
 * the shortest way round to the target.
 */
export const resolvePovIndicatorFrame = (
    direction: CameraBasisDirection,
    viewport: PovIndicatorViewport,
    frame: PovIndicatorFrame,
): PovIndicatorFrame => {
    const widthPx = Math.max(viewport.widthPx, MIN_VIEWPORT_PX);
    const heightPx = Math.max(viewport.heightPx, MIN_VIEWPORT_PX);
    const centerXPx = widthPx * HALF;
    const centerYPx = heightPx * HALF;
    const halfWidthPx = Math.max(centerXPx - viewport.insetPx, MIN_VIEWPORT_PX);
    const halfHeightPx = Math.max(centerYPx - viewport.insetPx, MIN_VIEWPORT_PX);

    const separationDeg = Math.acos(clamp(direction.forward, -1, 1)) * RADIANS_TO_DEGREES;
    frame.separationDeg = separationDeg;

    let offsetXPx = 0;
    let offsetYPx = 0;
    let isOffscreen = true;

    if (direction.forward > 0) {
        const ndcX = direction.right / (direction.forward * viewport.tanHalfFovY * viewport.aspect);
        const ndcY = direction.up / (direction.forward * viewport.tanHalfFovY);
        const projectedXPx = ndcX * centerXPx;
        const projectedYPx = -ndcY * centerYPx;
        if (Math.abs(projectedXPx) <= halfWidthPx && Math.abs(projectedYPx) <= halfHeightPx) {
            offsetXPx = projectedXPx;
            offsetYPx = projectedYPx;
            isOffscreen = false;
        }
    }

    if (isOffscreen) {
        const mirror = direction.forward > 0 ? 1 : -1;
        const screenX = direction.right * mirror;
        const screenY = -direction.up * mirror;
        const length = Math.hypot(screenX, screenY);
        const dirX = length > CONFIG.POV_HUD.INDICATOR_DIRECTION_EPS ? screenX / length : 0;
        const dirY = length > CONFIG.POV_HUD.INDICATOR_DIRECTION_EPS ? screenY / length : 1;
        const distancePx = edgeDistancePx(dirX, dirY, halfWidthPx, halfHeightPx);
        offsetXPx = dirX * distancePx;
        offsetYPx = dirY * distancePx;
    }

    frame.isOffscreen = isOffscreen;
    frame.xPx = centerXPx + offsetXPx;
    frame.yPx = centerYPx + offsetYPx;
    frame.arrowRad = Math.atan2(offsetYPx, offsetXPx);
    frame.opacity = isOffscreen
        ? CONFIG.POV_HUD.INDICATOR_MAX_OPACITY
        : clamp(
            separationDeg / CONFIG.POV_HUD.INDICATOR_MERGE_DEG,
            CONFIG.POV_HUD.INDICATOR_MIN_OPACITY,
            CONFIG.POV_HUD.INDICATOR_MAX_OPACITY,
        );
    return frame;
};

export const createPovIndicatorFrame = (): PovIndicatorFrame => ({
    xPx: 0,
    yPx: 0,
    arrowRad: 0,
    opacity: 0,
    separationDeg: 0,
    isOffscreen: false,
});
