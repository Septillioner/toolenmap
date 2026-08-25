import { CONFIG } from '../../../config';

const NDC_TO_CSS_HALF = 0.5;
const DIAMETER_FACTOR = 2;

export const fovNameCircleRadiusPx = (canvasWidthPx: number, canvasHeightPx: number): number =>
    Math.min(canvasWidthPx, canvasHeightPx) * CONFIG.SATELLITE.FOV_NAME_RADIUS_VIEWPORT_FRACTION;

export const fovNameCircleCenterPx = (
    canvasWidthPx: number,
    canvasHeightPx: number,
): { x: number; y: number } => ({
    x: (CONFIG.SATELLITE.FOV_NAME_CENTER_NDC_X * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * canvasWidthPx,
    y: (-CONFIG.SATELLITE.FOV_NAME_CENTER_NDC_Y * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * canvasHeightPx,
});

export const fovNameCircleCenterCssPercent = (): { left: string; top: string } => ({
    left: `${(CONFIG.SATELLITE.FOV_NAME_CENTER_NDC_X * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * 100}%`,
    top: `${(-CONFIG.SATELLITE.FOV_NAME_CENTER_NDC_Y * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * 100}%`,
});

export const fovNameCircleDiameterCss = (): string => {
    const diameterFraction = CONFIG.SATELLITE.FOV_NAME_RADIUS_VIEWPORT_FRACTION * DIAMETER_FACTOR;
    return `calc(${diameterFraction} * min(100cqi, 100cqb))`;
};

export const ndcToCanvasPx = (
    ndcX: number,
    ndcY: number,
    canvasWidthPx: number,
    canvasHeightPx: number,
    target: { x: number; y: number },
): { x: number; y: number } => {
    target.x = (ndcX * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * canvasWidthPx;
    target.y = (-ndcY * NDC_TO_CSS_HALF + NDC_TO_CSS_HALF) * canvasHeightPx;
    return target;
};

export const isCanvasPointInsideFovCircle = (
    canvasX: number,
    canvasY: number,
    centerX: number,
    centerY: number,
    radiusPx: number,
): boolean => {
    const deltaX = canvasX - centerX;
    const deltaY = canvasY - centerY;
    return (deltaX * deltaX) + (deltaY * deltaY) <= radiusPx * radiusPx;
};
