const CELESTRAK_BASE_URL = 'https://celestrak.org/NORAD/elements/gp.php';
const DEFAULT_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_DELAY_BETWEEN_REQUESTS_MS = 1000;
const MAX_ERROR_SNIPPET_LENGTH = 300;
const HTTP_METHOD_GET = 'GET';
const FORMAT_TLE = 'tle';
const USER_AGENT = 'ToolenMap-Backend-Sync/1.0';
const MS_PER_SECOND = 1000;

function sleep(ms = DEFAULT_DELAY_BETWEEN_REQUESTS_MS) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCelestrakGroupUrl(groupName, format = FORMAT_TLE) {
    const searchParams = new URLSearchParams({
        GROUP: groupName,
        FORMAT: format,
    });
    return `${CELESTRAK_BASE_URL}?${searchParams.toString()}`;
}

function getCelestrakQueryParams(groupName, format = FORMAT_TLE) {
    return {
        GROUP: groupName,
        FORMAT: format,
    };
}

class CelestrakRequestError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'CelestrakRequestError';
        this.group = details.group || null;
        this.url = details.url || null;
        this.method = details.method || HTTP_METHOD_GET;
        this.params = details.params || null;
        this.status = details.status || null;
        this.statusText = details.statusText || null;
        this.responseSnippet = details.responseSnippet || null;
    }
}

function formatCelestrakHttpErrorMessage(groupName, requestUrl, method, params, status, statusText, responseBody) {
    const paramEntries = Object.entries(params)
        .map(([key, val]) => `${key}=${val}`)
        .join(', ');

    const lines = [
        `Celestrak HTTP ${status} (${statusText}) for group "${groupName}"`,
        `Request: ${method} ${requestUrl}`,
        `Parameters: ${paramEntries}`,
    ];

    if (responseBody && responseBody.trim() !== '') {
        const snippet = responseBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH);
        lines.push(`Response: ${snippet}`);
    }

    return lines.join('\n');
}

function formatCelestrakTimeoutErrorMessage(groupName, requestUrl, method, params, timeoutMs) {
    const paramEntries = Object.entries(params)
        .map(([key, val]) => `${key}=${val}`)
        .join(', ');

    return [
        `Celestrak request timed out after ${timeoutMs / MS_PER_SECOND}s for group "${groupName}"`,
        `Request: ${method} ${requestUrl}`,
        `Parameters: ${paramEntries}`,
    ].join('\n');
}

function formatCelestrakNetworkErrorMessage(groupName, requestUrl, method, params, code, rawMessage) {
    const paramEntries = Object.entries(params)
        .map(([key, val]) => `${key}=${val}`)
        .join(', ');

    return [
        `Celestrak network error (${code || 'UNKNOWN'}) for group "${groupName}": ${rawMessage}`,
        `Request: ${method} ${requestUrl}`,
        `Parameters: ${paramEntries}`,
    ].join('\n');
}

async function fetchGroupTle(groupName, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
    const params = getCelestrakQueryParams(groupName, FORMAT_TLE);
    const url = getCelestrakGroupUrl(groupName, FORMAT_TLE);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            method: HTTP_METHOD_GET,
            signal: controller.signal,
            headers: {
                'User-Agent': USER_AGENT,
            },
        });

        if (!response.ok) {
            const statusText = response.statusText || 'Fetch failed';
            const rawBody = await response.text().catch(() => '');
            const message = formatCelestrakHttpErrorMessage(
                groupName,
                url,
                HTTP_METHOD_GET,
                params,
                response.status,
                statusText,
                rawBody
            );

            throw new CelestrakRequestError(message, {
                group: groupName,
                url,
                method: HTTP_METHOD_GET,
                params,
                status: response.status,
                statusText,
                responseSnippet: rawBody ? rawBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH) : null,
            });
        }

        const text = await response.text();
        return text;
    } catch (error) {
        if (error instanceof CelestrakRequestError) {
            throw error;
        }

        if (error.name === 'AbortError' || error.name === 'TimeoutError') {
            const message = formatCelestrakTimeoutErrorMessage(
                groupName,
                url,
                HTTP_METHOD_GET,
                params,
                timeoutMs
            );
            throw new CelestrakRequestError(message, {
                group: groupName,
                url,
                method: HTTP_METHOD_GET,
                params,
                status: null,
                statusText: 'Timeout',
            });
        }

        if (error.code) {
            const message = formatCelestrakNetworkErrorMessage(
                groupName,
                url,
                HTTP_METHOD_GET,
                params,
                error.code,
                error.message
            );
            throw new CelestrakRequestError(message, {
                group: groupName,
                url,
                method: HTTP_METHOD_GET,
                params,
                status: null,
                statusText: error.code,
            });
        }

        throw error;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    CELESTRAK_BASE_URL,
    DEFAULT_REQUEST_TIMEOUT_MS,
    DEFAULT_DELAY_BETWEEN_REQUESTS_MS,
    MAX_ERROR_SNIPPET_LENGTH,
    HTTP_METHOD_GET,
    FORMAT_TLE,
    USER_AGENT,
    CelestrakRequestError,
    getCelestrakGroupUrl,
    getCelestrakQueryParams,
    sleep,
    fetchGroupTle,
};
