import React from 'react';
import { Ban, CircleDashed, Globe, Grid3x3, Map, Moon, Sparkles } from 'lucide-react';
import {
    BORDER_OPTIONS,
    EARTH_LAYER_OPTIONS,
    type BorderMode,
    type EarthLayerMode,
} from '../../../../types/earth';
import {
    DROPUP,
    HUD_COLORS,
    HUD_SAFE_AREA,
    TOOLBAR,
    dropupAboveStripStyle,
    dropupButtonStyle,
    hudStripStyle,
    toolbarDividerStyle,
} from './toolbarStyles';
import { useViewportClamp } from './useViewportClamp';

interface LayerPanelProps {
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
    stackOffsetPx?: number;
}

const WIREFRAME_LABEL = 'Lat/Long';
const WIREFRAME_TITLE = 'Toggle latitude/longitude grid';
const VIEWPORT_INSET_PX = TOOLBAR.LEFT_OFFSET * 2;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

const layerIcon = (id: EarthLayerMode) => {
    if (id === 'black') {
        return Moon;
    }
    if (id === 'neon') {
        return Sparkles;
    }
    return Globe;
};

const borderIcon = (id: BorderMode) => {
    if (id === 'none') {
        return Ban;
    }
    if (id === 'outline') {
        return CircleDashed;
    }
    return Map;
};

const groupStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: `${DROPUP.GROUP_GAP_PX}px`,
    flexShrink: 0,
};

const GroupDivider: React.FC = () => (
    <div aria-hidden style={toolbarDividerStyle()} />
);

const LayerPanel: React.FC<LayerPanelProps> = ({
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    stackOffsetPx = 0,
}) => {
    const { clampRef, clampStyle } = useViewportClamp();

    return (
    <div
        ref={clampRef}
        role="group"
        aria-label="Map configuration"
        style={{
            ...hudStripStyle(true),
            ...dropupAboveStripStyle(stackOffsetPx),
            ...clampStyle,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX}px`,
            maxWidth: `calc(100vw - ${VIEWPORT_INSET_PX}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT})`,
            flexWrap: 'wrap',
            color: HUD_COLORS.TEXT,
        }}
    >
        <div style={groupStyle} role="group" aria-label="Earth layer">
            {EARTH_LAYER_OPTIONS.map((layer) => {
                const isActive = earthLayer === layer.id;
                const Icon = layerIcon(layer.id);
                return (
                    <button
                        key={layer.id}
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-pressed={isActive}
                        aria-label={layer.label}
                        onClick={() => onEarthLayerChange(layer.id)}
                        title={layer.description ?? layer.label}
                        style={dropupButtonStyle(isActive)}
                    >
                        <Icon size={DROPUP.ICON_SIZE_PX} />
                    </button>
                );
            })}
        </div>

        <GroupDivider />

        <div style={groupStyle} role="group" aria-label="Borders">
            {BORDER_OPTIONS.map((border) => {
                const isActive = borderMode === border.id;
                const Icon = borderIcon(border.id);
                return (
                    <button
                        key={border.id}
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-pressed={isActive}
                        aria-label={border.label}
                        onClick={() => onBorderModeChange(border.id)}
                        title={border.description ?? border.label}
                        style={dropupButtonStyle(isActive)}
                    >
                        <Icon size={DROPUP.ICON_SIZE_PX} />
                    </button>
                );
            })}
        </div>

        <GroupDivider />

        <div style={groupStyle}>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-pressed={wireframeEnabled}
                aria-label={WIREFRAME_LABEL}
                onClick={() => onWireframeChange(!wireframeEnabled)}
                title={WIREFRAME_TITLE}
                style={dropupButtonStyle(wireframeEnabled)}
            >
                <Grid3x3 size={DROPUP.ICON_SIZE_PX} />
            </button>
        </div>
    </div>
    );
};

export default LayerPanel;
