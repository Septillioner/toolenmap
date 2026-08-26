import type { CSSProperties } from 'react';
import { CONFIG } from '../../../../config';

export const HUD_SAFE_AREA = {
    TOP: 'env(safe-area-inset-top, 0px)',
    RIGHT: 'env(safe-area-inset-right, 0px)',
    BOTTOM: 'env(safe-area-inset-bottom, 0px)',
    LEFT: 'env(safe-area-inset-left, 0px)',
} as const;

/** Viewport width below this uses compact (phone) HUD layout. */
export const HUD_BREAKPOINT_PX = 720;

export const HUD_TOOLBAR_HEIGHT_VAR = '--hud-toolbar-block-size';
export const HUD_CLOCK_INLINE_SIZE_VAR = '--hud-clock-inline-size';
export const HUD_CLOCK_BLOCK_SIZE_VAR = '--hud-clock-block-size';
export const HUD_CLOCK_STACK_BOTTOM_VAR = '--hud-clock-stack-bottom';

export const HUD_DESKTOP = {
    BUTTON_SIZE_PX: 32,
} as const;

export const HUD_MOBILE = {
    MIN_HIT_TARGET_PX: 44,
    MAX_PANEL_HEIGHT_VH: 45,
    SEARCH_MAX_HEIGHT_VH: 40,
    CLOSE_HIT_PADDING_PX: 15,
} as const;

export const TOOLBAR = {
    BUTTON_SIZE: HUD_DESKTOP.BUTTON_SIZE_PX,
    ICON_SIZE: 18,
    GAP: 4,
    BORDER_RADIUS: 8,
    STRIP_PADDING: 4,
    STRIP_RADIUS: 12,
    BOTTOM_OFFSET: 24,
    LEFT_OFFSET: 24,
    Z_INDEX: 1001,
    STRIP_BLUR_PX: 16,
    // Until Clock publishes --hud-clock-inline-size on the scene root.
    CLOCK_CLEARANCE_FALLBACK_PX: 320,
} as const;

const DROPUP_OFFSET_PX = 8;

export const DROPUP = {
    OFFSET_PX: DROPUP_OFFSET_PX,
    VIEWPORT_CLAMP_PADDING_PX: DROPUP_OFFSET_PX,
    PADDING_PX: 4,
    GAP_PX: 4,
    GROUP_GAP_PX: 4,
    BORDER_RADIUS_PX: 12,
    BUTTON_HEIGHT_PX: 32,
    BUTTON_PADDING_X_PX: 8,
    BUTTON_RADIUS_PX: 8,
    BUTTON_GAP_PX: 4,
    ICON_SIZE_PX: 14,
    FONT_SIZE_PX: 11,
    DIVIDER_WIDTH_PX: 1,
    DIVIDER_HEIGHT_PX: 18,
    BLUR_PX: 16,
    ACTIVE_BORDER_WIDTH_PX: 2,
} as const;

export const HUD_STACK = {
    GAP_PX: DROPUP.OFFSET_PX,
    TOOL_HUD_Z_INDEX: 1000,
    COLOR_LEGEND_Z_INDEX: 1000,
    SEARCH_Z_INDEX: 1100,
    CLOCK_Z_INDEX: 1000,
    OVERLAY_LEGEND_Z_INDEX: 1002,
    INFO_Z_INDEX: 1000,
    WATERMARK_Z_INDEX: 500,
    POV_CROSSHAIR_Z_INDEX: 600,
    DOCK_Z_INDEX: 900,
    DROPUP_Z_INDEX: 1,
} as const;

export const HUD_FONT = {
    FAMILY: 'Inter, system-ui, sans-serif',
    NUMERIC: 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace',
    TITLE_SIZE_PX: 11,
    BODY_SIZE_PX: 12,
    SMALL_SIZE_PX: 10,
    TIME_SIZE_PX: 13,
    NAME_SIZE_PX: 13,
    MUTED_OPACITY: 0.7,
} as const;

