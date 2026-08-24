import React from 'react';

export const SHORTCUTS_ARIA_LABEL = 'Shortcuts';
export const SHORTCUTS_TITLE = 'Shortcuts';

export const SHORTCUT_ROWS = [
    { gesture: 'Click satellite', effect: 'select' },
    { gesture: 'Double-click satellite', effect: 'focus' },
    { gesture: 'Click Earth', effect: 'coordinates' },
    { gesture: 'Double-click Earth', effect: 'reset view' },
] as const;

const POPOVER_WIDTH_PX = 240;
const POPOVER_BOTTOM_OFFSET_PX = 44;
const POPOVER_PADDING_PX = 12;
const POPOVER_GAP_PX = 8;
const POPOVER_BORDER_RADIUS_PX = 12;
const SECTION_LABEL = 'Shortcuts';
const SECTION_LABEL_SIZE_PX = 10;
const ROW_FONT_SIZE_PX = 12;
const GESTURE_COLOR = '#ccc';
const EFFECT_COLOR = '#4db2ff';

const ShortcutsPopover: React.FC = () => (
    <div
        style={{
            position: 'absolute',
            bottom: `${POPOVER_BOTTOM_OFFSET_PX}px`,
            left: 0,
            width: `${POPOVER_WIDTH_PX}px`,
            background: 'rgba(20, 20, 30, 0.9)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: `${POPOVER_BORDER_RADIUS_PX}px`,
            padding: `${POPOVER_PADDING_PX}px`,
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            color: 'white',
            fontFamily: 'system-ui, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            gap: `${POPOVER_GAP_PX}px`,
        }}
    >
        <div
            style={{
                fontSize: `${SECTION_LABEL_SIZE_PX}px`,
                textTransform: 'uppercase',
                color: '#888',
                letterSpacing: '1px',
            }}
        >
            {SECTION_LABEL}
        </div>
        {SHORTCUT_ROWS.map((row) => (
            <div
                key={row.gesture}
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: `${POPOVER_GAP_PX}px`,
                    fontSize: `${ROW_FONT_SIZE_PX}px`,
                }}
            >
                <span style={{ color: GESTURE_COLOR }}>{row.gesture}</span>
                <span style={{ color: EFFECT_COLOR, whiteSpace: 'nowrap' }}>{row.effect}</span>
            </div>
        ))}
    </div>
);

export default ShortcutsPopover;
