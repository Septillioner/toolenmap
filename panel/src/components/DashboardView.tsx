import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
    CLOCK_TICK_INTERVAL_MS,
    ICON_SIZE_CARD_PX,
    ICON_SIZE_SMALL_PX,
    PERCENT_MULTIPLIER,
    POLL_IDLE_INTERVAL_MS,
    POLL_RUNNING_INTERVAL_MS,
    ZERO_VALUE,
} from '../constants/telemetry';
import {
    fetchGroups,
    fetchStatus,
    fetchSyncStatus,
    isConflict,
    isUnauthorized,
    triggerSync,
    triggerStarSync,
    triggerTransmitterSync,
    type HealthPayload,
    type SatelliteGroupInfo,
    type SyncStatusResponse,
} from '../services/adminApi';
import type { ViewId } from '../types/navigation';
import AccountView from '../views/AccountView';
import CatalogView from '../views/CatalogView';
import HistoryView from '../views/HistoryView';
import OverviewView from '../views/OverviewView';
import SyncHubView from '../views/SyncHubView';
import SystemHealthView from '../views/SystemHealthView';
import AppHeader from './layout/AppHeader';
import Sidebar from './layout/Sidebar';

interface DashboardViewProps {
    username: string;
    onLoggedOut: () => void;
    onUnauthorized: () => void;
    onPasswordChanged: (message: string) => void;
}

