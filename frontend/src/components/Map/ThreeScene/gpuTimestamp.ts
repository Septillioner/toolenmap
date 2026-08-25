import { recordGpuTimestampMs } from './perfSnapshot';

const TIMESTAMP_QUERY_RENDER = 'render';
const GPU_TIMESTAMP_MIN_MS = 0;

interface TimestampRenderer {
    resolveTimestampsAsync?: (type: string) => Promise<number | undefined>;
    info?: {
        render?: {
            timestamp?: number;
        };
    };
}

let resolveInFlight = false;

const finitePositiveMs = (value: unknown): number | null => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= GPU_TIMESTAMP_MIN_MS) {
        return null;
    }
    return value;
};

export const requestGpuTimestampSample = (renderer: TimestampRenderer): void => {
    if (resolveInFlight) {
        return;
    }
    if (typeof renderer.resolveTimestampsAsync !== 'function') {
        recordGpuTimestampMs(null);
        return;
    }
    resolveInFlight = true;
    renderer
        .resolveTimestampsAsync(TIMESTAMP_QUERY_RENDER)
        .then((duration) => {
            const resolved = finitePositiveMs(duration);
            if (resolved != null) {
                recordGpuTimestampMs(resolved);
                return;
            }
            recordGpuTimestampMs(finitePositiveMs(renderer.info?.render?.timestamp));
        })
        .catch(() => {
            recordGpuTimestampMs(null);
        })
        .finally(() => {
            resolveInFlight = false;
        });
};
