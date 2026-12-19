const { readHealthPayload } = require('./healthController');
const {
    isAdminAuthConfigured,
    attachSessionCookie,
    clearSessionCookie,
} = require('../adminSession');
const { authenticateUser, updateUserPasswordHash } = require('../users');
const { hashPassword } = require('../passwordHash');
const { validateNewPassword } = require('../passwordPolicy');
const {
    isSyncRunning,
    getCurrentSyncProgress,
    getLastSyncSummary,
    syncGroup,
    syncAllGroups,
} = require('../ingestion/syncService');
const {
    isTransmitterSyncRunning,
    getCurrentTransmitterProgress,
    getLastTransmitterSummary,
    getLastTransmitterError,
    readTransmitterStats,
    syncTransmitters,
} = require('../ingestion/transmitterSyncService');
const {
    isStarSyncRunning,
    getCurrentStarProgress,
    getLastStarSummary,
    getLastStarError,
    readStarCatalogStats,
    syncStars,
} = require('../ingestion/starSyncService');
const { knex } = require('../db');
const { ALL_GROUPS } = require('../ingestion/groups');
const { getCelestrakGroupUrl } = require('../ingestion/celestrakClient');

const HTTP_OK = 200;
const HTTP_ACCEPTED = 202;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_CONFLICT = 409;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const HTTP_SERVICE_UNAVAILABLE = 503;

const ERROR_NOT_CONFIGURED = 'SESSION_SECRET is not set';
const ERROR_INVALID_BODY = 'Username and password are required';
const ERROR_INVALID_CREDENTIALS = 'Invalid credentials';
const ERROR_INVALID_PASSWORD_BODY = 'Current password and new password are required';
const ERROR_CURRENT_PASSWORD_REJECTED = 'Current password is incorrect';
const ERROR_PASSWORD_UPDATE_FAILED = 'Password change failed';
const PASSWORD_CHANGED_MESSAGE = 'Password updated. Sign in again with the new password.';
const ERROR_SYNC_ALREADY_RUNNING = 'Sync is already running';
const ERROR_TRANSMITTER_SYNC_ALREADY_RUNNING = 'Transmitter sync is already running';
const ERROR_STAR_SYNC_ALREADY_RUNNING = 'Star catalog sync is already running';
const RECENT_HISTORY_LIMIT = 50;

function readStringField(body, key) {
    if (body == null || typeof body[key] !== 'string') {
        return null;
    }
    return body[key];
}

exports.login = async (req, res) => {
    if (!isAdminAuthConfigured()) {
        res.status(HTTP_SERVICE_UNAVAILABLE).json({ error: ERROR_NOT_CONFIGURED });
        return;
    }

    const username = readStringField(req.body, 'username');
    const password = readStringField(req.body, 'password');
    if (username == null || password == null || username.trim() === '' || password === '') {
        res.status(HTTP_BAD_REQUEST).json({ error: ERROR_INVALID_BODY });
        return;
    }

    const normalizedUsername = username.trim();
    try {
        const user = await authenticateUser(normalizedUsername, password);
        if (user == null) {
            res.status(HTTP_UNAUTHORIZED).json({ error: ERROR_INVALID_CREDENTIALS });
            return;
        }

        attachSessionCookie(res, user.username, user.passwordHash);
        res.status(HTTP_OK).json({ ok: true, username: user.username });
    } catch (error) {
        res.status(HTTP_INTERNAL_SERVER_ERROR).json({
            error: `Login failed: ${error.message}`,
        });
    }
};

exports.logout = (req, res) => {
    clearSessionCookie(res);
    res.status(HTTP_OK).json({ ok: true });
};

exports.me = (req, res) => {
    res.status(HTTP_OK).json({ ok: true, username: req.adminUsername });
};

exports.changePassword = async (req, res) => {
    const currentPassword = readStringField(req.body, 'currentPassword');
    const newPassword = readStringField(req.body, 'newPassword');
    if (currentPassword == null || newPassword == null || currentPassword === '' || newPassword === '') {
        res.status(HTTP_BAD_REQUEST).json({ error: ERROR_INVALID_PASSWORD_BODY });
        return;
    }

    try {
        // A valid session is not sufficient authorisation for a credential change:
        // a stolen cookie must not be enough to lock the operator out of the panel.
        const user = await authenticateUser(req.adminUsername, currentPassword);
        if (user == null) {
            res.status(HTTP_UNAUTHORIZED).json({ error: ERROR_CURRENT_PASSWORD_REJECTED });
            return;
        }

        const policyError = validateNewPassword(newPassword, currentPassword);
        if (policyError != null) {
            res.status(HTTP_BAD_REQUEST).json({ error: policyError });
            return;
        }

        const updated = await updateUserPasswordHash(user.username, hashPassword(newPassword));
        if (!updated) {
            res.status(HTTP_INTERNAL_SERVER_ERROR).json({ error: ERROR_PASSWORD_UPDATE_FAILED });
            return;
        }

        // Sessions are bound to the stored hash, so every existing cookie is now
        // invalid; drop this one too instead of leaving a dead session in the browser.
        clearSessionCookie(res);
        res.status(HTTP_OK).json({
            ok: true,
            sessionInvalidated: true,
            message: PASSWORD_CHANGED_MESSAGE,
        });
    } catch {
        res.status(HTTP_INTERNAL_SERVER_ERROR).json({ error: ERROR_PASSWORD_UPDATE_FAILED });
    }
};