export const HUD_COLORS = {
    SURFACE: 'rgba(20, 20, 30, 0.9)',
    SURFACE_SOLID: 'rgba(20, 20, 30, 0.9)',
    SURFACE_ACTIVE: 'rgba(60, 60, 80, 0.9)',
    SURFACE_HOVER: 'rgba(40, 40, 60, 0.8)',
    INPUT_FILL: 'rgba(0, 0, 0, 0.35)',
    BORDER: 'rgba(255, 255, 255, 0.15)',
    BORDER_MUTED: 'rgba(255, 255, 255, 0.1)',
    ACCENT: '#4db2ff',
    ACCENT_FILL: 'rgba(77, 178, 255, 0.3)',
    TEXT: 'white',
    TEXT_MUTED: 'rgba(255, 255, 255, 0.7)',
    TEXT_DIM: 'rgba(255, 255, 255, 0.55)',
    DIVIDER: 'rgba(255, 255, 255, 0.12)',
    ERROR: '#ffb4a2',
    HEADER_FILL: 'rgba(255, 255, 255, 0.05)',
    SHADOW_STRIP: '0 4px 12px rgba(0,0,0,0.3)',
    SHADOW_DROPUP: '0 8px 32px rgba(0,0,0,0.5)',
    SCROLLBAR_THUMB: 'rgba(255, 255, 255, 0.2)',
} as const;

export const HUD_SCROLLBAR = {
    SIZE_PX: 5,
} as const;

const TOOL_HUD_TABLE_AZ_COL_PX = 36;
const TOOL_HUD_TABLE_EL_COL_PX = 42;
const TOOL_HUD_TABLE_RANGE_COL_PX = 44;
const TOOL_HUD_TABLE_COL_GAP_PX = 6;
const TOOL_HUD_TABLE_ROW_GAP_PX = 2;
const TOOL_HUD_TABLE_ROW_PADDING_Y_PX = 6;
const TOOL_HUD_TABLE_ROW_PADDING_Y_COMPACT_PX = 8;
const TOOL_HUD_TABLE_ROW_LINE_HEIGHT = 1;
const TOOL_HUD_TABLE_ROW_MIN_HEIGHT_PX =
    HUD_FONT.BODY_SIZE_PX + TOOL_HUD_TABLE_ROW_PADDING_Y_PX * 2;
const TOOL_HUD_TABLE_ROW_MIN_HEIGHT_COMPACT_PX =
    HUD_FONT.BODY_SIZE_PX + TOOL_HUD_TABLE_ROW_PADDING_Y_COMPACT_PX * 2;

export const TOOL_HUD = {
    WIDTH_PX: CONFIG.TOOLS.HUD_WIDTH_PX,
    VISIBLE_ROWS: CONFIG.TOOLS.HUD_VISIBLE_ROWS,
    TITLE_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    TITLE_LETTER_SPACING_PX: 1,
    ROW_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
    MUTED_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    DISTANCE_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    PADDING_Y_PX: 8,
    PADDING_X_PX: 12,
    HEADER_ROW_COUNT: 4,
    ACTION_ROW_COUNT: 2,
    TABLE_AZ_COL_PX: TOOL_HUD_TABLE_AZ_COL_PX,
    TABLE_EL_COL_PX: TOOL_HUD_TABLE_EL_COL_PX,
    TABLE_RANGE_COL_PX: TOOL_HUD_TABLE_RANGE_COL_PX,
    TABLE_COL_GAP_PX: TOOL_HUD_TABLE_COL_GAP_PX,
    TABLE_ROW_GAP_PX: TOOL_HUD_TABLE_ROW_GAP_PX,
    TABLE_ROW_PADDING_Y_PX: TOOL_HUD_TABLE_ROW_PADDING_Y_PX,
    TABLE_ROW_PADDING_Y_COMPACT_PX: TOOL_HUD_TABLE_ROW_PADDING_Y_COMPACT_PX,
    TABLE_ROW_LINE_HEIGHT: TOOL_HUD_TABLE_ROW_LINE_HEIGHT,
    TABLE_ROW_MIN_HEIGHT_PX: TOOL_HUD_TABLE_ROW_MIN_HEIGHT_PX,
    TABLE_ROW_MIN_HEIGHT_COMPACT_PX: TOOL_HUD_TABLE_ROW_MIN_HEIGHT_COMPACT_PX,
    TABLE_GRID_COLUMNS: `minmax(0, 1fr) ${TOOL_HUD_TABLE_AZ_COL_PX}px ${TOOL_HUD_TABLE_EL_COL_PX}px ${TOOL_HUD_TABLE_RANGE_COL_PX}px`,
    ACTION_BUTTON_HEIGHT_PX: 36,
    LOOK_ANGLE_DECIMALS: CONFIG.TOOLS.LOOK_ANGLE_DECIMALS,
} as const;

