import React, { useEffect, useRef, useState } from 'react';
import {
    Camera,
    CircleHelp,
    CodeXml,
    Compass,
    Crosshair,
    Eye,
    Globe,
    House,
    LocateFixed,
    Lock,
    Map as MapIcon,
    Scan,
    Search,
    SlidersHorizontal,
    Wrench,
} from 'lucide-react';
import DisplayPanel from './DisplayPanel';
import MapMenuDropup, { type MapMenuLabels } from './MapMenuDropup';
import DeveloperToolsHud from './DeveloperToolsHud';
import ShortcutsPopover, { SHORTCUTS_TITLE } from './ShortcutsPopover';
import TopContextualStrip from './TopContextualStrip';
import ToolsDropup from '../tools/ToolsDropup';
import { useHudSizeVars } from '../hooks/useHudSizeVars';
import { CONFIG } from '../../../../config';
import { isDeveloperToolsQueryEnabled } from '../../../../debugQuery';
import {
    HUD_COLORS,
    HUD_TOOLBAR_HEIGHT_VAR,
    HUD_TOOLBAR_INLINE_SIZE_VAR,
    TOOLBAR,
    hudOffsetBottomCss,
    hudOffsetLeftCss,
    hudStripStyle,
    hudToolbarMaxWidthCss,
    stripButtonStyle,
    stripLabelButtonStyle,
    toolbarDividerStyle,
} from './toolbarStyles';
import type { BorderMode, EarthLayerMode } from '../../../../types/earth';
import {
    CameraOrbitMode,
    isHomeOrbitMode,
    type CameraOrbitMode as CameraOrbitModeId,
} from '../../../../types/camera';
import type { SatelliteColorMode } from '../../../../types/satellite';
import type { ActiveToolId, ToolId } from '../tools/types';

const FOLLOW_BUTTON_TITLE = 'Follow satellite (camera chases)';
const STOP_FOLLOW_TITLE = 'Stop following';
const LOCK_POV_TITLE = 'Lock POV';
const UNLOCK_POV_TITLE = 'Unlock POV';
const LOCK_POV_LABEL = 'Lock';
const UNLOCK_POV_LABEL = 'Unlock';
const GYRO_LABEL = 'Gyro';
const CAMERA_LABEL = 'Camera';
const ORBIT_TARGET_TITLE = 'Target-oriented (orbit around selection)';
const ORBIT_GLOBE_TITLE = 'Globe-oriented (orbit around Earth)';
const ORBIT_POV_TITLE = 'POV (sky from Home)';
const ORBIT_POV_UNAVAILABLE_TITLE = 'POV needs a Home location';
const ORBIT_TARGET_LABEL = 'Target';
const ORBIT_GLOBE_LABEL = 'Globe';
const ORBIT_POV_LABEL = 'POV';
const HOME_TITLE = 'Home';
const FOCUS_EARTH_TITLE = 'Focus Earth';
const FOLLOW_LABEL = 'Follow';
const SEARCH_TITLE = 'Search satellites';
const SEARCH_LABEL = 'Search';
const DISPLAY_TITLE = 'Display (earth, borders, grid, colors, orbits)';
const DISPLAY_LABEL = 'Display';
const TOOLS_TITLE = 'Tools';
const MAP_MENU_TITLE = 'Map (home, view, follow, help)';
const MAP_MENU_LABEL = 'Map';
const DEVELOPER_TOOLS_TITLE = 'Developer Tools';
const POV_CONTEXTUAL_STRIP_LABEL = 'POV controls';
const SHORTCUTS_TOGGLE_KEY = '?';
const SHORTCUTS_SHIFT_KEY = '/';
const ESCAPE_KEY = 'Escape';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

const MAP_MENU_LABELS: MapMenuLabels = {
    home: HOME_TITLE,
    focusEarth: FOCUS_EARTH_TITLE,
    orbitTarget: ORBIT_TARGET_LABEL,
    orbitGlobe: ORBIT_GLOBE_LABEL,
    orbitPov: ORBIT_POV_LABEL,
    follow: FOLLOW_LABEL,
    shortcuts: SHORTCUTS_TITLE,
};

type ToolbarMenuId = 'none' | 'map' | 'tools' | 'display' | 'shortcuts' | 'developerTools';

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
    canEnterPov: boolean;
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
    starsEnabled: boolean;
    starLimitingMagnitude: number;
    canShowStars: boolean;
    onStarsToggle: () => void;
    onStarLimitingMagnitudeChange: (magnitude: number) => void;
    /** Compact only: the shared single-bottom-sheet slot owns this. */
    isDisplaySheetOpen: boolean;
    onDisplaySheetOpenChange: (isOpen: boolean) => void;
    activeToolId: ToolId;
    onToolSelect: (toolId: ActiveToolId) => void;
    colorMode: SatelliteColorMode;
    onColorModeChange: (mode: SatelliteColorMode) => void;
}

