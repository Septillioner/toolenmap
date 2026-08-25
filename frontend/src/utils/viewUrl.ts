import {
    DEFAULT_SELECTED_CELESTRAK_GROUPS,
    mapUiGroupIdsToCelestrak,
} from '../types/earth';
import { ACTIVE_TOOL_IDS, type ToolId } from '../components/Map/ThreeScene/tools/types';
import { CONFIG } from '../config';

export const VIEW_QUERY_SAT = 'sat';
export const VIEW_QUERY_GROUPS = 'groups';
export const VIEW_QUERY_FOLLOW = 'follow';
export const VIEW_QUERY_TOOL = 'tool';
export const VIEW_FOLLOW_ENABLED = '1';
export const VIEW_GROUPS_SEPARATOR = ',';

const FOLLOW_TRUE_ALIASES = new Set([VIEW_FOLLOW_ENABLED, 'true']);
const DEFAULT_TOOL_ID: ToolId = CONFIG.TOOLS.DEFAULT_ID;

export interface ShareableViewState {
    satNoradId: number | null;
    groups: string[];
    follow: boolean;
    tool: ToolId;
}

const isActiveToolId = (value: string): value is ToolId =>
    (ACTIVE_TOOL_IDS as readonly string[]).includes(value);

const parseNoradId = (raw: string | null): number | null => {
    if (raw == null || raw.trim() === '') {
        return null;
    }
    const noradId = Number.parseInt(raw, 10);
    if (!Number.isFinite(noradId) || noradId <= 0) {
        return null;
    }
    return noradId;
};

const parseGroups = (raw: string | null): string[] => {
    if (raw == null) {
        return [...DEFAULT_SELECTED_CELESTRAK_GROUPS];
    }
    const tokens = raw
        .split(VIEW_GROUPS_SEPARATOR)
        .map((token) => token.trim())
        .filter((token) => token.length > 0);
    if (tokens.length === 0) {
        return [];
    }
    return mapUiGroupIdsToCelestrak(tokens);
};

const parseFollow = (raw: string | null, satNoradId: number | null): boolean => {
    if (satNoradId == null || raw == null) {
        return false;
    }
    return FOLLOW_TRUE_ALIASES.has(raw.toLowerCase());
};

const parseTool = (raw: string | null): ToolId => {
    if (raw == null || raw.trim() === '') {
        return DEFAULT_TOOL_ID;
    }
    const normalized = raw.trim().toLowerCase();
    if (normalized === DEFAULT_TOOL_ID) {
        return DEFAULT_TOOL_ID;
    }
    return isActiveToolId(normalized) ? normalized : DEFAULT_TOOL_ID;
};

const groupsMatchDefault = (groups: readonly string[]): boolean => {
    if (groups.length !== DEFAULT_SELECTED_CELESTRAK_GROUPS.length) {
        return false;
    }
    return groups.every((groupId, index) => groupId === DEFAULT_SELECTED_CELESTRAK_GROUPS[index]);
};

export const parseShareableView = (search: string): ShareableViewState => {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const satNoradId = parseNoradId(params.get(VIEW_QUERY_SAT));
    return {
        satNoradId,
        groups: parseGroups(params.get(VIEW_QUERY_GROUPS)),
        follow: parseFollow(params.get(VIEW_QUERY_FOLLOW), satNoradId),
        tool: parseTool(params.get(VIEW_QUERY_TOOL)),
    };
};

export const serializeShareableView = (state: ShareableViewState): string => {
    const params = new URLSearchParams();
    if (state.satNoradId != null) {
        params.set(VIEW_QUERY_SAT, String(state.satNoradId));
    }
    if (!groupsMatchDefault(state.groups)) {
        params.set(VIEW_QUERY_GROUPS, state.groups.join(VIEW_GROUPS_SEPARATOR));
    }
    if (state.follow && state.satNoradId != null) {
        params.set(VIEW_QUERY_FOLLOW, VIEW_FOLLOW_ENABLED);
    }
    if (state.tool !== DEFAULT_TOOL_ID) {
        params.set(VIEW_QUERY_TOOL, state.tool);
    }
    const query = params.toString();
    return query.length > 0 ? `?${query}` : '';
};

export const shareableViewHref = (state: ShareableViewState): string => {
    const url = new URL(window.location.href);
    const search = serializeShareableView(state);
    url.search = search.startsWith('?') ? search.slice(1) : search;
    return url.toString();
};

export const shareableViewPath = (state: ShareableViewState): string =>
    `${window.location.pathname}${serializeShareableView(state)}${window.location.hash}`;
