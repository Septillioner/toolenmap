import React from 'react';
import { ChevronLeft } from 'lucide-react';
import {
    HUD_COLORS,
    HUD_DOCK,
    HUD_FONT,
    HUD_MOBILE,
    TOOLBAR,
    hudNumericTextStyle,
} from './toolbarStyles';

const BORDER_NONE = 'none';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const TAB_BORDER_RADIUS = `${TOOLBAR.BORDER_RADIUS}px 0 0 ${TOOLBAR.BORDER_RADIUS}px`;

interface DockTabButtonProps {
    title: string;
    icon: React.ReactNode;
    /** Reports state while the surface it opens is closed (selected group count). */
    badge?: string;
    isOpen: boolean;
    onClick: () => void;
    /** Set when the tab is a flex child of the dock instead of a corner element. */
    alignSelf?: React.CSSProperties['alignSelf'];
}

/**
 * Bottom-right corner toggle for the satellite groups surface. Shared by the
 * desktop dock and the compact bottom sheet so the entry point never moves.
 */
const DockTabButton: React.FC<DockTabButtonProps> = ({
    title,
    icon,
    badge,
    isOpen,
    onClick,
    alignSelf,
}) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        onClick={onClick}
        title={title}
        aria-expanded={isOpen}
        style={{
            width: `${HUD_DOCK.TAB_WIDTH_PX}px`,
            minWidth: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
            minHeight: `${HUD_DOCK.TAB_MIN_HEIGHT_PX}px`,
            alignSelf,
            background: HUD_COLORS.SURFACE,
            backdropFilter: `blur(${TOOLBAR.STRIP_BLUR_PX}px)`,
            borderTop: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            borderLeft: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            borderRight: isOpen ? BORDER_NONE : `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            borderRadius: TAB_BORDER_RADIUS,
            color: isOpen ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: `${HUD_DOCK.TAB_GAP_PX}px`,
            padding: `${HUD_DOCK.TAB_PADDING_Y_PX}px ${HUD_DOCK.TAB_PADDING_X_PX}px`,
            transition: 'all 0.2s ease',
            outline: 'none',
            pointerEvents: 'auto',
            touchAction: 'manipulation',
        }}
    >
        <ChevronLeft
            size={HUD_DOCK.TAB_CHEVRON_SIZE_PX}
            style={{
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease',
            }}
        />
        {icon}
        {badge != null && (
            <span
                style={{
                    ...hudNumericTextStyle(isOpen ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED),
                    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    fontWeight: 600,
                }}
            >
                {badge}
            </span>
        )}
    </button>
);

export default DockTabButton;
