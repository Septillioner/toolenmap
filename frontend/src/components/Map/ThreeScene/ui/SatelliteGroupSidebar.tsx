import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Satellite } from 'lucide-react';
import {
    CELESTRAK_GROUP_ALL,
    DEFAULT_GROUP_SIDEBAR_OPEN,
    GROUP_RECIPES,
    mapUiGroupIdsToCelestrak,
    type GroupRecipe,
} from '../../../../types/earth';
import {
    buildCelestrakGroupTaxonomy,
    getCelestrakGroupLabel,
    type CelestrakGroupKind,
    type TaxonomyClassSection,
    type TaxonomyFamilySection,
    type TaxonomyGroupRow,
} from '../../../../types/celestrakGroups';
import type { SatelliteGroupInfo } from '../../../../services/api';
import type { SatelliteColorMode } from '../../../../types/satellite';
import type { ColorScaleLegendRow } from '../satellitePointColor';
import { groupSwatchCssById } from '../satellitePointColor';
import ColorScaleLegend from './ColorScaleLegend';
import DockedPanel from './DockedPanel';
import {
    HUD_COLORS,
    HUD_DOCK,
    HUD_FONT,
    HUD_LEGEND,
    HUD_MOBILE,
    hudInputStyle,
} from './toolbarStyles';
import { useHudLayout } from '../hooks/useHudLayout';

export type SatelliteListStatus = 'idle' | 'loading' | 'error';

const STATUS_FONT_SIZE_PX = HUD_FONT.TITLE_SIZE_PX;
const GROUP_FILTER_MIN_LENGTH = 0;
const GROUP_BADGE_FONT_SIZE_PX = HUD_FONT.SMALL_SIZE_PX;
const ALL_SATELLITES_LABEL = 'All Satellites';
const GROUP_SEARCH_PLACEHOLDER = 'Filter groups';
const LOADING_BOTH_LABEL = 'Loading...';
const CHECKBOX_SIZE_PX = 14;
const CHECK_ICON_SIZE_PX = 10;
const CHEVRON_SIZE_PX = 12;
const ROW_GAP_PX = 8;
const ROW_PADDING_Y_PX = 6;
const ROW_PADDING_X_PX = 10;
const ROW_MARGIN_BOTTOM_PX = 4;
const ROW_RADIUS_PX = 6;
const FILTER_PAD_X_PX = 8;
const FILTER_PAD_TOP_PX = 8;
const FILTER_PAD_BOTTOM_PX = 4;
const RECIPE_PAD_X_PX = 10;
const RECIPE_PAD_TOP_PX = 8;
const RECIPE_PAD_BOTTOM_PX = 4;
const RECIPE_GAP_PX = 4;
const RECIPE_BUTTON_HEIGHT_PX = 24;
const RECIPE_BUTTON_PAD_X_PX = 8;
const RECIPE_LABEL = 'Presets';
const LIST_PAD_TOP_PX = 4;
const LIST_PAD_BOTTOM_PX = 8;
const STATUS_PAD_Y_PX = 8;
const STATUS_PAD_X_PX = 10;
const BADGE_RADIUS_PX = 8;
const BADGE_PAD_Y_PX = 1;
const BADGE_PAD_X_PX = 6;
const RETRY_RADIUS_PX = 4;
const RETRY_PAD_Y_PX = 2;
const RETRY_PAD_X_PX = 8;
const CLASS_HEADER_LETTER_SPACING_PX = 1;
const FAMILY_HEADER_PAD_LEFT_PX = 6;
const GROUP_ROW_PAD_LEFT_PX = 8;
const SLICE_KIND_UNION: CelestrakGroupKind = 'union';
const SLICE_KIND_TEMPORAL: CelestrakGroupKind = 'temporal';
const SLICE_KIND_OBSERVATIONAL: CelestrakGroupKind = 'observational';
const SINGLE_FAMILY_COUNT = 1;
const EXPAND_CLASS_LABEL = 'Expand';
const COLLAPSE_CLASS_LABEL = 'Collapse';

interface SatelliteGroupSidebarProps {
    activeGroups: string[];
    onToggleGroup: (groupId: string) => void;
    listStatus: SatelliteListStatus;
    satelliteCount: number;
    onRetryFetch: () => void;
    groups: SatelliteGroupInfo[];
    groupsStatus: SatelliteListStatus;
    onRetryGroups: () => void;
    onApplyRecipe: (recipe: GroupRecipe) => void;
    hudRootRef: React.RefObject<HTMLElement | null>;
    colorMode: SatelliteColorMode;
    groupLegendRows: ColorScaleLegendRow[];
}

