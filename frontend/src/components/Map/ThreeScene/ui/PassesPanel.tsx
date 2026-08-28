import React from 'react';
import DraggablePanel from '../../../UI/DraggablePanel';
import type { PassesResult } from '../hooks/usePasses';
import type { ObserverLocation } from '../tools/types';
import type { Satellite } from '../../../../types/satellite';
import { formatObserverCoordinates } from '../../../../utils/observerLocation';
import PassesHeroCard from './PassesHeroCard';
import PassesList from './PassesList';
import { usePassesSort } from './usePassesSort';
import PassesTargetPicker from './PassesTargetPicker';
import PassesFilterSentence from './PassesFilterSentence';
import { elevationPhrase, spanLabel } from './passesFilterCopy';
import { PASSES_LAYOUT, passesMutedTextStyle } from './passesPanelStyles';
import { HUD_COLORS } from './toolbarStyles';

const TITLE_LABEL = 'Passes';
const HINT_NO_STATION = 'Press Home or Set as My Location to place your station.';
const HINT_NO_TARGET = 'Pick a satellite to list its passes.';
const DETAIL_SEPARATOR = ' \u00b7 ';
const TLE_EPOCH_PREFIX = 'TLE';
const TLE_EPOCH_SUFFIX = 'd old';
const EPOCH_AGE_DECIMALS = 1;
const EMPTY_PREFIX = 'No passes reach';
const EMPTY_INFIX = 'in the';

const sectionStackStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: `${PASSES_LAYOUT.SECTION_GAP_PX}px`,
    minHeight: 0,
};

interface PassesPanelProps {
    isOpen: boolean;
    result: PassesResult;
    target: Satellite | null;
    homePosition: ObserverLocation | null;
    nowMs: number;
    onTargetPick: (satellite: Satellite) => void;
    onTargetClear: () => void;
    minElevationDeg: number;
    onMinElevationChange: (minElevationDeg: number) => void;
    spanMs: number;
    onSpanChange: (spanMs: number) => void;
    onClose: () => void;
}

const PassesPanel: React.FC<PassesPanelProps> = ({
    isOpen,
    result,
    target,
    homePosition,
    nowMs,
    onTargetPick,
    onTargetClear,
    minElevationDeg,
    onMinElevationChange,
    spanMs,
    onSpanChange,
    onClose,
}) => {
    const { sortKey, sortDirection, onSortChange } = usePassesSort();

    const { passes, tleEpochAgeDays, isStaleTle } = result;
    const isReady = homePosition != null && target != null;
    // The hero is always the soonest pass, even when the list is sorted by height.
    const heroPass = passes.length > 0
        ? passes.reduce((soonest, pass) => (pass.aosMs < soonest.aosMs ? pass : soonest))
        : null;

    const emptyLabel = `${EMPTY_PREFIX} ${elevationPhrase(minElevationDeg)}`
        + ` ${EMPTY_INFIX} ${spanLabel(spanMs)}.`;

    let blockedHint: string | null = null;
    if (homePosition == null) {
        blockedHint = HINT_NO_STATION;
    } else if (target == null) {
        blockedHint = HINT_NO_TARGET;
    }

    return (
        <DraggablePanel title={TITLE_LABEL} isOpen={isOpen} onClose={onClose} variant="wide">
            <div style={sectionStackStyle}>
                <PassesTargetPicker
                    target={target}
                    onTargetPick={onTargetPick}
                    onTargetClear={onTargetClear}
                />

                {homePosition != null && (
                    <div style={passesMutedTextStyle}>
                        {formatObserverCoordinates(homePosition.lat, homePosition.lng)}
                        {tleEpochAgeDays != null && (
                            <span style={{ color: isStaleTle ? HUD_COLORS.ERROR : 'inherit' }}>
                                {DETAIL_SEPARATOR}
                                {`${TLE_EPOCH_PREFIX} ${tleEpochAgeDays.toFixed(EPOCH_AGE_DECIMALS)}${TLE_EPOCH_SUFFIX}`}
                            </span>
                        )}
                    </div>
                )}

                <PassesFilterSentence
                    minElevationDeg={minElevationDeg}
                    onMinElevationChange={onMinElevationChange}
                    spanMs={spanMs}
                    onSpanChange={onSpanChange}
                />

                {blockedHint != null && <div style={passesMutedTextStyle}>{blockedHint}</div>}

                {isReady && heroPass == null && (
                    <div style={passesMutedTextStyle}>{emptyLabel}</div>
                )}

                {isReady && heroPass != null && (
                    <>
                        <PassesHeroCard pass={heroPass} nowMs={nowMs} />
                        <PassesList
                            passes={passes}
                            nowMs={nowMs}
                            heroPassAosMs={heroPass.aosMs}
                            sortKey={sortKey}
                            sortDirection={sortDirection}
                            onSortChange={onSortChange}
                        />
                    </>
                )}
            </div>
        </DraggablePanel>
    );
};

export default PassesPanel;
