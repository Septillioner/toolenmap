import React from 'react';
import { Ban, CircleDashed, Globe, Grid3x3, Map, Moon, Orbit, Sparkles } from 'lucide-react';
import {
    BORDER_OPTIONS,
    EARTH_LAYER_OPTIONS,
    type BorderMode,
    type EarthLayerMode,
} from '../../../../types/earth';
import { SATELLITE_COLOR_MODES, type SatelliteColorMode } from '../../../../types/satellite';
import {
    ALTITUDE_SPECTRUM_GEO_KM,
    ALTITUDE_SPECTRUM_LEO_MAX_KM,
    ALTITUDE_SPECTRUM_MIN_KM,
    INCLINATION_COLOR_MAX_DEG,
    INCLINATION_COLOR_MIN_DEG,
    SATELLITE_COLOR_MODE_SWATCH,
} from '../satellitePointColor';
import HudSectionHeader from './HudSectionHeader';
import {
    DROPUP,
    HUD_COLORS,
    HUD_DISPLAY_PANEL,
    HUD_LEGEND,
    dropupAboveTriggerStyle,
    dropupButtonStyle,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';

const PANEL_LABEL = 'Display';
const EARTH_SECTION_LABEL = 'Earth layer';
const BORDER_SECTION_LABEL = 'Borders';
const GRID_SECTION_LABEL = 'Grid';
const COLOR_SECTION_LABEL = 'Satellite color';
const ORBIT_SECTION_LABEL = 'Orbits';
const GRID_LABEL = 'Lat/Long';
const GRID_TITLE = 'Toggle latitude/longitude grid';
const SHOW_ALL_ORBITS_LABEL = 'Show orbits';
const HIDE_ALL_ORBITS_LABEL = 'Hide orbits';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

const COLOR_MODE_LABEL: Record<SatelliteColorMode, string> = {
    default: 'Default',
    inclination: 'Inclination',
    altitude: 'Altitude',
    group: 'Group',
};

const COLOR_MODE_TITLE: Record<SatelliteColorMode, string> = {
    default: 'Original satellite color',
    inclination: `Color by orbital inclination (${INCLINATION_COLOR_MIN_DEG}-${INCLINATION_COLOR_MAX_DEG} deg, red to blue)`,
    altitude: `Color by altitude (LEO ${ALTITUDE_SPECTRUM_MIN_KM}-${ALTITUDE_SPECTRUM_LEO_MAX_KM}, MEO, GEO ${ALTITUDE_SPECTRUM_GEO_KM}, HEO; red to blue)`,
    group: 'Color by selected Celestrak group',
};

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

const optionRowStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: `${HUD_DISPLAY_PANEL.OPTION_GAP_PX}px`,
};

interface DisplayPanelProps {
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    colorMode: SatelliteColorMode;
    allOrbitsEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
    onColorModeChange: (mode: SatelliteColorMode) => void;
    onAllOrbitsToggle: () => void;
}

const DisplaySection: React.FC<{ label: string; children: React.ReactNode }> = ({
    label,
    children,
}) => (
    <div role="group" aria-label={label}>
        <HudSectionHeader label={label} />
        <div style={optionRowStyle}>{children}</div>
    </div>
);

/**
 * One home for everything that changes what the map looks like. Replaces the
 * former Layers dropup, colour dropup and standalone orbits toggle.
 */
const DisplayPanel: React.FC<DisplayPanelProps> = ({
    earthLayer,
    borderMode,
    wireframeEnabled,
    colorMode,
    allOrbitsEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    onColorModeChange,
    onAllOrbitsToggle,
}) => (
    <div
        role="group"
        aria-label={PANEL_LABEL}
        style={{
            ...hudStripStyle(true),
            ...dropupAboveTriggerStyle('end'),
            flexDirection: 'column',
            alignItems: 'stretch',
            flexWrap: 'nowrap',
            gap: `${HUD_DISPLAY_PANEL.SECTION_GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX * 2}px`,
            width: hudPanelMaxWidthCss(HUD_DISPLAY_PANEL.WIDTH_PX),
            maxWidth: hudPanelMaxWidthCss(HUD_DISPLAY_PANEL.WIDTH_PX),
            color: HUD_COLORS.TEXT,
        }}
    >
        <DisplaySection label={EARTH_SECTION_LABEL}>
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
                        {layer.label}
                    </button>
                );
            })}
        </DisplaySection>

        <DisplaySection label={BORDER_SECTION_LABEL}>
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
                        {border.label}
                    </button>
                );
            })}
        </DisplaySection>

        <DisplaySection label={GRID_SECTION_LABEL}>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-pressed={wireframeEnabled}
                aria-label={GRID_LABEL}
                onClick={() => onWireframeChange(!wireframeEnabled)}
                title={GRID_TITLE}
                style={dropupButtonStyle(wireframeEnabled)}
            >
                <Grid3x3 size={DROPUP.ICON_SIZE_PX} />
                {GRID_LABEL}
            </button>
        </DisplaySection>

        <DisplaySection label={COLOR_SECTION_LABEL}>
            {SATELLITE_COLOR_MODES.map((mode) => {
                const isActive = colorMode === mode;
                return (
                    <button
                        key={mode}
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-pressed={isActive}
                        onClick={() => onColorModeChange(mode)}
                        title={COLOR_MODE_TITLE[mode]}
                        style={dropupButtonStyle(isActive)}
                    >
                        <span
                            aria-hidden
                            style={{
                                width: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                                height: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                                borderRadius: `${HUD_LEGEND.SWATCH_RADIUS_PX}px`,
                                background: SATELLITE_COLOR_MODE_SWATCH[mode],
                                flexShrink: 0,
                            }}
                        />
                        {COLOR_MODE_LABEL[mode]}
                    </button>
                );
            })}
        </DisplaySection>

        <DisplaySection label={ORBIT_SECTION_LABEL}>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-pressed={allOrbitsEnabled}
                aria-label={SHOW_ALL_ORBITS_LABEL}
                onClick={onAllOrbitsToggle}
                title={allOrbitsEnabled ? HIDE_ALL_ORBITS_LABEL : SHOW_ALL_ORBITS_LABEL}
                style={dropupButtonStyle(allOrbitsEnabled)}
            >
                <Orbit size={DROPUP.ICON_SIZE_PX} />
                {SHOW_ALL_ORBITS_LABEL}
            </button>
        </DisplaySection>
    </div>
);

export default DisplayPanel;