interface ToolbarButtonProps {
    title: string;
    /** Rendered on desktop only; compact stays icon-only as the strip grows. */
    label?: string;
    showLabel?: boolean;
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

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
    title,
    label,
    showLabel = false,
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
}) => {
    const withLabel = showLabel && Boolean(label);
    return (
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
            style={withLabel
                ? stripLabelButtonStyle(active, disabled, buttonSizePx)
                : stripButtonStyle(active, disabled, buttonSizePx)}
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
            {withLabel && <span>{label}</span>}
        </button>
    );
};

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
    canEnterPov,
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
    starsEnabled,
    starLimitingMagnitude,
    canShowStars,
    onStarsToggle,
    onStarLimitingMagnitudeChange,
    isDisplaySheetOpen,
    onDisplaySheetOpenChange,
    activeToolId,
    onToolSelect,
    colorMode,
    onColorModeChange,
}) => {
    const [openMenu, setOpenMenu] = useState<ToolbarMenuId>(
        () => (isDeveloperToolsQueryEnabled() ? 'developerTools' : 'none'),
    );
    const showDeveloperTools = CONFIG.DEBUG.DEVELOPER_TOOLS;

    const toggleMenu = (menu: ToolbarMenuId) => {
        setOpenMenu((current) => (current === menu ? 'none' : menu));
    };

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (isTypingTarget(event.target)) {
                return;
            }
            if (event.key === ESCAPE_KEY) {
                setOpenMenu('none');
                onDisplaySheetOpenChange(false);
                return;
            }
            const isShortcutsKey = event.key === SHORTCUTS_TOGGLE_KEY
                || (event.key === SHORTCUTS_SHIFT_KEY && event.shiftKey);
            if (!isShortcutsKey) {
                return;
            }
            event.preventDefault();
            setOpenMenu((current) => (current === 'shortcuts' ? 'none' : 'shortcuts'));
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [onDisplaySheetOpenChange]);

    const showFollow = (canFollow || isFollowing) && isHomeOrbitMode(cameraOrbitMode);
    const showPovContextual = isSkyInteriorView;
    const showLockPov = showPovContextual && (canLockPov || isPovLookLocked);
    const isToolActive = activeToolId !== 'none';
    const isDisplayNonDefault = allOrbitsEnabled || wireframeEnabled || starsEnabled;
    // Compact presents Display as a bottom sheet so the five sections cannot
    // overflow the space above the strip; desktop keeps the dropup.
    const isDisplayOpen = isCompact ? isDisplaySheetOpen : openMenu === 'display';
    const toggleDisplay = () => {
        if (isCompact) {
            setOpenMenu('none');
            onDisplaySheetOpenChange(!isDisplaySheetOpen);
            return;
        }
        toggleMenu('display');
    };
    const displayPanelProps = {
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
    };
    const stripRef = useRef<HTMLDivElement>(null);

    useHudSizeVars(stripRef, hudRootRef, {
        inlineSizeVar: HUD_TOOLBAR_INLINE_SIZE_VAR,
        blockSizeVar: HUD_TOOLBAR_HEIGHT_VAR,
    });

    const orbitModeButtons = (
        <>
            <ToolbarButton
                title={ORBIT_TARGET_TITLE}
                ariaLabel={ORBIT_TARGET_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Target}
                active={cameraOrbitMode === CameraOrbitMode.Target}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Target)}
            >
                <Crosshair size={TOOLBAR.ICON_SIZE} />
            </ToolbarButton>
            <ToolbarButton
                title={ORBIT_GLOBE_TITLE}
                ariaLabel={ORBIT_GLOBE_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Globe}
                active={cameraOrbitMode === CameraOrbitMode.Globe}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Globe)}
            >
                <Globe size={TOOLBAR.ICON_SIZE} />
            </ToolbarButton>
            <ToolbarButton
                title={canEnterPov ? ORBIT_POV_TITLE : ORBIT_POV_UNAVAILABLE_TITLE}
                ariaLabel={ORBIT_POV_TITLE}
                ariaPressed={cameraOrbitMode === CameraOrbitMode.Pov}
                active={cameraOrbitMode === CameraOrbitMode.Pov}
                disabled={!canEnterPov}
                buttonSizePx={buttonSizePx}
                onClick={() => onCameraOrbitModeChange(CameraOrbitMode.Pov)}
            >
                <Eye size={TOOLBAR.ICON_SIZE} />
            </ToolbarButton>
        </>
    );

    // The gyro and camera taps ARE the iOS user gesture for
    // DeviceOrientationEvent.requestPermission() / getUserMedia(). Keep the call
    // synchronous in the handler: any await, async wrapper or re-render inserted
    // between the tap and those calls makes iOS reject the permission request.
    const povContextualButtons = showPovContextual && (
        <>
            {showLockPov && (
                <ToolbarButton
                    title={isPovLookLocked ? UNLOCK_POV_TITLE : LOCK_POV_TITLE}
                    label={isPovLookLocked ? UNLOCK_POV_LABEL : LOCK_POV_LABEL}
                    showLabel={!isCompact}
                    ariaLabel={LOCK_POV_TITLE}
                    ariaPressed={isPovLookLocked}
                    active={isPovLookLocked}
                    buttonSizePx={buttonSizePx}
                    onClick={onPovLookLockToggle}
                >
                    <Lock size={TOOLBAR.ICON_SIZE} />
                </ToolbarButton>
            )}
            <ToolbarButton
                title={gyroButtonTitle}
                label={GYRO_LABEL}
                showLabel={!isCompact}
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
            </ToolbarButton>
            <ToolbarButton
                title={cameraButtonTitle}
                label={CAMERA_LABEL}
                showLabel={!isCompact}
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
            </ToolbarButton>
        </>
    );

    return (
        <>
            {povContextualButtons && (
                <TopContextualStrip ariaLabel={POV_CONTEXTUAL_STRIP_LABEL}>
                    {povContextualButtons}
                </TopContextualStrip>
            )}

            {/* Anchored to the scene root, not the trigger, so it spans the strip. */}
            {isCompact && isDisplaySheetOpen && (
                <DisplayPanel
                    variant="sheet"
                    onClose={() => onDisplaySheetOpenChange(false)}
                    {...displayPanelProps}
                />
            )}

            <div
                style={{
                    position: 'absolute',
                    bottom: hudOffsetBottomCss(TOOLBAR.BOTTOM_OFFSET),
                    left: hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET),
                    zIndex: TOOLBAR.Z_INDEX,
                    maxWidth: hudToolbarMaxWidthCss(),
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
                    {isCompact ? (
                        <div style={{ position: 'relative' }}>
                            <ToolbarButton
                                title={MAP_MENU_TITLE}
                                ariaLabel={MAP_MENU_LABEL}
                                ariaExpanded={openMenu === 'map'}
                                ariaHasPopup="menu"
                                active={openMenu === 'map'}
                                buttonSizePx={buttonSizePx}
                                onClick={() => toggleMenu('map')}
                            >
                                <MapIcon size={TOOLBAR.ICON_SIZE} />
                            </ToolbarButton>
                            {openMenu === 'map' && (
                                <MapMenuDropup
                                    labels={MAP_MENU_LABELS}
                                    cameraOrbitMode={cameraOrbitMode}
                                    canEnterPov={canEnterPov}
                                    isEarthFocusActive={isEarthFocusActive}
                                    isHomePending={isHomePending}
                                    isFollowing={isFollowing}
                                    showFollow={showFollow}
                                    onFocusHome={onFocusHome}
                                    onResetCamera={onResetCamera}
                                    onCameraOrbitModeChange={onCameraOrbitModeChange}
                                    onFollowToggle={onFollowToggle}
                                    onShortcutsToggle={() => toggleMenu('shortcuts')}
                                />
                            )}
                        </div>
                    ) : (
                        <>
                            <ToolbarButton
                                title={HOME_TITLE}
                                ariaBusy={isHomePending}
                                active={isHomePending}
                                buttonSizePx={buttonSizePx}
                                onClick={onFocusHome}
                            >
                                <House size={TOOLBAR.ICON_SIZE} />
                            </ToolbarButton>

                            <ToolbarDivider />

                            {orbitModeButtons}

                            <ToolbarButton
                                title={FOCUS_EARTH_TITLE}
                                ariaPressed={isEarthFocusActive}
                                active={isEarthFocusActive}
                                buttonSizePx={buttonSizePx}
                                onClick={onResetCamera}
                            >
                                <Scan size={TOOLBAR.ICON_SIZE} />
                            </ToolbarButton>

                            {showFollow && (
                                <ToolbarButton
                                    title={isFollowing ? STOP_FOLLOW_TITLE : FOLLOW_BUTTON_TITLE}
                                    ariaLabel={FOLLOW_BUTTON_TITLE}
                                    ariaPressed={isFollowing}
                                    active={isFollowing}
                                    buttonSizePx={buttonSizePx}
                                    onClick={onFollowToggle}
                                >
                                    <LocateFixed size={TOOLBAR.ICON_SIZE} />
                                </ToolbarButton>
                            )}

                            <ToolbarDivider />
                        </>
                    )}

                    <ToolbarButton
                        title={SEARCH_TITLE}
                        label={SEARCH_LABEL}
                        showLabel={!isCompact}
                        ariaLabel={SEARCH_TITLE}
                        ariaPressed={isSearchOpen}
                        active={isSearchOpen}
                        buttonSizePx={buttonSizePx}
                        onClick={onSearchClick}
                    >
                        <Search size={TOOLBAR.ICON_SIZE} />
                    </ToolbarButton>

                    <div style={{ position: 'relative' }}>
                        <ToolbarButton
                            title={TOOLS_TITLE}
                            label={TOOLS_TITLE}
                            showLabel={!isCompact}
                            ariaLabel={TOOLS_TITLE}
                            ariaExpanded={openMenu === 'tools'}
                            ariaHasPopup="menu"
                            ariaPressed={isToolActive}
                            active={openMenu === 'tools' || isToolActive}
                            buttonSizePx={buttonSizePx}
                            onClick={() => toggleMenu('tools')}
                        >
                            <Wrench size={TOOLBAR.ICON_SIZE} />
                        </ToolbarButton>
                        {openMenu === 'tools' && (
                            <ToolsDropup
                                activeToolId={activeToolId}
                                onToolSelect={(toolId) => {
                                    onToolSelect(toolId);
                                    setOpenMenu('none');
                                }}
                            />
                        )}
                    </div>

                    <div style={{ position: 'relative' }}>
                        <ToolbarButton
                            title={DISPLAY_TITLE}
                            label={DISPLAY_LABEL}
                            showLabel={!isCompact}
                            ariaLabel={DISPLAY_LABEL}
                            ariaExpanded={isDisplayOpen}
                            ariaHasPopup="menu"
                            ariaPressed={isDisplayNonDefault}
                            active={isDisplayOpen || isDisplayNonDefault}
                            buttonSizePx={buttonSizePx}
                            onClick={toggleDisplay}
                        >
                            <SlidersHorizontal size={TOOLBAR.ICON_SIZE} />
                        </ToolbarButton>
                        {!isCompact && openMenu === 'display' && (
                            <DisplayPanel variant="dropup" {...displayPanelProps} />
                        )}
                    </div>

                    {!isCompact && (
                        <div style={{ position: 'relative' }}>
                            <ToolbarButton
                                title={SHORTCUTS_TITLE}
                                ariaLabel={SHORTCUTS_TITLE}
                                ariaExpanded={openMenu === 'shortcuts'}
                                ariaHasPopup="dialog"
                                active={openMenu === 'shortcuts'}
                                buttonSizePx={buttonSizePx}
                                onClick={() => toggleMenu('shortcuts')}
                            >
                                <CircleHelp size={TOOLBAR.ICON_SIZE} />
                            </ToolbarButton>
                            {openMenu === 'shortcuts' && <ShortcutsPopover />}
                        </div>
                    )}

                    {showDeveloperTools && (
                        <>
                            <ToolbarDivider />
                            <div style={{ position: 'relative' }}>
                                <ToolbarButton
                                    title={DEVELOPER_TOOLS_TITLE}
                                    ariaLabel={DEVELOPER_TOOLS_TITLE}
                                    ariaPressed={openMenu === 'developerTools'}
                                    ariaExpanded={openMenu === 'developerTools'}
                                    ariaHasPopup="dialog"
                                    active={openMenu === 'developerTools'}
                                    buttonSizePx={buttonSizePx}
                                    onClick={() => toggleMenu('developerTools')}
                                >
                                    <CodeXml size={TOOLBAR.ICON_SIZE} />
                                </ToolbarButton>
                                {openMenu === 'developerTools' && (
                                    <DeveloperToolsHud
                                        onClose={() => setOpenMenu('none')}
                                        isCompact={isCompact}
                                    />
                                )}
                            </div>
                        </>
                    )}

                    {isCompact && openMenu === 'shortcuts' && (
                        <div style={{ position: 'relative' }}>
                            <ShortcutsPopover />
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default MapToolbar;
