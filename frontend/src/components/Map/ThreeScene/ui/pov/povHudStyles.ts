import type { CSSProperties } from 'react';
import { CONFIG } from '../../../../../config';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_SAFE_AREA,
    HUD_STACK,
    hudOffsetBottomCss,
    hudOffsetRightCss,
    hudOffsetTopCss,
} from '../toolbarStyles';

const POV_HUD_PANEL_PADDING_Y_PX = 4;
const POV_HUD_PANEL_PADDING_X_PX = 8;
const POV_HUD_PANEL_RADIUS_PX = 8;
const POV_HUD_PANEL_BLUR_PX = 8;
const POV_HUD_PANEL_FILL = 'rgba(10, 12, 18, 0.45)';
const POV_HUD_ROW_GAP_PX = 2;
const POV_HUD_INLINE_GAP_PX = 6;
const POV_HUD_TICK_WIDTH_PX = 1;
const POV_HUD_LABEL_LETTER_SPACING_PX = 1;
const POV_HUD_TEXT_SHADOW = '0 1px 2px rgba(0, 0, 0, 0.8)';

export const POV_HUD_LAYER_STYLE: CSSProperties = {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    zIndex: HUD_STACK.POV_CROSSHAIR_Z_INDEX,
    fontFamily: HUD_FONT.FAMILY,
    color: HUD_COLORS.TEXT,
    textShadow: POV_HUD_TEXT_SHADOW,
    userSelect: 'none',
};

export const povHudPanelStyle = (): CSSProperties => ({
    padding: `${POV_HUD_PANEL_PADDING_Y_PX}px ${POV_HUD_PANEL_PADDING_X_PX}px`,
    borderRadius: `${POV_HUD_PANEL_RADIUS_PX}px`,
    background: POV_HUD_PANEL_FILL,
    backdropFilter: `blur(${POV_HUD_PANEL_BLUR_PX}px)`,
    boxSizing: 'border-box',
});

export const povHudNumericStyle = (
    sizePx: number = HUD_FONT.BODY_SIZE_PX,
): CSSProperties => ({
    fontFamily: HUD_FONT.NUMERIC,
    fontSize: `${sizePx}px`,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
});

export const povHudLabelStyle = (): CSSProperties => ({
    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
    letterSpacing: `${POV_HUD_LABEL_LETTER_SPACING_PX}px`,
    textTransform: 'uppercase',
    color: HUD_COLORS.TEXT_DIM,
});

export const povHudStackStyle = (align: CSSProperties['alignItems']): CSSProperties => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: align,
    gap: `${POV_HUD_ROW_GAP_PX}px`,
});

export const povHudRowStyle = (): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: `${POV_HUD_INLINE_GAP_PX}px`,
});

export const povHudTickStyle = (heightPx: number, isMajor: boolean): CSSProperties => ({
    width: `${POV_HUD_TICK_WIDTH_PX}px`,
    height: `${heightPx}px`,
    background: isMajor ? HUD_COLORS.TEXT : HUD_COLORS.TEXT_DIM,
});

export const povHudTopBandStyle = (maxWidthPx: number): CSSProperties => ({
    position: 'absolute',
    top: hudOffsetTopCss(CONFIG.POV_HUD.COMPASS_TOP_PX),
    left: '50%',
    transform: 'translateX(-50%)',
    width: `min(${maxWidthPx}px, calc(100vw - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT}))`,
    height: `${CONFIG.POV_HUD.COMPASS_HEIGHT_PX}px`,
    overflow: 'hidden',
});

export const povHudElevationScaleStyle = (): CSSProperties => ({
    position: 'absolute',
    top: '50%',
    right: hudOffsetRightCss(CONFIG.POV_HUD.ELEVATION_EDGE_INSET_PX),
    transform: 'translateY(-50%)',
    width: `${CONFIG.POV_HUD.ELEVATION_WIDTH_PX}px`,
    height: `${CONFIG.POV_HUD.ELEVATION_HEIGHT_PX}px`,
});

/** Telemetry column pinned to the right edge, vertically centered. */
export const povHudSidePanelStyle = (): CSSProperties => ({
    position: 'absolute',
    top: '50%',
    right: hudOffsetRightCss(CONFIG.POV_HUD.ELEVATION_EDGE_INSET_PX),
    transform: 'translateY(-50%)',
    minWidth: `${CONFIG.POV_HUD.ELEVATION_WIDTH_PX}px`,
});

export const povHudCenterBlockStyle = (offsetPx: number): CSSProperties => ({
    position: 'absolute',
    left: '50%',
    top: `calc(50% + ${offsetPx}px)`,
    transform: 'translateX(-50%)',
    textAlign: 'center',
});

export const povHudStatusRowStyle = (): CSSProperties => ({
    position: 'absolute',
    bottom: hudOffsetBottomCss(CONFIG.POV_HUD.STATUS_BOTTOM_PX),
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: `${POV_HUD_INLINE_GAP_PX}px`,
});

export const povHudStatusChipStyle = (isActive: boolean): CSSProperties => ({
    ...povHudLabelStyle(),
    fontFamily: HUD_FONT.NUMERIC,
    color: isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM,
    opacity: isActive ? 1 : HUD_FONT.MUTED_OPACITY,
});
