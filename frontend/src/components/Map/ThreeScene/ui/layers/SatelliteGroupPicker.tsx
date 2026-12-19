import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import {
    CELESTRAK_GROUP_ALL,
    DEFAULT_SELECTED_CELESTRAK_GROUPS,
    mapUiGroupIdsToCelestrak,
} from '../../../../../types/earth';
import {
    buildCelestrakGroupTaxonomy,
    getCelestrakGroupLabel,
    type CelestrakGroupKind,
    type TaxonomyClassSection,
    type TaxonomyFamilySection,
    type TaxonomyGroupRow,
} from '../../../../../types/celestrakGroups';
import type { SatelliteGroupInfo } from '../../../../../services/api';
import type { SatelliteColorMode } from '../../../../../types/satellite';
import type { ColorScaleLegendRow } from '../../satellitePointColor';
import { groupSwatchCssById } from '../../satellitePointColor';
import GroupDockHeader, { type SelectedGroupChip } from '../GroupDockHeader';
import { ALL_SATELLITES_LABEL } from './satelliteGroupSelection';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_LEGEND,
    HUD_MOBILE,
} from '../toolbarStyles';

export type SatelliteListStatus = 'idle' | 'loading' | 'error';

const LOADING_BOTH_LABEL = 'Loading...';
const GROUP_FILTER_MIN_LENGTH = 0;
const GROUP_BADGE_FONT_SIZE_PX = HUD_FONT.SMALL_SIZE_PX;
const CHECKBOX_SIZE_PX = 14;
const CHECK_ICON_SIZE_PX = 10;
const CHEVRON_SIZE_PX = 12;
const ROW_GAP_PX = 8;
const ROW_PADDING_Y_PX = 6;
const ROW_PADDING_X_PX = 8;
const ROW_MARGIN_BOTTOM_PX = 4;
const ROW_RADIUS_PX = 6;
const ACCORDION_HEADER_HEIGHT_PX = 24;
const LIST_PAD_TOP_PX = 4;
const BADGE_RADIUS_PX = 8;
const BADGE_PAD_Y_PX = 1;
const BADGE_PAD_X_PX = 6;
const CLASS_HEADER_LETTER_SPACING_PX = 1;
const FAMILY_HEADER_PAD_LEFT_PX = 6;
const GROUP_ROW_PAD_LEFT_PX = 8;
const SLICE_KIND_UNION: CelestrakGroupKind = 'union';
const SLICE_KIND_TEMPORAL: CelestrakGroupKind = 'temporal';
const SLICE_KIND_OBSERVATIONAL: CelestrakGroupKind = 'observational';
const SINGLE_FAMILY_COUNT = 1;
const EXPAND_CLASS_LABEL = 'Expand';
const COLLAPSE_CLASS_LABEL = 'Collapse';

const statusLabel = (listStatus: SatelliteListStatus): string => {
    if (listStatus === 'loading') {
        return 'Loading...';
    }
    if (listStatus === 'error') {
        return 'Load failed';
    }
    return '';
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
                fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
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

interface SatelliteGroupPickerProps {
    activeGroups: string[];
    onToggleGroup: (groupId: string) => void;
    listStatus: SatelliteListStatus;
    satelliteCount: number;
    onRetryFetch: () => void;
    groups: SatelliteGroupInfo[];
    groupsStatus: SatelliteListStatus;
    onRetryGroups: () => void;
    onSetGroups: (groupIds: string[]) => void;
    colorMode: SatelliteColorMode;
    groupLegendRows: ColorScaleLegendRow[];
    isCompact: boolean;
    summaryLabel: string;
    selectedChips: readonly SelectedGroupChip[];
    /** Caps the scroller so the taxonomy cannot crowd out the other layers. */
    listMaxHeightPx: number;
}

/**
 * Celestrak group taxonomy: selection chips, filter and the class/family/group
 * accordion. Presentation shell agnostic so the Layers panel owns the framing.
 */
const SatelliteGroupPicker: React.FC<SatelliteGroupPickerProps> = ({
    activeGroups,
    onToggleGroup,
    listStatus,
    satelliteCount,
    onRetryFetch,
    groups,
    groupsStatus,
    onRetryGroups,
    onSetGroups,
    colorMode,
    groupLegendRows,
    isCompact,
    summaryLabel,
    selectedChips,
    listMaxHeightPx,
}) => {
    const [groupFilter, setGroupFilter] = useState('');
    const [collapsedClassIds, setCollapsedClassIds] = useState<ReadonlySet<string>>(new Set());
    const [collapsedFamilyIds, setCollapsedFamilyIds] = useState<ReadonlySet<string>>(new Set());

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
        : ACCORDION_HEADER_HEIGHT_PX;
    const groupSwatches = useMemo(
        () => (colorMode === 'group' ? groupSwatchCssById(groupLegendRows) : new Map<string, string>()),
        [colorMode, groupLegendRows],
    );

    const visibleSections = useMemo(() => {
        const taxonomy = buildCelestrakGroupTaxonomy(groups);
        return filterTaxonomy(taxonomy, filterText);
    }, [groups, filterText]);

    const groupsLabel = groupsStatusLabel(groupsStatus, groups.length);
    const listLabel = statusLabel(listStatus);
    const bothLoadingEmpty =
        listStatus === 'loading'
        && groupsStatus === 'loading'
        && satelliteCount === 0
        && groups.length === 0;
    const combinedLabel = bothLoadingEmpty
        ? LOADING_BOTH_LABEL
        : [listLabel, groupsLabel].filter(Boolean).join(' · ');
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
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <GroupDockHeader
                isCompact={isCompact}
                summaryLabel={summaryLabel}
                statusLabel={combinedLabel || null}
                isStatusError={isError}
                onRetry={isError ? onRetry : undefined}
                selectedChips={selectedChips}
                onRemoveGroup={onToggleGroup}
                onClear={() => onSetGroups([])}
                onRestoreDefault={() => onSetGroups([...DEFAULT_SELECTED_CELESTRAK_GROUPS])}
                filterText={groupFilter}
                onFilterTextChange={setGroupFilter}
            />

            <div
                style={{
                    paddingTop: `${LIST_PAD_TOP_PX}px`,
                    maxHeight: `${listMaxHeightPx}px`,
                    overflowY: 'auto',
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
    );
};

export default SatelliteGroupPicker;