export const TOOL_HUD_DRAG = {
    HANDLE_HEIGHT_PX: DROPUP.BUTTON_HEIGHT_PX,
    DEFAULT_LEFT_PX: TOOLBAR.LEFT_OFFSET,
    CLAMP_PADDING_PX: DROPUP.VIEWPORT_CLAMP_PADDING_PX,
    MIN_VISIBLE_WIDTH_PX: TOOLBAR.BUTTON_SIZE,
} as const;

export const HUD_CLOCK = {
    PADDING_Y_PX: 8,
    PADDING_X_PX: 12,
    TIME_SIZE_PX: HUD_FONT.TIME_SIZE_PX,
    BUTTON_SIZE_PX: 24,
    ICON_SIZE_PX: 14,
    CONTROL_GAP_PX: 4,
    RATE_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    RATE_MIN_WIDTH_PX: 36,
    // Live detection tolerance: displayTime publishes at DISPLAY_TICK_MS (1s),
    // so scene-vs-wall skew reads up to ~1s even when tracking live.
    LIVE_SKEW_MS: 2500,
    SIMULATION_LETTER_SPACING_PX: 1,
} as const;

export const HUD_CHIP = {
    PADDING_Y_PX: 8,
    PADDING_X_PX: 12,
    FONT_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
} as const;

export const HUD_LEGEND = {
    WIDTH_INCLINATION_PX: 168,
    WIDTH_ALTITUDE_PX: 200,
    WIDTH_COMPACT_PX: 168,
    BAR_HEIGHT_COMPACT_PX: 8,
    BAR_HEIGHT_EXPANDED_PX: 10,
    BAR_RADIUS_PX: 4,
    MARKER_WIDTH_PX: 2,
    TITLE_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    TICK_SIZE_PX: 10,
    ROW_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    SWATCH_SIZE_PX: 8,
    SWATCH_RADIUS_PX: 2,
    LABEL_MIN_WIDTH_PX: 28,
} as const;

export const HUD_OVERLAY_LEGEND = {
    PADDING_Y_PX: DROPUP.PADDING_PX,
    PADDING_X_PX: DROPUP.PADDING_PX,
    ROW_HEIGHT_PX: HUD_CLOCK.BUTTON_SIZE_PX,
    ROW_PADDING_X_PX: DROPUP.BUTTON_PADDING_X_PX,
    ROW_RADIUS_PX: DROPUP.BUTTON_RADIUS_PX,
    ROW_GAP_PX: DROPUP.GAP_PX,
    SWATCH_SIZE_PX: HUD_LEGEND.SWATCH_SIZE_PX,
    SWATCH_RADIUS_PX: HUD_LEGEND.SWATCH_RADIUS_PX,
    ACTIVE_OPACITY: 1,
    INACTIVE_OPACITY: HUD_FONT.MUTED_OPACITY,
    INACTIVE_BORDER_WIDTH_PX: 1,
} as const;

export const HUD_DOCK = {
    TAB_WIDTH_PX: TOOLBAR.BUTTON_SIZE,
    TAB_MIN_HEIGHT_PX: 80,
    TAB_ICON_SIZE_PX: TOOLBAR.ICON_SIZE,
    TAB_CHEVRON_SIZE_PX: 14,
    TAB_GAP_PX: 6,
    TAB_PADDING_Y_PX: 8,
    TAB_PADDING_X_PX: 4,
    PANEL_WIDTH_OPEN_PX: 240,
    PANEL_WIDTH_CLOSED_PX: 0,
    TITLE_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
    TITLE_WEIGHT: 500,
    CLOSE_ICON_SIZE_PX: 14,
} as const;

const DEV_TOOLS_MS_COL_PX = 56;
const DEV_TOOLS_PCT_COL_PX = 52;
const DEV_TOOLS_TREE_TOGGLE_SIZE_PX = 14;
const DEV_TOOLS_TREE_INDENT_PX = 14;
const DEV_TOOLS_TREE_GUIDE_WIDTH_PX = 1;
const DEV_TOOLS_TREE_GUIDE_INSET_PX = 6;
const DEV_TOOLS_TREE_GUIDE_ARM_PX = 6;
const DEV_TOOLS_TREE_TOGGLE_GAP_PX = 4;

