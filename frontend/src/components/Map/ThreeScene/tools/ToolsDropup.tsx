import React from 'react';
import { Radar, type LucideIcon } from 'lucide-react';
import {
    DROPUP,
    dropupAboveTriggerStyle,
    dropupButtonStyle,
    hudPanelMaxWidthCss,
    hudStripStyle,
    HUD_COLORS,
} from '../ui/toolbarStyles';
import { useViewportClamp } from '../ui/useViewportClamp';
import { TOOL_CATALOG, type ActiveToolId, type ToolId } from './types';

interface ToolsDropupProps {
    activeToolId: ToolId;
    onToolSelect: (toolId: ActiveToolId) => void;
}

const TOOLS_GROUP_LABEL = 'Tools';
const TOOLS_DROPUP_MAX_WIDTH_PX = 320;

const TOOL_ICON: Record<ActiveToolId, LucideIcon> = {
    radar: Radar,
};

const ToolsDropup: React.FC<ToolsDropupProps> = ({
    activeToolId,
    onToolSelect,
}) => {
    const { clampRef, clampStyle } = useViewportClamp();

    return (
        <div
            ref={clampRef}
            role="menu"
            aria-label={TOOLS_GROUP_LABEL}
            style={{
                ...hudStripStyle(true),
                ...dropupAboveTriggerStyle(),
                ...clampStyle,
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${DROPUP.PADDING_PX}px`,
                color: HUD_COLORS.TEXT,
                flexWrap: 'wrap',
                flexShrink: 0,
                maxWidth: hudPanelMaxWidthCss(TOOLS_DROPUP_MAX_WIDTH_PX),
            }}
        >
            {TOOL_CATALOG.map((tool) => {
                const isActive = activeToolId === tool.id;
                const Icon = TOOL_ICON[tool.id];
                return (
                    <button
                        key={tool.id}
                        type="button"
                        className="hud-focusable"
                        role="menuitemradio"
                        aria-checked={isActive}
                        onClick={() => onToolSelect(tool.id)}
                        title={tool.title}
                        style={dropupButtonStyle(isActive)}
                    >
                        <Icon size={DROPUP.ICON_SIZE_PX} aria-hidden />
                        {tool.label}
                    </button>
                );
            })}
        </div>
    );
};

export default ToolsDropup;