const statusLabel = (
    listStatus: SatelliteListStatus,
    satelliteCount: number,
    hasActiveGroups: boolean,
): string => {
    if (!hasActiveGroups) {
        return 'No groups selected';
    }
    if (listStatus === 'loading') {
        return satelliteCount > 0
            ? `Loading... ${satelliteCount} shown`
            : 'Loading...';
    }
    if (listStatus === 'error') {
        return satelliteCount > 0
            ? `Load failed · ${satelliteCount} shown`
            : 'Load failed';
    }
    return `${satelliteCount} satellites`;
};

const groupsStatusLabel = (groupsStatus: SatelliteListStatus, groupCount: number): string => {
    if (groupsStatus === 'loading') {
        return groupCount > 0 ? `Loading groups... ${groupCount} shown` : 'Loading groups...';
    }
    if (groupsStatus === 'error') {
        return groupCount > 0 ? `Groups failed · ${groupCount} shown` : 'Groups failed to load';
    }
    return '';
};

const matchesGroupFilter = (
    name: string,
    label: string,
    familyLabel: string,
    classLabel: string,
    filterText: string,
): boolean => {
    if (filterText.length < GROUP_FILTER_MIN_LENGTH) {
        return true;
    }
    const query = filterText.toLowerCase();
    return name.toLowerCase().includes(query)
        || label.toLowerCase().includes(query)
        || familyLabel.toLowerCase().includes(query)
        || classLabel.toLowerCase().includes(query);
};

const isRecipeActive = (recipe: GroupRecipe, activeCelestrakIds: string[], isAllActive: boolean): boolean => {
    if (isAllActive) {
        return false;
    }
    if (recipe.groups.length !== activeCelestrakIds.length) {
        return false;
    }
    return recipe.groups.every((groupId) => activeCelestrakIds.includes(groupId));
};

const isSliceKind = (kind: CelestrakGroupKind): boolean =>
    kind === SLICE_KIND_UNION
    || kind === SLICE_KIND_TEMPORAL
    || kind === SLICE_KIND_OBSERVATIONAL;

const filterTaxonomy = (
    sections: TaxonomyClassSection[],
    filterText: string,
): TaxonomyClassSection[] => {
    if (filterText.length < GROUP_FILTER_MIN_LENGTH) {
        return sections;
    }
    const filtered: TaxonomyClassSection[] = [];
    for (const classSection of sections) {
        const families: TaxonomyFamilySection[] = [];
        for (const family of classSection.families) {
            const groups = family.groups.filter((group) =>
                matchesGroupFilter(
                    group.id,
                    group.label,
                    family.label,
                    classSection.label,
                    filterText,
                ),
            );
            if (groups.length === 0) {
                continue;
            }
            families.push({ ...family, groups });
        }
        if (families.length === 0) {
            continue;
        }
        filtered.push({ ...classSection, families });
    }
    return filtered;
};

const retryButtonStyle: React.CSSProperties = {
    background: HUD_COLORS.HEADER_FILL,
    border: `1px solid ${HUD_COLORS.BORDER}`,
    color: HUD_COLORS.TEXT,
    borderRadius: `${RETRY_RADIUS_PX}px`,
    padding: `${RETRY_PAD_Y_PX}px ${RETRY_PAD_X_PX}px`,
    cursor: 'pointer',
    fontSize: `${STATUS_FONT_SIZE_PX}px`,
    flexShrink: 0,
};

const StatusStrip: React.FC<{
    label: string;
    isError: boolean;
    onRetry?: () => void;
}> = ({ label, isError, onRetry }) => (
    <div
        style={{
            padding: `${STATUS_PAD_Y_PX}px ${STATUS_PAD_X_PX}px`,
            fontSize: `${STATUS_FONT_SIZE_PX}px`,
            color: isError ? HUD_COLORS.ERROR : HUD_COLORS.TEXT_MUTED,
            borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: `${ROW_GAP_PX}px`,
        }}
    >
        <span>{label}</span>
        {isError && onRetry && (
            <button type="button" className="hud-focusable" onClick={onRetry} style={retryButtonStyle}>
                Retry
            </button>
        )}
    </div>
);