export const DEV_TOOLS_HUD = {
    WIDTH_PX: 440,
    MAX_HEIGHT_PX: 640,
    VIEWPORT_INSET_PX: TOOLBAR.LEFT_OFFSET * 2,
    TITLE_LETTER_SPACING_PX: TOOL_HUD.TITLE_LETTER_SPACING_PX,
    CELL_PADDING_Y_PX: 5,
    CELL_PADDING_X_PX: 8,
    LINE_HEIGHT: 1.35,
    MS_COL_PX: DEV_TOOLS_MS_COL_PX,
    PCT_COL_PX: DEV_TOOLS_PCT_COL_PX,
    TREE_TOGGLE_SIZE_PX: DEV_TOOLS_TREE_TOGGLE_SIZE_PX,
    TREE_INDENT_PX: DEV_TOOLS_TREE_INDENT_PX,
    TREE_GUIDE_WIDTH_PX: DEV_TOOLS_TREE_GUIDE_WIDTH_PX,
    TREE_GUIDE_INSET_PX: DEV_TOOLS_TREE_GUIDE_INSET_PX,
    TREE_GUIDE_ARM_PX: DEV_TOOLS_TREE_GUIDE_ARM_PX,
    TREE_TOGGLE_GAP_PX: DEV_TOOLS_TREE_TOGGLE_GAP_PX,
} as const;

export const HUD_INFO = {
    TOP_PX: 16,
    PADDING_PX: 12,
    MIN_WIDTH_PX: 260,
    MAX_WIDTH_PX: 360,
    MAX_HEIGHT_VH: 40,
    MAX_HEIGHT_DESKTOP_PX: 560,
    HEADER_SIZE_PX: 16,
    CLOSE_SIZE_PX: 18,
    CLOSE_HIT_PX: HUD_MOBILE.MIN_HIT_TARGET_PX,
} as const;

export const HUD_SEARCH = {
    WIDTH_PX: 320,
    TOP_PX: 16,
    NAME_SIZE_PX: HUD_FONT.NAME_SIZE_PX,
    NORAD_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    LIST_MAX_HEIGHT_PX: 300,
    ROW_MIN_HEIGHT_PX: HUD_MOBILE.MIN_HIT_TARGET_PX,
    EDGE_INSET_PX: 12,
} as const;

export const HUD_POV_CROSSHAIR = {
    ARM_LENGTH_PX: 12,
    ARM_THICKNESS_PX: 1,
    COLOR: HUD_COLORS.TEXT,
    OPACITY: 0.85,
} as const;

export const HUD_CREDIT = {
    TOP_PX: HUD_SEARCH.TOP_PX,
    RIGHT_PX: TOOLBAR.LEFT_OFFSET,
    PADDING_Y_PX: 6,
    PADDING_X_PX: 10,
    ROW_GAP_PX: 2,
    FONT_SIZE_PX: HUD_FONT.SMALL_SIZE_PX,
    FONT_WEIGHT: 500,
    LINE_HEIGHT: 1.3,
} as const;

export const HUD_LOADING = {
    BRAND_SIZE: '1rem',
    BRAND_OPACITY: 0.7,
    STATUS_SIZE: '0.75rem',
} as const;

export const HUD_FOCUS = {
    RING_WIDTH_PX: 2,
    RING_OFFSET_PX: 2,
} as const;

const STRIP_TRANSITION = 'all 0.2s ease';

export const toolbarStripHeightPx = (buttonSizePx: number = TOOLBAR.BUTTON_SIZE): number =>
    buttonSizePx + TOOLBAR.STRIP_PADDING * 2;

export const toolHudTableRowMinHeightPx = (isCompact: boolean): number =>
    isCompact
        ? TOOL_HUD.TABLE_ROW_MIN_HEIGHT_COMPACT_PX
        : TOOL_HUD.TABLE_ROW_MIN_HEIGHT_PX;

export const toolHudTableMaxHeightPx = (isCompact = false): number => {
    const rowMinHeightPx = toolHudTableRowMinHeightPx(isCompact);
    return (
        TOOL_HUD.MUTED_SIZE_PX
        + TOOL_HUD.VISIBLE_ROWS * rowMinHeightPx
        + TOOL_HUD.VISIBLE_ROWS * TOOL_HUD.TABLE_ROW_GAP_PX
    );
};

export const toolHudMaxHeightPx = (isCompact = false): number => {
    const chromeRowCount = TOOL_HUD.HEADER_ROW_COUNT + TOOL_HUD.ACTION_ROW_COUNT;
    const handleExtraPx = TOOL_HUD_DRAG.HANDLE_HEIGHT_PX - TOOL_HUD.ROW_SIZE_PX;
    return (
        TOOL_HUD.PADDING_Y_PX * 2
        + chromeRowCount * TOOL_HUD.ROW_SIZE_PX
        + chromeRowCount * DROPUP.GAP_PX
        + handleExtraPx
        + toolHudTableMaxHeightPx(isCompact)
    );
};

