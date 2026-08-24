import React from 'react';
import { Globe, Grid3x3, Moon } from 'lucide-react';
import {
    BORDER_OPTIONS,
    EARTH_LAYER_OPTIONS,
    type BorderMode,
    type EarthLayerMode,
} from '../../../../types/earth';

interface LayerPanelProps {
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
}

const sectionLabelStyle: React.CSSProperties = {
    fontSize: '10px',
    textTransform: 'uppercase',
    color: '#888',
    marginBottom: '6px',
    letterSpacing: '1px',
};

const optionButtonStyle = (isActive: boolean): React.CSSProperties => ({
    padding: '7px 6px',
    borderRadius: '8px',
    background: isActive ? 'rgba(77, 178, 255, 0.2)' : 'rgba(255,255,255,0.05)',
    border: `1px solid ${isActive ? '#4db2ff' : 'transparent'}`,
    cursor: 'pointer',
    textAlign: 'center',
    fontSize: '11px',
    color: 'white',
});

const layerIcon = (id: EarthLayerMode) => (id === 'black' ? Moon : Globe);

const LayerPanel: React.FC<LayerPanelProps> = ({
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
}) => (
    <div
        style={{
            position: 'absolute',
            bottom: '44px',
            left: 0,
            width: '220px',
            background: 'rgba(20, 20, 30, 0.9)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '12px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            color: 'white',
            fontFamily: 'system-ui, sans-serif',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
        }}
    >
        <div style={sectionLabelStyle}>Map Configuration</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {EARTH_LAYER_OPTIONS.map((layer) => {
                const isActive = earthLayer === layer.id;
                const Icon = layerIcon(layer.id);
                return (
                    <button
                        key={layer.id}
                        type="button"
                        onClick={() => onEarthLayerChange(layer.id)}
                        title={layer.description}
                        style={optionButtonStyle(isActive)}
                    >
                        <Icon size={14} style={{ display: 'block', margin: '0 auto 4px' }} />
                        {layer.label}
                    </button>
                );
            })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {BORDER_OPTIONS.map((border) => {
                const isActive = borderMode === border.id;
                return (
                    <button
                        key={border.id}
                        type="button"
                        onClick={() => onBorderModeChange(border.id)}
                        title={border.description}
                        style={optionButtonStyle(isActive)}
                    >
                        {border.label}
                    </button>
                );
            })}
        </div>

        <div>
            <button
                type="button"
                onClick={() => onWireframeChange(!wireframeEnabled)}
                title="Toggle latitude/longitude grid"
                style={optionButtonStyle(wireframeEnabled)}
            >
                <Grid3x3 size={14} style={{ display: 'block', margin: '0 auto 4px' }} />
                Lat/Long
            </button>
        </div>
    </div>
);

export default LayerPanel;
