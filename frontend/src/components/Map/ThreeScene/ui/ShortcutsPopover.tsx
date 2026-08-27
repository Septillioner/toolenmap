import React from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    dropupAboveStripStyle,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';
import { useViewportClamp } from './useViewportClamp';

export const SHORTCUTS_ARIA_LABEL = 'Shortcuts';
export const SHORTCUTS_TITLE = 'Shortcuts';

export const SHORTCUT_ROWS = [
    { gesture: 'Click satellite', effect: 'select' },
    { gesture: 'Click Earth', effect: 'set observer' },
    { gesture: 'Press ?', effect: 'toggle this list' },
] as const;

const POPOVER_WIDTH_PX = 240;
const POPOVER_PADDING_PX = 12;
const SECTION_LABEL = 'Shortcuts';

interface ShortcutsPopoverProps {
    stackOffsetPx?: number;
}

const ShortcutsPopover: React.FC<ShortcutsPopoverProps> = ({ stackOffsetPx = 0 }) => {
    const { clampRef, clampStyle } = useViewportClamp();

    return (
    <div
        ref={clampRef}
        role="dialog"
        aria-label={SHORTCUTS_ARIA_LABEL}
        style={{
            ...hudStripStyle(true),
            ...dropupAboveStripStyle(stackOffsetPx),
            ...clampStyle,
            width: `${POPOVER_WIDTH_PX}px`,
            maxWidth: hudPanelMaxWidthCss(POPOVER_WIDTH_PX),
            padding: `${POPOVER_PADDING_PX}px`,
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: `${DROPUP.GAP_PX * 2}px`,
            color: HUD_COLORS.TEXT,
            boxSizing: 'border-box',
        }}
    >
        <div
            style={{
                fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
                textTransform: 'uppercase',
                color: HUD_COLORS.TEXT_MUTED,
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
                    gap: `${DROPUP.GAP_PX * 2}px`,
                    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                }}
            >
                <span style={{ color: HUD_COLORS.TEXT_MUTED }}>{row.gesture}</span>
                <span style={{ color: HUD_COLORS.ACCENT, whiteSpace: 'nowrap' }}>{row.effect}</span>
            </div>
        ))}
    </div>
    );
};

export default ShortcutsPopover;
