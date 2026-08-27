import {
    Fragment,
    useState,
} from 'react';
import {
    Activity,
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Database,
    ExternalLink,
    Layers,
    Loader2,
    Play,
    Radio,
    RefreshCw,
    RotateCcw,
    XCircle,
    Zap,
} from 'lucide-react';
import {
    CATEGORY_COLOR_MAP,
    getGroupCategory,
} from '../constants/categories';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_CARD_PX,
    ICON_SIZE_SMALL_PX,
    PERCENT_MULTIPLIER,
    TLE_FRESH_THRESHOLD_HOURS,
    TLE_STALE_THRESHOLD_HOURS,
    TOP_ITEMS_LIMIT,
    ZERO_VALUE,
} from '../constants/telemetry';
import type {
    HealthPayload,
    SatelliteGroupInfo,
    SyncStatusResponse,
} from '../services/adminApi';
import type { ViewId } from '../types/navigation';
import {
    formatAgeHours,
    formatDuration,
    formatIsoTimestamp,
    formatNumber,
    formatRelativeTime,
} from '../utils/formatters';

interface OverviewViewProps {
    health: HealthPayload | null;
    groups: SatelliteGroupInfo[];
    sync: SyncStatusResponse | null;
    isEngineRunning: boolean;
    syncingGroupTarget?: string | null;
    progressPercent: number;
    onNavigate: (view: ViewId) => void;
    onTriggerSyncAll: () => void;
    onTriggerSync?: (group: string) => Promise<void>;
}

function freshnessBadgeClass(ageHours: number | null): 'ok' | 'warn' | 'error' {
    if (ageHours == null) {
        return 'error';
    }
    if (ageHours <= TLE_FRESH_THRESHOLD_HOURS) {
        return 'ok';
    }
    if (ageHours <= TLE_STALE_THRESHOLD_HOURS) {
        return 'warn';
    }
    return 'error';
}

