import React from 'react';
import type { Satellite } from '../../types/satellite';
import {
    classifyOrbitalRegime,
    meanAltitudeKmFromMeanMotionRevPerDay,
    type OrbitalRegime,
} from '../../utils/orbit';
import { getCelestrakGroupLabel } from '../../types/celestrakGroups';
import { mapUiGroupIdsToCelestrak, CELESTRAK_GROUP_ALL } from '../../types/earth';
import { resolveSatelliteGroupId } from './satelliteCard/satelliteCardGroup';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    HUD_SEARCH,
    hudNumericTextStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const NORAD_PREFIX = 'NORAD';
const UNKNOWN_GROUP_LABEL = 'Unknown group';
const IN_VIEW_LABEL = 'In active groups';
const OUT_OF_VIEW_LABEL = 'Not loaded';
const META_SEPARATOR = '\u00b7';
const SELECT_LABEL = 'Select';
const FOCUS_LABEL = 'Focus';
const FIND_PASSES_LABEL = 'Find passes';

/** Same LEO/MEO/GEO/HEO banding the altitude colour mode uses. */
const REGIME_LABEL: Record<OrbitalRegime, string> = {
    leo: 'LEO',
    meo: 'MEO',
    geo: 'GEO',
    beyond: 'HEO',
};

const altitudeClassLabel = (satellite: Satellite): string | null => {
    const altitudeKm = meanAltitudeKmFromMeanMotionRevPerDay(satellite.meanMotion);
    if (!Number.isFinite(altitudeKm)) {
        return null;
    }
    const regime = classifyOrbitalRegime(altitudeKm);
    if (regime == null) {
        return null;
    }
    return `${REGIME_LABEL[regime]} ${Math.round(altitudeKm).toLocaleString()} km`;
};

const rowActionStyle: React.CSSProperties = {
    height: `${HUD_SEARCH.ACTION_HEIGHT_PX}px`,
    minHeight: `${HUD_SEARCH.ACTION_HEIGHT_PX}px`,
    padding: `0 ${HUD_SEARCH.ACTION_PADDING_X_PX}px`,
    borderRadius: `${HUD_SEARCH.ACTION_HEIGHT_PX / 2}px`,
    border: `1px solid ${HUD_COLORS.BORDER}`,
    background: 'transparent',
    color: HUD_COLORS.ACCENT,
    cursor: 'pointer',
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_SEARCH.ACTION_FONT_SIZE_PX}px`,
    fontWeight: 600,
    outline: 'none',
    whiteSpace: 'nowrap',
    touchAction: 'manipulation',
};

interface SatelliteSearchResultsProps {
    results: readonly Satellite[];
    selectedNoradId: number | null;
    activeGroups: readonly string[];
    onSelect: (satellite: Satellite) => void;
    onFocus: (satellite: Satellite) => void;
    onFindPasses?: (satellite: Satellite) => void;
}

const SatelliteSearchResults: React.FC<SatelliteSearchResultsProps> = ({
    results,
    selectedNoradId,
    activeGroups,
    onSelect,
    onFocus,
    onFindPasses,
}) => {
    const activeCelestrakIds = mapUiGroupIdsToCelestrak([...activeGroups]);
    const isAllActive = activeCelestrakIds.includes(CELESTRAK_GROUP_ALL);

    return (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {results.map((satellite) => {
                const groupId = resolveSatelliteGroupId(satellite);
                const isInActiveGroups = isAllActive
                    || (groupId != null && activeCelestrakIds.includes(groupId));
                const altitudeLabel = altitudeClassLabel(satellite);
                return (
                    <li
                        key={satellite.noradId ?? satellite.id}
                        className={`search-result-row${satellite.noradId === selectedNoradId ? ' is-selected' : ''}`}
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: `${HUD_SEARCH.ROW_GAP_PX}px`,
                            padding: `${HUD_SEARCH.ROW_PADDING_Y_PX}px ${HUD_SEARCH.ROW_PADDING_X_PX}px`,
                            minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                        }}
                    >
                        <div className="search-result-name">{satellite.name}</div>

                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: `${HUD_SEARCH.META_GAP_PX}px`,
                                fontSize: `${HUD_SEARCH.META_SIZE_PX}px`,
                                color: HUD_COLORS.TEXT_MUTED,
                            }}
                        >
                            <span style={hudNumericTextStyle(HUD_COLORS.TEXT_MUTED)}>
                                {NORAD_PREFIX} {satellite.noradId}
                            </span>
                            <span aria-hidden>{META_SEPARATOR}</span>
                            <span>{groupId ? getCelestrakGroupLabel(groupId) : UNKNOWN_GROUP_LABEL}</span>
                            {altitudeLabel && (
                                <>
                                    <span aria-hidden>{META_SEPARATOR}</span>
                                    <span style={hudNumericTextStyle(HUD_COLORS.TEXT_MUTED)}>
                                        {altitudeLabel}
                                    </span>
                                </>
                            )}
                            <span aria-hidden>{META_SEPARATOR}</span>
                            <span style={{ color: isInActiveGroups ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM }}>
                                {isInActiveGroups ? IN_VIEW_LABEL : OUT_OF_VIEW_LABEL}
                            </span>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: `${HUD_SEARCH.META_GAP_PX}px`,
                            }}
                        >
                            <button
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                onClick={() => onSelect(satellite)}
                                style={rowActionStyle}
                            >
                                {SELECT_LABEL}
                            </button>
                            <button
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                disabled={!isInActiveGroups}
                                onClick={() => onFocus(satellite)}
                                style={{
                                    ...rowActionStyle,
                                    color: isInActiveGroups ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM,
                                    cursor: isInActiveGroups ? 'pointer' : 'not-allowed',
                                }}
                            >
                                {FOCUS_LABEL}
                            </button>
                            {onFindPasses && (
                                <button
                                    type="button"
                                    className={HUD_FOCUSABLE_CLASS}
                                    onClick={() => onFindPasses(satellite)}
                                    style={rowActionStyle}
                                >
                                    {FIND_PASSES_LABEL}
                                </button>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
};

export default SatelliteSearchResults;