const GroupRow: React.FC<{
    groupId: string;
    label: string;
    isActive: boolean;
    satelliteCount?: number;
    isSlice?: boolean;
    indent?: boolean;
    swatchCss?: string;
    onToggle: (groupId: string) => void;
}> = ({ groupId, label, isActive, satelliteCount, isSlice = false, indent = false, swatchCss, onToggle }) => (
    <button
        type="button"
        className="hud-focusable"
        onClick={() => onToggle(groupId)}
        style={{
            display: 'flex',
            alignItems: 'center',
            gap: `${ROW_GAP_PX}px`,
            width: '100%',
            padding: `${ROW_PADDING_Y_PX}px ${ROW_PADDING_X_PX}px`,
            paddingLeft: `${ROW_PADDING_X_PX + (indent ? GROUP_ROW_PAD_LEFT_PX : 0)}px`,
            marginBottom: `${ROW_MARGIN_BOTTOM_PX}px`,
            borderRadius: `${ROW_RADIUS_PX}px`,
            background: isActive ? HUD_COLORS.HEADER_FILL : 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
            color: isSlice ? HUD_COLORS.TEXT_DIM : HUD_COLORS.TEXT,
            textAlign: 'left',
            outline: 'none',
        }}
    >
        <span
            style={{
                width: `${CHECKBOX_SIZE_PX}px`,
                height: `${CHECKBOX_SIZE_PX}px`,
                borderRadius: '3px',
                border: `1px solid ${isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM}`,
                background: isActive ? HUD_COLORS.ACCENT : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
            }}
        >
            {isActive && <Check size={CHECK_ICON_SIZE_PX} color="white" />}
        </span>
        {swatchCss && (
            <span
                aria-hidden
                style={{
                    width: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                    height: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                    borderRadius: `${HUD_LEGEND.SWATCH_RADIUS_PX}px`,
                    background: swatchCss,
                    flexShrink: 0,
                }}
            />
        )}
        <span
            style={{
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
            }}
        >
            {label}
        </span>
        {satelliteCount != null && (
            <span
                style={{
                    fontSize: `${GROUP_BADGE_FONT_SIZE_PX}px`,
                    color: HUD_COLORS.TEXT_MUTED,
                    background: HUD_COLORS.HEADER_FILL,
                    borderRadius: `${BADGE_RADIUS_PX}px`,
                    padding: `${BADGE_PAD_Y_PX}px ${BADGE_PAD_X_PX}px`,
                    flexShrink: 0,
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: HUD_FONT.NUMERIC,
                }}
            >
                {satelliteCount}
            </span>
        )}
    </button>
);

const AccordionHeader: React.FC<{
    label: string;
    isExpanded: boolean;
    isFamily: boolean;
    onToggle: () => void;
    buttonHeightPx: number;
}> = ({ label, isExpanded, isFamily, onToggle, buttonHeightPx }) => {
    const Chevron = isExpanded ? ChevronDown : ChevronRight;
    const toggleLabel = isExpanded ? `${COLLAPSE_CLASS_LABEL} ${label}` : `${EXPAND_CLASS_LABEL} ${label}`;
    return (
        <button
            type="button"
            className="hud-focusable"
            onClick={onToggle}
            aria-expanded={isExpanded}
            title={toggleLabel}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: `${ROW_GAP_PX}px`,
                width: '100%',
                minHeight: `${buttonHeightPx}px`,
                padding: `${ROW_PADDING_Y_PX}px ${ROW_PADDING_X_PX}px`,
                paddingLeft: isFamily
                    ? `${ROW_PADDING_X_PX + FAMILY_HEADER_PAD_LEFT_PX}px`
                    : `${ROW_PADDING_X_PX}px`,
                marginBottom: `${ROW_MARGIN_BOTTOM_PX}px`,
                borderRadius: `${ROW_RADIUS_PX}px`,
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: `${STATUS_FONT_SIZE_PX}px`,
                color: HUD_COLORS.TEXT_MUTED,
                letterSpacing: isFamily ? 0 : `${CLASS_HEADER_LETTER_SPACING_PX}px`,
                textTransform: isFamily ? 'none' : 'uppercase',
                textAlign: 'left',
                fontFamily: 'inherit',
                outline: 'none',
            }}
        >
            <Chevron size={CHEVRON_SIZE_PX} aria-hidden />
            <span>{label}</span>
        </button>
    );
};

