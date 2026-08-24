import React, { useMemo, useState } from 'react';
import { Check, Satellite } from 'lucide-react';
import {
    CELESTRAK_GROUP_ALL,
    PINNED_CELESTRAK_GROUPS,
    mapUiGroupIdsToCelestrak,
} from '../../../../types/earth';
import type { SatelliteGroupInfo } from '../../../../services/api';
import DockedPanel from './DockedPanel';

export type SatelliteListStatus = 'idle' | 'loading' | 'error';

const STATUS_FONT_SIZE_PX = 11;
const GROUP_FILTER_MIN_LENGTH = 0;
const GROUP_SEARCH_FONT_SIZE_PX = 12;
const GROUP_BADGE_FONT_SIZE_PX = 10;
const ALL_SATELLITES_LABEL = 'All Satellites';
const GROUP_SEARCH_PLACEHOLDER = 'Filter groups';
const ACTIVE_CHECK_COLOR = '#4db2ff';
const INACTIVE_CHECK_COLOR = '#666';
const ERROR_STATUS_COLOR = '#ffb4a2';
const MUTED_STATUS_COLOR = '#aaa';

interface SatelliteGroupSidebarProps {
    activeGroups: string[];
    onToggleGroup: (groupId: string) => void;
    listStatus: SatelliteListStatus;
    satelliteCount: number;
    onRetryFetch: () => void;
    groups: SatelliteGroupInfo[];
    groupsStatus: SatelliteListStatus;
    onRetryGroups: () => void;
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

const formatCelestrakGroupLabel = (name: string): string =>
    name
        .split(/[-_]/)
        .filter((part) => part.length > 0)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');

const sortSatelliteGroups = (groups: SatelliteGroupInfo[]): SatelliteGroupInfo[] =>
    [...groups].sort((left, right) => {
        const leftPinnedIndex = PINNED_CELESTRAK_GROUPS.indexOf(left.name);
        const rightPinnedIndex = PINNED_CELESTRAK_GROUPS.indexOf(right.name);
        const leftIsPinned = leftPinnedIndex !== -1;
        const rightIsPinned = rightPinnedIndex !== -1;
        if (leftIsPinned && rightIsPinned) {
            return leftPinnedIndex - rightPinnedIndex;
        }
        if (leftIsPinned) {
            return -1;
        }
        if (rightIsPinned) {
            return 1;
        }
        return left.name.localeCompare(right.name);
    });

const matchesGroupFilter = (name: string, label: string, filterText: string): boolean => {
    if (filterText.length < GROUP_FILTER_MIN_LENGTH) {
        return true;
    }
    const query = filterText.toLowerCase();
    return name.toLowerCase().includes(query) || label.toLowerCase().includes(query);
};

const retryButtonStyle: React.CSSProperties = {
    background: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    color: '#fff',
    borderRadius: '4px',
    padding: '2px 8px',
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
            padding: '8px 10px',
            fontSize: `${STATUS_FONT_SIZE_PX}px`,
            color: isError ? ERROR_STATUS_COLOR : MUTED_STATUS_COLOR,
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
        }}
    >
        <span>{label}</span>
        {isError && onRetry && (
            <button type="button" onClick={onRetry} style={retryButtonStyle}>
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
    onToggle: (groupId: string) => void;
}> = ({ groupId, label, isActive, satelliteCount, onToggle }) => (
    <button
        type="button"
        onClick={() => onToggle(groupId)}
        style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            padding: '6px 10px',
            marginBottom: '4px',
            borderRadius: '6px',
            background: isActive ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontSize: '12px',
            color: 'white',
            textAlign: 'left',
        }}
    >
        <span
            style={{
                width: '14px',
                height: '14px',
                borderRadius: '3px',
                border: `1px solid ${isActive ? ACTIVE_CHECK_COLOR : INACTIVE_CHECK_COLOR}`,
                background: isActive ? ACTIVE_CHECK_COLOR : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
            }}
        >
            {isActive && <Check size={10} color="white" />}
        </span>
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
                    color: MUTED_STATUS_COLOR,
                    background: 'rgba(255, 255, 255, 0.08)',
                    borderRadius: '8px',
                    padding: '1px 6px',
                    flexShrink: 0,
                }}
            >
                {satelliteCount}
            </span>
        )}
    </button>
);

const SatelliteGroupSidebar: React.FC<SatelliteGroupSidebarProps> = ({
    activeGroups,
    onToggleGroup,
    listStatus,
    satelliteCount,
    onRetryFetch,
    groups,
    groupsStatus,
    onRetryGroups,
}) => {
    const [groupFilter, setGroupFilter] = useState('');
    const hasActiveGroups = activeGroups.length > 0;
    const activeCelestrakIds = useMemo(
        () => mapUiGroupIdsToCelestrak(activeGroups),
        [activeGroups],
    );
    const isAllActive = activeCelestrakIds.includes(CELESTRAK_GROUP_ALL);
    const filterText = groupFilter.trim();
    const showAllSatellites = matchesGroupFilter(
        CELESTRAK_GROUP_ALL,
        ALL_SATELLITES_LABEL,
        filterText,
    );

    const visibleGroups = useMemo(() => {
        const sortedGroups = sortSatelliteGroups(groups);
        return sortedGroups.filter((group) =>
            matchesGroupFilter(group.name, formatCelestrakGroupLabel(group.name), filterText),
        );
    }, [groups, filterText]);

    const groupsLabel = groupsStatusLabel(groupsStatus, groups.length);

    return (
        <DockedPanel
            title="Satellite Groups"
            tabTitle="Satellite Groups"
            tabIcon={<Satellite size={14} />}
            defaultOpen={false}
        >
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                }}
            >
                <StatusStrip
                    label={statusLabel(listStatus, satelliteCount, hasActiveGroups)}
                    isError={listStatus === 'error'}
                    onRetry={onRetryFetch}
                />
                {groupsLabel !== '' && (
                    <StatusStrip
                        label={groupsLabel}
                        isError={groupsStatus === 'error'}
                        onRetry={onRetryGroups}
                    />
                )}
                <div style={{ padding: '8px 8px 4px', flexShrink: 0 }}>
                    <input
                        type="search"
                        value={groupFilter}
                        onChange={(event) => setGroupFilter(event.target.value)}
                        placeholder={GROUP_SEARCH_PLACEHOLDER}
                        aria-label={GROUP_SEARCH_PLACEHOLDER}
                        style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            background: 'rgba(0, 0, 0, 0.35)',
                            color: 'white',
                            fontSize: `${GROUP_SEARCH_FONT_SIZE_PX}px`,
                            outline: 'none',
                        }}
                    />
                </div>
                <div style={{ padding: '4px 8px 8px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                    {showAllSatellites && (
                        <GroupRow
                            groupId={CELESTRAK_GROUP_ALL}
                            label={ALL_SATELLITES_LABEL}
                            isActive={isAllActive}
                            onToggle={onToggleGroup}
                        />
                    )}
                    {visibleGroups.map((group) => (
                        <GroupRow
                            key={group.name}
                            groupId={group.name}
                            label={formatCelestrakGroupLabel(group.name)}
                            isActive={!isAllActive && activeCelestrakIds.includes(group.name)}
                            satelliteCount={group.satellite_count ?? 0}
                            onToggle={onToggleGroup}
                        />
                    ))}
                </div>
            </div>
        </DockedPanel>
    );
};

export default SatelliteGroupSidebar;
