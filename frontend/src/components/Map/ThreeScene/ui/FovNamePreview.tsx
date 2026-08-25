import type { CSSProperties } from 'react';
import { CONFIG } from '../../../../config';
import {
    fovNameCircleCenterCssPercent,
    fovNameCircleDiameterCss,
} from '../fovNameCircle';
import { HUD_STACK } from './toolbarStyles';

const WRAPPER_STYLE: CSSProperties = {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    containerType: 'size',
    zIndex: HUD_STACK.FOV_NAME_CIRCLE_Z_INDEX,
};

const circleCenter = fovNameCircleCenterCssPercent();
const circleDiameterCss = fovNameCircleDiameterCss();
const CIRCLE_STYLE: CSSProperties = {
    position: 'absolute',
    left: circleCenter.left,
    top: circleCenter.top,
    width: circleDiameterCss,
    height: circleDiameterCss,
    transform: 'translate(-50%, -50%)',
    boxSizing: 'border-box',
    borderRadius: '50%',
    border: `${CONFIG.SATELLITE.FOV_NAME_CIRCLE_STROKE_WIDTH_PX}px solid ${CONFIG.SATELLITE.FOV_NAME_CIRCLE_STROKE_COLOR}`,
    opacity: CONFIG.SATELLITE.FOV_NAME_CIRCLE_STROKE_OPACITY,
    pointerEvents: 'none',
};

const FovNamePreview = () => (
    <div aria-hidden="true" style={WRAPPER_STYLE}>
        <div style={CIRCLE_STYLE} />
    </div>
);

export default FovNamePreview;