const SatelliteGroupSidebar: React.FC<SatelliteGroupSidebarProps> = ({
    activeGroups,
    onToggleGroup,
    listStatus,
    satelliteCount,
    onRetryFetch,
    groups,
    groupsStatus,
    onRetryGroups,
    onApplyRecipe,
    hudRootRef,
    colorMode,
    groupLegendRows,
}) => {
    const { isCompact } = useHudLayout();
    const [groupFilter, setGroupFilter] = useState('');
    const [collapsedClassIds, setCollapsedClassIds] = useState<ReadonlySet<string>>(new Set());
    const [collapsedFamilyIds, setCollapsedFamilyIds] = useState<ReadonlySet<string>>(new Set());
    const hasActiveGroups = activeGroups.length > 0;
    const activeCelestrakIds = useMemo(
        () => mapUiGroupIdsToCelestrak(activeGroups),
        [activeGroups],
    );
    const isAllActive = activeCelestrakIds.includes(CELESTRAK_GROUP_ALL);
    const filterText = groupFilter.trim();
    const forceExpandForFilter = filterText.length > GROUP_FILTER_MIN_LENGTH;
    const showAllSatellites = matchesGroupFilter(
        CELESTRAK_GROUP_ALL,
        ALL_SATELLITES_LABEL,
        ALL_SATELLITES_LABEL,
        ALL_SATELLITES_LABEL,
        filterText,
    );
    const accordionHeaderHeightPx = isCompact
        ? HUD_MOBILE.MIN_HIT_TARGET_PX
        : RECIPE_BUTTON_HEIGHT_PX;
    const groupSwatches = useMemo(
        () => (colorMode === 'group' ? groupSwatchCssById(groupLegendRows) : new Map<string, string>()),
        [colorMode, groupLegendRows],
    );
    const scaleFooterMode = colorMode === 'inclination' || colorMode === 'altitude'
        ? colorMode
        : null;

    const visibleSections = useMemo(() => {
        const taxonomy = buildCelestrakGroupTaxonomy(groups);
        return filterTaxonomy(taxonomy, filterText);
    }, [groups, filterText]);

    const groupsLabel = groupsStatusLabel(groupsStatus, groups.length);
    const listLabel = statusLabel(listStatus, satelliteCount, hasActiveGroups);
    const bothLoadingEmpty =
        listStatus === 'loading'
        && groupsStatus === 'loading'
        && satelliteCount === 0
        && groups.length === 0;
    const combinedLabel = bothLoadingEmpty
        ? LOADING_BOTH_LABEL
        : (groupsLabel ? `${listLabel} · ${groupsLabel}` : listLabel);
    const isError = listStatus === 'error' || groupsStatus === 'error';
    const onRetry = () => {
        if (listStatus === 'error') {
            onRetryFetch();
        }
        if (groupsStatus === 'error') {
            onRetryGroups();
        }
    };

    const toggleClassExpanded = (classId: string) => {
        setCollapsedClassIds((current) => {
            const next = new Set(current);
            if (next.has(classId)) {
                next.delete(classId);
            } else {
                next.add(classId);
            }
            return next;
        });
    };

    const toggleFamilyExpanded = (familyId: string) => {
        setCollapsedFamilyIds((current) => {
            const next = new Set(current);
            if (next.has(familyId)) {
                next.delete(familyId);
            } else {
                next.add(familyId);
            }
            return next;
        });
    };

    const renderGroupRow = (group: TaxonomyGroupRow) => (
        <GroupRow
            key={group.id}
            groupId={group.id}
            label={getCelestrakGroupLabel(group.id)}
            isActive={!isAllActive && activeCelestrakIds.includes(group.id)}
            satelliteCount={group.satelliteCount}
            isSlice={isSliceKind(group.kind)}
            indent
            swatchCss={groupSwatches.get(group.id)}
            onToggle={onToggleGroup}
        />
    );

    const renderFamily = (family: TaxonomyFamilySection, hideHeader: boolean, classExpanded: boolean) => {
        const familyExpanded = forceExpandForFilter || !collapsedFamilyIds.has(family.id);
        const showGroups = classExpanded && (hideHeader || familyExpanded);
        return (
            <div key={family.id}>
                {!hideHeader && classExpanded && (
                    <AccordionHeader
                        label={family.label}
                        isExpanded={familyExpanded}
                        isFamily
                        onToggle={() => toggleFamilyExpanded(family.id)}
                        buttonHeightPx={accordionHeaderHeightPx}
                    />
                )}
                {showGroups && family.groups.map(renderGroupRow)}
            </div>
        );
    };

    return (
        <DockedPanel
            title="Satellite Groups"
            tabTitle="Satellite Groups"
            tabIcon={<Satellite size={HUD_DOCK.TAB_ICON_SIZE_PX} />}
            defaultOpen={DEFAULT_GROUP_SIDEBAR_OPEN}
            hudRootRef={hudRootRef}
            footer={scaleFooterMode ? (
                <ColorScaleLegend
                    colorMode={scaleFooterMode}
                    compact
                    embedded
                />
            ) : undefined}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                }}
            >
                <StatusStrip
                    label={combinedLabel}
                    isError={isError}
                    onRetry={isError ? onRetry : undefined}
                />
                <div
                    style={{
                        padding: `${RECIPE_PAD_TOP_PX}px ${RECIPE_PAD_X_PX}px ${RECIPE_PAD_BOTTOM_PX}px`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: `${RECIPE_GAP_PX}px`,
                        flexShrink: 0,
                    }}
                >
                    <span
                        style={{
                            fontSize: `${STATUS_FONT_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT_MUTED,
                            letterSpacing: '1px',
                            textTransform: 'uppercase',
                        }}
                    >
                        {RECIPE_LABEL}
                    </span>
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: `${RECIPE_GAP_PX}px`,
                        }}
                    >
                        {GROUP_RECIPES.map((recipe) => {
                            const active = isRecipeActive(recipe, activeCelestrakIds, isAllActive);
                            const recipeButtonHeightPx = isCompact
                                ? HUD_MOBILE.MIN_HIT_TARGET_PX
                                : RECIPE_BUTTON_HEIGHT_PX;
                            return (
                                <button
                                    key={recipe.id}
                                    type="button"
                                    className="hud-focusable"
                                    onClick={() => onApplyRecipe(recipe)}
                                    style={{
                                        height: `${recipeButtonHeightPx}px`,
                                        minHeight: `${recipeButtonHeightPx}px`,
                                        padding: `0 ${RECIPE_BUTTON_PAD_X_PX}px`,
                                        borderRadius: `${ROW_RADIUS_PX}px`,
                                        border: `1px solid ${active ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER}`,
                                        background: active ? HUD_COLORS.ACCENT_FILL : HUD_COLORS.HEADER_FILL,
                                        color: HUD_COLORS.TEXT,
                                        cursor: 'pointer',
                                        fontSize: `${STATUS_FONT_SIZE_PX}px`,
                                        fontFamily: 'inherit',
                                        outline: 'none',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {recipe.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <div style={{ padding: `${FILTER_PAD_TOP_PX}px ${FILTER_PAD_X_PX}px ${FILTER_PAD_BOTTOM_PX}px`, flexShrink: 0 }}>
                    <input
                        type="search"
                        className="hud-focusable"
                        value={groupFilter}
                        onChange={(event) => setGroupFilter(event.target.value)}
                        placeholder={GROUP_SEARCH_PLACEHOLDER}
                        aria-label={GROUP_SEARCH_PLACEHOLDER}
                        style={hudInputStyle()}
                    />
                </div>
                <div
                    style={{
                        padding: `${LIST_PAD_TOP_PX}px ${FILTER_PAD_X_PX}px ${LIST_PAD_BOTTOM_PX}px`,
                        overflowY: 'auto',
                        flex: 1,
                        minHeight: 0,
                    }}
                >
                    {showAllSatellites && (
                        <GroupRow
                            groupId={CELESTRAK_GROUP_ALL}
                            label={ALL_SATELLITES_LABEL}
                            isActive={isAllActive}
                            onToggle={onToggleGroup}
                        />
                    )}
                    {visibleSections.map((classSection) => {
                        const classExpanded = forceExpandForFilter || !collapsedClassIds.has(classSection.id);
                        const hideFamilyHeaders = classSection.families.length === SINGLE_FAMILY_COUNT;
                        return (
                            <div key={classSection.id}>
                                <AccordionHeader
                                    label={classSection.label}
                                    isExpanded={classExpanded}
                                    isFamily={false}
                                    onToggle={() => toggleClassExpanded(classSection.id)}
                                    buttonHeightPx={accordionHeaderHeightPx}
                                />
                                {classSection.families.map((family) =>
                                    renderFamily(family, hideFamilyHeaders, classExpanded),
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </DockedPanel>
    );
};

export default SatelliteGroupSidebar;
