import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, CodeXml, Compass, Crosshair, Eye, Globe, House, Layers, LocateFixed, Lock, Orbit, Palette, Scan, Search, Wrench } from 'lucide-react';
import LayerPanel from './LayerPanel';
import ColorModeDropup from './ColorModeDropup';
import ColorScaleLegend from './ColorScaleLegend';
import DeveloperToolsHud from './DeveloperToolsHud';
import ShortcutsPopover from './ShortcutsPopover';
import ToolsDropup from '../tools/ToolsDropup';
import { CONFIG } from '../../../../config';
import { isDeveloperToolsQueryEnabled } from '../../../../debugQuery';
import {
    DROPUP,
    HUD_COLORS,
    HUD_STACK,
    HUD_TOOLBAR_HEIGHT_VAR,
    TOOL_HUD,
    TOOLBAR,
    dropupAboveTriggerStyle,
    hudOffsetBottomCss,
    hudOffsetLeftCss,
    hudStripStyle,
    hudToolbarMaxWidthCss,
    stripButtonStyle,
    toolbarDividerStyle,
    toolHudStackOffsetPx,
} from './toolbarStyles';
import type { BorderMode, EarthLayerMode } from '../../../../types/earth';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import {
    DEFAULT_SATELLITE_COLOR_MODE,
    isSatelliteColorScaleMode,
    type SatelliteColorMode,
} from '../../../../types/satellite';
import type { ActiveToolId, ToolId } from '../tools/types';
import type { ColorScaleLegendRow } from '../satellitePointColor';

const FOLLOW_BUTTON_TITLE = 'Follow satellite (camera chases)';
const STOP_FOLLOW_TITLE = 'Stop following';
const LOCK_POV_TITLE = 'Lock POV';
const UNLOCK_POV_TITLE = 'Unlock POV';
const ORBIT_TARGET_TITLE = 'Target-oriented (orbit around selection)';
const ORBIT_GLOBE_TITLE = 'Globe-oriented (orbit around Earth)';
const ORBIT_POV_TITLE = 'POV (sky from Home, nadir from satellite)';
const LAYERS_TITLE = 'Map configuration';
const HOME_TITLE = 'Home';
const FOCUS_EARTH_TITLE = 'Focus Earth';
const SEARCH_TITLE = 'Search satellites';
const SHOW_ALL_ORBITS_TITLE = 'Show orbits';
const HIDE_ALL_ORBITS_TITLE = 'Hide orbits';
const SATELLITE_COLOR_TITLE = 'Satellite color';
const TOOLS_TITLE = 'Tools';
const DEVELOPER_TOOLS_TITLE = 'Developer Tools';
const SHORTCUTS_TOGGLE_KEY = '?';
const SHORTCUTS_SHIFT_KEY = '/';
const ESCAPE_KEY = 'Escape';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

interface MapToolbarProps {
    hudRootRef: React.RefObject<HTMLElement | null>;
    isCompact: boolean;
    buttonSizePx: number;
    earthLayer: EarthLayerMode;
    borderMode: BorderMode;
    wireframeEnabled: boolean;
    onEarthLayerChange: (mode: EarthLayerMode) => void;
    onBorderModeChange: (mode: BorderMode) => void;
    onWireframeChange: (enabled: boolean) => void;
    onResetCamera: () => void;
    isEarthFocusActive: boolean;
    onFocusHome: () => void;
    isHomePending: boolean;
    cameraOrbitMode: CameraOrbitModeId;
    onCameraOrbitModeChange: (mode: CameraOrbitModeId) => void;
    onSearchClick: () => void;
    isSearchOpen: boolean;
    isFollowing: boolean;
    canFollow: boolean;
    onFollowToggle: () => void;
    isSkyInteriorView: boolean;
    isPovLookLocked: boolean;
    canLockPov: boolean;
    onPovLookLockToggle: () => void;
    isGyroEnabled: boolean;
    canEnableGyro: boolean;
    gyroButtonTitle: string;
    onGyroToggle: () => void;
    isCameraEnabled: boolean;
    canEnableCamera: boolean;
    cameraButtonTitle: string;
    onCameraToggle: () => void;
    allOrbitsEnabled: boolean;
    onAllOrbitsToggle: () => void;
    activeToolId: ToolId;
    isToolHudOpen: boolean;
    onToolSelect: (toolId: ActiveToolId) => void;
    colorMode: SatelliteColorMode;
    onColorModeChange: (mode: SatelliteColorMode) => void;
    groupLegendRows: ColorScaleLegendRow[];
}

