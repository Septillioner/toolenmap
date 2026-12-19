import React from 'react';
import type { MutableRefObject } from 'react';
import { CONFIG } from '../../../config';
import type { Satellite } from '../../../types/satellite';
import { usePasses } from '../../Map/ThreeScene/hooks/usePasses';
import { usePassesSort } from '../../Map/ThreeScene/ui/usePassesSort';
import PassesHeroCard from '../../Map/ThreeScene/ui/PassesHeroCard';
import PassesList from '../../Map/ThreeScene/ui/PassesList';
import { elevationPhrase, spanLabel } from '../../Map/ThreeScene/ui/passesFilterCopy';
import { passesMutedTextStyle } from '../../Map/ThreeScene/ui/passesPanelStyles';
import { HUD_COLORS, HUD_SURFACE } from '../../Map/ThreeScene/ui/toolbarStyles';
import { formatObserverCoordinates } from '../../../utils/observerLocation';
import type { ObserverLocation } from '../../Map/ThreeScene/tools/types';
import { EPOCH_AGE_DECIMALS } from './satelliteCardParts';

const HINT_NO_STATION = 'Press Home or Set as My Location to place your station.';
const EMPTY_PREFIX = 'No passes reach';
const EMPTY_INFIX = 'in the';
const DETAIL_SEPARATOR = ' \u00b7 ';
const TLE_EPOCH_PREFIX = 'TLE';
const TLE_EPOCH_SUFFIX = 'd old';

const MIN_ELEVATION_DEG = CONFIG.PASSES.DEFAULT_MIN_ELEVATION_DEG;
const SPAN_MS = CONFIG.PASSES.DEFAULT_SPAN_MS;

interface SatellitePassesTabProps {
    satellite: Satellite;
    homePosition: ObserverLocation | null;
    sceneTimeMsRef: MutableRefObject<number> | null;
    nowMs: number;
    isActive: boolean;
}

/**
 * The Passes tool's own engine and presentation, scoped to the selected
 * satellite at the shipped defaults. Filters stay in the full Passes panel.
 */
const SatellitePassesTab: React.FC<SatellitePassesTabProps> = ({
    satellite,
    homePosition,
    sceneTimeMsRef,
    nowMs,
    isActive,
}) => {
    const fallbackTimeRef = React.useRef(nowMs);
    fallbackTimeRef.current = nowMs;
    const timeRef = sceneTimeMsRef ?? fallbackTimeRef;
    const sort = usePassesSort();
    const { passes, tleEpochAgeDays, isStaleTle } = usePasses(
        satellite,
        homePosition,
        MIN_ELEVATION_DEG,
        SPAN_MS,
        isActive && homePosition != null,
        timeRef,
    );

    if (homePosition == null) {
        return <div style={passesMutedTextStyle}>{HINT_NO_STATION}</div>;
    }

    const heroPass = passes.length > 0
        ? passes.reduce((soonest, pass) => (pass.aosMs < soonest.aosMs ? pass : soonest))
        : null;
    const emptyLabel = `${EMPTY_PREFIX} ${elevationPhrase(MIN_ELEVATION_DEG)}`
        + ` ${EMPTY_INFIX} ${spanLabel(SPAN_MS)}.`;

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
                minHeight: 0,
            }}
        >
            <div style={passesMutedTextStyle}>
                {formatObserverCoordinates(homePosition.lat, homePosition.lng)}
                {tleEpochAgeDays != null && (
                    <span style={{ color: isStaleTle ? HUD_COLORS.ERROR : 'inherit' }}>
                        {DETAIL_SEPARATOR}
                        {`${TLE_EPOCH_PREFIX} ${tleEpochAgeDays.toFixed(EPOCH_AGE_DECIMALS)}${TLE_EPOCH_SUFFIX}`}
                    </span>
                )}
            </div>

            {heroPass == null && <div style={passesMutedTextStyle}>{emptyLabel}</div>}

            {heroPass != null && (
                <>
                    <PassesHeroCard pass={heroPass} nowMs={nowMs} />
                    <PassesList
                        passes={passes}
                        nowMs={nowMs}
                        heroPassAosMs={heroPass.aosMs}
                        sortKey={sort.sortKey}
                        sortDirection={sort.sortDirection}
                        onSortChange={sort.onSortChange}
                    />
                </>
            )}
        </div>
    );
};

export default SatellitePassesTab;