function formatUtcClock(date: Date): string {
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds} UTC`;
}

export default function DashboardView({
    username,
    onLoggedOut,
    onUnauthorized,
    onPasswordChanged,
}: DashboardViewProps) {
    const [activeView, setActiveView] = useState<ViewId>('overview');
    const [health, setHealth] = useState<HealthPayload | null>(null);
    const [groups, setGroups] = useState<SatelliteGroupInfo[]>([]);
    const [sync, setSync] = useState<SyncStatusResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [syncingGroupTarget, setSyncingGroupTarget] = useState<string | null>(null);
    const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    // Live clock ticker
    useEffect(() => {
        const timer = window.setInterval(() => {
            setCurrentTime(new Date());
        }, CLOCK_TICK_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, []);

    // Telemetry polling loader
    const loadData = useCallback(async () => {
        try {
            const [nextHealth, nextGroups, nextSync] = await Promise.all([
                fetchStatus(),
                fetchGroups(),
                fetchSyncStatus(),
            ]);
            setHealth(nextHealth);
            setGroups(nextGroups.groups);
            setSync(nextSync);
            setError(null);
        } catch (caught) {
            if (isUnauthorized(caught)) {
                onUnauthorized();
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Telemetry synchronization failed');
        }
    }, [onUnauthorized]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    // Adaptive polling interval based on sync state
    const isAnySyncRunning = sync?.running === true
        || sync?.transmitters?.running === true
        || sync?.stars?.running === true;
    useEffect(() => {
        const intervalMs = isAnySyncRunning ? POLL_RUNNING_INTERVAL_MS : POLL_IDLE_INTERVAL_MS;
        const timer = window.setInterval(() => {
            void loadData();
        }, intervalMs);
        return () => window.clearInterval(timer);
    }, [loadData, isAnySyncRunning]);

    const progressPercent = useMemo(() => {
        const progress = sync?.currentProgress;
        if (progress == null || progress.totalGroups === ZERO_VALUE) {
            return ZERO_VALUE;
        }
        return Math.min(
            PERCENT_MULTIPLIER,
            Math.round((progress.processedGroups / progress.totalGroups) * PERCENT_MULTIPLIER),
        );
    }, [sync]);

    const isEngineRunning = sync?.running === true || busy;
    const availableGroups = sync?.availableGroups ?? [];
    const recentHistory = sync?.recentHistory ?? [];
    const errorCount = recentHistory.filter((h) => h.status === 'error').length;

    async function handleRunSync(group?: string) {
        setBusy(true);
        if (group != null) {
            setSyncingGroupTarget(group);
        }
        setError(null);
        try {
            await triggerSync(group ? { group } : {});
            await loadData();
        } catch (caught) {
            if (isUnauthorized(caught)) {
                onUnauthorized();
                return;
            }
            if (isConflict(caught)) {
                setError('An ingestion cycle is currently in progress.');
                await loadData();
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Sync execution failed');
        } finally {
            setBusy(false);
            setSyncingGroupTarget(null);
        }
    }

    async function handleRunBatchSync(selectedGroups: string[]) {
        if (selectedGroups.length === ZERO_VALUE) {
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await triggerSync({ groups: selectedGroups });
            await loadData();
        } catch (caught) {
            if (isUnauthorized(caught)) {
                onUnauthorized();
                return;
            }
            if (isConflict(caught)) {
                setError('An ingestion cycle is currently in progress.');
                await loadData();
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Batch sync execution failed');
        } finally {
            setBusy(false);
        }
    }

    // SatNOGS transmitters are a separate upstream and a separate table, so this
    // runs independently of the Celestrak engine and keeps its own busy flag.
    const [transmitterBusy, setTransmitterBusy] = useState(false);

    async function handleRunTransmitterSync() {
        setTransmitterBusy(true);
        setError(null);
        try {
            await triggerTransmitterSync();
            await loadData();
        } catch (caught) {
            if (isUnauthorized(caught)) {
                onUnauthorized();
                return;
            }
            if (isConflict(caught)) {
                setError('A transmitter ingestion cycle is currently in progress.');
                await loadData();
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Transmitter sync execution failed');
        } finally {
            setTransmitterBusy(false);
        }
    }

    const isTransmitterSyncRunning = sync?.transmitters?.running === true || transmitterBusy;

    // HYG is a pinned release rather than a live feed, so this is a rare
    // one-shot job with its own upstream, table and busy flag.
    const [starBusy, setStarBusy] = useState(false);

    async function handleRunStarSync() {
        setStarBusy(true);
        setError(null);
        try {
            await triggerStarSync();
            await loadData();
        } catch (caught) {
            if (isUnauthorized(caught)) {
                onUnauthorized();
                return;
            }
            if (isConflict(caught)) {
                setError('A star catalog ingestion cycle is currently in progress.');
                await loadData();
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Star catalog sync execution failed');
        } finally {
            setStarBusy(false);
        }
    }

    const isStarSyncRunning = sync?.stars?.running === true || starBusy;

    const utcClockString = formatUtcClock(currentTime);

    return (
        <div className="admin-layout">
            {/* Left Sticky / Fixed Sidebar */}
            <Sidebar
                activeView={activeView}
                onSelectView={setActiveView}
                username={username}
                isSyncRunning={isEngineRunning}
                groupCount={groups.length}
                errorCount={errorCount}
                utcClockString={utcClockString}
                onLoggedOut={onLoggedOut}
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
            />

            {/* Main Application Content Area */}
            <div className="admin-main-wrapper">
                <AppHeader
                    activeView={activeView}
                    utcClockString={utcClockString}
                    isEngineRunning={isEngineRunning}
                    availableGroupsCount={availableGroups.length}
                    onToggleMobileSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                    onRefresh={() => void loadData()}
                    onQuickSyncAll={() => void handleRunSync()}
                />

                <main className="admin-content-scroll">
                    {/* Error Banner */}
                    {error != null && (
                        <div className="error-banner" style={{ marginBottom: '20px' }}>
                            <AlertCircle size={ICON_SIZE_CARD_PX} />
                            <span style={{ flex: 1 }}>{error}</span>
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setError(null)}
                                title="Dismiss error"
                            >
                                <X size={ICON_SIZE_SMALL_PX} />
                            </button>
                        </div>
                    )}

                    {/* Active View Router */}
                    {activeView === 'overview' && (
                        <OverviewView
                            health={health}
                            groups={groups}
                            sync={sync}
                            isEngineRunning={isEngineRunning}
                            syncingGroupTarget={syncingGroupTarget}
                            progressPercent={progressPercent}
                            onNavigate={setActiveView}
                            onTriggerSyncAll={() => void handleRunSync()}
                            onTriggerSync={handleRunSync}
                        />
                    )}

                    {activeView === 'sync' && (
                        <SyncHubView
                            sync={sync}
                            isEngineRunning={isEngineRunning}
                            syncingGroupTarget={syncingGroupTarget}
                            progressPercent={progressPercent}
                            onTriggerSync={handleRunSync}
                            onTriggerBatchSync={handleRunBatchSync}
                            onRefresh={loadData}
                            transmitters={sync?.transmitters ?? null}
                            isTransmitterSyncRunning={isTransmitterSyncRunning}
                            onTriggerTransmitterSync={handleRunTransmitterSync}
                            stars={sync?.stars ?? null}
                            isStarSyncRunning={isStarSyncRunning}
                            onTriggerStarSync={handleRunStarSync}
                        />
                    )}

                    {activeView === 'catalog' && (
                        <CatalogView
                            groups={groups}
                            history={recentHistory}
                            failedGroups={sync?.lastSummary?.failedGroups}
                            isEngineRunning={isEngineRunning}
                            syncingGroupTarget={syncingGroupTarget}
                            onTriggerSync={handleRunSync}
                            onRefresh={loadData}
                        />
                    )}

                    {activeView === 'history' && (
                        <HistoryView
                            history={recentHistory}
                            isEngineRunning={isEngineRunning}
                            syncingGroupTarget={syncingGroupTarget}
                            onTriggerSync={handleRunSync}
                            onRefresh={loadData}
                        />
                    )}

                    {activeView === 'health' && (
                        <SystemHealthView
                            health={health}
                            groups={groups}
                            sync={sync}
                            username={username}
                            isEngineRunning={isEngineRunning}
                            onRefresh={loadData}
                            onTriggerSyncAll={() => void handleRunSync()}
                        />
                    )}

                    {activeView === 'account' && (
                        <AccountView
                            username={username}
                            onPasswordChanged={onPasswordChanged}
                        />
                    )}
                </main>
            </div>
        </div>
    );
}
