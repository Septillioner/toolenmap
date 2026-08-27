import type { CSSProperties } from 'react';
import { CONFIG } from '../../../../config';
import { hexColorToCss } from '../satellitePointColor';
import type {
    SelectedOverlayId,
    SelectedOverlayVisibility,
} from '../hooks/useSelectedOverlayVisibility';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_LEGEND,
    HUD_MOBILE,
    HUD_OVERLAY_LEGEND,
    hudStripStyle,
} from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const GROUP_LABEL = 'Selected satellite overlays';
const HIDE_PREFIX = 'Hide';
const SHOW_PREFIX = 'Show';

interface OverlayLegendItem {
    id: SelectedOverlayId;
    label: string;
    color: number;
}

const OVERLAY_LEGEND_ITEMS: readonly OverlayLegendItem[] = [
    { id: 'orbit', label: 'Orbit', color: CONFIG.ORBIT.SELECTED_COLOR },
    { id: 'groundTrack', label: 'Ground track', color: CONFIG.GROUND_TRACK.COLOR },
    { id: 'nadir', label: 'Nadir', color: CONFIG.NADIR.COLOR },
    { id: 'footprint', label: 'Footprint', color: CONFIG.FOOTPRINT.COLOR },
    { id: 'trail', label: 'Trail', color: CONFIG.TRAIL.COLOR },
];

type OverlayToggleLayout = 'stack' | 'wrap';

interface OverlayToggleButtonsProps {
    visibility: SelectedOverlayVisibility;
    onToggle: (id: SelectedOverlayId) => void;
    layout?: OverlayToggleLayout;
}

interface OverlayLegendProps {
    visibility: SelectedOverlayVisibility;
    onToggle: (id: SelectedOverlayId) => void;
}

const overlayToggleTitle = (label: string, isVisible: boolean): string => {
    const noun = label.toLowerCase();
    return isVisible ? `${HIDE_PREFIX} ${noun}` : `${SHOW_PREFIX} ${noun}`;
};

const overlayLegendRowStyle = (isActive: boolean, layout: OverlayToggleLayout): CSSProperties => ({
    height: layout === 'wrap'
        ? `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`
        : `${HUD_OVERLAY_LEGEND.ROW_HEIGHT_PX}px`,
    padding: `0 ${HUD_OVERLAY_LEGEND.ROW_PADDING_X_PX}px`,
    borderRadius: `${HUD_OVERLAY_LEGEND.ROW_RADIUS_PX}px`,
    background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: `${isActive ? DROPUP.ACTIVE_BORDER_WIDTH_PX : HUD_OVERLAY_LEGEND.INACTIVE_BORDER_WIDTH_PX}px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: `${HUD_LEGEND.ROW_SIZE_PX}px`,
    fontFamily: HUD_FONT.FAMILY,
    color: HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    gap: `${HUD_OVERLAY_LEGEND.ROW_GAP_PX}px`,
    whiteSpace: 'nowrap',
    flexShrink: 0,
    outline: 'none',
    boxSizing: 'border-box',
    width: layout === 'stack' ? '100%' : 'auto',
    opacity: isActive ? HUD_OVERLAY_LEGEND.ACTIVE_OPACITY : HUD_OVERLAY_LEGEND.INACTIVE_OPACITY,
    pointerEvents: 'auto',
    touchAction: 'manipulation',
    minHeight: layout === 'wrap'
        ? `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`
        : `${HUD_OVERLAY_LEGEND.ROW_HEIGHT_PX}px`,
});

export const OverlayToggleButtons = ({
    visibility,
    onToggle,
    layout = 'stack',
}: OverlayToggleButtonsProps) => (
    <div
        role="group"
        aria-label={GROUP_LABEL}
        style={{
            display: 'flex',
            flexDirection: layout === 'stack' ? 'column' : 'row',
            flexWrap: layout === 'wrap' ? 'wrap' : 'nowrap',
            alignItems: layout === 'stack' ? 'stretch' : 'center',
            gap: `${HUD_OVERLAY_LEGEND.ROW_GAP_PX}px`,
        }}
    >
        {OVERLAY_LEGEND_ITEMS.map((item) => {
            const isVisible = visibility[item.id];
            const title = overlayToggleTitle(item.label, isVisible);
            return (
                <button
                    key={item.id}
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    aria-pressed={isVisible}
                    aria-label={title}
                    title={title}
                    onClick={() => onToggle(item.id)}
                    style={overlayLegendRowStyle(isVisible, layout)}
                >
                    <span
                        aria-hidden
                        style={{
                            width: `${HUD_OVERLAY_LEGEND.SWATCH_SIZE_PX}px`,
                            height: `${HUD_OVERLAY_LEGEND.SWATCH_SIZE_PX}px`,
                            borderRadius: `${HUD_OVERLAY_LEGEND.SWATCH_RADIUS_PX}px`,
                            background: hexColorToCss(item.color),
                            flexShrink: 0,
                        }}
                    />
                    <span>{item.label}</span>
                </button>
            );
        })}
    </div>
);

const OverlayLegend = ({ visibility, onToggle }: OverlayLegendProps) => (
    <div
        style={{
            ...hudStripStyle(true),
            pointerEvents: 'auto',
            touchAction: 'manipulation',
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: `${HUD_OVERLAY_LEGEND.ROW_GAP_PX}px`,
            padding: `${HUD_OVERLAY_LEGEND.PADDING_Y_PX}px ${HUD_OVERLAY_LEGEND.PADDING_X_PX}px`,
            color: HUD_COLORS.TEXT,
            userSelect: 'none',
        }}
    >
        <OverlayToggleButtons visibility={visibility} onToggle={onToggle} />
    </div>
);

export default OverlayLegend;
