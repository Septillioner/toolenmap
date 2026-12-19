import React, { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
    DEV_TOOLS_HUD,
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    TOOL_HUD,
    dropupButtonStyle,
    hudAboveStripMaxHeightCss,
    hudAboveStripPanelPositionStyle,
    hudPanelMaxWidthCss,
    hudPanelSurfaceStyle,
} from './toolbarStyles';
import HudCloseButton from './HudCloseButton';
import {
    FRAME_STAGE_DISPLAY_ORDER,
    FRAME_STAGE_LABELS,
    FOV_NAME_SUBSTAGE_DISPLAY_ORDER,
    FOV_NAME_SUBSTAGE_LABELS,
    WORLD_POSITION_SUBSTAGE_DISPLAY_ORDER,
    WORLD_POSITION_SUBSTAGE_LABELS,
    FrameStage,
    PERF_SNAPSHOT_INTERVAL_MS,
    THROTTLED_WORK_DISPLAY_ORDER,
    THROTTLED_WORK_LABELS,
    fovNameSubstageHasNested,
    frameStageHasNested,
    readPerfSnapshot,
    type FrameStageIndex,
    type FovNameSubstageIndex,
    type NestedStageSnapshot,
    type PerfSnapshot,
} from '../perfSnapshot';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const PANEL_TITLE = 'Developer Tools';
const CLOSE_LABEL = 'Close developer tools';
const RENDERING_TAB_LABEL = 'Rendering';
const RENDERING_TAB_ID = 'rendering';
const TABLE_CAPTION =
    'Last is the latest frame; avg is the last 1 s. Parent % is of the frame; nested % is of that stage.';
const COLUMN_STAGE = 'Stage';
const COLUMN_LAST = 'Last ms';
const COLUMN_AVG = 'Avg ms';
const COLUMN_PCT = '%';
const COLUMN_PCT_TITLE =
    'Percent of the animation frame for parent rows; percent of the parent stage for nested rows';
const PCT_TITLE_FRAME = 'Percent of the animation frame';
const PCT_TITLE_FOV_NAME = 'Percent of updateHoverNameLabel';
const PCT_TITLE_WORLD_POSITIONS = 'Percent of worldPositions';
const EXPAND_STAGE_LABEL = 'Expand';
const COLLAPSE_STAGE_LABEL = 'Collapse';
const TREE_ROW_FOV_NAMES = 'updateHoverNameLabel';
const TREE_ROW_WORLD_POSITIONS = 'worldPositions';
const TREE_DEPTH_ROOT = 0;
const TREE_DEPTH_CHILD = 1;
const TREE_DEPTH_GRANDCHILD = 2;
const FPS_LABEL = 'FPS';
const SATELLITES_LABEL = 'satellites';
const TEXTURES_LABEL = 'tex';
const GEOMETRIES_LABEL = 'geo';
const DRAW_CALLS_LABEL = 'draws';
const READOUT_SEPARATOR = ' · ';
const NO_SAMPLES_LABEL = 'no samples yet';
const MS_FRACTION_DIGITS = 2;
const PERCENT_FRACTION_DIGITS = 1;
const PERCENT_SUFFIX = '%';
const UNAVAILABLE_PLACEHOLDER = '—';
const BORDER_NONE = 'none';
const BACKGROUND_NONE = 'none';
const DEFAULT_EXPANDED_ROWS: readonly string[] = [TREE_ROW_FOV_NAMES, TREE_ROW_WORLD_POSITIONS];
const ROW_FRAME_INTERVAL = 'frame interval';
const ROW_IDLE = 'idle (GPU/vsync)';
const ROW_GPU = 'gpu (timestamp)';
const PCT_TITLE_INTERVAL = 'Percent of frame interval (rAF wall time)';
const FULL_INTERVAL_PERCENT = 100;
const WALL_TABLE_CAPTION = 'Wall clock vs CPU work. Idle is vsync/GPU wait; gpu is timestamp-query when the backend supports it.';
const THROTTLED_TABLE_CAPTION =
    'Work that does not run every frame. Columns are last run, ms per run and share of the average frame; a dash means it did not run in the last second.';
const COLUMN_LAST_RUN = 'Last run';
const COLUMN_MS_PER_RUN = 'ms/run';
const PCT_TITLE_THROTTLED = 'Share of the average animation frame';
const RUNS_PER_SECOND_FRACTION_DIGITS = 1;
const RUNS_PER_SECOND_SUFFIX = '/s';
const THROTTLED_LABEL_SEPARATOR = ' · ';

