const CELESTRAK_BASE_URL = 'https://celestrak.org/NORAD/elements/gp.php';
const DEFAULT_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_DELAY_BETWEEN_REQUESTS_MS = 1000;

function sleep(ms = DEFAULT_DELAY_BETWEEN_REQUESTS_MS) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchGroupTle(groupName, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
    const url = `${CELESTRAK_BASE_URL}?GROUP=${encodeURIComponent(groupName)}&FORMAT=tle`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'ToolenMap-Backend-Sync/1.0',
            },
        });

        if (!response.ok) {
            const statusText = response.statusText || 'Fetch failed';
            throw new Error(`Celestrak HTTP ${response.status} (${statusText}) for group "${groupName}"`);
        }

        const text = await response.text();
        return text;
    } catch (error) {
        if (error.name === 'AbortError' || error.name === 'TimeoutError') {
            throw new Error(`Celestrak request timed out after ${timeoutMs / 1000}s for group "${groupName}"`);
        }
        if (error.code) {
            throw new Error(`Celestrak network error (${error.code}) for group "${groupName}": ${error.message}`);
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    CELESTRAK_BASE_URL,
    DEFAULT_DELAY_BETWEEN_REQUESTS_MS,
    sleep,
    fetchGroupTle,
};
