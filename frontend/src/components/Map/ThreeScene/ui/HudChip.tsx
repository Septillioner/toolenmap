import React from 'react';
import { X } from 'lucide-react';
import { HUD_CHIP_TOKENS, HUD_COLORS, HUD_FONT } from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const REMOVE_PREFIX = 'Remove';

interface HudChipProps {
    label: string;
    isCompact: boolean;
    onRemove?: () => void;
}

const HudChip: React.FC<HudChipProps> = ({ label, isCompact, onRemove }) => {
    const heightPx = isCompact
        ? HUD_CHIP_TOKENS.HEIGHT_COMPACT_PX
        : HUD_CHIP_TOKENS.HEIGHT_PX;
    const body = (
        <>
            <span
                style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }}
            >
                {label}
            </span>
            {onRemove && <X size={HUD_CHIP_TOKENS.REMOVE_ICON_SIZE_PX} aria-hidden />}
        </>
    );
    const style: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        gap: `${HUD_CHIP_TOKENS.GAP_PX}px`,
        maxWidth: '100%',
        height: `${heightPx}px`,
        minHeight: `${heightPx}px`,
        padding: `0 ${HUD_CHIP_TOKENS.PADDING_X_PX}px`,
        borderRadius: `${HUD_CHIP_TOKENS.RADIUS_PX}px`,
        border: `1px solid ${HUD_COLORS.ACCENT}`,
        background: HUD_COLORS.ACCENT_FILL,
        color: HUD_COLORS.ACCENT,
        fontFamily: HUD_FONT.FAMILY,
        fontSize: `${HUD_CHIP_TOKENS.FONT_SIZE_PX}px`,
        fontWeight: 500,
        cursor: onRemove ? 'pointer' : 'default',
        outline: 'none',
        touchAction: 'manipulation',
        boxSizing: 'border-box',
    };

    if (!onRemove) {
        return <span style={style}>{body}</span>;
    }
    return (
        <button
            type="button"
            className={HUD_FOCUSABLE_CLASS}
            title={`${REMOVE_PREFIX} ${label}`}
            aria-label={`${REMOVE_PREFIX} ${label}`}
            onClick={onRemove}
            style={style}
        >
            {body}
        </button>
    );
};

export default HudChip;
