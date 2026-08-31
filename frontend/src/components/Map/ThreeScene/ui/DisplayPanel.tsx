import React, { useState } from 'react';
import { Ban, CircleDashed, Crosshair, Globe, Grid3x3, Map, Moon, Orbit, Sparkles, Star } from 'lucide-react';
import { CONFIG } from '../../../../config';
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
import { useSelectedSatelliteOnlyFilter } from '../hooks/useSelectedSatelliteOnlyFilter';
import HudBottomSheet from './HudBottomSheet';
import HudSectionHeader from './HudSectionHeader';
import {
    DROPUP,
    HUD_COLORS,
    HUD_DISPLAY_PANEL,
    HUD_FONT,
    HUD_LEGEND,
    dropupAboveTriggerStyle,
    dropupButtonStyle,
    hudAboveClockBottomCss,
    hudAboveStripMaxHeightCss,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';

const PANEL_LABEL = 'Display';
const EARTH_SECTION_LABEL = 'Earth layer';
const BORDER_SECTION_LABEL = 'Borders';
const GRID_SECTION_LABEL = 'Grid';
const COLOR_SECTION_LABEL = 'Satellite color';
const VISIBILITY_SECTION_LABEL = 'Satellite visibility';
const ORBIT_SECTION_LABEL = 'Orbits';
const SELECTED_ONLY_LABEL = 'Only selected';
const SELECTED_ONLY_TITLE = 'Show only the selected satellite and hide the rest';
const SELECTED_ONLY_NO_TARGET_TITLE = 'Select a satellite first';
const ALL_ORBITS_SELECTED_ONLY_TITLE = 'Unavailable while only the selected satellite is shown';
const GRID_LABEL = 'Lat/Long';
const GRID_TITLE = 'Toggle latitude/longitude grid';
const SHOW_ALL_ORBITS_LABEL = 'Show orbits';
const HIDE_ALL_ORBITS_LABEL = 'Hide orbits';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const STARS_SECTION_LABEL = 'Stars';
const SHOW_STARS_LABEL = 'Show stars';
const HIDE_STARS_LABEL = 'Hide stars';
const STARS_POV_ONLY_TITLE = 'Stars are drawn in the observer POV sky';
const LIMITING_MAGNITUDE_LABEL = 'Limiting magnitude';
const LIMITING_MAGNITUDE_STEP = 0.5;
const MAGNITUDE_DECIMALS = 1;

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

const sectionStackStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    flexWrap: 'nowrap',
    gap: `${HUD_DISPLAY_PANEL.SECTION_GAP_PX}px`,
};

const optionRowStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: `${HUD_DISPLAY_PANEL.OPTION_GAP_PX}px`,
};

export type DisplayPanelVariant = 'dropup' | 'sheet';

