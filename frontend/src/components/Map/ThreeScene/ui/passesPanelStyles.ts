import type { CSSProperties } from 'react';
import { DROPUP, HUD_COLORS, HUD_FONT, TOOL_HUD } from './toolbarStyles';

export const PASSES_LAYOUT = {
    SECTION_GAP_PX: 10,
    CARD_PADDING_PX: 12,
    CARD_GAP_PX: 10,
    ROW_GAP_PX: 6,
    COUNTDOWN_SIZE_PX: 22,
    LEG_TIME_SIZE_PX: 16,
    HEADLINE_SIZE_PX: 18,
    BAR_HEIGHT_PX: 4,
    BAR_HEIGHT_COMPACT_PX: 3,
    BADGE_PADDING_X_PX: 6,
    ACTIVE_EDGE_WIDTH_PX: 2,
} as const;

export const passesMutedTextStyle: CSSProperties = {
    fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_MUTED,
    fontVariantNumeric: 'tabular-nums',
    minWidth: 0,
};

export const passesNumericStyle: CSSProperties = {
    fontFamily: HUD_FONT.NUMERIC,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
};

export const passesLabelStyle: CSSProperties = {
    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_DIM,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
};

export const passesCardStyle = (isHighlighted: boolean): CSSProperties => ({
    display: 'flex',
    flexDirection: 'column',
    gap: `${PASSES_LAYOUT.CARD_GAP_PX}px`,
    padding: `${PASSES_LAYOUT.CARD_PADDING_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    border: `1px solid ${isHighlighted ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER}`,
    background: HUD_COLORS.HEADER_FILL,
    flexShrink: 0,
});

export const passesBadgeStyle: CSSProperties = {
    ...passesLabelStyle,
    color: HUD_COLORS.ACCENT,
    padding: `0 ${PASSES_LAYOUT.BADGE_PADDING_X_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    border: `1px solid ${HUD_COLORS.ACCENT}`,
    background: HUD_COLORS.ACCENT_FILL,
};

export const passesElevationBarTrackStyle = (heightPx: number): CSSProperties => ({
    height: `${heightPx}px`,
    borderRadius: `${heightPx}px`,
    background: HUD_COLORS.BORDER_MUTED,
    overflow: 'hidden',
    minWidth: 0,
});

export const passesElevationBarFillStyle = (fraction: number): CSSProperties => ({
    width: `${fraction * 100}%`,
    height: '100%',
    borderRadius: 'inherit',
    background: HUD_COLORS.ACCENT,
});

export const passesDividerStyle: CSSProperties = {
    alignSelf: 'stretch',
    width: 1,
    background: HUD_COLORS.DIVIDER,
    flexShrink: 0,
};
