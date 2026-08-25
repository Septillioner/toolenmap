import React from 'react';
import { SATELLITE_COLOR_MODES, type SatelliteColorMode } from '../../../../types/satellite';
import {
    ALTITUDE_SPECTRUM_GEO_KM,
    ALTITUDE_SPECTRUM_LEO_MAX_KM,
    ALTITUDE_SPECTRUM_MIN_KM,
    INCLINATION_COLOR_MAX_DEG,
    INCLINATION_COLOR_MIN_DEG,
    SATELLITE_COLOR_MODE_SWATCH,
} from '../satellitePointColor';
import {
    DROPUP,
    HUD_COLORS,
    dropupButtonStyle,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';
import { useViewportClamp } from './useViewportClamp';

interface ColorModeDropupProps {
    colorMode: SatelliteColorMode;
    onColorModeChange: (mode: SatelliteColorMode) => void;
}

const COLOR_MODE_GROUP_LABEL = 'Satellite color';
const SWATCH_SIZE_PX = 8;
const SWATCH_RADIUS_PX = 2;
const COLOR_DROPUP_MAX_WIDTH_PX = 360;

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

const ColorModeDropup: React.FC<ColorModeDropupProps> = ({
    colorMode,
    onColorModeChange,
}) => {
    const { clampRef, clampStyle } = useViewportClamp();

    return (
    <div
        ref={clampRef}
        role="menu"
        aria-label={COLOR_MODE_GROUP_LABEL}
        style={{
            ...hudStripStyle(true),
            ...clampStyle,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX}px`,
            color: HUD_COLORS.TEXT,
            flexShrink: 0,
            flexWrap: 'wrap',
            maxWidth: hudPanelMaxWidthCss(COLOR_DROPUP_MAX_WIDTH_PX),
        }}
    >
        {SATELLITE_COLOR_MODES.map((mode) => {
            const isActive = colorMode === mode;
            return (
                <button
                    key={mode}
                    type="button"
                    className="hud-focusable"
                    role="menuitemradio"
                    aria-checked={isActive}
                    onClick={() => onColorModeChange(mode)}
                    title={COLOR_MODE_TITLE[mode]}
                    style={dropupButtonStyle(isActive)}
                >
                    <span
                        aria-hidden
                        style={{
                            width: `${SWATCH_SIZE_PX}px`,
                            height: `${SWATCH_SIZE_PX}px`,
                            borderRadius: `${SWATCH_RADIUS_PX}px`,
                            background: SATELLITE_COLOR_MODE_SWATCH[mode],
                            flexShrink: 0,
                        }}
                    />
                    {COLOR_MODE_LABEL[mode]}
                </button>
            );
        })}
    </div>
    );
};

export default ColorModeDropup;
