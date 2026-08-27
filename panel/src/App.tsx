import { useCallback, useEffect, useState } from 'react';
import { Loader2, Satellite } from 'lucide-react';
import DashboardView from './components/DashboardView';
import LoginView from './components/LoginView';
import { fetchMe, isUnauthorized, logout } from './services/adminApi';

type SessionState = 'checking' | 'anonymous' | 'authenticated';

const CHECKING_ICON_SIZE_PX = 24;
const SPINNER_ICON_SIZE_PX = 18;

export default function App() {
    const [session, setSession] = useState<SessionState>('checking');
    const [username, setUsername] = useState('');

    const markAnonymous = useCallback(() => {
        setUsername('');
        setSession('anonymous');
    }, []);

    const markAuthenticated = useCallback((nextUsername: string) => {
        setUsername(nextUsername);
        setSession('authenticated');
    }, []);

    useEffect(() => {
        let cancelled = false;
        fetchMe()
            .then((result) => {
                if (!cancelled) {
                    markAuthenticated(result.username);
                }
            })
            .catch((error) => {
                if (!cancelled) {
                    if (!isUnauthorized(error)) {
                        console.error(error);
                    }
                    markAnonymous();
                }
            });
        return () => {
            cancelled = true;
        };
    }, [markAnonymous, markAuthenticated]);

    async function handleLogout() {
        try {
            await logout();
        } catch {
            // Cookie clear is best-effort; always return to login.
        }
        markAnonymous();
    }

    if (session === 'checking') {
        return (
            <div className="login-wrap">
                <div className="card" style={{ padding: '32px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <div className="brand-icon-box" style={{ width: '48px', height: '48px' }}>
                        <Satellite size={CHECKING_ICON_SIZE_PX} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                        <Loader2 size={SPINNER_ICON_SIZE_PX} className="spinning" style={{ color: 'var(--accent-cyan)' }} />
                        <span>Verifying operator session...</span>
                    </div>
                </div>
            </div>
        );
    }

    if (session === 'anonymous') {
        return <LoginView onLoggedIn={markAuthenticated} />;
    }

    return (
        <DashboardView
            username={username}
            onLoggedOut={() => void handleLogout()}
            onUnauthorized={markAnonymous}
        />
    );
}