exports.getStatus = async (req, res) => {
    const { statusCode, body } = await readHealthPayload();
    res.status(statusCode).json(body);
};

exports.triggerSync = async (req, res) => {
    if (isSyncRunning()) {
        res.status(HTTP_CONFLICT).json({
            error: ERROR_SYNC_ALREADY_RUNNING,
            progress: getCurrentSyncProgress(),
        });
        return;
    }

    const singleGroup = typeof req.body?.group === 'string' ? req.body.group.trim() : null;
    const explicitGroups = Array.isArray(req.body?.groups) ? req.body.groups : null;
    const runInBackground = req.body?.background !== false;

    if (singleGroup && !runInBackground) {
        try {
            const result = await syncGroup(singleGroup);
            res.status(HTTP_OK).json({ ok: true, result });
        } catch (error) {
            res.status(HTTP_INTERNAL_SERVER_ERROR).json({
                error: `Failed to sync group ${singleGroup}: ${error.message}`,
                group: singleGroup,
                url: error.url || getCelestrakGroupUrl(singleGroup),
                status: error.status || null,
            });
        }
        return;
    }

    const syncOptions = {};
    if (singleGroup) {
        syncOptions.groups = [singleGroup];
    } else if (explicitGroups) {
        syncOptions.groups = explicitGroups;
    }

    syncAllGroups(syncOptions).catch((error) => {
        console.error('Background sync failed:', error.message);
    });

    res.status(HTTP_ACCEPTED).json({
        ok: true,
        message: 'Sync started in background',
        progress: getCurrentSyncProgress(),
    });
};

exports.triggerTransmitterSync = async (req, res) => {
    if (isTransmitterSyncRunning()) {
        res.status(HTTP_CONFLICT).json({
            error: ERROR_TRANSMITTER_SYNC_ALREADY_RUNNING,
            progress: getCurrentTransmitterProgress(),
        });
        return;
    }

    syncTransmitters().catch((error) => {
        console.error('Background transmitter sync failed:', error.message);
    });

    res.status(HTTP_ACCEPTED).json({
        ok: true,
        message: 'Transmitter sync started in background',
        progress: getCurrentTransmitterProgress(),
    });
};

exports.triggerStarSync = async (req, res) => {
    if (isStarSyncRunning()) {
        res.status(HTTP_CONFLICT).json({
            error: ERROR_STAR_SYNC_ALREADY_RUNNING,
            progress: getCurrentStarProgress(),
        });
        return;
    }

    syncStars().catch((error) => {
        console.error('Background star catalog sync failed:', error.message);
    });

    res.status(HTTP_ACCEPTED).json({
        ok: true,
        message: 'Star catalog sync started in background',
        progress: getCurrentStarProgress(),
    });
};

exports.getSyncStatus = async (req, res) => {
    try {
        const historyRows = await knex('sync_history')
            .select('id', 'group_name', 'satellites_count', 'status', 'error_message', 'synced_at')
            .orderBy('synced_at', 'desc')
            .limit(RECENT_HISTORY_LIMIT);

        const [transmitterStats, starStats] = await Promise.all([
            readTransmitterStats(),
            readStarCatalogStats(),
        ]);

        res.status(HTTP_OK).json({
            running: isSyncRunning(),
            currentProgress: getCurrentSyncProgress(),
            lastSummary: getLastSyncSummary(),
            recentHistory: historyRows,
            availableGroups: ALL_GROUPS,
            transmitters: {
                running: isTransmitterSyncRunning(),
                progress: getCurrentTransmitterProgress(),
                lastSummary: getLastTransmitterSummary(),
                lastError: getLastTransmitterError(),
                ...transmitterStats,
            },
            stars: {
                running: isStarSyncRunning(),
                progress: getCurrentStarProgress(),
                lastSummary: getLastStarSummary(),
                lastError: getLastStarError(),
                ...starStats,
            },
        });
    } catch (error) {
        res.status(HTTP_INTERNAL_SERVER_ERROR).json({
            error: `Failed to read sync status: ${error.message}`,
        });
    }
};
