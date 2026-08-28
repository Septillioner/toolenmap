const SATNOGS_TRANSMITTERS_URL = 'https://db.satnogs.org/api/transmitters/';
const DEFAULT_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_DELAY_BETWEEN_REQUESTS_MS = 1000;
const MAX_ERROR_SNIPPET_LENGTH = 300;
const HTTP_METHOD_GET = 'GET';
const FORMAT_JSON = 'json';
const USER_AGENT = 'ToolenMap-Backend-Sync/1.0';
const MS_PER_SECOND = 1000;
// The API is Django Rest Framework: a page may come back as a bare array or as
// { results, next }, and older deployments only send the next link in a Link header.
const MAX_PAGES = 200;
const LINK_HEADER_NEXT_PATTERN = /<([^>]+)>\s*;\s*rel="next"/i;

function sleep(ms = DEFAULT_DELAY_BETWEEN_REQUESTS_MS) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function getTransmittersUrl() {
    const searchParams = new URLSearchParams({ format: FORMAT_JSON });
    return `${SATNOGS_TRANSMITTERS_URL}?${searchParams.toString()}`;
}

class SatnogsRequestError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'SatnogsRequestError';
        this.url = details.url || null;
        this.method = details.method || HTTP_METHOD_GET;
        this.status = details.status || null;
        this.statusText = details.statusText || null;
        this.responseSnippet = details.responseSnippet || null;
    }
}

function formatHttpErrorMessage(requestUrl, method, status, statusText, responseBody) {
    const lines = [
        `SatNOGS HTTP ${status} (${statusText})`,
        `Request: ${method} ${requestUrl}`,
    ];

    if (responseBody && responseBody.trim() !== '') {
        lines.push(`Response: ${responseBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH)}`);
    }

    return lines.join('\n');
}

function formatTimeoutErrorMessage(requestUrl, method, timeoutMs) {
    return [
        `SatNOGS request timed out after ${timeoutMs / MS_PER_SECOND}s`,
        `Request: ${method} ${requestUrl}`,
    ].join('\n');
}

function formatNetworkErrorMessage(requestUrl, method, code, rawMessage) {
    return [
        `SatNOGS network error (${code || 'UNKNOWN'}): ${rawMessage}`,
        `Request: ${method} ${requestUrl}`,
    ].join('\n');
}

function readNextPageUrl(response, payload) {
    if (payload != null && !Array.isArray(payload) && typeof payload.next === 'string' && payload.next !== '') {
        return payload.next;
    }

    const linkHeader = response.headers.get('link');
    if (typeof linkHeader === 'string') {
        const match = linkHeader.match(LINK_HEADER_NEXT_PATTERN);
        if (match) {
            return match[1];
        }
    }

    return null;
}

function readPageRecords(payload) {
    if (Array.isArray(payload)) {
        return payload;
    }
    if (payload != null && Array.isArray(payload.results)) {
        return payload.results;
    }
    return [];
}

async function fetchJsonPage(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            method: HTTP_METHOD_GET,
            signal: controller.signal,
            headers: {
                'User-Agent': USER_AGENT,
                Accept: 'application/json',
            },
        });

        if (!response.ok) {
            const statusText = response.statusText || 'Fetch failed';
            const rawBody = await response.text().catch(() => '');
            throw new SatnogsRequestError(
                formatHttpErrorMessage(url, HTTP_METHOD_GET, response.status, statusText, rawBody),
                {
                    url,
                    method: HTTP_METHOD_GET,
                    status: response.status,
                    statusText,
                    responseSnippet: rawBody ? rawBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH) : null,
                }
            );
        }

        const rawBody = await response.text();
        let payload;
        try {
            payload = JSON.parse(rawBody);
        } catch (parseError) {
            throw new SatnogsRequestError(
                [
                    `SatNOGS returned a non-JSON payload: ${parseError.message}`,
                    `Request: ${HTTP_METHOD_GET} ${url}`,
                    `Response: ${rawBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH)}`,
                ].join('\n'),
                {
                    url,
                    method: HTTP_METHOD_GET,
                    status: response.status,
                    statusText: response.statusText || null,
                    responseSnippet: rawBody.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH),
                }
            );
        }

        return {
            records: readPageRecords(payload),
            nextUrl: readNextPageUrl(response, payload),
        };
    } catch (error) {
        if (error instanceof SatnogsRequestError) {
            throw error;
        }

        if (error.name === 'AbortError' || error.name === 'TimeoutError') {
            throw new SatnogsRequestError(
                formatTimeoutErrorMessage(url, HTTP_METHOD_GET, timeoutMs),
                { url, method: HTTP_METHOD_GET, status: null, statusText: 'Timeout' }
            );
        }

        if (error.code) {
            throw new SatnogsRequestError(
                formatNetworkErrorMessage(url, HTTP_METHOD_GET, error.code, error.message),
                { url, method: HTTP_METHOD_GET, status: null, statusText: error.code }
            );
        }

        throw error;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Pulls the whole transmitter catalog in one pass. Per-NORAD requests are not an
 * option here: the map catalog holds ~20k objects and SatNOGS throttles per client.
 */
async function fetchAllTransmitters(options = {}) {
    const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : DEFAULT_REQUEST_TIMEOUT_MS;
    const delayMs = typeof options.delayMs === 'number' ? options.delayMs : DEFAULT_DELAY_BETWEEN_REQUESTS_MS;
    const onPage = typeof options.onPage === 'function' ? options.onPage : null;

    const records = [];
    let url = getTransmittersUrl();
    let pageCount = 0;

    while (url != null && pageCount < MAX_PAGES) {
        const page = await fetchJsonPage(url, timeoutMs);
        records.push(...page.records);
        pageCount += 1;

        if (onPage) {
            onPage({ pageCount, pageRecords: page.records.length, totalRecords: records.length });
        }

        url = page.nextUrl;
        if (url != null) {
            await sleep(delayMs);
        }
    }

    return records;
}

module.exports = {
    SATNOGS_TRANSMITTERS_URL,
    DEFAULT_REQUEST_TIMEOUT_MS,
    DEFAULT_DELAY_BETWEEN_REQUESTS_MS,
    MAX_ERROR_SNIPPET_LENGTH,
    HTTP_METHOD_GET,
    USER_AGENT,
    SatnogsRequestError,
    getTransmittersUrl,
    sleep,
    fetchAllTransmitters,
};
