import {
    Activity,
    History,
    Layers,
    LayoutDashboard,
    Loader2,
    LogOut,
    Satellite,
    Shield,
    X,
    Zap,
} from 'lucide-react';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_NAV_PX,
    ICON_SIZE_SMALL_PX,
    ICON_SIZE_STATUS_PX,
    ZERO_VALUE,
} from '../../constants/telemetry';
import type { NavigationItem, ViewId } from '../../types/navigation';

export const NAVIGATION_ITEMS: NavigationItem[] = [
    {
        id: 'overview',
        label: 'Overview',
        subtitle: 'Telemetry & status summary',
        icon: LayoutDashboard,
    },
    {
        id: 'sync',
        label: 'Ingestion Hub',
        subtitle: 'Celestrak batch & live sync',
        icon: Zap,
    },
    {
        id: 'catalog',
        label: 'Groups Catalog',
        subtitle: 'Registered satellite groups',
        icon: Layers,
    },
    {
        id: 'history',
        label: 'Sync History',
        subtitle: 'Audit log & error traces',
        icon: History,
    },
    {
        id: 'health',
        label: 'System Health',
        subtitle: 'Database & epoch metrics',
        icon: Activity,
    },
];

interface SidebarProps {
    activeView: ViewId;
    onSelectView: (view: ViewId) => void;
    username: string;
    isSyncRunning: boolean;
    groupCount: number;
    errorCount: number;
    utcClockString: string;
    onLoggedOut: () => void;
    mobileOpen: boolean;
    onCloseMobile: () => void;
}

export default function Sidebar({
    activeView,
    onSelectView,
    username,
    isSyncRunning,
    groupCount,
    errorCount,
    utcClockString,
    onLoggedOut,
    mobileOpen,
    onCloseMobile,
}: SidebarProps) {
    return (
        <>
            {/* Mobile Backdrop Overlay */}
            {mobileOpen && (
                <div
                    className="sidebar-backdrop"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside className={`app-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
                {/* Brand Header */}
                <div className="sidebar-brand">
                    <div className="brand-badge">
                        <div className="brand-icon-box">
                            <Satellite size={ICON_SIZE_NAV_PX} />
                        </div>
                        <div className="brand-text-block">
                            <span className="brand-title">ToolenMap</span>
                            <span className="brand-subtitle">Telemetry Console</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="sidebar-mobile-close"
                        onClick={onCloseMobile}
                        aria-label="Close navigation"
                    >
                        <X size={ICON_SIZE_BUTTON_PX} />
                    </button>
                </div>

                {/* System Telemetry Status Chip */}
                <div className="sidebar-telemetry-chip">
                    <div className="telemetry-chip-status">
                        <span className={`pulse-dot ${isSyncRunning ? 'pulsing cyan' : 'pulsing'}`} />
                        <span className="telemetry-chip-text">
                            {isSyncRunning ? 'Sync in Progress' : 'System Operational'}
                        </span>
                    </div>
                    {isSyncRunning && (
                        <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" style={{ color: 'var(--accent-cyan)' }} />
                    )}
                </div>

                {/* Navigation Links */}
                <nav className="sidebar-nav" aria-label="Main Navigation">
                    <div className="nav-section-label">Operations</div>
                    <ul className="nav-list">
                        {NAVIGATION_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeView === item.id;

                            return (
                                <li key={item.id} className="nav-item">
                                    <button
                                        type="button"
                                        className={`nav-button ${isActive ? 'active' : ''}`}
                                        onClick={() => {
                                            onSelectView(item.id);
                                            onCloseMobile();
                                        }}
                                        aria-current={isActive ? 'page' : undefined}
                                    >
                                        <div className="nav-icon-wrapper">
                                            <Icon size={ICON_SIZE_NAV_PX} />
                                        </div>
                                        <div className="nav-label-wrapper">
                                            <span className="nav-label">{item.label}</span>
                                            <span className="nav-subtitle">{item.subtitle}</span>
                                        </div>

                                        {/* Contextual Badges */}
                                        {item.id === 'sync' && isSyncRunning && (
                                            <span className="nav-badge sync-active">
                                                <Loader2 size={ICON_SIZE_SMALL_PX} className="spinning" />
                                            </span>
                                        )}
                                        {item.id === 'catalog' && groupCount > ZERO_VALUE && (
                                            <span className="nav-badge count">{groupCount}</span>
                                        )}
                                        {item.id === 'history' && errorCount > ZERO_VALUE && (
                                            <span className="nav-badge error">{errorCount}</span>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* Bottom Footer Section */}
                <div className="sidebar-footer">
                    {/* UTC Clock Banner */}
                    <div className="sidebar-clock-box" title="Universal Coordinated Time">
                        <span className="clock-label">STATION UTC</span>
                        <span className="clock-value">{utcClockString}</span>
                    </div>

                    {/* Operator Profile Badge */}
                    <div className="operator-badge">
                        <div className="operator-icon">
                            <Shield size={ICON_SIZE_STATUS_PX} />
                        </div>
                        <div className="operator-info">
                            <span className="operator-label">Operator</span>
                            <span className="operator-name">{username || 'Admin'}</span>
                        </div>
                    </div>

                    {/* Sign Out Button */}
                    <button
                        type="button"
                        className="sidebar-signout-btn"
                        onClick={onLoggedOut}
                        title="Sign out of current terminal session"
                    >
                        <LogOut size={ICON_SIZE_BUTTON_PX} />
                        <span>Sign Out</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
