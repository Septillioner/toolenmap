import React from 'react';
import { CircleHelp, Crosshair, Eye, Globe, House, LocateFixed, Scan } from 'lucide-react';
import { CameraOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../../types/camera';
import HudSectionHeader from './HudSectionHeader';
import {
    DROPUP,
    HUD_COLORS,
    HUD_DISPLAY_PANEL,
    dropupAboveTriggerStyle,
    dropupButtonStyle,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const MENU_LABEL = 'Map';
const PLACE_SECTION_LABEL = 'Place';
const VIEW_SECTION_LABEL = 'View';
const HELP_SECTION_LABEL = 'Help';

const optionRowStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: `${HUD_DISPLAY_PANEL.OPTION_GAP_PX}px`,
};

export interface MapMenuLabels {
    home: string;
    focusEarth: string;
    orbitTarget: string;
    orbitGlobe: string;
    orbitPov: string;
    follow: string;
    shortcuts: string;
}

interface MapMenuDropupProps {
    labels: MapMenuLabels;
    cameraOrbitMode: CameraOrbitModeId;
    canEnterPov: boolean;
    isEarthFocusActive: boolean;
    isHomePending: boolean;
    isFollowing: boolean;
    showFollow: boolean;
    onFocusHome: () => void;
    onResetCamera: () => void;
    onCameraOrbitModeChange: (mode: CameraOrbitModeId) => void;
    onFollowToggle: () => void;
    onShortcutsToggle: () => void;
}

/**
 * Compact-only collapse of the camera group. Desktop keeps the same actions as
 * first-class strip buttons, so this menu adds no behaviour of its own.
 */
const MapMenuDropup: React.FC<MapMenuDropupProps> = ({
    labels,
    cameraOrbitMode,
    canEnterPov,
    isEarthFocusActive,
    isHomePending,
    isFollowing,
    showFollow,
    onFocusHome,
    onResetCamera,
    onCameraOrbitModeChange,
    onFollowToggle,
    onShortcutsToggle,
}) => {
    const orbitModes: readonly {
        mode: CameraOrbitModeId;
        label: string;
        Icon: typeof Crosshair;
        isEnabled: boolean;
    }[] = [
        { mode: CameraOrbitMode.Target, label: labels.orbitTarget, Icon: Crosshair, isEnabled: true },
        { mode: CameraOrbitMode.Globe, label: labels.orbitGlobe, Icon: Globe, isEnabled: true },
        { mode: CameraOrbitMode.Pov, label: labels.orbitPov, Icon: Eye, isEnabled: canEnterPov },
    ];

    return (
        <div
            role="group"
            aria-label={MENU_LABEL}
            style={{
                ...hudStripStyle(true),
                ...dropupAboveTriggerStyle('start'),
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
            <div role="group" aria-label={PLACE_SECTION_LABEL}>
                <HudSectionHeader label={PLACE_SECTION_LABEL} />
                <div style={optionRowStyle}>
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        title={labels.home}
                        aria-busy={isHomePending}
                        onClick={onFocusHome}
                        style={dropupButtonStyle(isHomePending)}
                    >
                        <House size={DROPUP.ICON_SIZE_PX} />
                        {labels.home}
                    </button>
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        title={labels.focusEarth}
                        aria-pressed={isEarthFocusActive}
                        onClick={onResetCamera}
                        style={dropupButtonStyle(isEarthFocusActive)}
                    >
                        <Scan size={DROPUP.ICON_SIZE_PX} />
                        {labels.focusEarth}
                    </button>
                </div>
            </div>

            <div role="group" aria-label={VIEW_SECTION_LABEL}>
                <HudSectionHeader label={VIEW_SECTION_LABEL} />
                <div style={optionRowStyle}>
                    {orbitModes.map(({ mode, label, Icon, isEnabled }) => (
                        <button
                            key={mode}
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            title={label}
                            aria-pressed={cameraOrbitMode === mode}
                            disabled={!isEnabled}
                            onClick={() => onCameraOrbitModeChange(mode)}
                            style={dropupButtonStyle(cameraOrbitMode === mode)}
                        >
                            <Icon size={DROPUP.ICON_SIZE_PX} />
                            {label}
                        </button>
                    ))}
                    {showFollow && (
                        <button
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            title={labels.follow}
                            aria-pressed={isFollowing}
                            onClick={onFollowToggle}
                            style={dropupButtonStyle(isFollowing)}
                        >
                            <LocateFixed size={DROPUP.ICON_SIZE_PX} />
                            {labels.follow}
                        </button>
                    )}
                </div>
            </div>

            <div role="group" aria-label={HELP_SECTION_LABEL}>
                <HudSectionHeader label={HELP_SECTION_LABEL} />
                <div style={optionRowStyle}>
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        title={labels.shortcuts}
                        onClick={onShortcutsToggle}
                        style={dropupButtonStyle(false)}
                    >
                        <CircleHelp size={DROPUP.ICON_SIZE_PX} />
                        {labels.shortcuts}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MapMenuDropup;