const DEVELOPER_TOOLS_TABS = [
    { id: RENDERING_TAB_ID, label: RENDERING_TAB_LABEL },
] as const;

type DeveloperToolsTabId = (typeof DEVELOPER_TOOLS_TABS)[number]['id'];

interface DeveloperToolsHudProps {
    onClose: () => void;
    isCompact?: boolean;
}

interface TimingRowProps {
    name: string;
    lastMs: number;
    avgMs: number;
    percent: number;
    percentTitle: string;
    isTotal?: boolean;
    depth?: number;
    isLastChild?: boolean;
    parentIsLast?: boolean;
    hasChildren?: boolean;
    isExpanded?: boolean;
    onToggle?: () => void;
    unavailable?: boolean;
}

const cellStyle: CSSProperties = {
    padding: `${DEV_TOOLS_HUD.CELL_PADDING_Y_PX}px ${DEV_TOOLS_HUD.CELL_PADDING_X_PX}px`,
    lineHeight: DEV_TOOLS_HUD.LINE_HEIGHT,
    verticalAlign: 'middle',
    borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
};

const headerCellStyle: CSSProperties = {
    ...cellStyle,
    position: 'sticky',
    top: 0,
    zIndex: 1,
    background: HUD_COLORS.SURFACE_SOLID,
    fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
    fontWeight: 500,
    color: HUD_COLORS.TEXT_MUTED,
    textAlign: 'left',
};

const numberHeaderStyle: CSSProperties = {
    ...headerCellStyle,
    textAlign: 'right',
    fontFamily: HUD_FONT.NUMERIC,
    fontVariantNumeric: 'tabular-nums',
};

const treeToggleButtonStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: `${DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX}px`,
    height: `${DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX}px`,
    padding: 0,
    margin: 0,
    border: BORDER_NONE,
    background: BACKGROUND_NONE,
    color: HUD_COLORS.TEXT_MUTED,
    cursor: 'pointer',
    flexShrink: 0,
    outline: 'none',
};

const treeToggleSpacerStyle: CSSProperties = {
    width: `${DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX}px`,
    height: `${DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX}px`,
    flexShrink: 0,
};

const createDefaultExpandedRows = (): Set<string> => new Set(DEFAULT_EXPANDED_ROWS);

const nestedSnapshotForStage = (
    snapshot: PerfSnapshot,
    stage: FrameStageIndex,
): NestedStageSnapshot | null => {
    if (stage === FrameStage.FovNames) {
        return snapshot.fovName;
    }
    return null;
};

const nestedLabelsForStage = (stage: FrameStageIndex): readonly string[] | null => {
    if (stage === FrameStage.FovNames) {
        return FOV_NAME_SUBSTAGE_LABELS;
    }
    return null;
};

const nestedDisplayOrderForStage = (
    stage: FrameStageIndex,
): readonly FovNameSubstageIndex[] | null => {
    if (stage === FrameStage.FovNames) {
        return FOV_NAME_SUBSTAGE_DISPLAY_ORDER;
    }
    return null;
};

const formatMilliseconds = (value: number, unavailable = false): string =>
    unavailable || !Number.isFinite(value)
        ? UNAVAILABLE_PLACEHOLDER
        : value.toFixed(MS_FRACTION_DIGITS);

const formatPercent = (value: number, unavailable = false): string =>
    unavailable || !Number.isFinite(value)
        ? UNAVAILABLE_PLACEHOLDER
        : `${value.toFixed(PERCENT_FRACTION_DIGITS)}${PERCENT_SUFFIX}`;

const throttledRowLabel = (label: string, runsPerSecond: number): string =>
    `${label}${THROTTLED_LABEL_SEPARATOR}`
    + `${runsPerSecond.toFixed(RUNS_PER_SECOND_FRACTION_DIGITS)}${RUNS_PER_SECOND_SUFFIX}`;

const resolveStageNameColor = (isTotal: boolean, depth: number): string => {
    if (isTotal) {
        return HUD_COLORS.ACCENT;
    }
    if (depth > TREE_DEPTH_ROOT) {
        return HUD_COLORS.TEXT_MUTED;
    }
    return HUD_COLORS.TEXT;
};

