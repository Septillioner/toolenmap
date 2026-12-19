import React from 'react';
import {
    Ban,
    CircleDashed,
    Crosshair,
    Globe,
    Grid3x3,
    Map,
    Moon,
    Orbit,
    Satellite as SatelliteIcon,
    Sparkles,
    Star,
} from 'lucide-react';
import { CONFIG } from '../../../../../config';
import {
    BORDER_OPTIONS,
    EARTH_LAYER_OPTIONS,
    type BorderMode,
    type EarthLayerMode,
} from '../../../../../types/earth';
import { SATELLITE_COLOR_MODES, type SatelliteColorMode } from '../../../../../types/satellite';
import type { SatelliteGroupInfo } from '../../../../../services/api';
import type { ColorScaleLegendRow } from '../../satellitePointColor';
import {
    ALTITUDE_SPECTRUM_GEO_KM,
    ALTITUDE_SPECTRUM_LEO_MAX_KM,
    ALTITUDE_SPECTRUM_MIN_KM,
    INCLINATION_COLOR_MAX_DEG,
    INCLINATION_COLOR_MIN_DEG,
    SATELLITE_COLOR_MODE_SWATCH,
} from '../../satellitePointColor';
import { useSelectedSatelliteOnlyFilter } from '../../hooks/useSelectedSatelliteOnlyFilter';
import ColorScaleLegend from '../ColorScaleLegend';
import HudSectionHeader from '../HudSectionHeader';
import type { SelectedGroupChip } from '../GroupDockHeader';
import LayerSection from './LayerSection';
import SatelliteGroupPicker, { type SatelliteListStatus } from './SatelliteGroupPicker';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_LAYERS,
    dropupButtonStyle,
} from '../toolbarStyles';

export type LayerSectionId = 'earth' | 'satellites' | 'sky';

const EARTH_LABEL = 'Earth';
const SATELLITES_LABEL = 'Satellites';
const SKY_LABEL = 'Sky';

const EARTH_LAYER_SECTION_LABEL = 'Surface';
const BORDER_SECTION_LABEL = 'Borders';
const GRID_SECTION_LABEL = 'Grid';
const COLOR_SECTION_LABEL = 'Color';
const VISIBILITY_SECTION_LABEL = 'Filter';
const ORBIT_SECTION_LABEL = 'Orbits';
const GROUPS_SECTION_LABEL = 'Groups';
const STARS_SECTION_LABEL = 'Stars';
const SKY_GRID_SECTION_LABEL = 'Az/El grid';

const SATELLITES_SHOW_TITLE = 'Show satellites, orbits and overlays';
const SATELLITES_HIDE_TITLE = 'Hide satellites without losing the selection or groups';
const SKY_SHOW_TITLE = 'Show stars and the POV az/el grid';
const SKY_HIDE_TITLE = 'Hide stars and the POV az/el grid';
const SATELLITES_HIDDEN_SUMMARY = 'Hidden';
const SKY_HIDDEN_SUMMARY = 'Hidden';
const SKY_POV_ONLY_SUMMARY = 'Visible in POV';
const SUN_MOON_NOTE = 'Sun and Moon stay visible.';

const SELECTED_ONLY_LABEL = 'Only selected';
const SELECTED_ONLY_TITLE = 'Show only the selected satellite and hide the rest';
const SELECTED_ONLY_NO_TARGET_TITLE = 'Select a satellite first';
const ALL_ORBITS_SELECTED_ONLY_TITLE = 'Unavailable while only the selected satellite is shown';
const GRID_LABEL = 'Lat/Long';
const GRID_TITLE = 'Toggle latitude/longitude grid';
const SHOW_ALL_ORBITS_LABEL = 'Show orbits';
const HIDE_ALL_ORBITS_LABEL = 'Hide orbits';
const SHOW_STARS_LABEL = 'Show stars';
const HIDE_STARS_LABEL = 'Hide stars';
const STARS_POV_ONLY_TITLE = 'Stars are drawn in the observer POV sky';
const SKY_GRID_LABEL = 'Az/El grid';
const SKY_GRID_TITLE = 'Toggle the POV azimuth/elevation grid and horizon labels';
const SKY_GRID_POV_ONLY_TITLE = 'The az/el grid is drawn in the observer POV sky';
const LIMITING_MAGNITUDE_LABEL = 'Limiting magnitude';
const LIMITING_MAGNITUDE_STEP = 0.5;
const MAGNITUDE_DECIMALS = 1;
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
    gap: `${HUD_LAYERS.OPTION_GAP_PX}px`,
};

