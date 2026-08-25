import React, { useState } from 'react';
import { Keyboard, Layers, LocateFixed, Orbit, Palette, Radar, Scan, Search } from 'lucide-react';
import LayerPanel from './LayerPanel';
import ColorModeDropup from './ColorModeDropup';
import ColorScaleLegend from './ColorScaleLegend';
import ShortcutsPopover, { SHORTCUTS_ARIA_LABEL, SHORTCUTS_TITLE } from './ShortcutsPopover';
import { DROPUP, HUD_COLORS, TOOLBAR, hudStripStyle, stripButtonStyle } from './toolbarStyles';
import type { BorderMode, EarthLayerMode } from '../../../../types/earth';
import {
    DEFAULT_SATELLITE_COLOR_MODE,
    isSatelliteColorScaleMode,
    type SatelliteColorMode,
} from '../../../../types/satellite';

const FOLLOW_BUTTON_DISABLED_OPACITY = 0.4;
const FOLLOW_BUTTON_TITLE = 'Follow satellite';
const FOLLOW_BUTTON_DISABLED_TITLE = 'Select a satellite to follow';
const STOP_FOLLOW_TITLE = 'Stop following';
const LAYERS_TITLE = 'Map configuration';
const FOCUS_EARTH_TITLE = 'Focus Earth';
const SEARCH_TITLE = 'Search satellites';
const SHOW_ALL_ORBITS_TITLE = 'Yörüngeleri aç';
const HIDE_ALL_ORBITS_TITLE = 'Yörüngeleri kapat';
const RADAR_TITLE = 'Radar';
const SHOW_RADAR_TITLE = 'Show radar';
const HIDE_RADAR_TITLE = 'Hide radar';
const SATELLITE_COLOR_TITLE = 'Satellite color';

interface MapToolbarProps {
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
    onResetCamera: () => void;
    onSearchClick: () => void;
    isSearchOpen: boolean;
    isFollowing: boolean;
    canFollow: boolean;
    onFollowToggle: () => void;
    allOrbitsEnabled: boolean;
    onAllOrbitsToggle: () => void;
    isRadarEnabled: boolean;
    onRadarToggle: () => void;
    colorMode: SatelliteColorMode;
    onColorModeChange: (mode: SatelliteColorMode) => void;
}

interface ToolbarIconButtonProps {
    title: string;
    ariaLabel?: string;
    ariaPressed?: boolean;
    ariaExpanded?: boolean;
    ariaHasPopup?: boolean | 'menu' | 'dialog';
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}

const ToolbarIconButton: React.FC<ToolbarIconButtonProps> = ({
    title,
    ariaLabel,
    ariaPressed,
    ariaExpanded,
    ariaHasPopup,
    active = false,
    disabled = false,
    onClick,
    children,
}) => (
    <button
        type="button"
        title={title}
        aria-label={ariaLabel ?? title}
        aria-pressed={ariaPressed}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        disabled={disabled}
        onClick={onClick}
        style={{
            ...stripButtonStyle(active),
            opacity: disabled ? FOLLOW_BUTTON_DISABLED_OPACITY : 1,
            cursor: disabled ? 'not-allowed' : 'pointer',
        }}
        onMouseEnter={(event) => {
            if (disabled || active) {
                return;
            }
            event.currentTarget.style.background = HUD_COLORS.SURFACE_HOVER;
        }}
        onMouseLeave={(event) => {
            event.currentTarget.style.background = active
                ? HUD_COLORS.SURFACE_ACTIVE
                : 'transparent';
        }}
    >
        {children}
    </button>
);

