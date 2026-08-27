import {
    useMemo,
    useState,
} from 'react';
import {
    AlertCircle,
    ArrowUpDown,
    Layers,
    Loader2,
    RefreshCw,
    RotateCcw,
    Search,
    X,
    Zap,
} from 'lucide-react';
import {
    ALL_CATEGORIES,
    CATEGORY_COLOR_MAP,
    DEFAULT_CATEGORY,
    getGroupCategory,
    type CategoryName,
} from '../constants/categories';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_CARD_PX,
    ICON_SIZE_SEARCH_PX,
    ICON_SIZE_SMALL_PX,
    PERCENT_MULTIPLIER,
    ZERO_VALUE,
} from '../constants/telemetry';
import type {
    FailedGroupInfo,
    SatelliteGroupInfo,
    SyncHistoryRow,
} from '../services/adminApi';
import { formatNumber } from '../utils/formatters';

type SortOption = 'name-asc' | 'name-desc' | 'count-desc' | 'count-asc';

interface CatalogViewProps {
    groups: SatelliteGroupInfo[];
    history?: SyncHistoryRow[];
    failedGroups?: FailedGroupInfo[];
    isEngineRunning: boolean;
    syncingGroupTarget: string | null;
    onTriggerSync: (group: string) => Promise<void>;
    onRefresh: () => Promise<void>;
}

