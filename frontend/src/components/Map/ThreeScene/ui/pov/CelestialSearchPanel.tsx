import { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../../../../../config';
import { searchStars } from '../../../../../services/api';
import {
    MOON_TARGET,
    SUN_TARGET,
    starDisplayLabel,
    starTargetFrom,
    type CelestialTarget,
    type StarSearchRow,
} from '../../../../../types/celestial';
import { HUD_COLORS, HUD_FONT, hudStripStyle } from '../toolbarStyles';

const PANEL_LABEL = 'Sky search';
const INPUT_PLACEHOLDER = 'Star name, HIP, HD, Bayer';
const SEARCH_DEBOUNCE_MS = 250;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const NO_RESULTS_TEXT = 'No match';
const ERROR_TEXT = 'Search failed';
const PANEL_WIDTH_PX = 260;
const PANEL_MAX_HEIGHT_PX = 320;
const RESULT_ROW_GAP_PX = 4;
const MAGNITUDE_DECIMALS = 2;
const MAGNITUDE_PREFIX = 'mag ';

/** Sun and Moon are not in the catalog, so they are matched client-side. */
const FIXED_TARGETS: CelestialTarget[] = [SUN_TARGET, MOON_TARGET];

const matchFixedTargets = (query: string): CelestialTarget[] => {
    const needle = query.trim().toLowerCase();
    return FIXED_TARGETS.filter((target) => target.label.toLowerCase().startsWith(needle));
};

interface CelestialSearchPanelProps {
    selectedTarget: CelestialTarget | null;
    onSelect: (target: CelestialTarget) => void;
}

const rowButtonStyle = (isSelected: boolean): React.CSSProperties => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: `${RESULT_ROW_GAP_PX}px`,
    width: '100%',
    padding: `${RESULT_ROW_GAP_PX}px ${RESULT_ROW_GAP_PX * 2}px`,
    background: isSelected ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: 'none',
    borderRadius: `${RESULT_ROW_GAP_PX}px`,
    color: isSelected ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
    font: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
});

/**
 * Designation search over the whole HYG catalog. It queries the backend rather
 * than the loaded snapshot: the snapshot only carries astrometry, and the faint
 * end of the catalog is searchable even when it is not being drawn.
 */
const CelestialSearchPanel = ({ selectedTarget, onSelect }: CelestialSearchPanelProps) => {
    const [query, setQuery] = useState('');
    const [stars, setStars] = useState<StarSearchRow[]>([]);
    const [hasError, setHasError] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const requestIdRef = useRef(0);

    const trimmedQuery = query.trim();
    const isQueryReady = trimmedQuery.length >= CONFIG.STARS.SEARCH_QUERY_MIN_LENGTH;

    useEffect(() => {
        if (!isQueryReady) {
            setStars([]);
            setHasError(false);
            setIsPending(false);
            return;
        }

        const controller = new AbortController();
        const requestId = requestIdRef.current + 1;
        requestIdRef.current = requestId;
        setIsPending(true);

        const timeoutId = window.setTimeout(async () => {
            try {
                const response = await searchStars(trimmedQuery, controller.signal);
                if (requestIdRef.current !== requestId) {
                    return;
                }
                setStars(response.data?.stars ?? []);
                setHasError(false);
            } catch {
                if (requestIdRef.current !== requestId) {
                    return;
                }
                setHasError(true);
            } finally {
                if (requestIdRef.current === requestId) {
                    setIsPending(false);
                }
            }
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            window.clearTimeout(timeoutId);
            controller.abort();
        };
    }, [trimmedQuery, isQueryReady]);

    const fixedMatches = useMemo(
        () => (trimmedQuery === '' ? FIXED_TARGETS : matchFixedTargets(trimmedQuery)),
        [trimmedQuery],
    );

    const hasResults = fixedMatches.length > 0 || stars.length > 0;

    return (
        <div
            role="search"
            aria-label={PANEL_LABEL}
            style={{
                ...hudStripStyle(true),
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: `${RESULT_ROW_GAP_PX}px`,
                width: `${PANEL_WIDTH_PX}px`,
                maxHeight: `${PANEL_MAX_HEIGHT_PX}px`,
                overflowY: 'auto',
                fontFamily: HUD_FONT.FAMILY,
                fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                color: HUD_COLORS.TEXT,
                pointerEvents: 'auto',
            }}
        >
            <input
                className={HUD_FOCUSABLE_CLASS}
                type="search"
                value={query}
                placeholder={INPUT_PLACEHOLDER}
                aria-label={PANEL_LABEL}
                onChange={(event) => setQuery(event.target.value)}
                style={{
                    width: '100%',
                    background: 'transparent',
                    border: `1px solid ${HUD_COLORS.BORDER}`,
                    borderRadius: `${RESULT_ROW_GAP_PX}px`,
                    padding: `${RESULT_ROW_GAP_PX}px`,
                    color: HUD_COLORS.TEXT,
                    font: 'inherit',
                }}
            />

            {fixedMatches.map((target) => (
                <button
                    key={target.kind}
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={() => onSelect(target)}
                    style={rowButtonStyle(selectedTarget?.kind === target.kind)}
                >
                    <span>{target.label}</span>
                </button>
            ))}

            {stars.map((star) => (
                <button
                    key={star.star_id}
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={() => onSelect(starTargetFrom(star))}
                    style={rowButtonStyle(selectedTarget?.starId === star.star_id)}
                >
                    <span>{starDisplayLabel(star)}</span>
                    <span style={{ color: HUD_COLORS.TEXT_DIM }}>
                        {`${MAGNITUDE_PREFIX}${star.magnitude.toFixed(MAGNITUDE_DECIMALS)}`}
                    </span>
                </button>
            ))}

            {isQueryReady && !isPending && !hasError && !hasResults && (
                <span style={{ color: HUD_COLORS.TEXT_DIM }}>{NO_RESULTS_TEXT}</span>
            )}
            {hasError && <span style={{ color: HUD_COLORS.ERROR }}>{ERROR_TEXT}</span>}
        </div>
    );
};

export default CelestialSearchPanel;
