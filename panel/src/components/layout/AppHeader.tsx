import {
    Clock,
    Loader2,
    Menu,
    Play,
    RefreshCw,
} from 'lucide-react';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_NAV_PX,
    ICON_SIZE_STATUS_PX,
} from '../../constants/telemetry';
import type { ViewId } from '../../types/navigation';
import { NAVIGATION_ITEMS } from './Sidebar';

interface AppHeaderProps {
    activeView: ViewId;
    utcClockString: string;
    isEngineRunning: boolean;
    availableGroupsCount: number;
    onToggleMobileSidebar: () => void;
    onRefresh: () => void;
    onQuickSyncAll: () => void;
}

export default function AppHeader({
    activeView,
    utcClockString,
    isEngineRunning,
    availableGroupsCount,
    onToggleMobileSidebar,
    onRefresh,
    onQuickSyncAll,
}: AppHeaderProps) {
    const activeItem = NAVIGATION_ITEMS.find((item) => item.id === activeView) ?? NAVIGATION_ITEMS[0];

    return (
        <header className="app-topbar">
            <div className="topbar-left">
                <button
                    type="button"
                    className="topbar-hamburger-btn"
                    onClick={onToggleMobileSidebar}
                    aria-label="Open navigation menu"
                >
                    <Menu size={ICON_SIZE_NAV_PX} />
                </button>

                <div className="topbar-breadcrumbs">
                    <span className="breadcrumb-root">Console</span>
                    <span className="breadcrumb-separator">/</span>
                    <span className="breadcrumb-current">{activeItem.label}</span>
                </div>
            </div>

            <div className="topbar-right">
                {/* UTC Live Time Display */}
                <div className="topbar-clock" title="Universal Coordinated Time">
                    <Clock size={ICON_SIZE_STATUS_PX} className="clock-icon" />
                    <span>{utcClockString}</span>
                </div>

                {/* Quick Action Buttons */}
                <button
                    type="button"
                    className="topbar-btn ghost"
                    onClick={onRefresh}
                    disabled={isEngineRunning}
                    title="Poll telemetry status immediately"
                >
                    <RefreshCw
                        size={ICON_SIZE_BUTTON_PX}
                        className={isEngineRunning ? 'spinning' : ''}
                    />
                    <span className="btn-label-desktop">Refresh</span>
                </button>

                {activeView !== 'sync' && (
                    <button
                        type="button"
                        className="topbar-btn primary"
                        onClick={onQuickSyncAll}
                        disabled={isEngineRunning || availableGroupsCount === 0}
                        title="Trigger full Celestrak ingestion pass"
                    >
                        {isEngineRunning ? (
                            <>
                                <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                <span className="btn-label-desktop">Sync Active</span>
                            </>
                        ) : (
                            <>
                                <Play size={ICON_SIZE_BUTTON_PX} />
                                <span className="btn-label-desktop">Sync All ({availableGroupsCount})</span>
                            </>
                        )}
                    </button>
                )}
            </div>
        </header>
    );
}
