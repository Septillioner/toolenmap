import React from 'react';
import { Ban, CircleDashed, Globe, Grid3x3, Map, Moon } from 'lucide-react';
import {
    BORDER_OPTIONS,
    EARTH_LAYER_OPTIONS,
    type BorderMode,
    type EarthLayerMode,
} from '../../../../types/earth';
import {
    DROPUP,
    HUD_COLORS,
    TOOLBAR,
    dropupButtonStyle,
    hudStripStyle,
} from './toolbarStyles';

interface LayerPanelProps {
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
}

const BORDER_SHORT_LABEL: Record<BorderMode, string> = {
    countrylines: 'Country',
    outline: 'Outline',
    none: 'None',
};

const WIREFRAME_LABEL = 'Lat/Long';
const WIREFRAME_TITLE = 'Toggle latitude/longitude grid';
const VIEWPORT_INSET_PX = TOOLBAR.LEFT_OFFSET * 2;

const layerIcon = (id: EarthLayerMode) => (id === 'black' ? Moon : Globe);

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
    <div
        aria-hidden
        style={{
            width: `${DROPUP.DIVIDER_WIDTH_PX}px`,
            height: `${DROPUP.DIVIDER_HEIGHT_PX}px`,
            background: HUD_COLORS.DIVIDER,
            flexShrink: 0,
        }}
    />
);

const LayerPanel: React.FC<LayerPanelProps> = ({
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
}) => (
    <div
        role="group"
        aria-label="Map configuration"
        style={{
            ...hudStripStyle(true),
            position: 'absolute',
            left: 0,
            bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX}px`,
            maxWidth: `calc(100vw - ${VIEWPORT_INSET_PX}px)`,
            overflowX: 'auto',
            color: HUD_COLORS.TEXT,
            fontFamily: 'system-ui, sans-serif',
        }}
    >
        <div style={groupStyle}>
            {EARTH_LAYER_OPTIONS.map((layer) => {
                const isActive = earthLayer === layer.id;
                const Icon = layerIcon(layer.id);
                return (
                    <button
                        key={layer.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onEarthLayerChange(layer.id)}
                        title={layer.description}
                        style={dropupButtonStyle(isActive)}
                    >
                        <Icon size={DROPUP.ICON_SIZE_PX} />
                        {layer.label}
                    </button>
                );
            })}
        </div>

        <GroupDivider />

        <div style={groupStyle}>
            {BORDER_OPTIONS.map((border) => {
                const isActive = borderMode === border.id;
                const Icon = borderIcon(border.id);
                return (
                    <button
                        key={border.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onBorderModeChange(border.id)}
                        title={border.description ?? border.label}
                        style={dropupButtonStyle(isActive)}
                    >
                        <Icon size={DROPUP.ICON_SIZE_PX} />
                        {BORDER_SHORT_LABEL[border.id]}
                    </button>
                );
            })}
        </div>

        <GroupDivider />

        <div style={groupStyle}>
            <button
                type="button"
                aria-pressed={wireframeEnabled}
                onClick={() => onWireframeChange(!wireframeEnabled)}
                title={WIREFRAME_TITLE}
                style={dropupButtonStyle(wireframeEnabled)}
            >
                <Grid3x3 size={DROPUP.ICON_SIZE_PX} />
                {WIREFRAME_LABEL}
            </button>
        </div>
    </div>
);

export default LayerPanel;
