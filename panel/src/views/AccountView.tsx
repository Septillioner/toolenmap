import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Lock, Shield } from 'lucide-react';
import {
    ICON_SIZE_BUTTON_PX,
    ICON_SIZE_CARD_PX,
    ICON_SIZE_NAV_PX,
} from '../constants/telemetry';
import {
    PASSWORD_CHANGE_RATE_LIMIT_PER_MINUTE,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    PASSWORD_POLICY_RULES,
} from '../constants/passwordPolicy';
import { changePassword, isUnauthorized } from '../services/adminApi';

interface AccountViewProps {
    username: string;
    onPasswordChanged: (message: string) => void;
}

function localPolicyError(currentPassword: string, newPassword: string, confirmation: string): string | null {
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
        return `New password must be at least ${PASSWORD_MIN_LENGTH} characters long`;
    }
    if (newPassword.length > PASSWORD_MAX_LENGTH) {
        return `New password must be at most ${PASSWORD_MAX_LENGTH} characters long`;
    }
    if (newPassword === currentPassword) {
        return 'New password must be different from the current password';
    }
    if (newPassword !== confirmation) {
        return 'New password and confirmation do not match';
    }
    return null;
}

export default function AccountView({ username, onPasswordChanged }: AccountViewProps) {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const hasAllFields = currentPassword !== '' && newPassword !== '' && confirmation !== '';
    const inlineError = hasAllFields ? localPolicyError(currentPassword, newPassword, confirmation) : null;

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting || !hasAllFields || inlineError != null) {
            return;
        }
        setError(null);
        setSubmitting(true);
        try {
            const result = await changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmation('');
            onPasswordChanged(result.message);
        } catch (caught) {
            if (isUnauthorized(caught)) {
                // A 401 here means the current password was rejected, not a dead
                // session: the session middleware ran before the handler.
                setError(caught instanceof Error ? caught.message : 'Current password is incorrect');
                return;
            }
            setError(caught instanceof Error ? caught.message : 'Password change failed');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="view-container">
            <div className="view-header-row">
                <div>
                    <h1 className="view-title">Account Security</h1>
                    <p className="view-subtitle">
                        Rotate the operator credential stored in the PostgreSQL users table. The
                        ADMIN_PASSWORD environment variable only seeds the first operator and does not
                        track changes made here.
                    </p>
                </div>
            </div>

            <div className="health-grid">
                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <KeyRound size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Change Operator Password
                        </span>
                        <span className="badge neutral">{username || 'Admin'}</span>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label className="form-label" htmlFor="current-password">
                                Current Password
                            </label>
                            <div className="input-with-icon">
                                <Lock size={ICON_SIZE_NAV_PX} />
                                <input
                                    id="current-password"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder="Current password"
                                    value={currentPassword}
                                    onChange={(event) => setCurrentPassword(event.target.value)}
                                    required
                                    disabled={submitting}
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label" htmlFor="new-password">
                                New Password
                            </label>
                            <div className="input-with-icon">
                                <Lock size={ICON_SIZE_NAV_PX} />
                                <input
                                    id="new-password"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="New password"
                                    value={newPassword}
                                    onChange={(event) => setNewPassword(event.target.value)}
                                    minLength={PASSWORD_MIN_LENGTH}
                                    maxLength={PASSWORD_MAX_LENGTH}
                                    required
                                    disabled={submitting}
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label" htmlFor="confirm-password">
                                Confirm New Password
                            </label>
                            <div className="input-with-icon">
                                <Lock size={ICON_SIZE_NAV_PX} />
                                <input
                                    id="confirm-password"
                                    type="password"
                                    autoComplete="new-password"
                                    placeholder="Repeat new password"
                                    value={confirmation}
                                    onChange={(event) => setConfirmation(event.target.value)}
                                    minLength={PASSWORD_MIN_LENGTH}
                                    maxLength={PASSWORD_MAX_LENGTH}
                                    required
                                    disabled={submitting}
                                />
                            </div>
                        </div>

                        {inlineError != null && (
                            <div className="error-banner" style={{ marginBottom: '16px' }}>
                                <AlertCircle size={ICON_SIZE_CARD_PX} />
                                <span>{inlineError}</span>
                            </div>
                        )}

                        {error != null && (
                            <div className="error-banner" style={{ marginBottom: '16px' }}>
                                <AlertCircle size={ICON_SIZE_CARD_PX} />
                                <span>{error}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn primary submit-btn"
                            disabled={submitting || !hasAllFields || inlineError != null}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={ICON_SIZE_BUTTON_PX} className="spinning" />
                                    <span>Updating credential...</span>
                                </>
                            ) : (
                                <span>Update Password</span>
                            )}
                        </button>
                    </form>
                </section>

                <section className="card">
                    <div className="card-header">
                        <span className="card-title">
                            <Shield size={ICON_SIZE_CARD_PX} className="card-title-icon" />
                            Policy & Session Impact
                        </span>
                        <span className="badge ok">
                            <CheckCircle2 size={ICON_SIZE_CARD_PX} />
                            <span>Scrypt KDF</span>
                        </span>
                    </div>

                    <ul className="policy-rule-list">
                        {PASSWORD_POLICY_RULES.map((rule) => (
                            <li key={rule}>{rule}</li>
                        ))}
                    </ul>

                    <div className="health-details-list">
                        <div className="health-detail-item">
                            <span className="health-detail-label">Authorisation</span>
                            <span className="health-detail-value">
                                Active session plus the current password
                            </span>
                        </div>
                        <div className="health-detail-item">
                            <span className="health-detail-label">Rate Limit</span>
                            <span className="health-detail-value">
                                {PASSWORD_CHANGE_RATE_LIMIT_PER_MINUTE} requests/min on password change
                            </span>
                        </div>
                        <div className="health-detail-item" style={{ borderBottom: 'none' }}>
                            <span className="health-detail-label">Existing Sessions</span>
                            <span className="health-detail-value">
                                All operator cookies are invalidated; you will be signed out and must
                                sign in again with the new password.
                            </span>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
