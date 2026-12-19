import React from 'react';
import { X } from 'lucide-react';
import { HUD_COLORS, HUD_DOCK, HUD_MOBILE } from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';

interface HudCloseButtonProps {
    onClick: () => void;
    label: string;
}

const HudCloseButton: React.FC<HudCloseButtonProps> = ({ onClick, label }) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        onClick={onClick}
        aria-label={label}
        title={label}
        style={{
            background: 'none',
            border: 'none',
            color: HUD_COLORS.TEXT_MUTED,
            cursor: 'pointer',
            padding: `${HUD_MOBILE.CLOSE_HIT_PADDING_PX}px`,
            display: 'flex',
            outline: 'none',
            flexShrink: 0,
            minWidth: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
            minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            touchAction: 'manipulation',
        }}
    >
        <X size={HUD_DOCK.CLOSE_ICON_SIZE_PX} aria-hidden />
    </button>
);

export default HudCloseButton;
