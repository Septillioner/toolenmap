import type { CSSProperties } from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    TOOL_HUD,
} from './toolbarStyles';

export const HUD_FOCUSABLE_CLASS = 'hud-focusable';
export const USE_LOCATION_LABEL = 'Set as My Location';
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

const toolHudRowResetStyle = (isSelected: boolean): CSSProperties => ({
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

export const toolHudRowButtonStyle = (isSelected: boolean): CSSProperties => ({
    ...toolHudRowResetStyle(isSelected),
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: `${DROPUP.GAP_PX}px`,
});

export const toolHudStackedRowStyle = (isSelected: boolean): CSSProperties => ({
    ...toolHudRowResetStyle(isSelected),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: `${DROPUP.GAP_PX}px`,
    boxSizing: 'border-box',
    flexShrink: 0,
    padding: `${TOOL_HUD.TABLE_ROW_PADDING_Y_COMPACT_PX}px 0`,
    minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
    lineHeight: TOOL_HUD.TABLE_ROW_LINE_HEIGHT,
    touchAction: 'manipulation',
});

export const toolHudTableRowStyle = (isSelected: boolean, isCompact = false): CSSProperties => ({
    ...toolHudRowResetStyle(isSelected),
    display: 'grid',
    gridTemplateColumns: TOOL_HUD.TABLE_GRID_COLUMNS,
    columnGap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
    alignItems: 'center',
    boxSizing: 'border-box',
    flexShrink: 0,
    padding: `${isCompact ? TOOL_HUD.TABLE_ROW_PADDING_Y_COMPACT_PX : TOOL_HUD.TABLE_ROW_PADDING_Y_PX}px 0`,
    minHeight: `${isCompact ? TOOL_HUD.TABLE_ROW_MIN_HEIGHT_COMPACT_PX : TOOL_HUD.TABLE_ROW_MIN_HEIGHT_PX}px`,
    lineHeight: TOOL_HUD.TABLE_ROW_LINE_HEIGHT,
    touchAction: 'manipulation',
});

export const toolHudTableHeaderStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: TOOL_HUD.TABLE_GRID_COLUMNS,
    columnGap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
    alignItems: 'baseline',
    flexShrink: 0,
    fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_MUTED,
    fontVariantNumeric: 'tabular-nums',
    fontFamily: HUD_FONT.NUMERIC,
};

export const toolHudTableNameStyle: CSSProperties = {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
};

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
    touchAction: 'manipulation',
});

export const toolHudTableNumberStyle: CSSProperties = {
    fontSize: `${TOOL_HUD.DISTANCE_SIZE_PX}px`,
    color: HUD_COLORS.ACCENT,
    fontVariantNumeric: 'tabular-nums',
    fontFamily: HUD_FONT.NUMERIC,
    whiteSpace: 'nowrap',
    textAlign: 'right',
};

export const formatRangeKmCompact = (distanceKm: number): string => {
    if (distanceKm < RANGE_DECIMAL_THRESHOLD_KM) {
        return distanceKm.toFixed(1);
    }
    return `${Math.round(distanceKm)}`;
};

const DEGREE_SYMBOL = '\u00b0';

export const formatLookDegrees = (degrees: number, fractionDigits: number): string =>
    `${degrees.toFixed(fractionDigits)}${DEGREE_SYMBOL}`;