export default function CatalogView({
    groups,
    history = [],
    failedGroups = [],
    isEngineRunning,
    syncingGroupTarget,
    onTriggerSync,
    onRefresh,
}: CatalogViewProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<CategoryName>(DEFAULT_CATEGORY);
    const [sortBy, setSortBy] = useState<SortOption>('count-desc');

    // Aggregate statistics
    const totalSatellites = useMemo(() => {
        return groups.reduce((acc, curr) => acc + curr.satellite_count, ZERO_VALUE);
    }, [groups]);

    const averageSatellites = useMemo(() => {
        if (groups.length === ZERO_VALUE) {
            return ZERO_VALUE;
        }
        return Math.round(totalSatellites / groups.length);
    }, [groups, totalSatellites]);

    const maxSatelliteCount = useMemo(() => {
        if (groups.length === ZERO_VALUE) {
            return 1;
        }
        return Math.max(...groups.map((g) => g.satellite_count), 1);
    }, [groups]);

    // Build error map from history and failedGroups
    const errorMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const row of history) {
            if (row.status === 'error' && row.error_message && !map.has(row.group_name)) {
                map.set(row.group_name, row.error_message);
            }
        }
        for (const item of failedGroups) {
            map.set(item.group, item.error);
        }
        return map;
    }, [history, failedGroups]);

    // Filtering and sorting
    const filteredAndSortedGroups = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        const filtered = groups.filter((group) => {
            const matchesQuery = query === '' || group.name.toLowerCase().includes(query);
            if (!matchesQuery) {
                return false;
            }
            if (selectedCategory === DEFAULT_CATEGORY) {
                return true;
            }
            return getGroupCategory(group.name) === selectedCategory;
        });

        return filtered.sort((a, b) => {
            switch (sortBy) {
                case 'name-asc':
                    return a.name.localeCompare(b.name);
                case 'name-desc':
                    return b.name.localeCompare(a.name);
                case 'count-asc':
                    return a.satellite_count - b.satellite_count;
                case 'count-desc':
                default:
                    return b.satellite_count - a.satellite_count;
            }
        });
    }, [groups, searchQuery, selectedCategory, sortBy]);

    function handleResetFilters() {
        setSearchQuery('');
        setSelectedCategory(DEFAULT_CATEGORY);
        setSortBy('count-desc');
    }

    return (
        <div className="view-container">
            {/* View Header */}
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">Satellite Groups Catalog</h1>
                    <p className="view-subtitle">
                        Inspect registered satellite constellations, celestial categories, tracked entity counts, and sync status.
                    </p>
                </div>
                <div className="view-header-actions">
                    <button
                        type="button"
                        className="btn ghost"
                        disabled={isEngineRunning}
                        onClick={() => void onRefresh()}
                    >
                        <RefreshCw size={ICON_SIZE_BUTTON_PX} className={isEngineRunning ? 'spinning' : ''} />
                        <span>Refresh Catalog</span>
                    </button>
                </div>
            </div>

            {/* Catalog Telemetry Summary Stats */}
            <section className="catalog-stats-grid">
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Total Groups</span>
                    <span className="catalog-stat-value">{groups.length}</span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Total Satellites Tracked</span>
                    <span className="catalog-stat-value">{formatNumber(totalSatellites)}</span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Avg Satellites / Group</span>
                    <span className="catalog-stat-value">{formatNumber(averageSatellites)}</span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Matching Filters</span>
                    <span className="catalog-stat-value ok-text">{filteredAndSortedGroups.length}</span>
                </div>
            </section>

            {/* Catalog Explorer Card */}
            <section className="card">
                <div className="filter-search-row">
                    <div className="search-input-box">
                        <Search size={ICON_SIZE_SEARCH_PX} />
                        <input
                            type="text"
                            placeholder="Search catalog groups by name..."
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                        />
                        {searchQuery.trim() !== '' && (
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setSearchQuery('')}
                                title="Clear search"
                            >
                                <X size={ICON_SIZE_SMALL_PX} />
                            </button>
                        )}
                    </div>

                    <div className="sort-selector-box">
                        <ArrowUpDown size={ICON_SIZE_SMALL_PX} className="sort-icon" />
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as SortOption)}
                            aria-label="Sort catalog groups"
                        >
                            <option value="count-desc">Satellites: High to Low</option>
                            <option value="count-asc">Satellites: Low to High</option>
                            <option value="name-asc">Group Name: A to Z</option>
                            <option value="name-desc">Group Name: Z to A</option>
                        </select>
                    </div>
                </div>

                {/* Category Pills */}
                <div className="category-pills-row">
                    {ALL_CATEGORIES.map((category) => (
                        <button
                            key={category}
                            type="button"
                            className={`category-pill ${selectedCategory === category ? 'active' : ''}`}
                            onClick={() => setSelectedCategory(category)}
                        >
                            {category}
                        </button>
                    ))}
                </div>

                {/* Groups Data Table */}
                <div className="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Group Identifier</th>
                                <th>Category</th>
                                <th className="numeric" style={{ width: '260px' }}>Tracked Satellites</th>
                                <th style={{ textAlign: 'right', width: '180px' }}>Sync Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredAndSortedGroups.length === ZERO_VALUE && (
                                <tr>
                                    <td colSpan={4} className="empty-state-row">
                                        <div className="empty-state-content">
                                            <Layers size={ICON_SIZE_CARD_PX} style={{ color: 'var(--text-muted)' }} />
                                            <span>No catalog groups match the specified criteria.</span>
                                            <button
                                                type="button"
                                                className="btn secondary small"
                                                onClick={handleResetFilters}
                                                style={{ marginTop: '8px' }}
                                            >
                                                Reset Filters
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                            {filteredAndSortedGroups.map((group) => {
                                const category = getGroupCategory(group.name);
                                const categoryColor = CATEGORY_COLOR_MAP[category] ?? '#64748b';
                                const isThisGroupSyncing = isEngineRunning && syncingGroupTarget === group.name;
                                const barWidth = Math.max(
                                    3,
                                    Math.round((group.satellite_count / maxSatelliteCount) * PERCENT_MULTIPLIER),
                                );
                                const hasError = errorMap.has(group.name);
                                const errorReason = errorMap.get(group.name);

                                return (
                                    <tr key={group.name}>
                                        <td className="group-name-cell">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                <span className="group-primary-name">{group.name}</span>
                                                {hasError && (
                                                    <span
                                                        className="badge error"
                                                        style={{ padding: '1px 6px', fontSize: '10px', cursor: 'help' }}
                                                        title={`Last sync failed: ${errorReason}`}
                                                    >
                                                        <AlertCircle size={10} />
                                                        <span>Sync Error</span>
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <span
                                                className="category-tag"
                                                style={{
                                                    color: categoryColor,
                                                    backgroundColor: `${categoryColor}15`,
                                                    borderColor: `${categoryColor}30`,
                                                }}
                                            >
                                                {category}
                                            </span>
                                        </td>
                                        <td className="numeric">
                                            <div className="count-with-bar">
                                                <span className="count-number">{formatNumber(group.satellite_count)}</span>
                                                <div className="group-mini-bar-track">
                                                    <div
                                                        className="group-mini-bar-fill"
                                                        style={{
                                                            width: `${barWidth}%`,
                                                            backgroundColor: categoryColor,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                className={`btn ${hasError ? 'secondary' : 'ghost'} small`}
                                                disabled={isEngineRunning}
                                                onClick={() => void onTriggerSync(group.name)}
                                                title={hasError ? `Retry failed sync for ${group.name}: ${errorReason}` : `Sync ${group.name} from Celestrak`}
                                            >
                                                {isThisGroupSyncing ? (
                                                    <>
                                                        <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                                        <span>Syncing...</span>
                                                    </>
                                                ) : hasError ? (
                                                    <>
                                                        <RotateCcw size={ICON_SIZE_SMALL_PX} style={{ color: 'var(--error)' }} />
                                                        <span>Retry Sync</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Zap size={ICON_SIZE_SMALL_PX} style={{ color: 'var(--accent-cyan)' }} />
                                                        <span>Sync</span>
                                                    </>
                                                )}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