export const hudOffsetBottomCss = (offsetPx: number): string =>
    `calc(${offsetPx}px + ${HUD_SAFE_AREA.BOTTOM})`;

export const hudOffsetLeftCss = (offsetPx: number): string =>
    `calc(${offsetPx}px + ${HUD_SAFE_AREA.LEFT})`;

export const hudOffsetRightCss = (offsetPx: number): string =>
    `calc(${offsetPx}px + ${HUD_SAFE_AREA.RIGHT})`;

export const hudOffsetTopCss = (offsetPx: number): string =>
    `calc(${offsetPx}px + ${HUD_SAFE_AREA.TOP})`;

export const hudAboveStripBottomPx = (): number =>
    TOOLBAR.BOTTOM_OFFSET + toolbarStripHeightPx() + HUD_STACK.GAP_PX;

export const hudAboveStripBottomCss = (): string =>
    `calc(${TOOLBAR.BOTTOM_OFFSET}px + var(${HUD_TOOLBAR_HEIGHT_VAR}, ${toolbarStripHeightPx()}px) + ${HUD_STACK.GAP_PX}px + ${HUD_SAFE_AREA.BOTTOM})`;

export const hudCompactColorLegendBottomCss = (isToolHudOpen: boolean): string =>
    `calc(${TOOLBAR.BOTTOM_OFFSET}px + var(${HUD_TOOLBAR_HEIGHT_VAR}, ${toolbarStripHeightPx()}px) + ${HUD_STACK.GAP_PX}px + ${toolHudStackOffsetPx(isToolHudOpen)}px + ${HUD_SAFE_AREA.BOTTOM})`;

export const hudPanelMaxWidthCss = (preferredPx: number): string =>
    `min(${preferredPx}px, calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT}))`;

export const hudPanelMaxHeightCss = (
    preferredPx: number,
    options: { isCompact?: boolean; maxVh?: number } = {},
): string => {
    const isCompact = options.isCompact ?? true;
    if (!isCompact) {
        return `${preferredPx}px`;
    }
    const maxVh = options.maxVh ?? HUD_MOBILE.MAX_PANEL_HEIGHT_VH;
    return `min(${preferredPx}px, ${maxVh}vh)`;
};

export const hudToolbarMaxWidthCss = (isCompact: boolean): string => {
    if (isCompact) {
        return `calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT})`;
    }
    return `calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px - var(${HUD_CLOCK_INLINE_SIZE_VAR}, ${TOOLBAR.CLOCK_CLEARANCE_FALLBACK_PX}px) - ${HUD_STACK.GAP_PX}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT})`;
};

export const hudClockBottomCss = (isCompact: boolean): string => {
    if (isCompact) {
        return `calc(${TOOLBAR.BOTTOM_OFFSET}px + var(${HUD_TOOLBAR_HEIGHT_VAR}, ${toolbarStripHeightPx(HUD_MOBILE.MIN_HIT_TARGET_PX)}px) + ${HUD_STACK.GAP_PX}px + ${HUD_SAFE_AREA.BOTTOM})`;
    }
    return hudOffsetBottomCss(TOOLBAR.BOTTOM_OFFSET);
};

export const hudClockStackBottomValue = (isCompact: boolean): string =>
    hudClockBottomCss(isCompact);

export const toolHudStackOffsetPx = (isToolHudOpen: boolean): number =>
    isToolHudOpen
        ? toolHudMaxHeightPx() + HUD_STACK.GAP_PX
        : 0;

export const dropupAboveStripStyle = (stackOffsetPx = 0): CSSProperties => ({
    position: 'absolute',
    left: 0,
    right: 'auto',
    top: 'auto',
    bottom: `calc(100% + ${DROPUP.OFFSET_PX + stackOffsetPx}px)`,
    zIndex: HUD_STACK.DROPUP_Z_INDEX,
});

export const dropupAboveTriggerStyle = (stackOffsetPx = 0): CSSProperties => ({
    position: 'absolute',
    left: 0,
    right: 'auto',
    top: 'auto',
    bottom: `calc(100% + ${DROPUP.OFFSET_PX + stackOffsetPx}px)`,
    zIndex: HUD_STACK.DROPUP_Z_INDEX,
});

