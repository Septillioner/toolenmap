import {
    Activity,
    CheckCircle2,
    Database,
    Radio,
    RefreshCw,
    Shield,
    Zap,
} from 'lucide-react';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_CARD_PX,
    TLE_FRESH_THRESHOLD_HOURS,
    TLE_STALE_THRESHOLD_HOURS,
    ZERO_VALUE,
} from '../constants/telemetry';
import type {
    HealthPayload,
    SatelliteGroupInfo,
    SyncStatusResponse,
} from '../services/adminApi';
import {
    formatAgeHours,
    formatDuration,
    formatIsoTimestamp,
    formatNumber,
    formatRelativeTime,
} from '../utils/formatters';

interface SystemHealthViewProps {
    health: HealthPayload | null;
    groups: SatelliteGroupInfo[];
    sync: SyncStatusResponse | null;
    username: string;
    isEngineRunning: boolean;
    onRefresh: () => Promise<void>;
    onTriggerSyncAll: () => void;
}

function freshnessStatus(ageHours: number | null): {
    badge: 'ok' | 'warn' | 'error';
    label: string;
    description: string;
} {
    if (ageHours == null) {
        return {
            badge: 'error',
            label: 'Unknown Epoch',
            description: 'No orbital epoch data is currently available in the database catalog.',
        };
    }
    if (ageHours <= TLE_FRESH_THRESHOLD_HOURS) {
        return {
            badge: 'ok',
            label: 'Fresh Ephemeris',
            description: 'Orbital elements are within the optimal 24-hour window. SGP4 propagation accuracy is high.',
        };
    }
    if (ageHours <= TLE_STALE_THRESHOLD_HOURS) {
        return {
            badge: 'warn',
            label: 'Aging Ephemeris',
            description: 'Orbital elements are between 24 and 48 hours old. Ingestion pass recommended.',
        };
    }
    return {
        badge: 'error',
        label: 'Stale Ephemeris',
        description: 'Orbital elements are over 48 hours old. SGP4 orbit drift may cause positional divergence.',
    };
}

export default function SystemHealthView({
    health,
    groups,
    sync,
    username,
    isEngineRunning,
    onRefresh,
    onTriggerSyncAll,
}: SystemHealthViewProps) {
    const databaseOk = health?.database === 'ok';
    const ageHours = health?.tle.ageHours ?? null;
    const freshness = freshnessStatus(ageHours);
    const availableGroups = sync?.availableGroups ?? [];
    const lastSummary = sync?.lastSummary;

    return (
        <div className="view-container">
            {/* View Header */}
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">System & Node Health Diagnostics</h1>
                    <p className="view-subtitle">
                        Comprehensive diagnostic metrics for PostgreSQL database nodes, TLE epoch freshness, API security, and background workers.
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
                        <span>Run Diagnostics</span>
                    </button>
                    <button
                        type="button"
                        className="btn primary"
                        disabled={isEngineRunning || availableGroups.length === ZERO_VALUE}
                        onClick={onTriggerSyncAll}
                    >
                        <Zap size={ICON_SIZE_BUTTON_PX} />
                        <span>Force Ingestion Pass</span>
                    </button>
                </div>
            </div>

            {/* Diagnostic Sections Grid */}
            <div className="health-grid">
                {/* Database Node Health Card */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Database size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Database Cluster Status
                        </span>
                        <span className={`badge ${databaseOk ? 'ok' : 'error'}`}>
                            <span className={`pulse-dot ${databaseOk ? 'pulsing' : ''}`} />
                            {databaseOk ? 'Nominal' : 'Offline'}
                        </span>
                    </div>

                    <div className="health-details-list">
                        <div className="health-detail-item">
                            <span className="health-detail-label">Database Engine</span>
                            <span className="health-detail-value">PostgreSQL 16 Cluster</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Connection Status</span>
                            <span className="health-detail-value ok-text" style={{ color: databaseOk ? 'var(--ok)' : 'var(--error)' }}>
                                {databaseOk ? 'Connected via Knex Connection Pool' : 'Disconnected / Unreachable'}
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Distinct Catalog Satellites</span>
                            <span className="health-detail-value mono-val">
                                {formatNumber(health?.satelliteCount)}
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Active Satellite Groups</span>
                            <span className="health-detail-value mono-val">
                                {groups.length} groups
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Registered Celestrak Definitions</span>
                            <span className="health-detail-value mono-val">
                                {availableGroups.length} groups
                            </span>
                        </div>
                    </div>
                </section>

                {/* TLE Freshness Analyzer Card */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Radio size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            TLE Epoch Analyzer & Freshness
                        </span>
                        <span className={`badge ${freshness.badge}`}>
                            {freshness.label}
                        </span>
                    </div>

                    <div className="health-details-list">
                        <div className="health-detail-item">
                            <span className="health-detail-label">Ephemeris Age</span>
                            <span className="health-detail-value mono-val">
                                {formatAgeHours(ageHours)}
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Latest Orbital Epoch</span>
                            <span className="health-detail-value mono-val">
                                {formatIsoTimestamp(health?.tle.maxEpoch ?? null)}
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Last Ingestion Cycle</span>
                            <span className="health-detail-value">
                                {formatIsoTimestamp(health?.tle.groupsLastUpdated ?? null)} ({formatRelativeTime(health?.tle.groupsLastUpdated ?? null)})
                            </span>
                        </div>
                        <div className="health-detail-item" style={{ borderBottom: 'none' }}>
                            <span className="health-detail-label">SGP4 Propagation Status</span>
                            <p className="health-assessment-text">{freshness.description}</p>
                        </div>
                    </div>
                </section>

                {/* Ingestion Engine & Subsystem Card */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Activity size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Ingestion Subsystem
                        </span>
                        <span className={`badge ${isEngineRunning ? 'cyan' : 'ok'}`}>
                            {isEngineRunning ? 'Ingestion In Progress' : 'Idle / Standby'}
                        </span>
                    </div>

                    <div className="health-details-list">
                        <div className="health-detail-item">
                            <span className="health-detail-label">Worker Mode</span>
                            <span className="health-detail-value">Transactional Knex Upsert Engine</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Upstream Telemetry Source</span>
                            <span className="health-detail-value">Celestrak GP API & NORAD TLE Data</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Last Ingestion Duration</span>
                            <span className="health-detail-value mono-val">
                                {lastSummary != null ? formatDuration(lastSummary.durationMs) : '—'}
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Last Cycle Result</span>
                            <span className="health-detail-value">
                                {lastSummary != null
                                    ? `${lastSummary.successCount}/${lastSummary.totalGroups} groups succeeded (${formatNumber(lastSummary.totalSatellites)} sats)`
                                    : 'No pass executed in current session'}
                            </span>
                        </div>
                    </div>
                </section>

                {/* Security & Operator Session Card */}
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Shield size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Security & Access Node
                        </span>
                        <span className="badge ok">
                            <CheckCircle2 size={12} />
                            <span>Authenticated</span>
                        </span>
                    </div>

                    <div className="health-details-list">
                        <div className="health-detail-item">
                            <span className="health-detail-label">Authenticated Operator</span>
                            <span className="health-detail-value mono-val">{username || 'Admin'}</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Session Token Scheme</span>
                            <span className="health-detail-value">HMAC-Signed HTTP Cookie (`tm_admin`)</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Password Cryptography</span>
                            <span className="health-detail-value">Scrypt Key Derivation Function (KDF)</span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Rate Limiting</span>
                            <span className="health-detail-value">Active (10 requests/min on login)</span>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
