import React from 'react';
import { GROUP_RECIPES, type GroupRecipe } from '../../../../types/earth';
import HudChip from './HudChip';
import HudSectionHeader from './HudSectionHeader';
import {
    HUD_COLORS,
    HUD_DOCK,
    HUD_FONT,
    HUD_MOBILE,
    hudInputStyle,
    hudNumericTextStyle,
} from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SEARCH_PLACEHOLDER = 'Filter groups';
const SELECTED_SECTION_LABEL = 'Selected';
const PRESET_SECTION_LABEL = 'Presets';
const CLEAR_LABEL = 'Clear';
const CLEAR_TITLE = 'Deselect every group';
const DEFAULT_LABEL = 'Default';
const DEFAULT_TITLE = 'Restore the default group selection';
const SUMMARY_SEPARATOR = ' \u00b7 ';
const GROUP_SINGULAR = 'group';
const GROUP_PLURAL = 'groups';
const SATELLITE_SINGULAR = 'satellite';
const SATELLITE_PLURAL = 'satellites';
const NO_GROUPS_LABEL = 'No groups selected';

const countLabel = (count: number, singular: string, plural: string): string =>
    `${count.toLocaleString()} ${count === 1 ? singular : plural}`;

export const groupSummaryLabel = (groupCount: number, satelliteCount: number): string => {
    if (groupCount === 0) {
        return NO_GROUPS_LABEL;
    }
    return countLabel(groupCount, GROUP_SINGULAR, GROUP_PLURAL)
        + SUMMARY_SEPARATOR
        + countLabel(satelliteCount, SATELLITE_SINGULAR, SATELLITE_PLURAL);
};

const actionButtonStyle = (isCompact: boolean): React.CSSProperties => {
    const heightPx = isCompact
        ? HUD_MOBILE.MIN_HIT_TARGET_PX
        : HUD_DOCK.ACTION_BUTTON_HEIGHT_PX;
    return {
        height: `${heightPx}px`,
        minHeight: `${heightPx}px`,
        padding: `0 ${HUD_DOCK.ACTION_BUTTON_PADDING_X_PX}px`,
        borderRadius: `${HUD_DOCK.PRESET_BUTTON_HEIGHT_PX / 2}px`,
        border: `1px solid ${HUD_COLORS.BORDER}`,
        background: 'transparent',
        color: HUD_COLORS.TEXT_MUTED,
        cursor: 'pointer',
        fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
        fontFamily: 'inherit',
        outline: 'none',
        whiteSpace: 'nowrap',
        touchAction: 'manipulation',
    };
};

const presetButtonStyle = (isActive: boolean, isCompact: boolean): React.CSSProperties => {
    const heightPx = isCompact
        ? HUD_MOBILE.MIN_HIT_TARGET_PX
        : HUD_DOCK.PRESET_BUTTON_HEIGHT_PX;
    return {
        height: `${heightPx}px`,
        minHeight: `${heightPx}px`,
        padding: `0 ${HUD_DOCK.PRESET_BUTTON_PADDING_X_PX}px`,
        borderRadius: `${heightPx / 2}px`,
        border: `1px solid ${isActive ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER_MUTED}`,
        background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
        color: isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
        cursor: 'pointer',
        fontSize: `${HUD_DOCK.PRESET_FONT_SIZE_PX}px`,
        fontFamily: 'inherit',
        outline: 'none',
        whiteSpace: 'nowrap',
        touchAction: 'manipulation',
    };
};

export interface SelectedGroupChip {
    id: string;
    label: string;
}

interface GroupDockHeaderProps {
    isCompact: boolean;
    summaryLabel: string;
    statusLabel: string | null;
    isStatusError: boolean;
    onRetry?: () => void;
    selectedChips: readonly SelectedGroupChip[];
    onRemoveGroup: (groupId: string) => void;
    onClear: () => void;
    onRestoreDefault: () => void;
    filterText: string;
    onFilterTextChange: (value: string) => void;
    isRecipeActive: (recipe: GroupRecipe) => boolean;
    onApplyRecipe: (recipe: GroupRecipe) => void;
}

/**
 * Everything above the group taxonomy list: what is selected, how to reset it,
 * how to narrow it, and the shipped presets.
 */
const GroupDockHeader: React.FC<GroupDockHeaderProps> = ({
    isCompact,
    summaryLabel,
    statusLabel,
    isStatusError,
    onRetry,
    selectedChips,
    onRemoveGroup,
    onClear,
    onRestoreDefault,
    filterText,
    onFilterTextChange,
    isRecipeActive,
    onApplyRecipe,
}) => (
    <div
        style={{
            display: 'flex',
            flexDirection: 'column',
            gap: `${HUD_DOCK.HEADER_GAP_PX}px`,
            padding: `${HUD_DOCK.HEADER_PADDING_Y_PX}px ${HUD_DOCK.HEADER_PADDING_X_PX}px`,
            borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            flexShrink: 0,
        }}
    >
        <div
            style={{
                ...hudNumericTextStyle(HUD_COLORS.TEXT),
                fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                fontWeight: 600,
            }}
        >
            {summaryLabel}
        </div>

        {statusLabel && (
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: `${HUD_DOCK.HEADER_GAP_PX}px`,
                    fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
                    color: isStatusError ? HUD_COLORS.ERROR : HUD_COLORS.TEXT_MUTED,
                }}
            >
                <span>{statusLabel}</span>
                {isStatusError && onRetry && (
                    <button
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        onClick={onRetry}
                        style={actionButtonStyle(isCompact)}
                    >
                        Retry
                    </button>
                )}
            </div>
        )}

        {selectedChips.length > 0 && (
            <div
                role="group"
                aria-label={SELECTED_SECTION_LABEL}
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: `${HUD_DOCK.HEADER_GAP_PX}px`,
                    maxHeight: `${HUD_DOCK.CHIP_AREA_MAX_HEIGHT_PX}px`,
                    overflowY: 'auto',
                }}
            >
                {selectedChips.map((chip) => (
                    <HudChip
                        key={chip.id}
                        label={chip.label}
                        isCompact={isCompact}
                        onRemove={() => onRemoveGroup(chip.id)}
                    />
                ))}
            </div>
        )}

        <div style={{ display: 'flex', gap: `${HUD_DOCK.HEADER_GAP_PX}px` }}>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                title={CLEAR_TITLE}
                onClick={onClear}
                style={actionButtonStyle(isCompact)}
            >
                {CLEAR_LABEL}
            </button>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                title={DEFAULT_TITLE}
                onClick={onRestoreDefault}
                style={actionButtonStyle(isCompact)}
            >
                {DEFAULT_LABEL}
            </button>
        </div>

        <input
            type="search"
            className={HUD_FOCUSABLE_CLASS}
            value={filterText}
            onChange={(event) => onFilterTextChange(event.target.value)}
            placeholder={SEARCH_PLACEHOLDER}
            aria-label={SEARCH_PLACEHOLDER}
            style={hudInputStyle()}
        />

        <div>
            <HudSectionHeader label={PRESET_SECTION_LABEL} />
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: `${HUD_DOCK.HEADER_GAP_PX}px`,
                }}
            >
                {GROUP_RECIPES.map((recipe) => (
                    <button
                        key={recipe.id}
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        onClick={() => onApplyRecipe(recipe)}
                        style={presetButtonStyle(isRecipeActive(recipe), isCompact)}
                    >
                        {recipe.label}
                    </button>
                ))}
            </div>
        </div>
    </div>
);

export default GroupDockHeader;
