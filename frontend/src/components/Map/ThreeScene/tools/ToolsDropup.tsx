import React from 'react';
import { Radar, type LucideIcon } from 'lucide-react';
import { DROPUP, HUD_COLORS, dropupButtonStyle, hudStripStyle } from '../ui/toolbarStyles';
import { TOOL_CATALOG, type ActiveToolId, type ToolId } from './types';

interface ToolsDropupProps {
    activeToolId: ToolId;
    onToolSelect: (toolId: ActiveToolId) => void;
    stackOffsetPx?: number;
}

const TOOLS_GROUP_LABEL = 'Tools';
const TOOLS_DROPUP_MAX_WIDTH_PX = 320;

const TOOL_ICON: Record<ActiveToolId, LucideIcon> = {
    radar: Radar,
};

const ToolsDropup: React.FC<ToolsDropupProps> = ({
    activeToolId,
    onToolSelect,
    stackOffsetPx = 0,
}) => (
    <div
        role="menu"
        aria-label={TOOLS_GROUP_LABEL}
        style={{
            ...hudStripStyle(true),
            position: 'absolute',
            left: 0,
            bottom: `calc(100% + ${DROPUP.OFFSET_PX + stackOffsetPx}px)`,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX}px`,
            color: HUD_COLORS.TEXT,
            flexWrap: 'wrap',
            flexShrink: 0,
            maxWidth: `${TOOLS_DROPUP_MAX_WIDTH_PX}px`,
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

export default ToolsDropup;
