export const PERF_SNAPSHOT_INTERVAL_MS = 1000;

export const FrameStage = {
    Satellites: 0,
    Earth: 1,
    Follow: 2,
    OrbitPivot: 3,
    Radar: 4,
    SelectionRing: 5,
    Controls: 6,
    OrbitLook: 7,
    FovNames: 8,
    Render: 9,
    Other: 10,
    Total: 11,
} as const;

export type FrameStageIndex = (typeof FrameStage)[keyof typeof FrameStage];

export const FovNameSubstage = {
    Occlusion: 0,
    WorldPositions: 1,
    ProjectAndCull: 2,
    LabelWrite: 3,
    Other: 4,
} as const;

export type FovNameSubstageIndex = (typeof FovNameSubstage)[keyof typeof FovNameSubstage];

export const WorldPositionSubstage = {
    GetObjectByName: 0,
    UpdateMatrixWorld: 1,
    LocalToWorld: 2,
    Other: 3,
} as const;

export type WorldPositionSubstageIndex =
    (typeof WorldPositionSubstage)[keyof typeof WorldPositionSubstage];

/**
 * Work that no longer runs on every frame. A stage that ran zero times in the
 * publish window is not a 0 ms stage, so these are reported as ms per run plus
 * runs per second instead of being averaged over frames.
 */
export const ThrottledWork = {
    FovNameScan: 0,
    RadarScan: 1,
    RadarListPublish: 2,
} as const;

export type ThrottledWorkIndex = (typeof ThrottledWork)[keyof typeof ThrottledWork];

const NAMED_STAGE_LAST = FrameStage.Render;
const STAGE_COUNT = FrameStage.Total + 1;
const FOV_NAME_NAMED_LAST = FovNameSubstage.LabelWrite;
const FOV_NAME_STAGE_COUNT = FovNameSubstage.Other + 1;
const WORLD_POSITION_NAMED_LAST = WorldPositionSubstage.LocalToWorld;
const WORLD_POSITION_STAGE_COUNT = WorldPositionSubstage.Other + 1;
const THROTTLED_WORK_COUNT = ThrottledWork.RadarListPublish + 1;
const PERCENT_SCALE = 100;
const MS_PER_SECOND = 1000;

export const FRAME_STAGE_LABELS: readonly string[] = [
    'updateSatellites',
    'earthUpdate',
    'updateFollow',
    'applyOrbitPivot',
    'updateRadar',
    'updateSelectionRing',
    'controls.update',
    'applyOrbitLook',
    'updateHoverNameLabel',
    'renderer.render',
    'other',
    'total',
];

export const FRAME_STAGE_DISPLAY_ORDER: readonly FrameStageIndex[] = [
    FrameStage.Total,
    FrameStage.Satellites,
    FrameStage.Earth,
    FrameStage.Follow,
    FrameStage.OrbitPivot,
    FrameStage.Radar,
    FrameStage.SelectionRing,
    FrameStage.Controls,
    FrameStage.OrbitLook,
    FrameStage.FovNames,
    FrameStage.Render,
    FrameStage.Other,
];

export const FOV_NAME_SUBSTAGE_LABELS: readonly string[] = [
    'occlusion',
    'worldPositions',
    'projectAndCull',
    'labelWrite',
    'other',
];

export const FOV_NAME_SUBSTAGE_DISPLAY_ORDER: readonly FovNameSubstageIndex[] = [
    FovNameSubstage.Occlusion,
    FovNameSubstage.WorldPositions,
    FovNameSubstage.ProjectAndCull,
    FovNameSubstage.LabelWrite,
    FovNameSubstage.Other,
];

export const WORLD_POSITION_SUBSTAGE_LABELS: readonly string[] = [
    'getObjectByName',
    'updateMatrixWorld',
    'localToWorld',
    'other',
];

export const WORLD_POSITION_SUBSTAGE_DISPLAY_ORDER: readonly WorldPositionSubstageIndex[] = [
    WorldPositionSubstage.GetObjectByName,
    WorldPositionSubstage.UpdateMatrixWorld,
    WorldPositionSubstage.LocalToWorld,
    WorldPositionSubstage.Other,
];

export const THROTTLED_WORK_LABELS: readonly string[] = [
    'fovNameScan',
    'radarScan',
    'radarListPublish',
];

export const THROTTLED_WORK_DISPLAY_ORDER: readonly ThrottledWorkIndex[] = [
    ThrottledWork.FovNameScan,
    ThrottledWork.RadarScan,
    ThrottledWork.RadarListPublish,
];