const MapToolbar: React.FC<MapToolbarProps> = ({
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    onResetCamera,
    onSearchClick,
    isSearchOpen,
    isFollowing,
    canFollow,
    onFollowToggle,
    allOrbitsEnabled,
    onAllOrbitsToggle,
    isRadarEnabled,
    onRadarToggle,
    colorMode,
    onColorModeChange,
}) => {
    const [isLayersOpen, setIsLayersOpen] = useState(false);
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
    const [isColorOpen, setIsColorOpen] = useState(false);

    const toggleLayers = () => {
        setIsLayersOpen((open) => !open);
        setIsShortcutsOpen(false);
        setIsColorOpen(false);
    };

    const toggleShortcuts = () => {
        setIsShortcutsOpen((open) => !open);
        setIsLayersOpen(false);
        setIsColorOpen(false);
    };

    const toggleColor = () => {
        setIsColorOpen((open) => !open);
        setIsLayersOpen(false);
        setIsShortcutsOpen(false);
    };

    const followEnabled = canFollow || isFollowing;

    return (
        <div
            style={{
                ...hudStripStyle(),
                position: 'absolute',
                bottom: `${TOOLBAR.BOTTOM_OFFSET}px`,
                left: `${TOOLBAR.LEFT_OFFSET}px`,
                zIndex: TOOLBAR.Z_INDEX,
            }}
        >
            <ToolbarIconButton title={FOCUS_EARTH_TITLE} onClick={onResetCamera}>
                <Scan size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={followEnabled ? (isFollowing ? STOP_FOLLOW_TITLE : FOLLOW_BUTTON_TITLE) : FOLLOW_BUTTON_DISABLED_TITLE}
                ariaLabel={FOLLOW_BUTTON_TITLE}
                ariaPressed={isFollowing}
                active={isFollowing}
                disabled={!followEnabled}
                onClick={onFollowToggle}
            >
                <LocateFixed size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={isRadarEnabled ? HIDE_RADAR_TITLE : SHOW_RADAR_TITLE}
                ariaLabel={RADAR_TITLE}
                ariaPressed={isRadarEnabled}
                active={isRadarEnabled}
                onClick={onRadarToggle}
            >
                <Radar size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={SEARCH_TITLE}
                ariaLabel={SEARCH_TITLE}
                ariaPressed={isSearchOpen}
                active={isSearchOpen}
                onClick={onSearchClick}
            >
                <Search size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={allOrbitsEnabled ? HIDE_ALL_ORBITS_TITLE : SHOW_ALL_ORBITS_TITLE}
                ariaLabel={SHOW_ALL_ORBITS_TITLE}
                ariaPressed={allOrbitsEnabled}
                active={allOrbitsEnabled}
                onClick={onAllOrbitsToggle}
            >
                <Orbit size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={LAYERS_TITLE}
                ariaExpanded={isLayersOpen}
                ariaHasPopup="menu"
                active={isLayersOpen}
                onClick={toggleLayers}
            >
                <Layers size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <div style={{ position: 'relative' }}>
                <ToolbarIconButton
                    title={SATELLITE_COLOR_TITLE}
                    ariaLabel={SATELLITE_COLOR_TITLE}
                    ariaExpanded={isColorOpen}
                    ariaHasPopup="menu"
                    ariaPressed={colorMode !== DEFAULT_SATELLITE_COLOR_MODE}
                    active={isColorOpen || colorMode !== DEFAULT_SATELLITE_COLOR_MODE}
                    onClick={toggleColor}
                >
                    <Palette size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>

                {(isColorOpen || isSatelliteColorScaleMode(colorMode)) && (
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
                            display: 'flex',
                            flexDirection: 'column-reverse',
                            alignItems: 'flex-start',
                            gap: `${DROPUP.OFFSET_PX}px`,
                        }}
                    >
                        {isColorOpen && (
                            <ColorModeDropup
                                colorMode={colorMode}
                                onColorModeChange={onColorModeChange}
                            />
                        )}
                        {isSatelliteColorScaleMode(colorMode) && (
                            <ColorScaleLegend colorMode={colorMode} />
                        )}
                    </div>
                )}
            </div>

            <div style={{ position: 'relative' }}>
                <ToolbarIconButton
                    title={SHORTCUTS_TITLE}
                    ariaLabel={SHORTCUTS_ARIA_LABEL}
                    ariaExpanded={isShortcutsOpen}
                    ariaHasPopup="dialog"
                    active={isShortcutsOpen}
                    onClick={toggleShortcuts}
                >
                    <Keyboard size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>

                {isShortcutsOpen && <ShortcutsPopover />}
            </div>

            {isLayersOpen && (
                <LayerPanel
                    earthLayer={earthLayer}
                    borderMode={borderMode}
                    wireframeEnabled={wireframeEnabled}
                    onEarthLayerChange={onEarthLayerChange}
                    onBorderModeChange={onBorderModeChange}
                    onWireframeChange={onWireframeChange}
                />
            )}
        </div>
    );
};

export default MapToolbar;