export default function OverviewView({
    health,
    groups,
    sync,
    isEngineRunning,
    syncingGroupTarget,
    progressPercent,
    onNavigate,
    onTriggerSyncAll,
    onTriggerSync,
}: OverviewViewProps) {
    const [expandedActivityId, setExpandedActivityId] = useState<number | null>(null);
    const databaseOk = health?.database === 'ok';
    const availableGroups = sync?.availableGroups ?? [];
    const coveragePercent = availableGroups.length > ZERO_VALUE
        ? Math.round((groups.length / availableGroups.length) * PERCENT_MULTIPLIER)
        : ZERO_VALUE;

    // Top groups sorted by satellite count
    const topGroups = [...groups]
        .sort((a, b) => b.satellite_count - a.satellite_count)
        .slice(ZERO_VALUE, TOP_ITEMS_LIMIT);

    // Most recent 5 history items
    const recentHistory = (sync?.recentHistory ?? []).slice(ZERO_VALUE, TOP_ITEMS_LIMIT);

    const maxSatelliteCount = topGroups.length > ZERO_VALUE
        ? Math.max(...topGroups.map((g) => g.satellite_count), 1)
        : 1;

    return (
        <div className="view-container">
            {/* View Header Intro */}
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">System Telemetry Overview</h1>
                    <p className="view-subtitle">
                        Real-time status of catalog database, orbital element freshness, and ingestion cycles.
                    </p>
                </div>
                <div className="view-header-actions">
                    <button
                        type="button"
                        className="btn primary"
                        disabled={isEngineRunning || availableGroups.length === ZERO_VALUE}
                        onClick={onTriggerSyncAll}
                    >
                        {isEngineRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                <span>Ingestion Active...</span>
                            </>
                        ) : (
                            <>
                                <Play size={ICON_SIZE_BUTTON_PX} />
                                <span>Sync All ({availableGroups.length})</span>
                            </>
                        )}
                    </button>
                    <button
                        type="button"
                        className="btn secondary"
                        onClick={() => onNavigate('sync')}
                    >
                        <Zap size={ICON_SIZE_BUTTON_PX} style={{ color: 'var(--accent-cyan)' }} />
                        <span>Ingestion Hub</span>
                    </button>
                </div>
            </div>

            {/* Telemetry Metrics Grid */}
            <section className="metrics-grid">
                {/* Database Health Card */}
                <article className="card metric-card">
                    <div className="metric-top-row">
                        <span className="card-title">
                            <Database size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Database Node
                        </span>
                        <span className={`badge ${databaseOk ? 'ok' : 'error'}`}>
                            <span className={`pulse-dot ${databaseOk ? 'pulsing' : ''}`} />
                            {databaseOk ? 'Nominal' : 'Offline'}
                        </span>
                    </div>
                    <div className="metric-value-box">
                        <div className="metric-main-value">{formatNumber(health?.satelliteCount)}</div>
                        <div className="metric-sub-label">Distinct Catalog Entities Tracked</div>
                    </div>
                    <div className="metric-footer">
                        <span>PostgreSQL Cluster</span>
                        <span style={{ color: databaseOk ? 'var(--ok)' : 'var(--error)' }}>
                            {databaseOk ? 'Connected' : 'Connection Failed'}
                        </span>
                    </div>
                </article>

                {/* TLE Freshness Card */}
                <article className="card metric-card">
                    <div className="metric-top-row">
                        <span className="card-title">
                            <Radio size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            TLE Epoch Freshness
                        </span>
                        <span className={`badge ${freshnessBadgeClass(health?.tle.ageHours ?? null)}`}>
                            {formatAgeHours(health?.tle.ageHours ?? null)}
                        </span>
                    </div>
                    <div className="metric-value-box">
                        <div className="metric-main-value metric-timestamp">
                            {formatIsoTimestamp(health?.tle.maxEpoch ?? null)}
                        </div>
                        <div className="metric-sub-label">Latest Orbital Element Epoch</div>
                    </div>
                    <div className="metric-footer">
                        <span>Last Ingestion Pass</span>
                        <span>{formatRelativeTime(health?.tle.groupsLastUpdated ?? null)}</span>
                    </div>
                </article>

                {/* Sync Engine Card */}
                <article className="card metric-card">
                    <div className="metric-top-row">
                        <span className="card-title">
                            <Activity size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Ingestion Engine
                        </span>
                        <span className={`badge ${isEngineRunning ? 'cyan' : 'ok'}`}>
                            {isEngineRunning ? (
                                <>
                                    <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                    <span>Sync Active</span>
                                </>
                            ) : (
                                <>
                                    <span className="pulse-dot" />
                                    <span>Ready</span>
                                </>
                            )}
                        </span>
                    </div>
                    <div className="metric-value-box">
                        <div className="metric-main-value">
                            {sync?.lastSummary == null
                                ? '0'
                                : formatNumber(sync.lastSummary.totalSatellites)}
                        </div>
                        <div className="metric-sub-label">Satellites Ingested in Last Pass</div>
                    </div>
                    <div className="metric-footer">
                        <span>Last Pass Summary</span>
                        <span>
                            {sync?.lastSummary == null
                                ? 'No runs yet'
                                : `${sync.lastSummary.successCount}/${sync.lastSummary.totalGroups} groups (${formatDuration(sync.lastSummary.durationMs)})`}
                        </span>
                    </div>
                </article>

                {/* Catalog Group Coverage Card */}
                <article className="card metric-card">
                    <div className="metric-top-row">
                        <span className="card-title">
                            <Layers size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Catalog Coverage
                        </span>
                        <span className="badge neutral">
                            {groups.length} / {availableGroups.length} Groups
                        </span>
                    </div>
                    <div className="metric-value-box">
                        <div className="metric-main-value">
                            {availableGroups.length > ZERO_VALUE ? `${coveragePercent}%` : '—'}
                        </div>
                        <div className="metric-sub-label">Celestrak Category Coverage</div>
                    </div>
                    <div className="metric-footer">
                        <span>Available Definitions</span>
                        <span>{availableGroups.length} Registered</span>
                    </div>
                </article>
            </section>

            {/* Live Progress Banner when Sync is Active */}
            {sync?.running === true && sync.currentProgress != null && (
                <section className="card sync-progress-banner">
                    <div className="progress-header">
                        <div className="progress-title-block">
                            <span className="progress-pulse-badge">
                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                INGESTION IN PROGRESS
                            </span>
                            <div className="progress-current-group">
                                Processing Group: <strong>{sync.currentProgress.currentGroup ?? 'Initializing...'}</strong>
                            </div>
                        </div>
                        <span className="badge cyan large">{progressPercent}%</span>
                    </div>

                    <div className="progress-track" aria-label="Ingestion Progress">
                        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                    </div>

                    <div className="progress-details">
                        <span>
                            Groups Done: <strong>{sync.currentProgress.processedGroups} / {sync.currentProgress.totalGroups}</strong>
                        </span>
                        <span>
                            Satellites Ingested: <strong>{formatNumber(sync.currentProgress.totalSatellites)}</strong>
                        </span>
                        <span>
                            Errors: <strong>{sync.currentProgress.errorCount}</strong>
                        </span>
                    </div>
                </section>
            )}

            {/* Split Mini-Tables Section */}
            <div className="dashboard-grid-split">
                {/* Recent Ingestion Activity Mini-Table */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <RefreshCw size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Recent Ingestion Activity
                        </span>
                        <button
                            type="button"
                            className="btn-link"
                            onClick={() => onNavigate('history')}
                        >
                            <span>View All Logs</span>
                            <ArrowRight size={ICON_SIZE_SMALL_PX} />
                        </button>
                    </div>

                    <div className="table-wrap compact">
                        <table>
                            <thead>
                                <tr>
                                    <th>Group</th>
                                    <th>Status</th>
                                    <th className="numeric">Satellites</th>
                                    <th style={{ textAlign: 'right' }}>Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentHistory.length === ZERO_VALUE && (
                                    <tr>
                                        <td colSpan={4} className="empty-state-row">
                                            No sync operations recorded yet.
                                        </td>
                                    </tr>
                                )}
                                {recentHistory.map((item) => {
                                    const isOk = item.status === 'ok' || item.status === 'success';
                                    const isEmpty = item.status === 'empty';
                                    const isError = item.status === 'error';
                                    const hasErrorMessage = item.error_message != null && item.error_message.trim() !== '';
                                    const isExpanded = expandedActivityId === item.id;
                                    const isRetrying = isEngineRunning && syncingGroupTarget === item.group_name;

                                    return (
                                        <Fragment key={item.id}>
                                            <tr
                                                className={hasErrorMessage ? 'clickable-row' : ''}
                                                onClick={() => {
                                                    if (hasErrorMessage) {
                                                        setExpandedActivityId(isExpanded ? null : item.id);
                                                    }
                                                }}
                                            >
                                                <td className="group-name-cell">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        {hasErrorMessage && (
                                                            <span style={{ color: 'var(--text-muted)' }}>
                                                                {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                                            </span>
                                                        )}
                                                        <span>{item.group_name}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span
                                                        className={`badge ${isOk ? 'ok' : isEmpty ? 'warn' : 'error'}`}
                                                        title={hasErrorMessage ? item.error_message ?? undefined : undefined}
                                                    >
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
                                                    {formatRelativeTime(item.synced_at)}
                                                </td>
                                            </tr>
                                            {isExpanded && hasErrorMessage && (
                                                <tr className="error-detail-row">
                                                    <td colSpan={4}>
                                                        <div className="error-detail-box" style={{ padding: '10px 12px' }}>
                                                            <div className="error-detail-header">
                                                                <div className="error-detail-header-left">
                                                                    <AlertCircle size={ICON_SIZE_SMALL_PX} />
                                                                    <span>{isError ? 'Error Diagnostic' : 'Diagnostic Info'}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                                                                                    <span>Retry</span>
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="error-detail-pre" style={{ margin: 0 }}>
                                                                {item.error_message}
                                                            </div>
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

                {/* Top Groups Mini-Table */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Layers size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Top Groups by Population
                        </span>
                        <button
                            type="button"
                            className="btn-link"
                            onClick={() => onNavigate('catalog')}
                        >
                            <span>Catalog Explorer</span>
                            <ArrowRight size={ICON_SIZE_SMALL_PX} />
                        </button>
                    </div>

                    <div className="top-groups-list">
                        {topGroups.length === ZERO_VALUE && (
                            <div className="empty-state-row" style={{ padding: '24px' }}>
                                No satellite group catalog data available.
                            </div>
                        )}
                        {topGroups.map((group) => {
                            const category = getGroupCategory(group.name);
                            const categoryColor = CATEGORY_COLOR_MAP[category] ?? '#64748b';
                            const barWidthPercent = Math.max(
                                4,
                                Math.round((group.satellite_count / maxSatelliteCount) * PERCENT_MULTIPLIER),
                            );

                            return (
                                <div key={group.name} className="top-group-item">
                                    <div className="top-group-info-row">
                                        <div className="top-group-name-block">
                                            <span className="top-group-name">{group.name}</span>
                                            <span
                                                className="category-tag small"
                                                style={{
                                                    color: categoryColor,
                                                    backgroundColor: `${categoryColor}15`,
                                                    borderColor: `${categoryColor}30`,
                                                }}
                                            >
                                                {category}
                                            </span>
                                        </div>
                                        <span className="top-group-count">
                                            {formatNumber(group.satellite_count)} sats
                                        </span>
                                    </div>
                                    <div className="top-group-bar-track">
                                        <div
                                            className="top-group-bar-fill"
                                            style={{
                                                width: `${barWidthPercent}%`,
                                                backgroundColor: categoryColor,
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>
        </div>
    );
}
