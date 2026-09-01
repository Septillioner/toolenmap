import React from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, type LucideIcon } from 'lucide-react';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_LAYERS,
    HUD_MOBILE,
    hudSectionSurfaceStyle,
} from '../toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const EXPAND_PREFIX = 'Expand';
const COLLAPSE_PREFIX = 'Collapse';

export interface LayerVisibility {
    isVisible: boolean;
    onToggle: () => void;
    showTitle: string;
    hideTitle: string;
}

interface LayerSectionProps {
    label: string;
    icon: LucideIcon;
    /** One line of state read straight from the collapsed row. */
    summary: string;
    isExpanded: boolean;
    onExpandedChange: (isExpanded: boolean) => void;
    isCompact: boolean;
    /** Omitted by a layer without a master switch (Earth). */
    visibility?: LayerVisibility;
    children: React.ReactNode;
}

const eyeButtonStyle = (isVisible: boolean, isCompact: boolean): React.CSSProperties => {
    const sizePx = isCompact ? HUD_MOBILE.MIN_HIT_TARGET_PX : HUD_MOBILE.MIN_HIT_TARGET_PX / 2;
    return {
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: 'none',
        borderRadius: `${HUD_LAYERS.HEADER_RADIUS_PX}px`,
        color: isVisible ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM,
        cursor: 'pointer',
        outline: 'none',
        touchAction: 'manipulation',
    };
};

/**
 * One collapsible layer inside the Layers panel. The master switch lives beside
 * the disclosure control rather than inside the body, so a layer can be hidden
 * without opening it and its settings survive the round trip.
 */
const LayerSection: React.FC<LayerSectionProps> = ({
    label,
    icon: Icon,
    summary,
    isExpanded,
    onExpandedChange,
    isCompact,
    visibility,
    children,
}) => {
    const Chevron = isExpanded ? ChevronDown : ChevronRight;
    const isDimmed = visibility != null && !visibility.isVisible;
    const headerMinHeightPx = isCompact ? HUD_MOBILE.MIN_HIT_TARGET_PX : 0;

    return (
        <section
            aria-label={label}
            style={{
                ...hudSectionSurfaceStyle(),
                padding: `${HUD_LAYERS.HEADER_PADDING_Y_PX}px ${HUD_LAYERS.HEADER_PADDING_X_PX}px`,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: `${HUD_LAYERS.HEADER_GAP_PX}px`,
                    minHeight: `${headerMinHeightPx}px`,
                }}
            >
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={() => onExpandedChange(!isExpanded)}
                    aria-expanded={isExpanded}
                    title={`${isExpanded ? COLLAPSE_PREFIX : EXPAND_PREFIX} ${label}`}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: `${HUD_LAYERS.HEADER_GAP_PX}px`,
                        flex: 1,
                        minWidth: 0,
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        color: HUD_COLORS.TEXT,
                        fontFamily: 'inherit',
                        textAlign: 'left',
                        cursor: 'pointer',
                        outline: 'none',
                        opacity: isDimmed ? HUD_FONT.MUTED_OPACITY : 1,
                    }}
                >
                    <Chevron size={HUD_LAYERS.CHEVRON_SIZE_PX} aria-hidden />
                    <Icon size={HUD_LAYERS.ICON_SIZE_PX} aria-hidden />
                    <span
                        style={{
                            fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                            fontWeight: 600,
                            flexShrink: 0,
                        }}
                    >
                        {label}
                    </span>
                    <span
                        style={{
                            flex: 1,
                            minWidth: 0,
                            textAlign: 'right',
                            fontSize: `${HUD_LAYERS.SUB_LABEL_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT_DIM,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {summary}
                    </span>
                </button>

                {visibility && (
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        onClick={visibility.onToggle}
                        aria-pressed={visibility.isVisible}
                        title={visibility.isVisible ? visibility.hideTitle : visibility.showTitle}
                        style={eyeButtonStyle(visibility.isVisible, isCompact)}
                    >
                        {visibility.isVisible
                            ? <Eye size={HUD_LAYERS.EYE_SIZE_PX} />
                            : <EyeOff size={HUD_LAYERS.EYE_SIZE_PX} />}
                    </button>
                )}
            </div>

            {isExpanded && (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: `${HUD_LAYERS.BODY_GAP_PX}px`,
                        paddingTop: `${HUD_LAYERS.BODY_PADDING_TOP_PX}px`,
                    }}
                >
                    {children}
                </div>
            )}
        </section>
    );
};

export default LayerSection;