interface DisplayPanelProps {
    /** Desktop opens above the toolbar trigger; compact opens as a bottom sheet. */
    variant: DisplayPanelVariant;
    /** Sheet only: a drag down past the peek state closes the panel. */
    onClose?: () => void;
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    colorMode: SatelliteColorMode;
    allOrbitsEnabled: boolean;
    starsEnabled: boolean;
    starLimitingMagnitude: number;
    /** Stars only render in the observer POV sky; the controls read disabled elsewhere. */
    canShowStars: boolean;
    onStarsToggle: () => void;
    onStarLimitingMagnitudeChange: (magnitude: number) => void;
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
    variant,
    onClose,
    earthLayer,
    borderMode,
    wireframeEnabled,
    colorMode,
    allOrbitsEnabled,
    starsEnabled,
    starLimitingMagnitude,
    canShowStars,
    onStarsToggle,
    onStarLimitingMagnitudeChange,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    onColorModeChange,
    onAllOrbitsToggle,
}) => {
    const [isSheetExpanded, setIsSheetExpanded] = useState(true);
    const selectedOnlyFilter = useSelectedSatelliteOnlyFilter();
    const canToggleSelectedOnly = selectedOnlyFilter.hasTarget || selectedOnlyFilter.isEnabled;

    const earthSection = (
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
    );

    const remainingSections = (
        <>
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

            <DisplaySection label={VISIBILITY_SECTION_LABEL}>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    aria-pressed={selectedOnlyFilter.isEnabled}
                    aria-label={SELECTED_ONLY_LABEL}
                    disabled={!canToggleSelectedOnly}
                    onClick={selectedOnlyFilter.onToggle}
                    title={canToggleSelectedOnly
                        ? SELECTED_ONLY_TITLE
                        : SELECTED_ONLY_NO_TARGET_TITLE}
                    style={dropupButtonStyle(selectedOnlyFilter.isEnabled, !canToggleSelectedOnly)}
                >
                    <Crosshair size={DROPUP.ICON_SIZE_PX} />
                    {SELECTED_ONLY_LABEL}
                </button>
            </DisplaySection>

            <DisplaySection label={ORBIT_SECTION_LABEL}>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    aria-pressed={allOrbitsEnabled}
                    aria-label={SHOW_ALL_ORBITS_LABEL}
                    disabled={selectedOnlyFilter.isEnabled}
                    onClick={onAllOrbitsToggle}
                    title={selectedOnlyFilter.isEnabled
                        ? ALL_ORBITS_SELECTED_ONLY_TITLE
                        : (allOrbitsEnabled ? HIDE_ALL_ORBITS_LABEL : SHOW_ALL_ORBITS_LABEL)}
                    style={dropupButtonStyle(allOrbitsEnabled, selectedOnlyFilter.isEnabled)}
                >
                    <Orbit size={DROPUP.ICON_SIZE_PX} />
                    {SHOW_ALL_ORBITS_LABEL}
                </button>
            </DisplaySection>

            <DisplaySection label={STARS_SECTION_LABEL}>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    aria-pressed={starsEnabled}
                    aria-label={SHOW_STARS_LABEL}
                    disabled={!canShowStars}
                    onClick={onStarsToggle}
                    title={canShowStars
                        ? (starsEnabled ? HIDE_STARS_LABEL : SHOW_STARS_LABEL)
                        : STARS_POV_ONLY_TITLE}
                    style={dropupButtonStyle(starsEnabled, !canShowStars)}
                >
                    <Star size={DROPUP.ICON_SIZE_PX} />
                    {SHOW_STARS_LABEL}
                </button>
                <label
                    style={{
                        ...optionRowStyle,
                        color: HUD_COLORS.TEXT_DIM,
                        fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    }}
                >
                    {`${LIMITING_MAGNITUDE_LABEL} ${starLimitingMagnitude.toFixed(MAGNITUDE_DECIMALS)}`}
                    <input
                        className={HUD_FOCUSABLE_CLASS}
                        type="range"
                        min={CONFIG.STARS.MIN_LIMITING_MAGNITUDE}
                        max={CONFIG.STARS.MAX_LIMITING_MAGNITUDE}
                        step={LIMITING_MAGNITUDE_STEP}
                        value={starLimitingMagnitude}
                        disabled={!canShowStars || !starsEnabled}
                        onChange={(event) => {
                            onStarLimitingMagnitudeChange(Number(event.target.value));
                        }}
                    />
                </label>
            </DisplaySection>
        </>
    );

    // The peek state is the earth layer row: the most used control, so a
    // collapsed sheet is still worth something instead of being pure chrome.
    if (variant === 'sheet') {
        return (
            <HudBottomSheet
                ariaLabel={PANEL_LABEL}
                bottomCss={hudAboveClockBottomCss()}
                isExpanded={isSheetExpanded}
                onExpandedChange={setIsSheetExpanded}
                onDismiss={onClose}
                collapsedContent={earthSection}
            >
                <div style={sectionStackStyle}>{remainingSections}</div>
            </HudBottomSheet>
        );
    }

    return (
        <div
            role="group"
            aria-label={PANEL_LABEL}
            style={{
                ...hudStripStyle(true),
                ...dropupAboveTriggerStyle('end'),
                ...sectionStackStyle,
                alignItems: 'stretch',
                padding: `${DROPUP.PADDING_PX * 2}px`,
                width: hudPanelMaxWidthCss(HUD_DISPLAY_PANEL.WIDTH_PX),
                maxWidth: hudPanelMaxWidthCss(HUD_DISPLAY_PANEL.WIDTH_PX),
                maxHeight: hudAboveStripMaxHeightCss(HUD_DISPLAY_PANEL.MAX_HEIGHT_PX),
                overflowY: 'auto',
                color: HUD_COLORS.TEXT,
            }}
        >
            {earthSection}
            {remainingSections}
        </div>
    );
};

export default DisplayPanel;