interface ToolbarIconButtonProps {
    title: string;
    ariaLabel?: string;
    ariaPressed?: boolean;
    ariaExpanded?: boolean;
    ariaHasPopup?: boolean | 'menu' | 'dialog';
    ariaBusy?: boolean;
    active?: boolean;
    disabled?: boolean;
    buttonSizePx: number;
    onClick: () => void;
    children: React.ReactNode;
}

const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) {
        return false;
    }
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
};

const ToolbarIconButton: React.FC<ToolbarIconButtonProps> = ({
    title,
    ariaLabel,
    ariaPressed,
    ariaExpanded,
    ariaHasPopup,
    ariaBusy,
    active = false,
    disabled = false,
    buttonSizePx,
    onClick,
    children,
}) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        title={title}
        aria-label={ariaLabel ?? title}
        aria-pressed={ariaPressed}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        aria-busy={ariaBusy}
        disabled={disabled}
        onClick={onClick}
        style={stripButtonStyle(active, disabled, buttonSizePx)}
        onMouseEnter={(event) => {
            if (active || disabled) {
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

const ToolbarDivider: React.FC = () => (
    <div aria-hidden style={toolbarDividerStyle()} />
);

const MapToolbar: React.FC<MapToolbarProps> = ({
    hudRootRef,
    isCompact,
    buttonSizePx,
    earthLayer,
    borderMode,
    wireframeEnabled,
    onEarthLayerChange,
    onBorderModeChange,
    onWireframeChange,
    onResetCamera,
    isEarthFocusActive,
    onFocusHome,
    isHomePending,
    cameraOrbitMode,
    onCameraOrbitModeChange,
    onSearchClick,
    isSearchOpen,
    isFollowing,
    canFollow,
    onFollowToggle,
    isSkyInteriorView,
    isPovLookLocked,
    canLockPov,
    onPovLookLockToggle,
    isGyroEnabled,
    canEnableGyro,
    gyroButtonTitle,
    onGyroToggle,
    isCameraEnabled,
    canEnableCamera,
    cameraButtonTitle,
    onCameraToggle,
    allOrbitsEnabled,
    onAllOrbitsToggle,
    activeToolId,
    isToolHudOpen,
    onToolSelect,
    colorMode,
    onColorModeChange,
    groupLegendRows,
}) => {
    const [isLayersOpen, setIsLayersOpen] = useState(false);
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
    const [isColorOpen, setIsColorOpen] = useState(false);
    const [isToolsOpen, setIsToolsOpen] = useState(false);
    const [isDeveloperToolsOpen, setIsDeveloperToolsOpen] = useState(
        () => isDeveloperToolsQueryEnabled(),
    );
    const showDeveloperTools = CONFIG.DEBUG.DEVELOPER_TOOLS;

    const closeMenus = () => {
        setIsLayersOpen(false);
        setIsShortcutsOpen(false);
        setIsColorOpen(false);
        setIsToolsOpen(false);
        setIsDeveloperToolsOpen(false);
    };

    const toggleLayers = () => {
        setIsLayersOpen((open) => !open);
        setIsShortcutsOpen(false);
        setIsColorOpen(false);
        setIsToolsOpen(false);
    };

    const toggleColor = () => {
        setIsColorOpen((open) => !open);
        setIsLayersOpen(false);
        setIsShortcutsOpen(false);
        setIsToolsOpen(false);
    };

    const toggleTools = () => {
        setIsToolsOpen((open) => !open);
        setIsLayersOpen(false);
        setIsShortcutsOpen(false);
        setIsColorOpen(false);
    };

    const toggleDeveloperTools = () => {
        setIsDeveloperToolsOpen((open) => !open);
        setIsLayersOpen(false);
        setIsShortcutsOpen(false);
        setIsColorOpen(false);
        setIsToolsOpen(false);
    };

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (isTypingTarget(event.target)) {
                return;
            }
            if (event.key === ESCAPE_KEY) {
                closeMenus();
                return;
            }
            const isShortcutsKey = event.key === SHORTCUTS_TOGGLE_KEY
                || (event.key === SHORTCUTS_SHIFT_KEY && event.shiftKey);
            if (!isShortcutsKey) {
                return;
            }
            event.preventDefault();
            setIsShortcutsOpen((open) => !open);
            setIsLayersOpen(false);
            setIsColorOpen(false);
            setIsToolsOpen(false);
            setIsDeveloperToolsOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const showFollow = (canFollow || isFollowing) && cameraOrbitMode !== CameraOrbitMode.Pov;
    const showLockPov = isSkyInteriorView && (canLockPov || isPovLookLocked);
    const showGyro = isSkyInteriorView;
    const showCamera = isSkyInteriorView;
    const hudStackOffsetPx = toolHudStackOffsetPx(isToolHudOpen);
    const isToolActive = activeToolId !== 'none';
    const developerToolsLeftPx = isToolHudOpen
        ? TOOL_HUD.WIDTH_PX + HUD_STACK.GAP_PX
        : 0;
    const stripRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const strip = stripRef.current;
        const root = hudRootRef.current;
        if (!strip || !root) {
            return;
        }
        const syncHeight = () => {
            root.style.setProperty(HUD_TOOLBAR_HEIGHT_VAR, `${strip.offsetHeight}px`);
        };
        syncHeight();
        const observer = new ResizeObserver(syncHeight);
        observer.observe(strip);
        return () => {
            observer.disconnect();
            root.style.removeProperty(HUD_TOOLBAR_HEIGHT_VAR);
        };
    }, [buttonSizePx, hudRootRef, isCompact, showFollow, showLockPov, showGyro, showCamera, showDeveloperTools]);

    return (
        <div
                style={{
                    position: 'absolute',
                    bottom: hudOffsetBottomCss(TOOLBAR.BOTTOM_OFFSET),
                    left: hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET),
                    zIndex: TOOLBAR.Z_INDEX,
                    maxWidth: hudToolbarMaxWidthCss(isCompact),
                    pointerEvents: 'auto',
                    touchAction: 'manipulation',
                }}
            aria-label="Map toolbar"
            aria-keyshortcuts={SHORTCUTS_TOGGLE_KEY}
        >
            <div
                ref={stripRef}
                style={{
                    ...hudStripStyle(false, isCompact),
                    position: 'relative',
                    overflow: 'visible',
                    maxWidth: '100%',
                }}
            >
            <ToolbarIconButton
                title={HOME_TITLE}
                ariaBusy={isHomePending}
                active={isHomePending}
                buttonSizePx={buttonSizePx}
                onClick={onFocusHome}
            >
                <House size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={FOCUS_EARTH_TITLE}
                ariaPressed={isEarthFocusActive}
                active={isEarthFocusActive}
                buttonSizePx={buttonSizePx}
                onClick={onResetCamera}
            >
                <Scan size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={ORBIT_TARGET_TITLE}
                ariaLabel={ORBIT_TARGET_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Target}
                active={cameraOrbitMode === CameraOrbitMode.Target}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Target)}
            >
                <Crosshair size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={ORBIT_GLOBE_TITLE}
                ariaLabel={ORBIT_GLOBE_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Globe}
                active={cameraOrbitMode === CameraOrbitMode.Globe}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Globe)}
            >
                <Globe size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={ORBIT_POV_TITLE}
                ariaLabel={ORBIT_POV_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Pov}
                active={cameraOrbitMode === CameraOrbitMode.Pov}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Pov)}
            >
                <Eye size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            {showFollow && (
                <ToolbarIconButton
                    title={isFollowing ? STOP_FOLLOW_TITLE : FOLLOW_BUTTON_TITLE}
                    ariaLabel={FOLLOW_BUTTON_TITLE}
                    ariaPressed={isFollowing}
                    active={isFollowing}
                    buttonSizePx={buttonSizePx}
                    onClick={onFollowToggle}
                >
                    <LocateFixed size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>
            )}

            {showLockPov && (
                <ToolbarIconButton
                    title={isPovLookLocked ? UNLOCK_POV_TITLE : LOCK_POV_TITLE}
                    ariaLabel={LOCK_POV_TITLE}
                    ariaPressed={isPovLookLocked}
                    active={isPovLookLocked}
                    buttonSizePx={buttonSizePx}
                    onClick={onPovLookLockToggle}
                >
                    <Lock size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>
            )}

            {showGyro && (
                <ToolbarIconButton
                    title={gyroButtonTitle}
                    ariaLabel={gyroButtonTitle}
                    ariaPressed={isGyroEnabled}
                    active={isGyroEnabled}
                    disabled={!canEnableGyro && !isGyroEnabled}
                    buttonSizePx={buttonSizePx}
                    onClick={() => {
                        void onGyroToggle();
                    }}
                >
                    <Compass size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>
            )}

            {showCamera && (
                <ToolbarIconButton
                    title={cameraButtonTitle}
                    ariaLabel={cameraButtonTitle}
                    ariaPressed={isCameraEnabled}
                    active={isCameraEnabled}
                    disabled={!canEnableCamera && !isCameraEnabled}
                    buttonSizePx={buttonSizePx}
                    onClick={() => {
                        void onCameraToggle();
                    }}
                >
                    <Camera size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>
            )}

            <ToolbarDivider />

            <div style={{ position: 'relative' }}>
                <ToolbarIconButton
                    title={TOOLS_TITLE}
                    ariaLabel={TOOLS_TITLE}
                    ariaExpanded={isToolsOpen}
                    ariaHasPopup="menu"
                    ariaPressed={isToolActive}
                    active={isToolsOpen || isToolActive}
                    buttonSizePx={buttonSizePx}
                    onClick={toggleTools}
                >
                    <Wrench size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>

                {isToolsOpen && (
                    <ToolsDropup
                        activeToolId={activeToolId}
                        onToolSelect={(toolId) => {
                            onToolSelect(toolId);
                            setIsToolsOpen(false);
                        }}
                    />
                )}
            </div>

            <ToolbarDivider />

            <ToolbarIconButton
                title={SEARCH_TITLE}
                ariaLabel={SEARCH_TITLE}
                ariaPressed={isSearchOpen}
                active={isSearchOpen}
                buttonSizePx={buttonSizePx}
                onClick={onSearchClick}
            >
                <Search size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarIconButton
                title={allOrbitsEnabled ? HIDE_ALL_ORBITS_TITLE : SHOW_ALL_ORBITS_TITLE}
                ariaLabel={SHOW_ALL_ORBITS_TITLE}
                ariaPressed={allOrbitsEnabled}
                active={allOrbitsEnabled}
                buttonSizePx={buttonSizePx}
                onClick={onAllOrbitsToggle}
            >
                <Orbit size={TOOLBAR.ICON_SIZE} />
            </ToolbarIconButton>

            <ToolbarDivider />

            <ToolbarIconButton
                title={LAYERS_TITLE}
                ariaExpanded={isLayersOpen}
                ariaHasPopup="menu"
                active={isLayersOpen}
                buttonSizePx={buttonSizePx}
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
                    buttonSizePx={buttonSizePx}
                    onClick={toggleColor}
                >
                    <Palette size={TOOLBAR.ICON_SIZE} />
                </ToolbarIconButton>

                {(isColorOpen || (!isCompact && isSatelliteColorScaleMode(colorMode))) && (
                    <div
                        style={{
                            ...dropupAboveTriggerStyle(),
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
                        {!isCompact && isSatelliteColorScaleMode(colorMode) && (
                            <ColorScaleLegend
                                colorMode={colorMode}
                                compact={!isColorOpen}
                                groupRows={groupLegendRows}
                            />
                        )}
                    </div>
                )}
            </div>

            {isLayersOpen && (
                <LayerPanel
                    earthLayer={earthLayer}
                    borderMode={borderMode}
                    wireframeEnabled={wireframeEnabled}
                    onEarthLayerChange={onEarthLayerChange}
                    onBorderModeChange={onBorderModeChange}
                    onWireframeChange={onWireframeChange}
                    stackOffsetPx={hudStackOffsetPx}
                />
            )}

            {isShortcutsOpen && (
                <ShortcutsPopover stackOffsetPx={hudStackOffsetPx} />
            )}

            {showDeveloperTools && (
                <>
                    <ToolbarDivider />
                    <ToolbarIconButton
                        title={DEVELOPER_TOOLS_TITLE}
                        ariaLabel={DEVELOPER_TOOLS_TITLE}
                        ariaPressed={isDeveloperToolsOpen}
                        ariaExpanded={isDeveloperToolsOpen}
                        ariaHasPopup="dialog"
                        active={isDeveloperToolsOpen}
                        buttonSizePx={buttonSizePx}
                        onClick={toggleDeveloperTools}
                    >
                        <CodeXml size={TOOLBAR.ICON_SIZE} />
                    </ToolbarIconButton>
                </>
            )}

            {showDeveloperTools && isDeveloperToolsOpen && (
                <DeveloperToolsHud
                    onClose={() => setIsDeveloperToolsOpen(false)}
                    leftOffsetPx={developerToolsLeftPx}
                    isCompact={isCompact}
                />
            )}
            </div>
        </div>
    );
};

export default MapToolbar;
