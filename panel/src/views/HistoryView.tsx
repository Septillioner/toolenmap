import {
    Fragment,
    useMemo,
    useState,
} from 'react';
import {
    AlertCircle,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Copy,
    ExternalLink,
    History,
    Loader2,
    RefreshCw,
    RotateCcw,
    Search,
    X,
    XCircle,
} from 'lucide-react';
import {
    CATEGORY_COLOR_MAP,
    getGroupCategory,
} from '../constants/categories';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_CARD_PX,
    ICON_SIZE_SEARCH_PX,
    ICON_SIZE_SMALL_PX,
    PERCENT_MULTIPLIER,
    ZERO_VALUE,
} from '../constants/telemetry';
import type { SyncHistoryRow } from '../services/adminApi';
import {
    formatIsoTimestamp,
    formatNumber,
    formatRelativeTime,
} from '../utils/formatters';

type StatusFilter = 'all' | 'ok' | 'error' | 'empty';

interface HistoryViewProps {
    history: SyncHistoryRow[];
    isEngineRunning: boolean;
    syncingGroupTarget?: string | null;
    onTriggerSync?: (group: string) => Promise<void>;
    onRefresh: () => Promise<void>;
}

export default function HistoryView({
    history,
    isEngineRunning,
    syncingGroupTarget,
    onTriggerSync,
    onRefresh,
}: HistoryViewProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [expandedRowIds, setExpandedRowIds] = useState<number[]>([]);
    const [copiedRowId, setCopiedRowId] = useState<number | null>(null);

    // Summary statistics
    const stats = useMemo(() => {
        const total = history.length;
        const successes = history.filter((h) => h.status === 'ok' || h.status === 'success').length;
        const errors = history.filter((h) => h.status === 'error').length;
        const empties = history.filter((h) => h.status === 'empty').length;
        const totalSatellites = history.reduce(
            (acc, curr) => acc + (curr.satellites_count ?? ZERO_VALUE),
            ZERO_VALUE,
        );
        const successRate = total > ZERO_VALUE ? Math.round((successes / total) * PERCENT_MULTIPLIER) : 100;

        return {
            total,
            successes,
            errors,
            empties,
            totalSatellites,
            successRate,
        };
    }, [history]);

    // Filtered history list
    const filteredHistory = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return history.filter((item) => {
            const matchesQuery = query === '' || item.group_name.toLowerCase().includes(query);
            if (!matchesQuery) {
                return false;
            }

            if (statusFilter === 'all') {
                return true;
            }
            if (statusFilter === 'ok') {
                return item.status === 'ok' || item.status === 'success';
            }
            if (statusFilter === 'error') {
                return item.status === 'error';
            }
            if (statusFilter === 'empty') {
                return item.status === 'empty';
            }

            return true;
        });
    }, [history, searchQuery, statusFilter]);

    function toggleRowExpanded(id: number) {
        setExpandedRowIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
        );
    }

    function handleResetFilters() {
        setSearchQuery('');
        setStatusFilter('all');
    }

    async function handleCopyError(id: number, text: string) {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedRowId(id);
            setTimeout(() => setCopiedRowId(null), 2000);
        } catch {
            // Clipboard fallback
        }
    }

    return (
        <div className="view-container">
            {/* View Header */}
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">Ingestion History & Audit Logs</h1>
                    <p className="view-subtitle">
                        Historical audit logs of all group synchronizations, satellite ingestion counts, and diagnostic error traces.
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
                        <span>Refresh Logs</span>
                    </button>
                </div>
            </div>

            {/* History Statistics Cards */}
            <section className="catalog-stats-grid">
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Total Logged Runs</span>
                    <span className="catalog-stat-value">{stats.total}</span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Ingestion Success Rate</span>
                    <span className="catalog-stat-value ok-text">{stats.successRate}%</span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Error Passes</span>
                    <span className={`catalog-stat-value ${stats.errors > ZERO_VALUE ? 'error-text' : ''}`}>
                        {stats.errors}
                    </span>
                </div>
                <div className="catalog-stat-card">
                    <span className="catalog-stat-label">Total Satellites Ingested</span>
                    <span className="catalog-stat-value">{formatNumber(stats.totalSatellites)}</span>
                </div>
            </section>

            {/* Audit Log Card */}
            <section className="card">
                <div className="filter-search-row">
                    <div className="search-input-box">
                        <Search size={ICON_SIZE_SEARCH_PX} />
                        <input
                            type="text"
                            placeholder="Filter audit logs by group name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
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

                    <div className="status-pills-row">
                        <button
                            type="button"
                            className={`category-pill ${statusFilter === 'all' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('all')}
                        >
                            All ({stats.total})
                        </button>
                        <button
                            type="button"
                            className={`category-pill ${statusFilter === 'ok' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('ok')}
                        >
                            Success ({stats.successes})
                        </button>
                        <button
                            type="button"
                            className={`category-pill ${statusFilter === 'error' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('error')}
                        >
                            Errors ({stats.errors})
                        </button>
                        <button
                            type="button"
                            className={`category-pill ${statusFilter === 'empty' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('empty')}
                        >
                            Empty ({stats.empties})
                        </button>
                    </div>
                </div>

                {/* Audit Log Table */}
                <div className="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th style={{ width: '40px' }} />
                                <th style={{ width: '90px' }}>Run ID</th>
                                <th>Group Identifier</th>
                                <th>Category</th>
                                <th>Status</th>
                                <th className="numeric">Ingested Sats</th>
                                <th style={{ textAlign: 'right' }}>Timestamp (UTC)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredHistory.length === ZERO_VALUE && (
                                <tr>
                                    <td colSpan={7} className="empty-state-row">
                                        <div className="empty-state-content">
                                            <History size={ICON_SIZE_CARD_PX} style={{ color: 'var(--text-muted)' }} />
                                            <span>No sync history records match the specified filters.</span>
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
                            {filteredHistory.map((item) => {
                                const isOk = item.status === 'ok' || item.status === 'success';
                                const isEmpty = item.status === 'empty';
                                const isError = item.status === 'error';
                                const hasErrorMessage = item.error_message != null && item.error_message.trim() !== '';
                                const isExpanded = expandedRowIds.includes(item.id);
                                const isRetrying = isEngineRunning && syncingGroupTarget === item.group_name;
                                const isCopied = copiedRowId === item.id;
                                const category = getGroupCategory(item.group_name);
                                const categoryColor = CATEGORY_COLOR_MAP[category] ?? '#64748b';

                                return (
                                    <Fragment key={item.id}>
                                        <tr
                                            className={`${hasErrorMessage ? 'clickable-row' : ''} ${isExpanded ? 'row-expanded' : ''}`}
                                            onClick={() => {
                                                if (hasErrorMessage) {
                                                    toggleRowExpanded(item.id);
                                                }
                                            }}
                                        >
                                            <td style={{ textAlign: 'center' }}>
                                                {hasErrorMessage && (
                                                    <button
                                                        type="button"
                                                        className="expand-row-btn"
                                                        aria-label={isExpanded ? 'Collapse error details' : 'Expand error details'}
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown size={ICON_SIZE_SMALL_PX} />
                                                        ) : (
                                                            <ChevronRight size={ICON_SIZE_SMALL_PX} />
                                                        )}
                                                    </button>
                                                )}
                                            </td>
                                            <td className="mono-cell">#{item.id}</td>
                                            <td className="group-name-cell">{item.group_name}</td>
                                            <td>
                                                <span
                                                    className="category-tag xsmall"
                                                    style={{
                                                        color: categoryColor,
                                                        backgroundColor: `${categoryColor}15`,
                                                        borderColor: `${categoryColor}30`,
                                                    }}
                                                >
                                                    {category}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`badge ${isOk ? 'ok' : isEmpty ? 'warn' : 'error'}`}>
                                                    {isOk ? (
                                                        <>
                                                            <CheckCircle2 size={ICON_SIZE_SMALL_PX} />
                                                            <span>Success</span>
                                                        </>
                                                    ) : isEmpty ? (
                                                        <>
                                                            <AlertCircle size={ICON_SIZE_SMALL_PX} />
                                                            <span>Empty</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <XCircle size={ICON_SIZE_SMALL_PX} />
                                                            <span>Error</span>
                                                        </>
                                                    )}
                                                </span>
                                            </td>
                                            <td className="numeric">
                                                {item.satellites_count == null ? '—' : formatNumber(item.satellites_count)}
                                            </td>
                                            <td style={{ textAlign: 'right' }} className="time-cell">
                                                <span className="time-relative">{formatRelativeTime(item.synced_at)}</span>
                                                <span className="time-iso">{formatIsoTimestamp(item.synced_at)}</span>
                                            </td>
                                        </tr>

                                        {/* Expanded Error Details Row */}
                                        {isExpanded && hasErrorMessage && (
                                            <tr className="error-detail-row">
                                                <td colSpan={7}>
                                                    <div className="error-detail-box">
                                                        <div className="error-detail-header">
                                                            <div className="error-detail-header-left">
                                                                <AlertCircle size={ICON_SIZE_SMALL_PX} />
                                                                <span>
                                                                    {isError ? 'Ingestion Error Diagnostic Trace' : 'Sync Diagnostics'} — Group: {item.group_name} (#{item.id})
                                                                </span>
                                                            </div>
                                                            <div className="error-detail-actions">
                                                                <a
                                                                    href={`https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(item.group_name)}&FORMAT=tle`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="btn ghost small"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    title={`Open Celestrak endpoint for ${item.group_name} in new tab`}
                                                                >
                                                                    <ExternalLink size={ICON_SIZE_SMALL_PX} />
                                                                    <span>Open URL</span>
                                                                </a>
                                                                <button
                                                                    type="button"
                                                                    className="btn ghost small"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        void handleCopyError(item.id, item.error_message ?? '');
                                                                    }}
                                                                    title="Copy diagnostic error trace"
                                                                >
                                                                    {isCopied ? (
                                                                        <>
                                                                            <Check size={ICON_SIZE_SMALL_PX} style={{ color: 'var(--ok)' }} />
                                                                            <span style={{ color: 'var(--ok)' }}>Copied</span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Copy size={ICON_SIZE_SMALL_PX} />
                                                                            <span>Copy Trace</span>
                                                                        </>
                                                                    )}
                                                                </button>
                                                                {onTriggerSync && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn secondary small"
                                                                        disabled={isEngineRunning}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            void onTriggerSync(item.group_name);
                                                                        }}
                                                                    >
                                                                        {isRetrying ? (
                                                                            <>
                                                                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                                                                <span>Retrying...</span>
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <RotateCcw size={ICON_SIZE_SMALL_PX} />
                                                                                <span>Retry Ingestion</span>
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <pre className="error-detail-pre">{item.error_message}</pre>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
