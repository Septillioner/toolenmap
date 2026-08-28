import React, { useState } from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    dropupButtonStyle,
    hudInputStyle,
    hudStripStyle,
} from './toolbarStyles';
import { HUD_FOCUSABLE_CLASS } from './toolHudChrome';
import { PASSES_LAYOUT, passesMutedTextStyle } from './passesPanelStyles';

const ESCAPE_KEY = 'Escape';
const ENTER_KEY = 'Enter';
const CUSTOM_ENTRY_LABEL = 'Or enter your own';
const CUSTOM_INPUT_WIDTH_PX = 72;
const MENU_MAX_WIDTH_PX = 320;

export interface PassesChoiceOption {
    value: number;
    label: string;
    hint?: string;
}

export interface PassesCustomEntry {
    unitLabel: string;
    minValue: number;
    maxValue: number;
}

interface PassesChoiceMenuProps {
    value: number;
    options: readonly PassesChoiceOption[];
    triggerLabel: string;
    menuLabel: string;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    onChange: (value: number) => void;
    customEntry?: PassesCustomEntry;
}

const clamp = (value: number, minValue: number, maxValue: number): number =>
    Math.min(maxValue, Math.max(minValue, value));

const triggerStyle = (isOpen: boolean): React.CSSProperties => ({
    ...dropupButtonStyle(isOpen),
    height: 'auto',
    minHeight: 0,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX / 2}px`,
    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
    color: HUD_COLORS.ACCENT,
    textDecoration: 'underline',
    textUnderlineOffset: 3,
    display: 'inline-flex',
});

/**
 * A phrase in the filter sentence that opens its choices inline, below the
 * sentence. Deliberately not an absolutely positioned popover: the panel body
 * scrolls under `overflow: hidden`, which would clip a floating menu.
 */
const PassesChoiceMenu: React.FC<PassesChoiceMenuProps> = ({
    value,
    options,
    triggerLabel,
    menuLabel,
    isOpen,
    onOpenChange,
    onChange,
    customEntry,
}) => {
    const [customDraft, setCustomDraft] = useState('');

    const selectOption = (nextValue: number) => {
        onChange(nextValue);
        onOpenChange(false);
    };

    const commitCustomDraft = () => {
        if (!customEntry) {
            return;
        }
        const parsed = Number(customDraft);
        setCustomDraft('');
        if (customDraft.trim() === '' || !Number.isFinite(parsed)) {
            return;
        }
        selectOption(clamp(parsed, customEntry.minValue, customEntry.maxValue));
    };

    return (
        <>
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-expanded={isOpen}
                aria-label={menuLabel}
                onClick={() => onOpenChange(!isOpen)}
                style={triggerStyle(isOpen)}
            >
                {triggerLabel}
            </button>

            {isOpen && (
                <div
                    role="menu"
                    aria-label={menuLabel}
                    onKeyDown={(event) => {
                        if (event.key === ESCAPE_KEY) {
                            onOpenChange(false);
                        }
                    }}
                    style={{
                        ...hudStripStyle(true),
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        flexWrap: 'nowrap',
                        gap: `${DROPUP.GAP_PX}px`,
                        padding: `${DROPUP.PADDING_PX}px`,
                        marginTop: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                        maxWidth: `${MENU_MAX_WIDTH_PX}px`,
                        flexBasis: '100%',
                    }}
                >
                    {options.map((option) => {
                        const isActive = option.value === value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="menuitemradio"
                                aria-checked={isActive}
                                className={HUD_FOCUSABLE_CLASS}
                                onClick={() => selectOption(option.value)}
                                style={{
                                    ...dropupButtonStyle(isActive),
                                    height: 'auto',
                                    flexDirection: 'column',
                                    alignItems: 'flex-start',
                                    padding: `${PASSES_LAYOUT.ROW_GAP_PX}px ${DROPUP.BUTTON_PADDING_X_PX}px`,
                                    textAlign: 'left',
                                    whiteSpace: 'normal',
                                }}
                            >
                                <span>{option.label}</span>
                                {option.hint != null && (
                                    <span style={passesMutedTextStyle}>{option.hint}</span>
                                )}
                            </button>
                        );
                    })}

                    {customEntry != null && (
                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: `${DROPUP.BUTTON_GAP_PX}px`,
                                fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                                color: HUD_COLORS.TEXT_MUTED,
                                padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
                            }}
                        >
                            {CUSTOM_ENTRY_LABEL}
                            <input
                                type="number"
                                className={HUD_FOCUSABLE_CLASS}
                                min={customEntry.minValue}
                                max={customEntry.maxValue}
                                value={customDraft}
                                onChange={(event) => setCustomDraft(event.target.value)}
                                onBlur={commitCustomDraft}
                                onKeyDown={(event) => {
                                    if (event.key === ENTER_KEY) {
                                        commitCustomDraft();
                                    }
                                }}
                                style={{ ...hudInputStyle(), width: `${CUSTOM_INPUT_WIDTH_PX}px` }}
                            />
                            {customEntry.unitLabel}
                        </label>
                    )}
                </div>
            )}
        </>
    );
};

export default PassesChoiceMenu;
