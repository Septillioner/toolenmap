import type { CSSProperties } from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    TOOL_HUD,
} from './toolbarStyles';

export const HUD_FOCUSABLE_CLASS = 'hud-focusable';
export const USE_LOCATION_LABEL = 'Use my location';
export const LOCATING_LABEL = 'Locating...';
export const LOCATION_UNAVAILABLE_LABEL = 'Location unavailable';
export const PASS_NOW_LABEL = 'now';
export const RANGE_DECIMAL_THRESHOLD_KM = 10;

export type LocationStatus = 'idle' | 'pending' | 'unavailable';

export const locationButtonLabel = (status: LocationStatus): string => {
    if (status === 'pending') {
        return LOCATING_LABEL;
    }
    if (status === 'unavailable') {
        return LOCATION_UNAVAILABLE_LABEL;
    }
    return USE_LOCATION_LABEL;
};

export const toolHudRowButtonStyle = (isSelected: boolean): CSSProperties => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: `${DROPUP.GAP_PX}px`,
    width: '100%',
    margin: 0,
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: `${TOOL_HUD.ROW_SIZE_PX}px`,
    fontFamily: 'inherit',
    color: isSelected ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
    textAlign: 'left',
    outline: 'none',
});

export const toolHudActionButtonStyle = (disabled: boolean): CSSProperties => ({
    width: '100%',
    height: `${TOOL_HUD.ACTION_BUTTON_HEIGHT_PX}px`,
    margin: 0,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    border: `1px solid ${HUD_COLORS.BORDER}`,
    background: HUD_COLORS.HEADER_FILL,
    color: disabled ? HUD_COLORS.TEXT_DIM : HUD_COLORS.TEXT,
    cursor: disabled ? 'wait' : 'pointer',
    fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
    fontFamily: 'inherit',
    outline: 'none',
    flexShrink: 0,
    whiteSpace: 'nowrap',
});

export const toolHudMetricsStyle: CSSProperties = {
    fontSize: `${TOOL_HUD.DISTANCE_SIZE_PX}px`,
    color: HUD_COLORS.ACCENT,
    fontVariantNumeric: 'tabular-nums',
    fontFamily: HUD_FONT.NUMERIC,
    whiteSpace: 'nowrap',
    flexShrink: 0,
};

export const formatRangeKm = (distanceKm: number): string => {
    if (distanceKm < RANGE_DECIMAL_THRESHOLD_KM) {
        return `${distanceKm.toFixed(1)} km`;
    }
    return `${Math.round(distanceKm)} km`;
};
