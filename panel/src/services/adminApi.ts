const DEFAULT_API_BASE_URL = '/api';
const HTTP_UNAUTHORIZED = 401;
const HTTP_CONFLICT = 409;

function apiBaseUrl(): string {
    const configured = import.meta.env.VITE_API_BASE_URL;
    return configured && configured.trim() !== '' ? configured.replace(/\/$/, '') : DEFAULT_API_BASE_URL;
}

export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body != null && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${apiBaseUrl()}${path}`, {
        ...init,
        credentials: 'include',
        headers,
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text !== '') {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = { error: text };
        }
    }

    if (!response.ok) {
        const message = typeof parsed === 'object' && parsed != null && 'error' in parsed
            ? String((parsed as { error: unknown }).error)
            : `Request failed (${response.status})`;
        throw new ApiError(message, response.status);
    }

    return parsed as T;
}

export interface AdminMeResponse {
    ok: boolean;
    username: string;
}

export interface PasswordChangeResponse {
    ok: boolean;
    sessionInvalidated: boolean;
    message: string;
}

export interface HealthPayload {
    ok: boolean;
    database: 'ok' | 'down';
    satelliteCount: number;
    tle: {
        maxEpoch: string | null;
        groupsLastUpdated: string | null;
        ageHours: number | null;
    };
}

export interface SatelliteGroupInfo {
    name: string;
    satellite_count: number;
}

export interface FailedGroupInfo {
    group: string;
    error: string;
    url?: string;
    method?: string;
    status?: number | null;
    stack?: string;
    timestamp?: string;
}

export interface SyncProgress {
    startedAt: string;
    totalGroups: number;
    processedGroups: number;
    currentGroup: string | null;
    successCount: number;
    errorCount: number;
    totalSatellites: number;
    failedGroups?: FailedGroupInfo[];
}

export interface SyncSummary {
    startedAt: string;
    finishedAt: string;
    durationMs: number;
    totalGroups: number;
    successCount: number;
    errorCount: number;
    totalSatellites: number;
    failedGroups: FailedGroupInfo[];
}

export interface SyncHistoryRow {
    id: number;
    group_name: string;
    satellites_count: number | null;
    status: string | null;
    error_message: string | null;
    synced_at: string;
}

export interface TransmitterSyncProgress {
    startedAt: string;
    fetchedRecords: number;
    upsertedRecords: number;
    skippedRecords: number;
    deletedRecords: number;
}

export interface TransmitterSyncSummary {
    startedAt: string;
    finishedAt: string;
    durationMs: number;
    fetchedRecords: number;
    upsertedRecords: number;
    skippedRecords: number;
    deletedRecords: number;
    url: string;
}

export interface TransmitterSyncError {
    message: string;
    url: string | null;
    status: number | null;
    timestamp: string;
}

export interface TransmitterSyncState {
    running: boolean;
    progress: TransmitterSyncProgress | null;
    lastSummary: TransmitterSyncSummary | null;
    lastError: TransmitterSyncError | null;
    count: number;
    lastSyncedAt: string | null;
    lastSourceUpdatedAt: string | null;
}

export interface StarSyncProgress {
    startedAt: string;
    parsedRecords: number;
    upsertedRecords: number;
    skippedRecords: number;
    deletedRecords: number;
}

export interface StarSyncSummary {
    startedAt: string;
    finishedAt: string;
    durationMs: number;
    catalogVersion: string;
    checksum: string;
    archiveBytes: number;
    upsertedRecords: number;
    skippedRecords: number;
    deletedRecords: number;
    dataLicense: string;
    attribution: string;
    url: string;
}

export interface StarSyncError {
    message: string;
    url: string | null;
    status: number | null;
    timestamp: string;
}

/**
 * HYG is a pinned release, so unlike the satellite feeds it also reports which
 * version and checksum is currently in the table.
 */
export interface StarSyncState {
    running: boolean;
    progress: StarSyncProgress | null;
    lastSummary: StarSyncSummary | null;
    lastError: StarSyncError | null;
    count: number;
    lastSyncedAt: string | null;
    catalogVersion: string | null;
    sourceChecksum: string | null;
    dataLicense: string | null;
    completedAt: string | null;
}

export interface SyncStatusResponse {
    running: boolean;
    currentProgress: SyncProgress | null;
    lastSummary: SyncSummary | null;
    recentHistory: SyncHistoryRow[];
    availableGroups: string[];
    transmitters?: TransmitterSyncState;
    stars?: StarSyncState;
}

export interface TriggerSyncPayload {
    group?: string;
    groups?: string[];
    background?: boolean;
}

export function isUnauthorized(error: unknown): boolean {
    return error instanceof ApiError && error.status === HTTP_UNAUTHORIZED;
}

export function isConflict(error: unknown): boolean {
    return error instanceof ApiError && error.status === HTTP_CONFLICT;
}

export function fetchMe(): Promise<AdminMeResponse> {
    return request('/admin/me');
}

export function login(username: string, password: string): Promise<AdminMeResponse> {
    return request('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
    });
}

export function logout(): Promise<{ ok: boolean }> {
    return request('/admin/logout', { method: 'POST' });
}

export function changePassword(
    currentPassword: string,
    newPassword: string,
): Promise<PasswordChangeResponse> {
    return request('/admin/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
    });
}

export function fetchStatus(): Promise<HealthPayload> {
    return request('/admin/status');
}

export function fetchGroups(): Promise<{ groups: SatelliteGroupInfo[] }> {
    return request('/satellite/groups');
}

export function fetchSyncStatus(): Promise<SyncStatusResponse> {
    return request('/admin/sync/status');
}

export function triggerSync(body: TriggerSyncPayload = {}): Promise<{ ok: boolean }> {
    return request('/admin/sync', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function triggerTransmitterSync(): Promise<{ ok: boolean }> {
    return request('/admin/sync/transmitters', { method: 'POST' });
}

export function triggerStarSync(): Promise<{ ok: boolean }> {
    return request('/admin/sync/stars', { method: 'POST' });
}
