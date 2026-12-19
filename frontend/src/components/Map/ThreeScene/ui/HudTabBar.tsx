import React from 'react';
import { HUD_COLORS, HUD_FONT, HUD_TABS } from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';

export interface HudTab<TId extends string> {
    id: TId;
    label: string;
}

interface HudTabBarProps<TId extends string> {
    tabs: readonly HudTab<TId>[];
    activeId: TId;
    isCompact: boolean;
    ariaLabel: string;
    onSelect: (id: TId) => void;
}

const tabStyle = (isActive: boolean, isCompact: boolean): React.CSSProperties => ({
    flex: 1,
    minWidth: 0,
    height: `${isCompact ? HUD_TABS.HEIGHT_COMPACT_PX : HUD_TABS.HEIGHT_PX}px`,
    padding: `0 ${HUD_TABS.PADDING_X_PX}px`,
    background: 'transparent',
    border: 'none',
    borderBottom: `${HUD_TABS.INDICATOR_HEIGHT_PX}px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    color: isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_TABS.FONT_SIZE_PX}px`,
    fontWeight: isActive ? 600 : 500,
    cursor: 'pointer',
    outline: 'none',
    touchAction: 'manipulation',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
});

const HudTabBar = <TId extends string>({
    tabs,
    activeId,
    isCompact,
    ariaLabel,
    onSelect,
}: HudTabBarProps<TId>) => (
    <div
        role="tablist"
        aria-label={ariaLabel}
        style={{
            display: 'flex',
            gap: `${HUD_TABS.GAP_PX}px`,
            borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            flexShrink: 0,
        }}
    >
        {tabs.map((tab) => (
            <button
                key={tab.id}
                type="button"
                role="tab"
                className={HUD_FOCUSABLE_CLASS}
                aria-selected={tab.id === activeId}
                onClick={() => onSelect(tab.id)}
                style={tabStyle(tab.id === activeId, isCompact)}
            >
                {tab.label}
            </button>
        ))}
    </div>
);

export default HudTabBar;
