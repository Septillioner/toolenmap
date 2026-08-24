import type { CSSProperties } from 'react';

export const TOOLBAR = {
    BUTTON_SIZE: 36,
    ICON_SIZE: 18,
    GAP: 8,
    BORDER_RADIUS: 10,
} as const;

export const toolbarButtonStyle = (active = false): CSSProperties => ({
    width: `${TOOLBAR.BUTTON_SIZE}px`,
    height: `${TOOLBAR.BUTTON_SIZE}px`,
    background: active ? 'rgba(60, 60, 80, 0.9)' : 'rgba(20, 20, 30, 0.6)',
    backdropFilter: 'blur(10px)',
    border: `1px solid ${active ? '#4db2ff' : 'rgba(255, 255, 255, 0.15)'}`,
    borderRadius: `${TOOLBAR.BORDER_RADIUS}px`,
    color: active ? '#4db2ff' : 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    padding: 0,
});
