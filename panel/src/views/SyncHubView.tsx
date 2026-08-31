import {
    useMemo,
    useState,
} from 'react';
import {
    Activity,
    AlertCircle,
    AlertTriangle,
    Check,
    Copy,
    Database,
    ExternalLink,
    ListFilter,
    Loader2,
    Play,
    Radio,
    RefreshCw,
    RotateCcw,
    Search,
    Star,
    X,
    Zap,
} from 'lucide-react';
import {
    getGroupCategory,
    getGroupColor,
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
    StarSyncState,
    SyncStatusResponse,
    TransmitterSyncState,
} from '../services/adminApi';
import {
    formatDuration,
    formatIsoTimestamp,
    formatNumber,
    formatRelativeTime,
} from '../utils/formatters';

/** Enough of the pinned release hash to identify it at a glance. */
const CHECKSUM_PREVIEW_CHARS = 12;

interface SyncHubViewProps {
    sync: SyncStatusResponse | null;
    isEngineRunning: boolean;
    syncingGroupTarget: string | null;
    progressPercent: number;
    onTriggerSync: (group?: string) => Promise<void>;
    onTriggerBatchSync: (groups: string[]) => Promise<void>;
    onRefresh: () => Promise<void>;
    transmitters: TransmitterSyncState | null;
    isTransmitterSyncRunning: boolean;
    onTriggerTransmitterSync: () => Promise<void>;
    stars: StarSyncState | null;
    isStarSyncRunning: boolean;
    onTriggerStarSync: () => Promise<void>;
}

