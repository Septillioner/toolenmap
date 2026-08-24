import React, { useState } from 'react';
import { Keyboard, Layers, LocateFixed, Scan, Search } from 'lucide-react';
import LayerPanel from './LayerPanel';
import ShortcutsPopover, { SHORTCUTS_ARIA_LABEL, SHORTCUTS_TITLE } from './ShortcutsPopover';
import { TOOLBAR, toolbarButtonStyle } from './toolbarStyles';
import type { BorderMode, EarthLayerMode } from '../../../../types/earth';

const FOLLOW_BUTTON_DISABLED_OPACITY = 0.4;
const FOLLOW_BUTTON_TITLE = 'Follow satellite';
const FOLLOW_BUTTON_DISABLED_TITLE = 'Select a satellite to follow';
const STOP_FOLLOW_TITLE = 'Stop following';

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
}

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
}) => {
    const [isLayersOpen, setIsLayersOpen] = useState(false);
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

    const toggleLayers = () => {
        setIsLayersOpen((open) => !open);
        setIsShortcutsOpen(false);
    };

    const toggleShortcuts = () => {
        setIsShortcutsOpen((open) => !open);
        setIsLayersOpen(false);
    };

    return (
        <div
            style={{
                position: 'absolute',
                bottom: '24px',
                left: '24px',
                display: 'flex',
                gap: `${TOOLBAR.GAP}px`,
                zIndex: 1000,
            }}
        >
            <button
                type="button"
                onClick={onResetCamera}
                title="Focus Earth"
                style={toolbarButtonStyle()}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(40, 40, 60, 0.8)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(20, 20, 30, 0.6)'; }}
            >
                <Scan size={TOOLBAR.ICON_SIZE} />
            </button>

            <button
                type="button"
                onClick={onFollowToggle}
                disabled={!canFollow && !isFollowing}
                title={canFollow || isFollowing ? (isFollowing ? STOP_FOLLOW_TITLE : FOLLOW_BUTTON_TITLE) : FOLLOW_BUTTON_DISABLED_TITLE}
                aria-label={FOLLOW_BUTTON_TITLE}
                aria-pressed={isFollowing}
                style={{
                    ...toolbarButtonStyle(isFollowing),
                    opacity: canFollow || isFollowing ? 1 : FOLLOW_BUTTON_DISABLED_OPACITY,
                    cursor: canFollow || isFollowing ? 'pointer' : 'not-allowed',
                }}
                onMouseEnter={(e) => {
                    if (canFollow || isFollowing) {
                        e.currentTarget.style.background = isFollowing
                            ? 'rgba(60, 60, 80, 0.9)'
                            : 'rgba(40, 40, 60, 0.8)';
                    }
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.background = isFollowing
                        ? 'rgba(60, 60, 80, 0.9)'
                        : 'rgba(20, 20, 30, 0.6)';
                }}
            >
                <LocateFixed size={TOOLBAR.ICON_SIZE} />
            </button>

            <button
                type="button"
                onClick={onSearchClick}
                title="Search satellites"
                aria-label="Search satellites"
                aria-pressed={isSearchOpen}
                style={toolbarButtonStyle(isSearchOpen)}
                onMouseEnter={(e) => {
                    if (!isSearchOpen) {
                        e.currentTarget.style.background = 'rgba(40, 40, 60, 0.8)';
                    }
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.background = isSearchOpen
                        ? 'rgba(60, 60, 80, 0.9)'
                        : 'rgba(20, 20, 30, 0.6)';
                }}
            >
                <Search size={TOOLBAR.ICON_SIZE} />
            </button>

            <div style={{ position: 'relative' }}>
                <button
                    type="button"
                    onClick={toggleLayers}
                    title="Map Layers"
                    style={toolbarButtonStyle(isLayersOpen)}
                >
                    <Layers size={TOOLBAR.ICON_SIZE} />
                </button>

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

            <div style={{ position: 'relative' }}>
                <button
                    type="button"
                    onClick={toggleShortcuts}
                    title={SHORTCUTS_TITLE}
                    aria-label={SHORTCUTS_ARIA_LABEL}
                    aria-expanded={isShortcutsOpen}
                    aria-haspopup="dialog"
                    style={toolbarButtonStyle(isShortcutsOpen)}
                >
                    <Keyboard size={TOOLBAR.ICON_SIZE} />
                </button>

                {isShortcutsOpen && <ShortcutsPopover />}
            </div>
        </div>
    );
};

export default MapToolbar;