const TreeGuide: React.FC<{ isLast: boolean }> = ({ isLast }) => (
    <span
        aria-hidden
        style={{
            position: 'relative',
            width: `${DEV_TOOLS_HUD.TREE_INDENT_PX}px`,
            flexShrink: 0,
            alignSelf: 'stretch',
        }}
    >
        <span
            style={{
                position: 'absolute',
                left: `${DEV_TOOLS_HUD.TREE_GUIDE_INSET_PX}px`,
                top: 0,
                height: isLast ? '50%' : '100%',
                borderLeft: `${DEV_TOOLS_HUD.TREE_GUIDE_WIDTH_PX}px solid ${HUD_COLORS.BORDER}`,
            }}
        />
        <span
            style={{
                position: 'absolute',
                left: `${DEV_TOOLS_HUD.TREE_GUIDE_INSET_PX}px`,
                top: '50%',
                width: `${DEV_TOOLS_HUD.TREE_GUIDE_ARM_PX}px`,
                borderTop: `${DEV_TOOLS_HUD.TREE_GUIDE_WIDTH_PX}px solid ${HUD_COLORS.BORDER}`,
            }}
        />
    </span>
);

const TimingRow: React.FC<TimingRowProps> = ({
    name,
    lastMs,
    avgMs,
    percent,
    percentTitle,
    isTotal = false,
    depth = TREE_DEPTH_ROOT,
    isLastChild = false,
    parentIsLast = false,
    hasChildren = false,
    isExpanded = false,
    onToggle,
    unavailable = false,
}) => {
    const nameColor = resolveStageNameColor(isTotal, depth);
    const numberColor = isTotal ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT;
    const toggleLabel = isExpanded ? `${COLLAPSE_STAGE_LABEL} ${name}` : `${EXPAND_STAGE_LABEL} ${name}`;
    const Chevron = isExpanded ? ChevronDown : ChevronRight;
    const showToggle = hasChildren;
    const showToggleSpacer = !hasChildren && depth < TREE_DEPTH_GRANDCHILD;
    const ancestorGuideIsLast = depth === TREE_DEPTH_CHILD ? isLastChild : parentIsLast;

    let leadingControl: React.ReactNode = null;
    if (showToggle) {
        leadingControl = (
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-expanded={isExpanded}
                aria-label={toggleLabel}
                title={toggleLabel}
                onClick={onToggle}
                style={treeToggleButtonStyle}
            >
                <Chevron size={DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX} aria-hidden />
            </button>
        );
    } else if (showToggleSpacer) {
        leadingControl = <span aria-hidden style={treeToggleSpacerStyle} />;
    }

    return (
        <tr>
            <td
                style={{
                    ...cellStyle,
                    color: nameColor,
                    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    fontFamily: isTotal ? HUD_FONT.NUMERIC : HUD_FONT.FAMILY,
                }}
            >
                <span
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: `${DEV_TOOLS_HUD.TREE_TOGGLE_GAP_PX}px`,
                        minHeight: `${DEV_TOOLS_HUD.TREE_TOGGLE_SIZE_PX}px`,
                    }}
                >
                    {depth >= TREE_DEPTH_CHILD ? (
                        <TreeGuide isLast={ancestorGuideIsLast} />
                    ) : null}
                    {depth >= TREE_DEPTH_GRANDCHILD ? (
                        <TreeGuide isLast={isLastChild} />
                    ) : null}
                    {leadingControl}
                    {name}
                </span>
            </td>
            <td
                style={{
                    ...cellStyle,
                    textAlign: 'right',
                    fontFamily: HUD_FONT.NUMERIC,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    color: numberColor,
                }}
            >
                {formatMilliseconds(lastMs, unavailable)}
            </td>
            <td
                style={{
                    ...cellStyle,
                    textAlign: 'right',
                    fontFamily: HUD_FONT.NUMERIC,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    color: numberColor,
                }}
            >
                {formatMilliseconds(avgMs, unavailable)}
            </td>
            <td
                title={percentTitle}
                style={{
                    ...cellStyle,
                    textAlign: 'right',
                    fontFamily: HUD_FONT.NUMERIC,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                    color: numberColor,
                }}
            >
                {formatPercent(percent, unavailable)}
            </td>
        </tr>
    );
};

const useThrottledPerfSnapshot = (enabled: boolean): PerfSnapshot => {
    const [snapshot, setSnapshot] = useState(readPerfSnapshot);

    useEffect(() => {
        if (!enabled) {
            return;
        }
        setSnapshot(readPerfSnapshot());
        const intervalId = window.setInterval(() => {
            setSnapshot(readPerfSnapshot());
        }, PERF_SNAPSHOT_INTERVAL_MS);
        return () => window.clearInterval(intervalId);
    }, [enabled]);

    return snapshot;
};

