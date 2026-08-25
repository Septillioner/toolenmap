import React, { useLayoutEffect, useRef, useState } from 'react';
import { Radar, type LucideIcon } from 'lucide-react';
import {
    DROPUP,
    HUD_COLORS,
    dropupAboveTriggerStyle,
    dropupButtonStyle,
    hudStripStyle,
} from '../ui/toolbarStyles';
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

interface ViewportShift {
    x: number;
    y: number;
}

const ZERO_SHIFT: ViewportShift = { x: 0, y: 0 };

const viewportShiftForRect = (rect: DOMRect): ViewportShift => {
    const padding = DROPUP.VIEWPORT_CLAMP_PADDING_PX;
    let x = 0;
    let y = 0;
    if (rect.right > window.innerWidth - padding) {
        x = window.innerWidth - padding - rect.right;
    }
    if (rect.left + x < padding) {
        x = padding - rect.left;
    }
    if (rect.top + y < padding) {
        y = padding - rect.top;
    }
    if (rect.bottom + y > window.innerHeight - padding) {
        y = window.innerHeight - padding - rect.bottom;
    }
    return { x, y };
};

const ToolsDropup: React.FC<ToolsDropupProps> = ({
    activeToolId,
    onToolSelect,
}) => {
    const menuRef = useRef<HTMLDivElement>(null);
    const [shift, setShift] = useState<ViewportShift>(ZERO_SHIFT);

    useLayoutEffect(() => {
        const node = menuRef.current;
        if (!node) {
            return;
        }
        setShift(viewportShiftForRect(node.getBoundingClientRect()));
    }, []);

    return (
        <div
            ref={menuRef}
            role="menu"
            aria-label={TOOLS_GROUP_LABEL}
            style={{
                ...hudStripStyle(true),
                ...dropupAboveTriggerStyle(),
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${DROPUP.PADDING_PX}px`,
                color: HUD_COLORS.TEXT,
                flexWrap: 'wrap',
                flexShrink: 0,
                maxWidth: `${TOOLS_DROPUP_MAX_WIDTH_PX}px`,
                transform: `translate(${shift.x}px, ${shift.y}px)`,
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