export interface ThrottledWorkSnapshot {
    lastRunMs: Float64Array;
    msPerRun: Float64Array;
    runsPerSecond: Float64Array;
    pctOfFrame: Float64Array;
    runs: Uint32Array;
}

export interface NestedStageSnapshot {
    lastMs: Float64Array;
    avgMs: Float64Array;
    pctOfParent: Float64Array;
}

export interface RendererMemorySnapshot {
    textures: number;
    geometries: number;
    drawCalls: number;
}

export interface PerfSnapshot {
    /**
     * False until the first publish. Every numeric field is still zero-filled
     * at that point, and a zeroed frame tree is indistinguishable from a scene
     * that costs nothing — the HUD must say "no samples" rather than "0.00 ms".
     */
    hasSamples: boolean;
    fps: number;
    satelliteCount: number;
    lastMs: Float64Array;
    avgMs: Float64Array;
    pctOfFrame: Float64Array;
    fovName: NestedStageSnapshot;
    worldPositions: NestedStageSnapshot;
    throttledWork: ThrottledWorkSnapshot;
    frameIntervalLastMs: number;
    frameIntervalAvgMs: number;
    idleLastMs: number;
    idleAvgMs: number;
    idlePctOfInterval: number;
    gpuLastMs: number;
    gpuAvgMs: number;
    gpuPctOfInterval: number;
    gpuAvailable: boolean;
    memory: RendererMemorySnapshot;
}

export const PERF_SNAPSHOT_WINDOW_KEY = '__TOOLENMAP_PERF__';
const UNAVAILABLE_MS = Number.NaN;
const IDLE_FLOOR_MS = 0;

const lastMs = new Float64Array(STAGE_COUNT);
const sumMs = new Float64Array(STAGE_COUNT);
const publishedLastMs = new Float64Array(STAGE_COUNT);
const publishedAvgMs = new Float64Array(STAGE_COUNT);
const publishedPct = new Float64Array(STAGE_COUNT);

const fovNameLastMs = new Float64Array(FOV_NAME_STAGE_COUNT);
const fovNameSumMs = new Float64Array(FOV_NAME_STAGE_COUNT);
const publishedFovNameLastMs = new Float64Array(FOV_NAME_STAGE_COUNT);
const publishedFovNameAvgMs = new Float64Array(FOV_NAME_STAGE_COUNT);
const publishedFovNamePct = new Float64Array(FOV_NAME_STAGE_COUNT);

const worldPositionLastMs = new Float64Array(WORLD_POSITION_STAGE_COUNT);
const worldPositionSumMs = new Float64Array(WORLD_POSITION_STAGE_COUNT);
const publishedWorldPositionLastMs = new Float64Array(WORLD_POSITION_STAGE_COUNT);
const publishedWorldPositionAvgMs = new Float64Array(WORLD_POSITION_STAGE_COUNT);
const publishedWorldPositionPct = new Float64Array(WORLD_POSITION_STAGE_COUNT);

const throttledWorkSumMs = new Float64Array(THROTTLED_WORK_COUNT);
const throttledWorkRuns = new Uint32Array(THROTTLED_WORK_COUNT);
const publishedThrottledLastRunMs = new Float64Array(THROTTLED_WORK_COUNT);
const publishedThrottledMsPerRun = new Float64Array(THROTTLED_WORK_COUNT);
const publishedThrottledRunsPerSecond = new Float64Array(THROTTLED_WORK_COUNT);
const publishedThrottledPctOfFrame = new Float64Array(THROTTLED_WORK_COUNT);
const publishedThrottledRuns = new Uint32Array(THROTTLED_WORK_COUNT);

const THROTTLED_WORK_SNAPSHOT: ThrottledWorkSnapshot = {
    lastRunMs: publishedThrottledLastRunMs,
    msPerRun: publishedThrottledMsPerRun,
    runsPerSecond: publishedThrottledRunsPerSecond,
    pctOfFrame: publishedThrottledPctOfFrame,
    runs: publishedThrottledRuns,
};

const EMPTY_MEMORY: RendererMemorySnapshot = {
    textures: 0,
    geometries: 0,
    drawCalls: 0,
};

// Nothing has been measured before the first publish. NaN renders as the
// unavailable placeholder, while a zero would read as a free stage. Every
// publish overwrites all entries, so the seed never survives a real sample.
const seedUnmeasured = (): void => {
    for (const buffer of [
        publishedLastMs,
        publishedAvgMs,
        publishedPct,
        publishedFovNameLastMs,
        publishedFovNameAvgMs,
        publishedFovNamePct,
        publishedWorldPositionLastMs,
        publishedWorldPositionAvgMs,
        publishedWorldPositionPct,
    ]) {
        buffer.fill(Number.NaN);
    }
};