export const hudClockHeightPx = (): number =>
    HUD_CLOCK.PADDING_Y_PX * 2 + Math.max(HUD_CLOCK.TIME_SIZE_PX, HUD_CLOCK.BUTTON_SIZE_PX);

export const hudAboveClockBottomCss = (): string =>
    `calc(var(${HUD_CLOCK_STACK_BOTTOM_VAR}, ${TOOLBAR.BOTTOM_OFFSET}px + ${HUD_SAFE_AREA.BOTTOM}) + var(${HUD_CLOCK_BLOCK_SIZE_VAR}, ${hudClockHeightPx()}px) + ${HUD_STACK.GAP_PX}px)`;

export const hudAboveClockBottomPx = (): number =>
    TOOLBAR.BOTTOM_OFFSET + hudClockHeightPx() + HUD_STACK.GAP_PX;

export const hudCoordChipBottomCss = (): string => hudAboveClockBottomCss();

export const hudCoordChipBottomPx = (): number => hudAboveClockBottomPx();

export const hudStripStyle = (solid = false, wrap = true): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    flexWrap: wrap ? 'wrap' : 'nowrap',
    alignItems: 'center',
    gap: `${TOOLBAR.GAP}px`,
    padding: `${TOOLBAR.STRIP_PADDING}px`,
    background: solid ? HUD_COLORS.SURFACE_SOLID : HUD_COLORS.SURFACE,
    backdropFilter: `blur(${solid ? DROPUP.BLUR_PX : TOOLBAR.STRIP_BLUR_PX}px)`,
    border: `1px solid ${solid ? HUD_COLORS.BORDER_MUTED : HUD_COLORS.BORDER}`,
    borderRadius: `${solid ? DROPUP.BORDER_RADIUS_PX : TOOLBAR.STRIP_RADIUS}px`,
    boxShadow: solid ? HUD_COLORS.SHADOW_DROPUP : HUD_COLORS.SHADOW_STRIP,
    fontFamily: HUD_FONT.FAMILY,
    boxSizing: 'border-box',
});

const STRIP_DISABLED_OPACITY = 0.4;

export const stripButtonStyle = (
    active = false,
    disabled = false,
    buttonSizePx: number = TOOLBAR.BUTTON_SIZE,
): CSSProperties => ({
    width: `${buttonSizePx}px`,
    height: `${buttonSizePx}px`,
    minWidth: `${buttonSizePx}px`,
    minHeight: `${buttonSizePx}px`,
    background: active ? HUD_COLORS.SURFACE_ACTIVE : 'transparent',
    border: `1px solid ${active ? HUD_COLORS.ACCENT : 'transparent'}`,
    borderRadius: `${TOOLBAR.BORDER_RADIUS}px`,
    color: active ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: STRIP_TRANSITION,
    padding: 0,
    flexShrink: 0,
    outline: 'none',
    boxSizing: 'border-box',
    touchAction: 'manipulation',
    opacity: disabled ? STRIP_DISABLED_OPACITY : 1,
});

export const dropupButtonStyle = (isActive: boolean): CSSProperties => ({
    height: `${DROPUP.BUTTON_HEIGHT_PX}px`,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: `${isActive ? DROPUP.ACTIVE_BORDER_WIDTH_PX : 1}px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    cursor: 'pointer',
    textAlign: 'center',
    fontSize: `${DROPUP.FONT_SIZE_PX}px`,
    fontFamily: HUD_FONT.FAMILY,
    color: HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    gap: `${DROPUP.BUTTON_GAP_PX}px`,
    whiteSpace: 'nowrap',
    flexShrink: 0,
    outline: 'none',
    boxSizing: 'border-box',
    touchAction: 'manipulation',
    minHeight: `${DROPUP.BUTTON_HEIGHT_PX}px`,
});

export const hudInputStyle = (): CSSProperties => ({
    width: '100%',
    boxSizing: 'border-box',
    padding: '6px 8px',
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    border: `1px solid ${HUD_COLORS.BORDER}`,
    background: HUD_COLORS.INPUT_FILL,
    color: HUD_COLORS.TEXT,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
    outline: 'none',
});

export const toolbarDividerStyle = (): CSSProperties => ({
    width: `${DROPUP.DIVIDER_WIDTH_PX}px`,
    height: `${DROPUP.DIVIDER_HEIGHT_PX}px`,
    background: HUD_COLORS.DIVIDER,
    flexShrink: 0,
});