const DeveloperToolsHud: React.FC<DeveloperToolsHudProps> = ({
    onClose,
    isCompact = false,
}) => {
    const [activeTabId, setActiveTabId] = useState<DeveloperToolsTabId>(RENDERING_TAB_ID);
    const [expandedRows, setExpandedRows] = useState(createDefaultExpandedRows);
    const snapshot = useThrottledPerfSnapshot(true);

    const toggleRow = (rowId: string): void => {
        setExpandedRows((current) => {
            const next = new Set(current);
            if (next.has(rowId)) {
                next.delete(rowId);
            } else {
                next.add(rowId);
            }
            return next;
        });
    };

    return (
        <aside
            role="dialog"
            aria-label={PANEL_TITLE}
            style={{
                ...hudPanelSurfaceStyle(),
                ...hudAboveStripPanelPositionStyle(),
                width: `${DEV_TOOLS_HUD.WIDTH_PX}px`,
                maxWidth: hudPanelMaxWidthCss(DEV_TOOLS_HUD.WIDTH_PX),
                maxHeight: hudAboveStripMaxHeightCss(DEV_TOOLS_HUD.MAX_HEIGHT_PX, { isCompact }),
                display: 'flex',
                flexDirection: 'column',
                // A strip wraps; a panel must not. Wrapping in a column
                // container spills the tab panel into a second column that the
                // panel then clips.
                flexWrap: 'nowrap',
                alignItems: 'stretch',
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
                overflow: 'hidden',
                pointerEvents: 'auto',
                color: HUD_COLORS.TEXT,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: `${DROPUP.GAP_PX}px`,
                    flexShrink: 0,
                    minHeight: `${DROPUP.BUTTON_HEIGHT_PX}px`,
                    margin: `-${TOOL_HUD.PADDING_Y_PX}px -${TOOL_HUD.PADDING_X_PX}px 0`,
                    padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
                    background: HUD_COLORS.HEADER_FILL,
                    boxSizing: 'border-box',
                }}
            >
                <span
                    style={{
                        fontSize: `${TOOL_HUD.TITLE_SIZE_PX}px`,
                        textTransform: 'uppercase',
                        letterSpacing: `${DEV_TOOLS_HUD.TITLE_LETTER_SPACING_PX}px`,
                        color: HUD_COLORS.TEXT,
                    }}
                >
                    {PANEL_TITLE}
                </span>
                <HudCloseButton onClick={onClose} label={CLOSE_LABEL} />
            </div>

            <div
                role="tablist"
                aria-label={PANEL_TITLE}
                style={{
                    display: 'flex',
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: `${DROPUP.GAP_PX}px`,
                    flexShrink: 0,
                }}
            >
                {DEVELOPER_TOOLS_TABS.map((tab) => {
                    const isActive = activeTabId === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            className={HUD_FOCUSABLE_CLASS}
                            aria-selected={isActive}
                            onClick={() => setActiveTabId(tab.id)}
                            style={dropupButtonStyle(isActive)}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {activeTabId === RENDERING_TAB_ID && (
                <div
                    role="tabpanel"
                    aria-label={RENDERING_TAB_LABEL}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: `${DROPUP.GAP_PX}px`,
                        minHeight: 0,
                        flex: 1,
                        overflow: 'hidden',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'baseline',
                            gap: `${DROPUP.GAP_PX}px`,
                            flexShrink: 0,
                            fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT_MUTED,
                        }}
                    >
                        <span>
                            {TABLE_CAPTION} {WALL_TABLE_CAPTION}
                        </span>
                        <span
                            style={{
                                fontFamily: HUD_FONT.NUMERIC,
                                fontVariantNumeric: 'tabular-nums',
                                color: HUD_COLORS.ACCENT,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {snapshot.hasSamples ? (
                                <>
                                    {FPS_LABEL} {snapshot.fps}
                                    {READOUT_SEPARATOR}
                                    {snapshot.satelliteCount} {SATELLITES_LABEL}
                                    {READOUT_SEPARATOR}
                                    {snapshot.memory.textures} {TEXTURES_LABEL}
                                    {READOUT_SEPARATOR}
                                    {snapshot.memory.geometries} {GEOMETRIES_LABEL}
                                    {READOUT_SEPARATOR}
                                    {snapshot.memory.drawCalls} {DRAW_CALLS_LABEL}
                                </>
                            ) : (
                                NO_SAMPLES_LABEL
                            )}
                        </span>
                    </div>
                    <div style={{ overflow: 'auto', minHeight: 0, flex: 1 }}>
                        <table
                            style={{
                                width: '100%',
                                minWidth: `${DEV_TOOLS_HUD.TABLE_MIN_WIDTH_PX}px`,
                                borderCollapse: 'collapse',
                                tableLayout: 'fixed',
                            }}
                        >
                            <colgroup>
                                <col />
                                <col style={{ width: `${DEV_TOOLS_HUD.MS_COL_PX}px` }} />
                                <col style={{ width: `${DEV_TOOLS_HUD.MS_COL_PX}px` }} />
                                <col style={{ width: `${DEV_TOOLS_HUD.PCT_COL_PX}px` }} />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th style={headerCellStyle}>{COLUMN_STAGE}</th>
                                    <th style={numberHeaderStyle}>{COLUMN_LAST}</th>
                                    <th style={numberHeaderStyle}>{COLUMN_AVG}</th>
                                    <th style={numberHeaderStyle} title={COLUMN_PCT_TITLE}>
                                        {COLUMN_PCT}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <TimingRow
                                    name={ROW_FRAME_INTERVAL}
                                    lastMs={snapshot.frameIntervalLastMs}
                                    avgMs={snapshot.frameIntervalAvgMs}
                                    percent={FULL_INTERVAL_PERCENT}
                                    percentTitle={PCT_TITLE_INTERVAL}
                                    isTotal
                                />
                                <TimingRow
                                    name={ROW_IDLE}
                                    lastMs={snapshot.idleLastMs}
                                    avgMs={snapshot.idleAvgMs}
                                    percent={snapshot.idlePctOfInterval}
                                    percentTitle={PCT_TITLE_INTERVAL}
                                />
                                <TimingRow
                                    name={ROW_GPU}
                                    lastMs={snapshot.gpuLastMs}
                                    avgMs={snapshot.gpuAvgMs}
                                    percent={snapshot.gpuPctOfInterval}
                                    percentTitle={PCT_TITLE_INTERVAL}
                                    unavailable={!snapshot.gpuAvailable}
                                />
                                {FRAME_STAGE_DISPLAY_ORDER.map((stage) => {
                                    const hasChildren = frameStageHasNested(stage);
                                    const isExpanded =
                                        hasChildren && expandedRows.has(TREE_ROW_FOV_NAMES);
                                    const nested = isExpanded
                                        ? nestedSnapshotForStage(snapshot, stage)
                                        : null;
                                    const nestedLabels = isExpanded
                                        ? nestedLabelsForStage(stage)
                                        : null;
                                    const nestedOrder = isExpanded
                                        ? nestedDisplayOrderForStage(stage)
                                        : null;
                                    const lastNestedIndex = nestedOrder
                                        ? nestedOrder.length - 1
                                        : -1;
                                    const worldPositionsExpanded = expandedRows.has(
                                        TREE_ROW_WORLD_POSITIONS,
                                    );
                                    const worldLastIndex =
                                        WORLD_POSITION_SUBSTAGE_DISPLAY_ORDER.length - 1;

                                    return (
                                        <React.Fragment key={stage}>
                                            <TimingRow
                                                name={FRAME_STAGE_LABELS[stage]}
                                                lastMs={snapshot.lastMs[stage]}
                                                avgMs={snapshot.avgMs[stage]}
                                                percent={snapshot.pctOfFrame[stage]}
                                                percentTitle={PCT_TITLE_FRAME}
                                                isTotal={stage === FrameStage.Total}
                                                hasChildren={hasChildren}
                                                isExpanded={isExpanded}
                                                onToggle={
                                                    hasChildren
                                                        ? () => toggleRow(TREE_ROW_FOV_NAMES)
                                                        : undefined
                                                }
                                            />
                                            {nested && nestedLabels && nestedOrder
                                                ? nestedOrder.map((substage, childIndex) => {
                                                    const isLastFovChild =
                                                        childIndex === lastNestedIndex;
                                                    const hasWorldChildren =
                                                        fovNameSubstageHasNested(substage);
                                                    const isWorldExpanded =
                                                        hasWorldChildren && worldPositionsExpanded;
                                                    return (
                                                        <React.Fragment
                                                            key={`${stage}-${substage}`}
                                                        >
                                                            <TimingRow
                                                                name={nestedLabels[substage]}
                                                                lastMs={nested.lastMs[substage]}
                                                                avgMs={nested.avgMs[substage]}
                                                                percent={nested.pctOfParent[substage]}
                                                                percentTitle={PCT_TITLE_FOV_NAME}
                                                                depth={TREE_DEPTH_CHILD}
                                                                isLastChild={isLastFovChild}
                                                                hasChildren={hasWorldChildren}
                                                                isExpanded={isWorldExpanded}
                                                                onToggle={
                                                                    hasWorldChildren
                                                                        ? () =>
                                                                            toggleRow(
                                                                                TREE_ROW_WORLD_POSITIONS,
                                                                            )
                                                                        : undefined
                                                                }
                                                            />
                                                            {isWorldExpanded
                                                                ? WORLD_POSITION_SUBSTAGE_DISPLAY_ORDER.map(
                                                                    (worldSubstage, worldIndex) => (
                                                                        <TimingRow
                                                                            key={`${stage}-${substage}-${worldSubstage}`}
                                                                            name={
                                                                                WORLD_POSITION_SUBSTAGE_LABELS[
                                                                                    worldSubstage
                                                                                ]
                                                                            }
                                                                            lastMs={
                                                                                snapshot.worldPositions
                                                                                    .lastMs[worldSubstage]
                                                                            }
                                                                            avgMs={
                                                                                snapshot.worldPositions
                                                                                    .avgMs[worldSubstage]
                                                                            }
                                                                            percent={
                                                                                snapshot.worldPositions
                                                                                    .pctOfParent[
                                                                                    worldSubstage
                                                                                ]
                                                                            }
                                                                            percentTitle={
                                                                                PCT_TITLE_WORLD_POSITIONS
                                                                            }
                                                                            depth={TREE_DEPTH_GRANDCHILD}
                                                                            parentIsLast={isLastFovChild}
                                                                            isLastChild={
                                                                                worldIndex === worldLastIndex
                                                                            }
                                                                        />
                                                                    ),
                                                                )
                                                                : null}
                                                        </React.Fragment>
                                                    );
                                                })
                                                : null}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>

                        <div
                            style={{
                                fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                                color: HUD_COLORS.TEXT_MUTED,
                                padding: `${DEV_TOOLS_HUD.CELL_PADDING_Y_PX}px ${DEV_TOOLS_HUD.CELL_PADDING_X_PX}px`,
                            }}
                        >
                            {THROTTLED_TABLE_CAPTION}
                        </div>
                        <table
                            style={{
                                width: '100%',
                                minWidth: `${DEV_TOOLS_HUD.TABLE_MIN_WIDTH_PX}px`,
                                borderCollapse: 'collapse',
                                tableLayout: 'fixed',
                            }}
                        >
                            <colgroup>
                                <col />
                                <col style={{ width: `${DEV_TOOLS_HUD.MS_COL_PX}px` }} />
                                <col style={{ width: `${DEV_TOOLS_HUD.MS_COL_PX}px` }} />
                                <col style={{ width: `${DEV_TOOLS_HUD.PCT_COL_PX}px` }} />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th style={headerCellStyle}>{COLUMN_STAGE}</th>
                                    <th style={numberHeaderStyle}>{COLUMN_LAST_RUN}</th>
                                    <th style={numberHeaderStyle}>{COLUMN_MS_PER_RUN}</th>
                                    <th style={numberHeaderStyle} title={PCT_TITLE_THROTTLED}>
                                        {COLUMN_PCT}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {THROTTLED_WORK_DISPLAY_ORDER.map((work) => (
                                    <TimingRow
                                        key={work}
                                        name={throttledRowLabel(
                                            THROTTLED_WORK_LABELS[work],
                                            snapshot.throttledWork.runsPerSecond[work],
                                        )}
                                        lastMs={snapshot.throttledWork.lastRunMs[work]}
                                        avgMs={snapshot.throttledWork.msPerRun[work]}
                                        percent={snapshot.throttledWork.pctOfFrame[work]}
                                        percentTitle={PCT_TITLE_THROTTLED}
                                        unavailable={snapshot.throttledWork.runs[work] === 0}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </aside>
    );
};

export default DeveloperToolsHud;