seedUnmeasured();

const EMPTY_SNAPSHOT: PerfSnapshot = {
    hasSamples: false,
    fps: 0,
    satelliteCount: 0,
    lastMs: publishedLastMs,
    avgMs: publishedAvgMs,
    pctOfFrame: publishedPct,
    fovName: {
        lastMs: publishedFovNameLastMs,
        avgMs: publishedFovNameAvgMs,
        pctOfParent: publishedFovNamePct,
    },
    worldPositions: {
        lastMs: publishedWorldPositionLastMs,
        avgMs: publishedWorldPositionAvgMs,
        pctOfParent: publishedWorldPositionPct,
    },
    throttledWork: THROTTLED_WORK_SNAPSHOT,
    frameIntervalLastMs: Number.NaN,
    frameIntervalAvgMs: Number.NaN,
    idleLastMs: Number.NaN,
    idleAvgMs: Number.NaN,
    idlePctOfInterval: Number.NaN,
    gpuLastMs: UNAVAILABLE_MS,
    gpuAvgMs: UNAVAILABLE_MS,
    gpuPctOfInterval: Number.NaN,
    gpuAvailable: false,
    memory: EMPTY_MEMORY,
};

let latestSnapshot: PerfSnapshot = EMPTY_SNAPSHOT;
let sampleCount = 0;
let frameCount = 0;
let lastPublishAt = 0;
let previousFrameAt = 0;
let lastIntervalMs = 0;
let intervalSumMs = 0;
let idleSumMs = 0;
let lastIdleMs = 0;
let intervalSampleCount = 0;
let lastGpuMs = UNAVAILABLE_MS;
let gpuSumMs = 0;
let gpuSampleCount = 0;
let gpuAvailable = false;
let rendererMemory: RendererMemorySnapshot = EMPTY_MEMORY;

export const frameStageHasNested = (stage: FrameStageIndex): boolean =>
    stage === FrameStage.FovNames;

export const fovNameSubstageHasNested = (stage: FovNameSubstageIndex): boolean =>
    stage === FovNameSubstage.WorldPositions;

export const beginTimedFrame = (): number => {
    lastMs.fill(0);
    fovNameLastMs.fill(0);
    worldPositionLastMs.fill(0);
    const now = performance.now();
    lastIntervalMs = previousFrameAt > 0 ? now - previousFrameAt : 0;
    previousFrameAt = now;
    return now;
};

export const markFrameStage = (stage: FrameStageIndex, stageStart: number): number => {
    const now = performance.now();
    const elapsed = now - stageStart;
    lastMs[stage] = elapsed;
    sumMs[stage] += elapsed;
    return now;
};

export const addFovNameSubstageMs = (stage: FovNameSubstageIndex, elapsedMs: number): void => {
    fovNameLastMs[stage] += elapsedMs;
};

export const addWorldPositionSubstageMs = (
    stage: WorldPositionSubstageIndex,
    elapsedMs: number,
): void => {
    worldPositionLastMs[stage] += elapsedMs;
};

export const recordThrottledWorkMs = (work: ThrottledWorkIndex, elapsedMs: number): void => {
    throttledWorkSumMs[work] += elapsedMs;
    throttledWorkRuns[work] += 1;
    publishedThrottledLastRunMs[work] = elapsedMs;
};

export const recordGpuTimestampMs = (durationMs: number | null): void => {
    if (durationMs == null || !Number.isFinite(durationMs) || durationMs <= 0) {
        lastGpuMs = UNAVAILABLE_MS;
        return;
    }
    gpuAvailable = true;
    lastGpuMs = durationMs;
    gpuSumMs += durationMs;
    gpuSampleCount += 1;
};

export const recordRendererStats = (stats: RendererMemorySnapshot): void => {
    rendererMemory = {
        textures: stats.textures,
        geometries: stats.geometries,
        drawCalls: stats.drawCalls,
    };
};

const percentOfInterval = (valueMs: number, intervalMs: number): number =>
    intervalMs > 0 && Number.isFinite(valueMs) ? (valueMs * PERCENT_SCALE) / intervalMs : 0;

const publishSnapshotToWindow = (snapshot: PerfSnapshot): void => {
    if (typeof window === 'undefined') {
        return;
    }
    (window as unknown as Record<string, PerfSnapshot>)[PERF_SNAPSHOT_WINDOW_KEY] = snapshot;
};

