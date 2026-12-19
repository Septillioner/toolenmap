import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const PREVIEW_ORIGIN = process.env.MEASURE_ORIGIN ?? 'http://127.0.0.1:4173';
const SETTLE_MS = Number(process.env.MEASURE_SETTLE_MS ?? 8000);
const SAMPLE_MS = Number(process.env.MEASURE_SAMPLE_MS ?? 15000);
const CDP_TIMEOUT_MS = 20000;
const VIEWPORT = { width: 1440, height: 900 };
const DEBUG_PORT = Number(process.env.MEASURE_DEBUG_PORT ?? 9222);

// Production builds ignore ?devtools=1 unless built with VITE_ENABLE_DEVTOOLS=true.
// Example: VITE_ENABLE_DEVTOOLS=true npm run build && npm run preview
// Then point MEASURE_ORIGIN at that preview server.

const SCENARIOS = [
    { id: 'A-iss-black-far', query: 'devtools=1&lat=20&lng=40&z=3.5' },
    { id: 'B-starlink-black-far', query: 'devtools=1&groups=starlink&lat=20&lng=40&z=3.5' },
    { id: 'C-starlink-radar-obs', query: 'devtools=1&groups=starlink&tool=radar&obs=41,29&lat=20&lng=40&z=3.5' },
    { id: 'D-starlink-altitude', query: 'devtools=1&groups=starlink&color=altitude&lat=20&lng=40&z=3.5' },
    { id: 'E-starlink-8k-far', query: 'devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=3.5' },
    { id: 'F-starlink-8k-near', query: 'devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=1.05' },
    { id: 'F-dpr1', query: 'devtools=1&groups=starlink&layer=8k&dpr=1&lat=20&lng=40&z=1.05' },
];

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

const round = (value, digits = 2) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return null;
    }
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
};

const chromePath = async () => {
    const { access } = await import('node:fs/promises');
    for (const candidate of CHROME_CANDIDATES) {
        try {
            await access(candidate);
            return candidate;
        } catch {
            continue;
        }
    }
    throw new Error('Chrome/Edge not found. Set CHROME_PATH.');
};

const jsonGet = async (url) => {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`GET ${url} failed: ${response.status}`);
    }
    return response.json();
};

const waitForPageTarget = async (port, timeoutMs = 20000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
        try {
            const targets = await jsonGet(`http://127.0.0.1:${port}/json/list`);
            const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
            if (page) {
                return page;
            }
        } catch {
            // Chrome CDP is not up yet.
        }
        await delay(250);
    }
    throw new Error('Timed out waiting for Chrome DevTools target');
};

const createCdpSession = (ws) => {
    let nextId = 1;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
        const message = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
        if (message.id == null) {
            return;
        }
        const waiter = pending.get(message.id);
        if (!waiter) {
            return;
        }
        pending.delete(message.id);
        if (message.error) {
            waiter.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
            return;
        }
        waiter.resolve(message.result);
    });

    const call = (method, params = {}, timeoutMs = CDP_TIMEOUT_MS) => {
        const id = nextId;
        nextId += 1;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error(`CDP timeout: ${method}`));
            }, timeoutMs);
            pending.set(id, {
                resolve: (result) => {
                    clearTimeout(timer);
                    resolve(result);
                },
                reject: (error) => {
                    clearTimeout(timer);
                    reject(error);
                },
            });
            ws.send(JSON.stringify({ id, method, params }));
        });
    };

    return { call };
};

const readSnapshotExpr = `(() => {
    const snapshot = window.__TOOLENMAP_PERF__;
    if (!snapshot) {
        return null;
    }
    const avg = snapshot.avgMs;
    const world = snapshot.worldPositions && snapshot.worldPositions.avgMs;
    return {
        fps: snapshot.fps,
        satelliteCount: snapshot.satelliteCount,
        totalAvg: avg ? avg[11] : null,
        satellitesAvg: avg ? avg[0] : null,
        radarAvg: avg ? avg[4] : null,
        fovNamesAvg: avg ? avg[8] : null,
        getObjectByNameAvg: world ? world[0] : null,
        updateMatrixWorldAvg: world ? world[1] : null,
        localToWorldAvg: world ? world[2] : null,
        frameIntervalAvgMs: snapshot.frameIntervalAvgMs,
        idleAvgMs: snapshot.idleAvgMs,
        gpuAvgMs: snapshot.gpuAvgMs,
        textures: snapshot.memory ? snapshot.memory.textures : null,
    };
})()`;

const formatRow = (id, snapshot) => ({
    id,
    fps: round(snapshot?.fps, 1),
    n: snapshot?.satelliteCount ?? null,
    cpuTotal: round(snapshot?.totalAvg, 2),
    radarAvg: round(snapshot?.radarAvg, 2),
    fovNames: round(snapshot?.fovNamesAvg, 2),
    getObjectByName: round(snapshot?.getObjectByNameAvg, 2),
    updateMatrixWorld: round(snapshot?.updateMatrixWorldAvg, 2),
    localToWorld: round(snapshot?.localToWorldAvg, 2),
    updateSatellites: round(snapshot?.satellitesAvg, 2),
    interval: round(snapshot?.frameIntervalAvgMs, 2),
    idle: round(snapshot?.idleAvgMs, 2),
    gpu: round(snapshot?.gpuAvgMs, 2),
    textures: snapshot?.textures ?? null,
});

const main = async () => {
    const browser = await chromePath();
    const userDataDir = await mkdtemp(path.join(tmpdir(), 'toolenmap-perf-'));
    const chrome = spawn(browser, [
        `--remote-debugging-port=${DEBUG_PORT}`,
        `--user-data-dir=${userDataDir}`,
        '--headless=new',
        '--use-angle=swiftshader',
        `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
    ], { stdio: 'ignore' });

    const rows = [];
    try {
        const target = await waitForPageTarget(DEBUG_PORT);
        const ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
            ws.addEventListener('open', resolve);
            ws.addEventListener('error', reject);
        });
        const cdp = createCdpSession(ws);
        await cdp.call('Runtime.enable');
        await cdp.call('Page.enable');

        for (const scenario of SCENARIOS) {
            const url = `${PREVIEW_ORIGIN}/?${scenario.query}`;
            console.error(`Measuring ${scenario.id}: ${url}`);
            await cdp.call('Page.navigate', { url });
            await delay(SETTLE_MS + SAMPLE_MS);
            const evaluated = await cdp.call('Runtime.evaluate', {
                expression: readSnapshotExpr,
                returnByValue: true,
            });
            const snapshot = evaluated?.result?.value ?? null;
            const row = formatRow(scenario.id, snapshot);
            rows.push(row);
            console.error(JSON.stringify(row));
        }
        ws.close();
        console.log(JSON.stringify(rows, null, 2));
    } finally {
        chrome.kill();
        try {
            await rm(userDataDir, { recursive: true, force: true });
        } catch {
            // Chrome may keep Crashpad metrics locked on Windows.
        }
    }
};

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
