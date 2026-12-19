import React, { useState } from 'react';
import { CONFIG } from '../../../../config';
import PassesChoiceMenu, { type PassesChoiceOption } from './PassesChoiceMenu';
import {
    ELEVATION_PRESET_HINT,
    ELEVATION_UNIT_LABEL,
    elevationChoiceLabel,
    spanLabel,
} from './passesFilterCopy';
import { PASSES_LAYOUT } from './passesPanelStyles';
import { HUD_COLORS, HUD_FONT } from './toolbarStyles';

const SENTENCE_LEAD = 'Show passes that reach';
const SENTENCE_MIDDLE = 'within the';
const ELEVATION_MENU_LABEL = 'Minimum height above the horizon';
const SPAN_MENU_LABEL = 'How far ahead to look';

const ELEVATION_OPTIONS: readonly PassesChoiceOption[] =
    CONFIG.PASSES.MIN_ELEVATION_OPTIONS_DEG.map((degrees) => ({
        value: degrees,
        label: elevationChoiceLabel(degrees),
        hint: ELEVATION_PRESET_HINT[degrees],
    }));

const SPAN_OPTIONS: readonly PassesChoiceOption[] =
    CONFIG.PASSES.SPAN_OPTIONS_MS.map((spanMs) => ({
        value: spanMs,
        label: spanLabel(spanMs),
    }));

const ELEVATION_CUSTOM_ENTRY = {
    unitLabel: ELEVATION_UNIT_LABEL,
    minValue: CONFIG.PASSES.MIN_ELEVATION_INPUT_MIN_DEG,
    maxValue: CONFIG.PASSES.MIN_ELEVATION_INPUT_MAX_DEG,
};

type OpenMenu = 'none' | 'elevation' | 'span';

interface PassesFilterSentenceProps {
    minElevationDeg: number;
    onMinElevationChange: (minElevationDeg: number) => void;
    spanMs: number;
    onSpanChange: (spanMs: number) => void;
}

const PassesFilterSentence: React.FC<PassesFilterSentenceProps> = ({
    minElevationDeg,
    onMinElevationChange,
    spanMs,
    onSpanChange,
}) => {
    const [openMenu, setOpenMenu] = useState<OpenMenu>('none');

    const toggleMenu = (menu: OpenMenu, shouldOpen: boolean) => {
        setOpenMenu(shouldOpen ? menu : 'none');
    };

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                color: HUD_COLORS.TEXT_MUTED,
                flexShrink: 0,
            }}
        >
            <span>{SENTENCE_LEAD}</span>
            <PassesChoiceMenu
                value={minElevationDeg}
                options={ELEVATION_OPTIONS}
                triggerLabel={elevationChoiceLabel(minElevationDeg)}
                menuLabel={ELEVATION_MENU_LABEL}
                isOpen={openMenu === 'elevation'}
                onOpenChange={(shouldOpen) => toggleMenu('elevation', shouldOpen)}
                onChange={onMinElevationChange}
                customEntry={ELEVATION_CUSTOM_ENTRY}
            />
            <span>{SENTENCE_MIDDLE}</span>
            <PassesChoiceMenu
                value={spanMs}
                options={SPAN_OPTIONS}
                triggerLabel={spanLabel(spanMs)}
                menuLabel={SPAN_MENU_LABEL}
                isOpen={openMenu === 'span'}
                onOpenChange={(shouldOpen) => toggleMenu('span', shouldOpen)}
                onChange={onSpanChange}
            />
        </div>
    );
};

export default PassesFilterSentence;