const finalizeFovNameSubstages = (): void => {
    let accounted = 0;
    for (let stage = 0; stage <= FOV_NAME_NAMED_LAST; stage += 1) {
        accounted += fovNameLastMs[stage];
    }
    const parent = lastMs[FrameStage.FovNames];
    fovNameLastMs[FovNameSubstage.Other] = parent > accounted ? parent - accounted : 0;
    for (let stage = 0; stage < FOV_NAME_STAGE_COUNT; stage += 1) {
        fovNameSumMs[stage] += fovNameLastMs[stage];
    }
};

const finalizeWorldPositionSubstages = (): void => {
    let accounted = 0;
    for (let stage = 0; stage <= WORLD_POSITION_NAMED_LAST; stage += 1) {
        accounted += worldPositionLastMs[stage];
    }
    const parent = fovNameLastMs[FovNameSubstage.WorldPositions];
    worldPositionLastMs[WorldPositionSubstage.Other] = parent > accounted ? parent - accounted : 0;
    for (let stage = 0; stage < WORLD_POSITION_STAGE_COUNT; stage += 1) {
        worldPositionSumMs[stage] += worldPositionLastMs[stage];
    }
};

const publishSnapshot = (satelliteCount: number): void => {
    const frames = frameCount;
    const samples = sampleCount;
    const avgScale = samples > 0 ? 1 / samples : 0;
    const totalAvg = sumMs[FrameStage.Total] * avgScale;
    const pctScale = totalAvg > 0 ? PERCENT_SCALE / totalAvg : 0;
    const fovNameParentAvg = sumMs[FrameStage.FovNames] * avgScale;
    const fovNamePctScale = fovNameParentAvg > 0 ? PERCENT_SCALE / fovNameParentAvg : 0;
    const worldPositionParentAvg = fovNameSumMs[FovNameSubstage.WorldPositions] * avgScale;
    const worldPositionPctScale =
        worldPositionParentAvg > 0 ? PERCENT_SCALE / worldPositionParentAvg : 0;

    publishedLastMs.set(lastMs);
    for (let stage = 0; stage < STAGE_COUNT; stage += 1) {
        const average = sumMs[stage] * avgScale;
        publishedAvgMs[stage] = average;
        publishedPct[stage] = average * pctScale;
    }

    publishedFovNameLastMs.set(fovNameLastMs);
    for (let stage = 0; stage < FOV_NAME_STAGE_COUNT; stage += 1) {
        const average = fovNameSumMs[stage] * avgScale;
        publishedFovNameAvgMs[stage] = average;
        publishedFovNamePct[stage] = average * fovNamePctScale;
    }

    publishedWorldPositionLastMs.set(worldPositionLastMs);
    for (let stage = 0; stage < WORLD_POSITION_STAGE_COUNT; stage += 1) {
        const average = worldPositionSumMs[stage] * avgScale;
        publishedWorldPositionAvgMs[stage] = average;
        publishedWorldPositionPct[stage] = average * worldPositionPctScale;
    }

    const windowMs = lastPublishAt > 0 ? performance.now() - lastPublishAt : 0;
    for (let work = 0; work < THROTTLED_WORK_COUNT; work += 1) {
        const runs = throttledWorkRuns[work];
        const sum = throttledWorkSumMs[work];
        publishedThrottledRuns[work] = runs;
        publishedThrottledMsPerRun[work] = runs > 0 ? sum / runs : UNAVAILABLE_MS;
        publishedThrottledRunsPerSecond[work] =
            windowMs > 0 ? (runs * MS_PER_SECOND) / windowMs : 0;
        publishedThrottledPctOfFrame[work] = sum * avgScale * pctScale;
        if (runs === 0) {
            publishedThrottledLastRunMs[work] = UNAVAILABLE_MS;
        }
    }

    const intervalAvg = intervalSampleCount > 0 ? intervalSumMs / intervalSampleCount : 0;
    const idleAvg = intervalSampleCount > 0 ? idleSumMs / intervalSampleCount : 0;
    const gpuAvg = gpuSampleCount > 0 ? gpuSumMs / gpuSampleCount : UNAVAILABLE_MS;

    latestSnapshot = {
        hasSamples: frames > 0,
        fps: frames,
        satelliteCount,
        lastMs: publishedLastMs,
        avgMs: publishedAvgMs,
        pctOfFrame: publishedPct,
        fovName: {
            lastMs: publishedFovNameLastMs,
            avgMs: publishedFovNameAvgMs,
            pctOfParent: publishedFovNamePct,
        },
        worldPositions: {
            lastMs: publishedWorldPositionLastMs,
            avgMs: publishedWorldPositionAvgMs,
            pctOfParent: publishedWorldPositionPct,
        },
        throttledWork: THROTTLED_WORK_SNAPSHOT,
        frameIntervalLastMs: lastIntervalMs,
        frameIntervalAvgMs: intervalAvg,
        idleLastMs: lastIdleMs,
        idleAvgMs: idleAvg,
        idlePctOfInterval: percentOfInterval(idleAvg, intervalAvg),
        gpuLastMs: lastGpuMs,
        gpuAvgMs: gpuAvg,
        gpuPctOfInterval: percentOfInterval(gpuAvg, intervalAvg),
        gpuAvailable,
        memory: rendererMemory,
    };

    publishSnapshotToWindow(latestSnapshot);

    sumMs.fill(0);
    fovNameSumMs.fill(0);
    worldPositionSumMs.fill(0);
    throttledWorkSumMs.fill(0);
    throttledWorkRuns.fill(0);
    intervalSumMs = 0;
    idleSumMs = 0;
    intervalSampleCount = 0;
    gpuSumMs = 0;
    gpuSampleCount = 0;
    sampleCount = 0;
    frameCount = 0;
    lastPublishAt = performance.now();
};

