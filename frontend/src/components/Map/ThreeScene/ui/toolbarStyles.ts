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
export const HUD_TOOLBAR_INLINE_SIZE_VAR = '--hud-toolbar-inline-size';
export const HUD_DOCK_INLINE_SIZE_VAR = '--hud-dock-inline-size';
export const HUD_CLOCK_BLOCK_SIZE_VAR = '--hud-clock-block-size';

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
    // Until MapToolbar publishes --hud-toolbar-inline-size on the scene root.
    INLINE_SIZE_FALLBACK_PX: 400,
    CLOCK_CLEARANCE_FALLBACK_PX: 320,
} as const;

const DROPUP_OFFSET_PX = 8;

export const DROPUP = {
    OFFSET_PX: DROPUP_OFFSET_PX,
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

const HUD_TOP_EDGE_INSET_PX = 16;

export const HUD_STACK = {
    GAP_PX: DROPUP.OFFSET_PX,
    // Room above a bottom-anchored sheet so search + attribution stay visible.
    TOP_RESERVE_PX: HUD_TOP_EDGE_INSET_PX,
    CAMERA_FEED_Z_INDEX: 0,
    SCENE_CANVAS_Z_INDEX: 1,
    TOOL_HUD_Z_INDEX: 1000,
    SEARCH_Z_INDEX: 1100,
    CLOCK_Z_INDEX: 1000,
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

/**
 * Reserved for meaning, never for decoration: radar/station green, caution
 * yellow, failure red. The blue ACCENT carries every non-semantic emphasis.
 */
export const HUD_SEMANTIC = {
    RADAR: '#00cc44',
    WARNING: '#ffcc00',
    ERROR: HUD_COLORS.ERROR,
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


export const HUD_CLOCK = {
    PADDING_Y_PX: 8,
    PADDING_X_PX: 12,
    TIME_SIZE_PX: HUD_FONT.TIME_SIZE_PX,
    BUTTON_SIZE_PX: 24,
    ICON_SIZE_PX: 14,
    CONTROL_GAP_PX: 4,
    RATE_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    RATE_MIN_WIDTH_PX: 36,
    SIMULATION_LETTER_SPACING_PX: 1,
    /** Scene time is core state for a map app, so it outsizes the controls. */
    TIME_PROMINENT_SIZE_PX: 18,
    STATUS_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    STATUS_GAP_PX: 10,
    /**
     * Space the clock needs to sit beside the toolbar. Sized for its widest
     * state (`YYYY-MM-DD HH:MM UTC` plus `SIMULATION - 3600x` and the Go live
     * pill, ~510px measured), never for the string currently shown: the
     * placement decision must not change when the content does, or stacking
     * would free space and immediately flip the clock back.
     */
    SIDE_BY_SIDE_MIN_WIDTH_PX: 520,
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
    EDGE_INSET_PX: TOOLBAR.BOTTOM_OFFSET,
    TAB_WIDTH_PX: TOOLBAR.BUTTON_SIZE,
    // Toggle sits in the bottom-right corner; the dock's own edge inset keeps it
    // clear of the viewport edge and the panel keeps it clear of the open dock.
    TAB_ALIGN_SELF: 'flex-end',
    TAB_MIN_HEIGHT_PX: 80,
    TAB_ICON_SIZE_PX: TOOLBAR.ICON_SIZE,
    TAB_CHEVRON_SIZE_PX: 14,
    TAB_GAP_PX: 6,
    TAB_PADDING_Y_PX: 8,
    TAB_PADDING_X_PX: 4,
    // Wide enough for the merged Layers panel: the group taxonomy indents three
    // levels deep and the Earth/Satellites option rows are two chips wide.
    PANEL_WIDTH_OPEN_PX: 300,
    PANEL_WIDTH_CLOSED_PX: 0,
    TITLE_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
    TITLE_WEIGHT: 500,
    CLOSE_ICON_SIZE_PX: 14,
    HEADER_PADDING_Y_PX: 8,
    HEADER_PADDING_X_PX: 10,
    HEADER_GAP_PX: 6,
    CHIP_AREA_MAX_HEIGHT_PX: 96,
    ACTION_BUTTON_HEIGHT_PX: 24,
    ACTION_BUTTON_PADDING_X_PX: 10,
} as const;

const DEV_TOOLS_MS_COL_PX = 56;
const DEV_TOOLS_PCT_COL_PX = 52;
// Widest stage label is a grandchild row (`updateMatrixWorld`) behind two tree
// guides and a toggle, so the name column needs real room before the numbers.
const DEV_TOOLS_STAGE_COL_MIN_PX = 200;
const DEV_TOOLS_TABLE_MIN_WIDTH_PX =
    DEV_TOOLS_STAGE_COL_MIN_PX + DEV_TOOLS_MS_COL_PX * 2 + DEV_TOOLS_PCT_COL_PX;
const DEV_TOOLS_TREE_TOGGLE_SIZE_PX = 14;
const DEV_TOOLS_TREE_INDENT_PX = 14;
const DEV_TOOLS_TREE_GUIDE_WIDTH_PX = 1;
const DEV_TOOLS_TREE_GUIDE_INSET_PX = 6;
const DEV_TOOLS_TREE_GUIDE_ARM_PX = 6;
const DEV_TOOLS_TREE_TOGGLE_GAP_PX = 4;

export const DEV_TOOLS_HUD = {
    WIDTH_PX: 440,
    MAX_HEIGHT_PX: 640,
    TITLE_LETTER_SPACING_PX: TOOL_HUD.TITLE_LETTER_SPACING_PX,
    CELL_PADDING_Y_PX: 5,
    CELL_PADDING_X_PX: 8,
    LINE_HEIGHT: 1.35,
    MS_COL_PX: DEV_TOOLS_MS_COL_PX,
    PCT_COL_PX: DEV_TOOLS_PCT_COL_PX,
    STAGE_COL_MIN_PX: DEV_TOOLS_STAGE_COL_MIN_PX,
    // Below this the numeric columns would be squeezed out of the panel; the
    // scroller pans horizontally instead of dropping them.
    TABLE_MIN_WIDTH_PX: DEV_TOOLS_TABLE_MIN_WIDTH_PX,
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
    TOP_PX: HUD_STACK.TOP_RESERVE_PX,
    NAME_SIZE_PX: HUD_FONT.NAME_SIZE_PX,
    NORAD_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    LIST_MAX_HEIGHT_PX: 300,
    ROW_MIN_HEIGHT_PX: HUD_MOBILE.MIN_HIT_TARGET_PX,
    EDGE_INSET_PX: 12,
    ROW_GAP_PX: 4,
    ROW_PADDING_Y_PX: 8,
    ROW_PADDING_X_PX: 8,
    META_SIZE_PX: HUD_FONT.SMALL_SIZE_PX,
    META_GAP_PX: 6,
} as const;

export const HUD_POV_CROSSHAIR = {
    ARM_LENGTH_PX: 12,
    ARM_THICKNESS_PX: 1,
    COLOR: HUD_COLORS.TEXT,
    OPACITY: 0.85,
} as const;

export const HUD_CREDIT = {
    TOP_PX: HUD_SEARCH.TOP_PX,
    LEFT_PX: TOOLBAR.LEFT_OFFSET,
    WATERMARK_OFFSET_PX: 28,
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
    return (
        TOOL_HUD.PADDING_Y_PX * 2
        + chromeRowCount * TOOL_HUD.ROW_SIZE_PX
        + chromeRowCount * DROPUP.GAP_PX
        + toolHudTableMaxHeightPx(isCompact)
    );
};

export const hudDockInlineSizeFallbackPx = (): number =>
    Math.max(HUD_DOCK.TAB_WIDTH_PX, HUD_MOBILE.MIN_HIT_TARGET_PX);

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

export const hudAboveStripOffsetCss = (): string =>
    `calc(${TOOLBAR.BOTTOM_OFFSET}px + var(${HUD_TOOLBAR_HEIGHT_VAR}, ${toolbarStripHeightPx()}px) + ${HUD_STACK.GAP_PX}px + ${HUD_SAFE_AREA.BOTTOM})`;

export const hudAboveStripBottomCss = (): string =>
    hudAboveStripOffsetCss();

export const hudPanelMaxWidthCss = (preferredPx: number): string =>
    `min(${preferredPx}px, calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px - var(${HUD_DOCK_INLINE_SIZE_VAR}, ${hudDockInlineSizeFallbackPx()}px) - ${HUD_STACK.GAP_PX}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT}))`;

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

const hudMaxHeightAboveCss = (
    anchorCss: string,
    preferredPx: number,
    isCompact = false,
): string => {
    const available = `calc(100dvh - ${anchorCss} - ${HUD_STACK.TOP_RESERVE_PX}px - ${HUD_SAFE_AREA.TOP})`;
    if (!isCompact) {
        return `min(${preferredPx}px, ${available})`;
    }
    return `min(${preferredPx}px, ${HUD_MOBILE.MAX_PANEL_HEIGHT_VH}vh, ${available})`;
};

export const hudAboveStripMaxHeightCss = (
    preferredPx: number,
    options: { isCompact?: boolean } = {},
): string =>
    hudMaxHeightAboveCss(hudAboveStripOffsetCss(), preferredPx, options.isCompact);

export const hudToolbarMaxWidthCss = (): string =>
    `calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px - var(${HUD_DOCK_INLINE_SIZE_VAR}, ${hudDockInlineSizeFallbackPx()}px) - ${HUD_STACK.GAP_PX}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT})`;

/**
 * The clock stacks above the toolbar whenever it cannot sit beside it: always
 * in compact, and on desktop once the labelled toolbar plus the dock leave less
 * than `HUD_CLOCK.SIDE_BY_SIDE_MIN_WIDTH_PX` of room.
 */
export const hudClockMaxWidthCss = (isStacked: boolean): string => {
    if (isStacked) {
        return hudToolbarMaxWidthCss();
    }
    return `calc(100vw - ${TOOLBAR.LEFT_OFFSET}px - var(${HUD_TOOLBAR_INLINE_SIZE_VAR}, ${TOOLBAR.INLINE_SIZE_FALLBACK_PX}px) - ${HUD_STACK.GAP_PX}px - var(${HUD_DOCK_INLINE_SIZE_VAR}, ${hudDockInlineSizeFallbackPx()}px) - ${HUD_STACK.GAP_PX}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT})`;
};

export const hudClockLeftCss = (isStacked: boolean): string => {
    if (isStacked) {
        return hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET);
    }
    return `calc(${TOOLBAR.LEFT_OFFSET}px + ${HUD_SAFE_AREA.LEFT} + var(${HUD_TOOLBAR_INLINE_SIZE_VAR}, ${TOOLBAR.INLINE_SIZE_FALLBACK_PX}px) + ${HUD_STACK.GAP_PX}px)`;
};

export const hudClockBottomCss = (isStacked: boolean): string => {
    if (isStacked) {
        return `calc(${TOOLBAR.BOTTOM_OFFSET}px + var(${HUD_TOOLBAR_HEIGHT_VAR}, ${toolbarStripHeightPx(HUD_MOBILE.MIN_HIT_TARGET_PX)}px) + ${HUD_STACK.GAP_PX}px + ${HUD_SAFE_AREA.BOTTOM})`;
    }
    return hudOffsetBottomCss(TOOLBAR.BOTTOM_OFFSET);
};

export type DropupAlign = 'start' | 'end';

export const dropupAboveTriggerStyle = (align: DropupAlign = 'start'): CSSProperties => ({
    position: 'absolute',
    left: align === 'start' ? 0 : 'auto',
    right: align === 'end' ? 0 : 'auto',
    top: 'auto',
    bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
    zIndex: HUD_STACK.DROPUP_Z_INDEX,
});

/**
 * Developer Tools anchors above the strip at the toolbar's left inset instead
 * of above its trigger button. It is far wider than a normal dropup (four
 * numeric columns plus a second table), and a trigger-relative anchor near the
 * viewport edge pushes those columns off-screen where nothing can scroll them
 * back into view.
 */
export const hudAboveStripPanelPositionStyle = (): CSSProperties => ({
    position: 'fixed',
    left: hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET),
    bottom: hudAboveStripBottomCss(),
    zIndex: HUD_STACK.DROPUP_Z_INDEX,
});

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

export const dropupButtonStyle = (isActive: boolean, isDisabled = false): CSSProperties => ({
    height: `${DROPUP.BUTTON_HEIGHT_PX}px`,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: `${isActive ? DROPUP.ACTIVE_BORDER_WIDTH_PX : 1}px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    opacity: isDisabled ? STRIP_DISABLED_OPACITY : 1,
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

/* --------------------------------------------------------------------------
 * Visual language (see PMAP "Visual language"). Blur belongs to top-level
 * panels only; inner sections are flat fills so glass never nests. Cards pick
 * either a border or a shadow, never both.
 * -------------------------------------------------------------------------- */

export const HUD_SURFACE = {
    PANEL_BLUR_PX: DROPUP.BLUR_PX,
    SECTION_RADIUS_PX: DROPUP.BUTTON_RADIUS_PX,
    SECTION_PADDING_Y_PX: 8,
    SECTION_PADDING_X_PX: 10,
    SECTION_GAP_PX: 8,
} as const;

/** Top-level HUD panel: the only layer allowed to blur. */
export const hudPanelSurfaceStyle = (): CSSProperties => ({
    background: HUD_COLORS.SURFACE_SOLID,
    backdropFilter: `blur(${HUD_SURFACE.PANEL_BLUR_PX}px)`,
    border: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
    borderRadius: `${DROPUP.BORDER_RADIUS_PX}px`,
    boxShadow: HUD_COLORS.SHADOW_DROPUP,
    fontFamily: HUD_FONT.FAMILY,
    color: HUD_COLORS.TEXT,
    boxSizing: 'border-box',
});

/** Section inside a panel: flat fill, one border, no blur, no shadow. */
export const hudSectionSurfaceStyle = (bordered = true): CSSProperties => ({
    background: HUD_COLORS.HEADER_FILL,
    border: bordered ? `1px solid ${HUD_COLORS.BORDER_MUTED}` : 'none',
    borderRadius: `${HUD_SURFACE.SECTION_RADIUS_PX}px`,
    padding: `${HUD_SURFACE.SECTION_PADDING_Y_PX}px ${HUD_SURFACE.SECTION_PADDING_X_PX}px`,
    boxSizing: 'border-box',
});

/** Every numeric telemetry readout in the HUD goes through this. */
export const hudNumericTextStyle = (color: string = HUD_COLORS.TEXT): CSSProperties => ({
    fontFamily: HUD_FONT.NUMERIC,
    fontVariantNumeric: 'tabular-nums',
    color,
});

export const HUD_SECTION_HEADER = {
    FONT_SIZE_PX: HUD_FONT.TITLE_SIZE_PX,
    LETTER_SPACING_PX: 1,
    MARGIN_BOTTOM_PX: 6,
} as const;

/** Sectioned dropup anchored above a toolbar trigger (the Map menu). */
export const HUD_MENU_PANEL = {
    WIDTH_PX: 300,
    SECTION_GAP_PX: HUD_SURFACE.SECTION_GAP_PX,
    OPTION_GAP_PX: DROPUP.GAP_PX,
} as const;

/**
 * Single Layers surface (Earth / Satellites / Sky). Replaces the former Display
 * dropup and the standalone satellite group dock.
 */
export const HUD_LAYERS = {
    SECTION_GAP_PX: HUD_SURFACE.SECTION_GAP_PX,
    OPTION_GAP_PX: DROPUP.GAP_PX,
    PADDING_PX: DROPUP.PADDING_PX * 2,
    HEADER_GAP_PX: 8,
    HEADER_PADDING_Y_PX: 6,
    HEADER_PADDING_X_PX: 8,
    HEADER_RADIUS_PX: DROPUP.BUTTON_RADIUS_PX,
    ICON_SIZE_PX: 14,
    CHEVRON_SIZE_PX: 12,
    EYE_SIZE_PX: 14,
    BODY_GAP_PX: HUD_SURFACE.SECTION_GAP_PX,
    BODY_PADDING_TOP_PX: 8,
    /** Keeps the group taxonomy from pushing the Sky section off the panel. */
    GROUP_LIST_MAX_HEIGHT_PX: 280,
    SUB_LABEL_SIZE_PX: HUD_FONT.SMALL_SIZE_PX,
} as const;

export const HUD_TABS = {
    HEIGHT_PX: 30,
    HEIGHT_COMPACT_PX: HUD_MOBILE.MIN_HIT_TARGET_PX,
    FONT_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
    PADDING_X_PX: 10,
    GAP_PX: 2,
    INDICATOR_HEIGHT_PX: 2,
} as const;

export const HUD_CHIP_TOKENS = {
    HEIGHT_PX: 22,
    HEIGHT_COMPACT_PX: HUD_MOBILE.MIN_HIT_TARGET_PX,
    PADDING_X_PX: 8,
    RADIUS_PX: 11,
    GAP_PX: 4,
    FONT_SIZE_PX: HUD_FONT.SMALL_SIZE_PX,
    REMOVE_ICON_SIZE_PX: 12,
} as const;

/** Compact detail surfaces: draggable bottom sheets (satellite card, Display, groups). */
export const HUD_SHEET = {
    COLLAPSED_HEIGHT_PX: 132,
    EXPANDED_MAX_HEIGHT_VH: 80,
    HANDLE_WIDTH_PX: 36,
    HANDLE_HEIGHT_PX: 4,
    HANDLE_RADIUS_PX: 2,
    HANDLE_MARGIN_Y_PX: 8,
    PADDING_X_PX: 12,
    PADDING_BOTTOM_PX: 12,
    RADIUS_PX: 16,
    /** Pointer travel (px) that commits an expand/collapse. */
    DRAG_COMMIT_PX: 48,
    TRANSITION: 'height 0.22s ease',
} as const;

/** Desktop satellite detail panel: docks against the right group dock. */
export const HUD_DETAIL = {
    WIDTH_PX: 340,
    EDGE_INSET_PX: TOOLBAR.BOTTOM_OFFSET,
    PADDING_X_PX: 12,
    PADDING_Y_PX: 12,
    HEADER_GAP_PX: 8,
    Z_INDEX: HUD_STACK.INFO_Z_INDEX,
} as const;

/** Compact primary navigation: Map / Search / Tools / Display. */
export const HUD_MOBILE_NAV = {
    ITEM_MIN_WIDTH_PX: 64,
    LABEL_SIZE_PX: HUD_FONT.SMALL_SIZE_PX,
    LABEL_GAP_PX: 2,
} as const;

const POV_COMPASS_BAND_BOTTOM_PX = CONFIG.POV_HUD.COMPASS_TOP_PX + CONFIG.POV_HUD.COMPASS_HEIGHT_PX;

/**
 * Top-center slot for controls that only exist in one camera context (POV lock,
 * gyro, camera feed). It sits under the POV compass band, which owns the very
 * top edge because it is read together with the center reticle.
 */
export const HUD_TOP_CONTEXTUAL = {
    TOP_PX: POV_COMPASS_BAND_BOTTOM_PX + HUD_STACK.GAP_PX,
    GAP_PX: TOOLBAR.GAP,
    Z_INDEX: HUD_STACK.CLOCK_Z_INDEX,
} as const;

/** Search panel top, published as a CSS custom property in `index.css`. */
export const HUD_SEARCH_TOP_VAR = '--hud-search-top';

/**
 * Search panel top while the contextual strip claims the top-center lane. The
 * compact hit target is used for both breakpoints so one value clears the strip
 * whatever its button size is.
 */
export const hudBelowTopContextualTopCss = (): string =>
    hudOffsetTopCss(
        HUD_TOP_CONTEXTUAL.TOP_PX
        + toolbarStripHeightPx(HUD_MOBILE.MIN_HIT_TARGET_PX)
        + HUD_STACK.GAP_PX,
    );

export const TOOLBAR_LABEL = {
    FONT_SIZE_PX: HUD_FONT.BODY_SIZE_PX,
    GAP_PX: 6,
    PADDING_X_PX: 8,
} as const;

/** Desktop labelled toolbar button: same height as the icon-only variant. */
export const stripLabelButtonStyle = (
    active = false,
    disabled = false,
    buttonSizePx: number = TOOLBAR.BUTTON_SIZE,
): CSSProperties => ({
    ...stripButtonStyle(active, disabled, buttonSizePx),
    width: 'auto',
    minWidth: `${buttonSizePx}px`,
    padding: `0 ${TOOLBAR_LABEL.PADDING_X_PX}px`,
    gap: `${TOOLBAR_LABEL.GAP_PX}px`,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${TOOLBAR_LABEL.FONT_SIZE_PX}px`,
    fontWeight: 500,
    whiteSpace: 'nowrap',
});

/**
 * Bottom anchor for anything sharing the left lane above the toolbar strip: the
 * compact sheets and the tool HUD. The clock publishes its block size only
 * while it is stacked there, so this collapses back to the strip anchor when
 * the clock sits beside the toolbar instead.
 */
export const hudAboveClockBottomCss = (): string =>
    `calc(${hudAboveStripOffsetCss()} + var(${HUD_CLOCK_BLOCK_SIZE_VAR}, 0px) + ${HUD_STACK.GAP_PX}px)`;

export const hudAboveClockMaxHeightCss = (
    preferredPx: number,
    options: { isCompact?: boolean } = {},
): string =>
    hudMaxHeightAboveCss(hudAboveClockBottomCss(), preferredPx, options.isCompact);

/**
 * A bottom sheet is anchored well above the viewport bottom, so the plain vh
 * cap alone can still push its top off-screen on a short (landscape) phone.
 */
export const hudSheetMaxHeightCss = (bottomCss: string): string =>
    `min(${HUD_SHEET.EXPANDED_MAX_HEIGHT_VH}dvh, calc(100dvh - ${bottomCss} - ${HUD_STACK.TOP_RESERVE_PX}px - ${HUD_SAFE_AREA.TOP}))`;

/**
 * Bottom-right corner anchor for the group toggle tab when the full-height dock
 * is not rendered. Matches the dock's own edge inset so the tab does not move
 * between breakpoints.
 */
export const hudCornerTabBottomCss = (): string =>
    hudOffsetBottomCss(HUD_DOCK.EDGE_INSET_PX);

export const hudDetailRightCss = (): string =>
    `calc(var(${HUD_DOCK_INLINE_SIZE_VAR}, ${hudDockInlineSizeFallbackPx()}px) + ${HUD_STACK.GAP_PX}px + ${HUD_SAFE_AREA.RIGHT})`;

export const hudDetailMaxWidthCss = (): string =>
    `min(${HUD_DETAIL.WIDTH_PX}px, calc(100vw - ${hudDetailRightCss()} - ${TOOLBAR.LEFT_OFFSET}px - ${HUD_SAFE_AREA.LEFT}))`;
