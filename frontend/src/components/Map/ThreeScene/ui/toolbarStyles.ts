import type { CSSProperties } from 'react';

export const TOOLBAR = {
    BUTTON_SIZE: 36,
    ICON_SIZE: 18,
    GAP: 4,
    BORDER_RADIUS: 8,
    STRIP_PADDING: 4,
    STRIP_RADIUS: 12,
    BOTTOM_OFFSET: 24,
    LEFT_OFFSET: 24,
    Z_INDEX: 1000,
    STRIP_BLUR_PX: 10,
} as const;

export const DROPUP = {
    OFFSET_PX: 8,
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
} as const;

export const HUD_COLORS = {
    SURFACE: 'rgba(20, 20, 30, 0.6)',
    SURFACE_SOLID: 'rgba(20, 20, 30, 0.9)',
    SURFACE_ACTIVE: 'rgba(60, 60, 80, 0.9)',
    SURFACE_HOVER: 'rgba(40, 40, 60, 0.8)',
    BORDER: 'rgba(255, 255, 255, 0.15)',
    BORDER_MUTED: 'rgba(255, 255, 255, 0.1)',
    ACCENT: '#4db2ff',
    ACCENT_FILL: 'rgba(77, 178, 255, 0.2)',
    TEXT: 'white',
    DIVIDER: 'rgba(255, 255, 255, 0.12)',
    SHADOW_STRIP: '0 4px 12px rgba(0,0,0,0.3)',
    SHADOW_DROPUP: '0 8px 32px rgba(0,0,0,0.5)',
} as const;

const STRIP_TRANSITION = 'all 0.2s ease';

export const hudStripStyle = (solid = false): CSSProperties => ({
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: `${TOOLBAR.GAP}px`,
    padding: `${TOOLBAR.STRIP_PADDING}px`,
    background: solid ? HUD_COLORS.SURFACE_SOLID : HUD_COLORS.SURFACE,
    backdropFilter: `blur(${solid ? DROPUP.BLUR_PX : TOOLBAR.STRIP_BLUR_PX}px)`,
    border: `1px solid ${solid ? HUD_COLORS.BORDER_MUTED : HUD_COLORS.BORDER}`,
    borderRadius: `${solid ? DROPUP.BORDER_RADIUS_PX : TOOLBAR.STRIP_RADIUS}px`,
    boxShadow: solid ? HUD_COLORS.SHADOW_DROPUP : HUD_COLORS.SHADOW_STRIP,
});

export const stripButtonStyle = (active = false): CSSProperties => ({
    width: `${TOOLBAR.BUTTON_SIZE}px`,
    height: `${TOOLBAR.BUTTON_SIZE}px`,
    background: active ? HUD_COLORS.SURFACE_ACTIVE : 'transparent',
    border: `1px solid ${active ? HUD_COLORS.ACCENT : 'transparent'}`,
    borderRadius: `${TOOLBAR.BORDER_RADIUS}px`,
    color: active ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: STRIP_TRANSITION,
    padding: 0,
    flexShrink: 0,
});

export const dropupButtonStyle = (isActive: boolean): CSSProperties => ({
    height: `${DROPUP.BUTTON_HEIGHT_PX}px`,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
    background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: `1px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    cursor: 'pointer',
    textAlign: 'center',
    fontSize: `${DROPUP.FONT_SIZE_PX}px`,
    color: HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    gap: `${DROPUP.BUTTON_GAP_PX}px`,
    whiteSpace: 'nowrap',
    flexShrink: 0,
});