const OptionGroup: React.FC<{ label: string; children: React.ReactNode }> = ({
    label,
    children,
}) => (
    <div role="group" aria-label={label}>
        <HudSectionHeader label={label} />
        <div style={optionRowStyle}>{children}</div>
    </div>
);

const noteStyle: React.CSSProperties = {
    fontSize: `${HUD_LAYERS.SUB_LABEL_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_DIM,
};

export interface LayersPanelProps {
    isCompact: boolean;
    expandedSections: ReadonlySet<LayerSectionId>;
    onSectionExpandedChange: (sectionId: LayerSectionId, isExpanded: boolean) => void;

    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;

    satelliteLayerVisible: boolean;
    onSatelliteLayerVisibleChange: (isVisible: boolean) => void;
    colorMode: SatelliteColorMode;
    onColorModeChange: (mode: SatelliteColorMode) => void;
    allOrbitsEnabled: boolean;
    onAllOrbitsToggle: () => void;
    satelliteSummaryLabel: string;
    selectedChips: readonly SelectedGroupChip[];
    activeGroups: string[];
    onToggleGroup: (groupId: string) => void;
    onSetGroups: (groupIds: string[]) => void;
    groups: SatelliteGroupInfo[];
    groupsStatus: SatelliteListStatus;
    onRetryGroups: () => void;
    listStatus: SatelliteListStatus;
    satelliteCount: number;
    onRetryFetch: () => void;
    groupLegendRows: ColorScaleLegendRow[];

    skyLayerVisible: boolean;
    onSkyLayerVisibleChange: (isVisible: boolean) => void;
    starsEnabled: boolean;
    onStarsToggle: () => void;
    starLimitingMagnitude: number;
    onStarLimitingMagnitudeChange: (magnitude: number) => void;
    povGridVisible: boolean;
    onPovGridVisibleChange: (isVisible: boolean) => void;
    /** Sky visuals only exist inside the observer POV sky. */
    isPovActive: boolean;
}

/**
 * The single Layers surface: Earth, Satellites and Sky. Hiding a layer is a
 * render-boundary act — selections, active groups and every child setting are
 * kept so re-enabling restores exactly the previous view.
 */
const LayersPanel: React.FC<LayersPanelProps> = ({
    isCompact,
    expandedSections,
    onSectionExpandedChange,
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    satelliteLayerVisible,
    onSatelliteLayerVisibleChange,
    colorMode,
    onColorModeChange,
    allOrbitsEnabled,
    onAllOrbitsToggle,
    satelliteSummaryLabel,
    selectedChips,
    activeGroups,
    onToggleGroup,
    onSetGroups,
    groups,
    groupsStatus,
    onRetryGroups,
    listStatus,
    satelliteCount,
    onRetryFetch,
    groupLegendRows,
    skyLayerVisible,
    onSkyLayerVisibleChange,
    starsEnabled,
    onStarsToggle,
    starLimitingMagnitude,
    onStarLimitingMagnitudeChange,
    povGridVisible,
    onPovGridVisibleChange,
    isPovActive,
}) => {
    const selectedOnlyFilter = useSelectedSatelliteOnlyFilter();
    const canToggleSelectedOnly = selectedOnlyFilter.hasTarget || selectedOnlyFilter.isEnabled;
    const scaleFooterMode = colorMode === 'inclination' || colorMode === 'altitude'
        ? colorMode
        : null;

    const earthSummary = EARTH_LAYER_OPTIONS.find((option) => option.id === earthLayer)?.label
        ?? earthLayer;
    const satelliteSummary = satelliteLayerVisible
        ? satelliteSummaryLabel
        : SATELLITES_HIDDEN_SUMMARY;
    const skySummary = (() => {
        if (!skyLayerVisible) {
            return SKY_HIDDEN_SUMMARY;
        }
        if (!isPovActive) {
            return SKY_POV_ONLY_SUMMARY;
        }
        return starsEnabled
            ? `${LIMITING_MAGNITUDE_LABEL.toLowerCase()} ${starLimitingMagnitude.toFixed(MAGNITUDE_DECIMALS)}`
            : SKY_GRID_LABEL;
    })();

    const canEditSkyChildren = skyLayerVisible;

    return (
        <div
            role="group"
            aria-label="Layers"
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: `${HUD_LAYERS.SECTION_GAP_PX}px`,
            }}
        >
            <LayerSection
                label={EARTH_LABEL}
                icon={Globe}
                summary={earthSummary}
                isCompact={isCompact}
                isExpanded={expandedSections.has('earth')}
                onExpandedChange={(isExpanded) => onSectionExpandedChange('earth', isExpanded)}
            >
                <OptionGroup label={EARTH_LAYER_SECTION_LABEL}>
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
                </OptionGroup>

                <OptionGroup label={BORDER_SECTION_LABEL}>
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
                </OptionGroup>

                <OptionGroup label={GRID_SECTION_LABEL}>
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
                </OptionGroup>
            </LayerSection>

            <LayerSection
                label={SATELLITES_LABEL}
                icon={SatelliteIcon}
                summary={satelliteSummary}
                isCompact={isCompact}
                isExpanded={expandedSections.has('satellites')}
                onExpandedChange={(isExpanded) => onSectionExpandedChange('satellites', isExpanded)}
                visibility={{
                    isVisible: satelliteLayerVisible,
                    onToggle: () => onSatelliteLayerVisibleChange(!satelliteLayerVisible),
                    showTitle: SATELLITES_SHOW_TITLE,
                    hideTitle: SATELLITES_HIDE_TITLE,
                }}
            >
                <OptionGroup label={COLOR_SECTION_LABEL}>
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
                                        width: `${DROPUP.ICON_SIZE_PX}px`,
                                        height: `${DROPUP.ICON_SIZE_PX}px`,
                                        borderRadius: '2px',
                                        background: SATELLITE_COLOR_MODE_SWATCH[mode],
                                        flexShrink: 0,
                                    }}
                                />
                                {COLOR_MODE_LABEL[mode]}
                            </button>
                        );
                    })}
                </OptionGroup>

                {scaleFooterMode && <ColorScaleLegend colorMode={scaleFooterMode} compact embedded />}

                <OptionGroup label={VISIBILITY_SECTION_LABEL}>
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
                </OptionGroup>

                <OptionGroup label={ORBIT_SECTION_LABEL}>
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
                </OptionGroup>

                <div role="group" aria-label={GROUPS_SECTION_LABEL}>
                    <HudSectionHeader label={GROUPS_SECTION_LABEL} />
                    <SatelliteGroupPicker
                        activeGroups={activeGroups}
                        onToggleGroup={onToggleGroup}
                        onSetGroups={onSetGroups}
                        listStatus={listStatus}
                        satelliteCount={satelliteCount}
                        onRetryFetch={onRetryFetch}
                        groups={groups}
                        groupsStatus={groupsStatus}
                        onRetryGroups={onRetryGroups}
                        colorMode={colorMode}
                        groupLegendRows={groupLegendRows}
                        isCompact={isCompact}
                        summaryLabel={satelliteSummaryLabel}
                        selectedChips={selectedChips}
                        listMaxHeightPx={HUD_LAYERS.GROUP_LIST_MAX_HEIGHT_PX}
                    />
                </div>
            </LayerSection>

            <LayerSection
                label={SKY_LABEL}
                icon={Star}
                summary={skySummary}
                isCompact={isCompact}
                isExpanded={expandedSections.has('sky')}
                onExpandedChange={(isExpanded) => onSectionExpandedChange('sky', isExpanded)}
                visibility={{
                    isVisible: skyLayerVisible,
                    onToggle: () => onSkyLayerVisibleChange(!skyLayerVisible),
                    showTitle: SKY_SHOW_TITLE,
                    hideTitle: SKY_HIDE_TITLE,
                }}
            >
                <OptionGroup label={STARS_SECTION_LABEL}>
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-pressed={starsEnabled}
                        aria-label={SHOW_STARS_LABEL}
                        disabled={!canEditSkyChildren}
                        onClick={onStarsToggle}
                        title={isPovActive
                            ? (starsEnabled ? HIDE_STARS_LABEL : SHOW_STARS_LABEL)
                            : STARS_POV_ONLY_TITLE}
                        style={dropupButtonStyle(starsEnabled, !canEditSkyChildren)}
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
                            disabled={!canEditSkyChildren || !starsEnabled}
                            onChange={(event) => {
                                onStarLimitingMagnitudeChange(Number(event.target.value));
                            }}
                        />
                    </label>
                </OptionGroup>

                <OptionGroup label={SKY_GRID_SECTION_LABEL}>
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-pressed={povGridVisible}
                        aria-label={SKY_GRID_LABEL}
                        disabled={!canEditSkyChildren}
                        onClick={() => onPovGridVisibleChange(!povGridVisible)}
                        title={isPovActive ? SKY_GRID_TITLE : SKY_GRID_POV_ONLY_TITLE}
                        style={dropupButtonStyle(povGridVisible, !canEditSkyChildren)}
                    >
                        <Grid3x3 size={DROPUP.ICON_SIZE_PX} />
                        {SKY_GRID_LABEL}
                    </button>
                </OptionGroup>

                <p style={noteStyle}>{SUN_MOON_NOTE}</p>
            </LayerSection>
        </div>
    );
};

export default LayersPanel;