export const finishTimedFrame = (frameStart: number, satelliteCount: number): boolean => {
    const now = performance.now();
    const total = now - frameStart;
    lastMs[FrameStage.Total] = total;
    sumMs[FrameStage.Total] += total;

    let accounted = 0;
    for (let stage = 0; stage <= NAMED_STAGE_LAST; stage += 1) {
        accounted += lastMs[stage];
    }
    const other = total > accounted ? total - accounted : 0;
    lastMs[FrameStage.Other] = other;
    sumMs[FrameStage.Other] += other;

    lastIdleMs = lastIntervalMs > 0 ? Math.max(IDLE_FLOOR_MS, lastIntervalMs - total) : 0;
    if (lastIntervalMs > 0) {
        intervalSumMs += lastIntervalMs;
        idleSumMs += lastIdleMs;
        intervalSampleCount += 1;
    }

    finalizeFovNameSubstages();
    finalizeWorldPositionSubstages();

    sampleCount += 1;
    frameCount += 1;

    if (lastPublishAt === 0) {
        lastPublishAt = now;
        return false;
    }
    if (now - lastPublishAt < PERF_SNAPSHOT_INTERVAL_MS) {
        return false;
    }
    publishSnapshot(satelliteCount);
    return true;
};

export const readPerfSnapshot = (): PerfSnapshot => latestSnapshot;

const roundMs = (value: number): number | null =>
    Number.isFinite(value) ? Math.round(value * PERCENT_SCALE) / PERCENT_SCALE : null;

export const formatPerfSnapshotLog = (snapshot: PerfSnapshot): string =>
    JSON.stringify({
        fps: snapshot.fps,
        satellites: snapshot.satelliteCount,
        totalAvg: roundMs(snapshot.avgMs[FrameStage.Total]),
        intervalAvg: roundMs(snapshot.frameIntervalAvgMs),
        idleAvg: roundMs(snapshot.idleAvgMs),
        gpuAvg: snapshot.gpuAvailable ? roundMs(snapshot.gpuAvgMs) : null,
        gpuAvailable: snapshot.gpuAvailable,
        satellitesAvg: roundMs(snapshot.avgMs[FrameStage.Satellites]),
        radarAvg: roundMs(snapshot.avgMs[FrameStage.Radar]),
        fovNamesAvg: roundMs(snapshot.avgMs[FrameStage.FovNames]),
        getObjectByNameAvg: roundMs(
            snapshot.worldPositions.avgMs[WorldPositionSubstage.GetObjectByName],
        ),
        updateMatrixWorldAvg: roundMs(
            snapshot.worldPositions.avgMs[WorldPositionSubstage.UpdateMatrixWorld],
        ),
        fovNameScanHz: roundMs(snapshot.throttledWork.runsPerSecond[ThrottledWork.FovNameScan]),
        fovNameScanMsPerRun: roundMs(snapshot.throttledWork.msPerRun[ThrottledWork.FovNameScan]),
        radarScanHz: roundMs(snapshot.throttledWork.runsPerSecond[ThrottledWork.RadarScan]),
        radarScanMsPerRun: roundMs(snapshot.throttledWork.msPerRun[ThrottledWork.RadarScan]),
        radarListPublishMsPerRun: roundMs(
            snapshot.throttledWork.msPerRun[ThrottledWork.RadarListPublish],
        ),
        renderCpuAvg: roundMs(snapshot.avgMs[FrameStage.Render]),
        textures: snapshot.memory.textures,
        geometries: snapshot.memory.geometries,
        drawCalls: snapshot.memory.drawCalls,
    });