export default function SyncHubView({
    sync,
    isEngineRunning,
    syncingGroupTarget,
    progressPercent,
    onTriggerSync,
    onTriggerBatchSync,
    onRefresh,
    transmitters,
    isTransmitterSyncRunning,
    onTriggerTransmitterSync,
    stars,
    isStarSyncRunning,
    onTriggerStarSync,
}: SyncHubViewProps) {
    const availableGroups = sync?.availableGroups ?? [];
    const [selectedSingleGroup, setSelectedSingleGroup] = useState<string>(
        availableGroups.length > ZERO_VALUE ? availableGroups[0] : '',
    );
    const [matrixSearch, setMatrixSearch] = useState('');
    const [selectedBatch, setSelectedBatch] = useState<string[]>([]);
    const [isBatchModeOpen, setIsBatchModeOpen] = useState(false);
    const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

    const filteredMatrixGroups = useMemo(() => {
        if (matrixSearch.trim() === '') {
            return availableGroups;
        }
        const query = matrixSearch.trim().toLowerCase();
        return availableGroups.filter((group) => group.toLowerCase().includes(query));
    }, [availableGroups, matrixSearch]);

    // Map recent errors for quick lookup in matrix
    const recentErrorMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const row of sync?.recentHistory ?? []) {
            if (row.status === 'error' && row.error_message && !map.has(row.group_name)) {
                map.set(row.group_name, row.error_message);
            }
        }
        for (const item of sync?.lastSummary?.failedGroups ?? []) {
            map.set(item.group, item.error);
        }
        for (const item of sync?.currentProgress?.failedGroups ?? []) {
            map.set(item.group, item.error);
        }
        return map;
    }, [sync]);

    // Unified failed groups list
    const activeFailedGroups: FailedGroupInfo[] = useMemo(() => {
        const liveFailed = sync?.currentProgress?.failedGroups ?? [];
        if (liveFailed.length > ZERO_VALUE) {
            return liveFailed;
        }
        return sync?.lastSummary?.failedGroups ?? [];
    }, [sync]);

    function toggleBatchGroup(group: string) {
        setSelectedBatch((prev) =>
            prev.includes(group) ? prev.filter((item) => item !== group) : [...prev, group],
        );
    }

    function selectAllBatch() {
        setSelectedBatch([...availableGroups]);
    }

    function clearBatch() {
        setSelectedBatch([]);
    }

    async function handleRunBatch() {
        if (selectedBatch.length === ZERO_VALUE) {
            return;
        }
        await onTriggerBatchSync(selectedBatch);
    }

    async function handleRetryAllFailed() {
        if (activeFailedGroups.length === ZERO_VALUE) {
            return;
        }
        const groupNames = Array.from(new Set(activeFailedGroups.map((f) => f.group)));
        await onTriggerBatchSync(groupNames);
    }

    async function handleCopyError(key: string, text: string) {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedGroupKey(key);
            setTimeout(() => setCopiedGroupKey(null), 2000);
        } catch {
            // Clipboard fallback
        }
    }

    const lastSummary = sync?.lastSummary;
    const currentProgress = sync?.currentProgress;

    return (
        <div className="view-container">
            {/* View Header */}
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">Celestrak Ingestion & Sync Hub</h1>
                    <p className="view-subtitle">
                        Orchestrate real-time orbital element ingestion cycles, inspect failure diagnostics, and trigger group retries.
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
                        <span>Refresh Status</span>
                    </button>
                </div>
            </div>

            {/* SatNOGS transmitter catalog: separate upstream, separate table */}
            <section className="card sync-hub-card">
                <div className="card-header">
                    <span className="card-title">
                        <Radio size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                        SatNOGS Transmitter Catalog
                    </span>
                    <span className={`badge ${isTransmitterSyncRunning ? 'cyan' : 'ok'}`}>
                        {isTransmitterSyncRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                <span>Ingesting</span>
                            </>
                        ) : (
                            <>
                                <span className="pulse-dot" />
                                <span>Idle</span>
                            </>
                        )}
                    </span>
                </div>

                <div className="sync-hub-actions-bar">
                    <button
                        type="button"
                        className="btn primary large"
                        disabled={isTransmitterSyncRunning}
                        onClick={() => void onTriggerTransmitterSync()}
                    >
                        {isTransmitterSyncRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                <span>Syncing Transmitters...</span>
                            </>
                        ) : (
                            <>
                                <Play size={ICON_SIZE_BUTTON_PX} />
                                <span>Sync Transmitters</span>
                            </>
                        )}
                    </button>

                    <div className="single-sync-control">
                        <span className="view-subtitle">
                            {formatNumber(transmitters?.count ?? ZERO_VALUE)} transmitters ·
                            {' '}last sync {formatRelativeTime(transmitters?.lastSyncedAt ?? null)}
                        </span>
                    </div>
                </div>

                {isTransmitterSyncRunning && transmitters?.progress != null && (
                    <p className="view-subtitle">
                        Fetched {formatNumber(transmitters.progress.fetchedRecords)} records from SatNOGS.
                    </p>
                )}

                {!isTransmitterSyncRunning && transmitters?.lastSummary != null && (
                    <p className="view-subtitle">
                        Last pass: {formatNumber(transmitters.lastSummary.upsertedRecords)} upserted,
                        {' '}{formatNumber(transmitters.lastSummary.deletedRecords)} stale removed in
                        {' '}{formatDuration(transmitters.lastSummary.durationMs)}
                        {' '}({formatIsoTimestamp(transmitters.lastSummary.finishedAt)}).
                    </p>
                )}

                {transmitters?.lastError != null && (
                    <p className="view-subtitle error-text">
                        <AlertTriangle size={ICON_SIZE_SMALL_PX} /> {transmitters.lastError.message}
                    </p>
                )}
            </section>

            {/* HYG star catalog: pinned release, rare one-shot ingest */}
            <section className="card sync-hub-card">
                <div className="card-header">
                    <span className="card-title">
                        <Star size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                        HYG Star Catalog
                    </span>
                    <span className={`badge ${isStarSyncRunning ? 'cyan' : 'ok'}`}>
                        {isStarSyncRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                <span>Ingesting</span>
                            </>
                        ) : (
                            <>
                                <span className="pulse-dot" />
                                <span>Idle</span>
                            </>
                        )}
                    </span>
                </div>

                <div className="sync-hub-actions-bar">
                    <button
                        type="button"
                        className="btn primary large"
                        disabled={isStarSyncRunning}
                        onClick={() => void onTriggerStarSync()}
                    >
                        {isStarSyncRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                <span>Syncing Stars...</span>
                            </>
                        ) : (
                            <>
                                <Play size={ICON_SIZE_BUTTON_PX} />
                                <span>Sync Star Catalog</span>
                            </>
                        )}
                    </button>

                    <div className="single-sync-control">
                        <span className="view-subtitle">
                            {formatNumber(stars?.count ?? ZERO_VALUE)} stars ·
                            {' '}last sync {formatRelativeTime(stars?.lastSyncedAt ?? null)}
                        </span>
                    </div>
                </div>

                {isStarSyncRunning && stars?.progress != null && (
                    <p className="view-subtitle">
                        Parsed {formatNumber(stars.progress.parsedRecords)} rows,
                        {' '}upserted {formatNumber(stars.progress.upsertedRecords)}.
                    </p>
                )}

                {!isStarSyncRunning && stars?.lastSummary != null && (
                    <p className="view-subtitle">
                        Last pass: {formatNumber(stars.lastSummary.upsertedRecords)} upserted,
                        {' '}{formatNumber(stars.lastSummary.skippedRecords)} skipped,
                        {' '}{formatNumber(stars.lastSummary.deletedRecords)} stale removed in
                        {' '}{formatDuration(stars.lastSummary.durationMs)}
                        {' '}({formatIsoTimestamp(stars.lastSummary.finishedAt)}).
                    </p>
                )}

                {/* The release is pinned by checksum, so which version is live is
                    operator-relevant in a way the rolling feeds are not. */}
                {stars?.catalogVersion != null && (
                    <p className="view-subtitle">
                        Version {stars.catalogVersion}
                        {stars.dataLicense != null && ` · ${stars.dataLicense}`}
                        {stars.sourceChecksum != null && ` · sha256 ${stars.sourceChecksum.slice(ZERO_VALUE, CHECKSUM_PREVIEW_CHARS)}`}
                    </p>
                )}

                {stars?.lastError != null && (
                    <p className="view-subtitle error-text">
                        <AlertTriangle size={ICON_SIZE_SMALL_PX} /> {stars.lastError.message}
                    </p>
                )}
            </section>

            {/* Ingestion Engine Status & Control Bar */}
            <section className="card sync-hub-card">
                <div className="card-header">
                    <span className="card-title">
                        <Zap size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                        Ingestion Dispatch Station
                    </span>
                    <span className={`badge ${isEngineRunning ? 'cyan' : 'ok'}`}>
                        {isEngineRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                <span>Engine Active</span>
                            </>
                        ) : (
                            <>
                                <span className="pulse-dot" />
                                <span>Engine Ready</span>
                            </>
                        )}
                    </span>
                </div>

                {/* Primary Sync Actions */}
                <div className="sync-hub-actions-bar">
                    {/* Sync All Button */}
                    <button
                        type="button"
                        className="btn primary large"
                        disabled={isEngineRunning || availableGroups.length === ZERO_VALUE}
                        onClick={() => void onTriggerSync()}
                    >
                        {isEngineRunning && syncingGroupTarget == null ? (
                            <>
                                <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                <span>Syncing All Groups...</span>
                            </>
                        ) : (
                            <>
                                <Play size={ICON_SIZE_BUTTON_PX} />
                                <span>Sync All Groups ({availableGroups.length})</span>
                            </>
                        )}
                    </button>

                    {/* Single Group Trigger */}
                    <div className="single-sync-control">
                        <div className="select-wrapper">
                            <select
                                value={selectedSingleGroup}
                                onChange={(e) => setSelectedSingleGroup(e.target.value)}
                                disabled={isEngineRunning || availableGroups.length === ZERO_VALUE}
                            >
                                {availableGroups.map((group) => (
                                    <option key={group} value={group}>
                                        {group} [{getGroupCategory(group)}]
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            className="btn secondary"
                            disabled={isEngineRunning || selectedSingleGroup === ''}
                            onClick={() => void onTriggerSync(selectedSingleGroup)}
                        >
                            {isEngineRunning && syncingGroupTarget === selectedSingleGroup ? (
                                <>
                                    <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                    <span>Syncing...</span>
                                </>
                            ) : (
                                <>
                                    <Zap size={ICON_SIZE_BUTTON_PX} style={{ color: 'var(--accent-cyan)' }} />
                                    <span>Sync Group</span>
                                </>
                            )}
                        </button>
                    </div>

                    {/* Batch Selection Mode Trigger */}
                    <button
                        type="button"
                        className={`btn secondary ${isBatchModeOpen ? 'active' : ''}`}
                        onClick={() => setIsBatchModeOpen(!isBatchModeOpen)}
                        disabled={isEngineRunning}
                    >
                        <ListFilter size={ICON_SIZE_BUTTON_PX} />
                        <span>Custom Batch {selectedBatch.length > ZERO_VALUE ? `(${selectedBatch.length})` : ''}</span>
                    </button>
                </div>

                {/* Expandable Custom Batch Drawer */}
                {isBatchModeOpen && (
                    <div className="batch-drawer-box">
                        <div className="batch-drawer-header">
                            <div>
                                <span className="batch-drawer-title">Custom Batch Ingestion Selector</span>
                                <p className="batch-drawer-desc">
                                    Select specific groups to execute a targeted batch ingestion cycle.
                                </p>
                            </div>
                            <div className="batch-drawer-controls">
                                <button type="button" className="btn-link" onClick={selectAllBatch}>
                                    Select All
                                </button>
                                <span className="divider-dot" />
                                <button type="button" className="btn-link" onClick={clearBatch}>
                                    Clear Selection
                                </button>
                                <button
                                    type="button"
                                    className="btn primary small"
                                    disabled={isEngineRunning || selectedBatch.length === ZERO_VALUE}
                                    onClick={() => void handleRunBatch()}
                                    style={{ marginLeft: '12px' }}
                                >
                                    <Play size={ICON_SIZE_SMALL_PX} />
                                    <span>Run Batch ({selectedBatch.length})</span>
                                </button>
                            </div>
                        </div>

                        <div className="batch-checkbox-grid">
                            {availableGroups.map((group) => {
                                const isChecked = selectedBatch.includes(group);
                                const category = getGroupCategory(group);
                                const categoryColor = getGroupColor(group);

                                return (
                                    <label
                                        key={group}
                                        className={`batch-checkbox-item ${isChecked ? 'checked' : ''}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleBatchGroup(group)}
                                            disabled={isEngineRunning}
                                        />
                                        <div className="batch-item-text">
                                            <span className="batch-item-name">{group}</span>
                                            <span
                                                className="category-tag xsmall"
                                                style={{ color: categoryColor, borderColor: `${categoryColor}40` }}
                                            >
                                                {category}
                                            </span>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Active Live Progress Monitor */}
                {sync?.running === true && currentProgress != null && (
                    <div className="sync-progress-banner" style={{ marginTop: '20px' }}>
                        <div className="progress-header">
                            <div className="progress-title-block">
                                <span className="progress-pulse-badge">
                                    <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                    LIVE INGESTION MONITOR
                                </span>
                                <div className="progress-current-group">
                                    Current Target: <strong>{currentProgress.currentGroup ?? 'Initializing...'}</strong>
                                </div>
                            </div>
                            <span className="badge cyan large">{progressPercent}%</span>
                        </div>

                        <div className="progress-track" aria-label="Ingestion Progress">
                            <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                        </div>

                        <div className="progress-details">
                            <span>
                                Processed: <strong>{currentProgress.processedGroups} / {currentProgress.totalGroups} groups</strong>
                            </span>
                            <span>
                                Satellites Ingested: <strong>{formatNumber(currentProgress.totalSatellites)}</strong>
                            </span>
                            <span>
                                Errors: <strong>{currentProgress.errorCount}</strong>
                            </span>
                        </div>
                    </div>
                )}
            </section>

            {/* Failure Diagnostics & Inspection Drawer */}
            {activeFailedGroups.length > ZERO_VALUE && (
                <section className="failed-groups-box">
                    <div className="failed-groups-header">
                        <div className="failed-groups-header-left">
                            <AlertTriangle size={ICON_SIZE_CARD_PX} />
                            <span>Ingestion Diagnostics: {activeFailedGroups.length} Failed Group{activeFailedGroups.length > 1 ? 's' : ''}</span>
                        </div>
                        <button
                            type="button"
                            className="btn secondary small"
                            disabled={isEngineRunning}
                            onClick={() => void handleRetryAllFailed()}
                        >
                            <RotateCcw size={ICON_SIZE_SMALL_PX} />
                            <span>Retry All Failed ({activeFailedGroups.length})</span>
                        </button>
                    </div>

                    <ul className="failed-groups-list">
                        {activeFailedGroups.map((item, idx) => {
                            const itemKey = `${item.group}-${idx}`;
                            const category = getGroupCategory(item.group);
                            const categoryColor = getGroupColor(item.group);
                            const isRetrying = isEngineRunning && syncingGroupTarget === item.group;
                            const isCopied = copiedGroupKey === itemKey;

                            return (
                                <li key={itemKey} className="failed-group-card">
                                    <div className="failed-group-top">
                                        <div className="failed-group-meta">
                                            <span className="failed-group-name">{item.group}</span>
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
                                            {item.timestamp && (
                                                <span className="failed-group-time" title={formatIsoTimestamp(item.timestamp)}>
                                                    Failed {formatRelativeTime(item.timestamp)}
                                                </span>
                                            )}
                                        </div>
                                        <div className="failed-group-actions">
                                            {item.url && (
                                                <a
                                                    href={item.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="btn ghost small"
                                                    title={`Open Celestrak endpoint in new tab: ${item.url}`}
                                                >
                                                    <ExternalLink size={ICON_SIZE_SMALL_PX} />
                                                    <span>Open URL</span>
                                                </a>
                                            )}
                                            <button
                                                type="button"
                                                className="btn ghost small"
                                                onClick={() => void handleCopyError(itemKey, item.error)}
                                                title="Copy error trace to clipboard"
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
                                            <button
                                                type="button"
                                                className="btn secondary small"
                                                disabled={isEngineRunning}
                                                onClick={() => void onTriggerSync(item.group)}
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
                                        </div>
                                    </div>
                                    <div className="failed-group-error-box">
                                        {item.error}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {/* Last Ingestion Summary Section */}
            {lastSummary != null && (
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Activity size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Last Pass Audit Breakdown
                        </span>
                        <span className="summary-timestamp">
                            Finished: {formatIsoTimestamp(lastSummary.finishedAt)}
                        </span>
                    </div>

                    <div className="summary-metrics-row">
                        <div className="summary-metric-card">
                            <span className="summary-metric-label">Cycle Duration</span>
                            <span className="summary-metric-value">{formatDuration(lastSummary.durationMs)}</span>
                        </div>
                        <div className="summary-metric-card">
                            <span className="summary-metric-label">Satellites Ingested</span>
                            <span className="summary-metric-value">{formatNumber(lastSummary.totalSatellites)}</span>
                        </div>
                        <div className="summary-metric-card">
                            <span className="summary-metric-label">Success Rate</span>
                            <span className="summary-metric-value">
                                {lastSummary.totalGroups > ZERO_VALUE
                                    ? `${Math.round((lastSummary.successCount / lastSummary.totalGroups) * PERCENT_MULTIPLIER)}%`
                                    : '100%'}
                            </span>
                        </div>
                        <div className="summary-metric-card">
                            <span className="summary-metric-label">Completed Groups</span>
                            <span className="summary-metric-value ok-text">
                                {lastSummary.successCount} / {lastSummary.totalGroups}
                            </span>
                        </div>
                        <div className="summary-metric-card">
                            <span className="summary-metric-label">Failed Groups</span>
                            <span className={`summary-metric-value ${lastSummary.errorCount > ZERO_VALUE ? 'error-text' : ''}`}>
                                {lastSummary.errorCount}
                            </span>
                        </div>
                    </div>
                </section>
            )}

            {/* Available Celestrak Ingestion Matrix */}
            <section className="card">
                <div className="card-header">
                    <span className="card-title">
                        <Database size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                        Available Celestrak Group Definitions ({availableGroups.length})
                    </span>
                    <div className="matrix-search-box">
                        <Search size={ICON_SIZE_SEARCH_PX} />
                        <input
                            type="text"
                            placeholder="Filter registered groups..."
                            value={matrixSearch}
                            onChange={(e) => setMatrixSearch(e.target.value)}
                        />
                        {matrixSearch.trim() !== '' && (
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setMatrixSearch('')}
                                title="Clear filter"
                            >
                                <X size={ICON_SIZE_SMALL_PX} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="matrix-grid">
                    {filteredMatrixGroups.length === ZERO_VALUE && (
                        <div className="empty-state-row" style={{ gridColumn: '1 / -1', padding: '32px' }}>
                            No Celestrak groups match the filter query.
                        </div>
                    )}
                    {filteredMatrixGroups.map((group) => {
                        const category = getGroupCategory(group);
                        const categoryColor = getGroupColor(group);
                        const isThisGroupSyncing = isEngineRunning && syncingGroupTarget === group;
                        const hasError = recentErrorMap.has(group);
                        const errorReason = recentErrorMap.get(group);

                        return (
                            <div key={group} className={`matrix-card ${hasError ? 'matrix-card-has-error' : ''}`}>
                                <div className="matrix-card-header">
                                    <span className="matrix-group-name" title={group}>{group}</span>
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
                                </div>
                                {hasError && errorReason && (
                                    <div className="matrix-card-error-notice" title={errorReason}>
                                        <AlertCircle size={12} />
                                        <span>{errorReason}</span>
                                    </div>
                                )}
                                <div className="matrix-card-actions">
                                    <button
                                        type="button"
                                        className={`btn ${hasError ? 'secondary' : 'ghost'} small`}
                                        disabled={isEngineRunning}
                                        onClick={() => void onTriggerSync(group)}
                                        title={hasError ? `Retry failed sync for ${group}: ${errorReason}` : `Execute sync for ${group}`}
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
                                                <span>Sync Now</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}
