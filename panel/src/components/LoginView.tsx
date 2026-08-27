import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Lock, Satellite, User } from 'lucide-react';
import { login } from '../services/adminApi';

const ICON_SIZE_HEADER_PX = 24;
const ICON_SIZE_INPUT_PX = 18;
const ICON_SIZE_SPINNER_PX = 16;
const ICON_SIZE_ALERT_PX = 16;

interface LoginViewProps {
    onLoggedIn: (username: string) => void;
}

export default function LoginView({ onLoggedIn }: LoginViewProps) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            const result = await login(username, password);
            onLoggedIn(result.username);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Authentication failed');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="login-wrap">
            <div className="login-card">
                <div className="login-brand-header">
                    <div className="login-icon-box">
                        <Satellite size={ICON_SIZE_HEADER_PX} />
                    </div>
                    <h1 className="login-title">ToolenMap Operations</h1>
                    <p className="login-subtitle">
                        Administrative terminal for catalog telemetry and Celestrak ingestion.
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label" htmlFor="admin-username">
                            Operator ID
                        </label>
                        <div className="input-with-icon">
                            <User size={ICON_SIZE_INPUT_PX} />
                            <input
                                id="admin-username"
                                type="text"
                                autoComplete="username"
                                placeholder="Enter admin username"
                                value={username}
                                onChange={(event) => setUsername(event.target.value)}
                                required
                                disabled={submitting}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label" htmlFor="admin-password">
                            Access Key
                        </label>
                        <div className="input-with-icon">
                            <Lock size={ICON_SIZE_INPUT_PX} />
                            <input
                                id="admin-password"
                                type="password"
                                autoComplete="current-password"
                                placeholder="Enter password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                required
                                disabled={submitting}
                            />
                        </div>
                    </div>

                    {error != null && (
                        <div className="error-banner" style={{ marginBottom: '16px' }}>
                            <AlertCircle size={ICON_SIZE_ALERT_PX} />
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="primary submit-btn"
                        disabled={submitting || username.trim() === '' || password === ''}
                    >
                        {submitting ? (
                            <>
                                <Loader2 size={ICON_SIZE_SPINNER_PX} className="spinning" />
                                <span>Authenticating Session...</span>
                            </>
                        ) : (
                            <span>Initialize Terminal</span>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
