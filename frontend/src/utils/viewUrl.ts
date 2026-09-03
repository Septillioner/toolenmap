import {
    DEFAULT_SELECTED_CELESTRAK_GROUPS,
    mapUiGroupIdsToCelestrak,
} from '../types/earth';
import {
    CameraOrbitMode,
    DEFAULT_CAMERA_ORBIT_MODE,
    type CameraOrbitMode as CameraOrbitModeId,
} from '../types/camera';
import { ACTIVE_TOOL_IDS, type ToolId } from '../components/Map/ThreeScene/tools/types';
import { CONFIG } from '../config';
import { copyDebugQueryParams } from '../debugQuery';
import { buildPublicHref } from './publicSiteUrl';

export const VIEW_QUERY_SAT = 'sat';
export const VIEW_QUERY_GROUPS = 'groups';
export const VIEW_QUERY_FOLLOW = 'follow';
export const VIEW_QUERY_TOOL = 'tool';
export const VIEW_QUERY_LAT = 'lat';
export const VIEW_QUERY_LNG = 'lng';
export const VIEW_QUERY_ZOOM = 'z';
export const VIEW_QUERY_AZIMUTH = 'az';
export const VIEW_QUERY_POLAR = 'pol';
export const VIEW_QUERY_TARGET_RADIUS = 'tr';
export const VIEW_QUERY_CAM = 'cam';
export const VIEW_FOLLOW_ENABLED = '1';
export const VIEW_GROUPS_SEPARATOR = ',';
export const VIEW_LAT_LNG_DECIMALS = 5;
export const VIEW_DISTANCE_DECIMALS = 3;
export const VIEW_ANGLE_DECIMALS = 4;
export const VIEW_CAMERA_SETTLE_MS = 300;
export const VIEW_LATITUDE_MIN_DEG = -90;
export const VIEW_LATITUDE_MAX_DEG = 90;
export const VIEW_LONGITUDE_HALF_TURN_DEG = 180;
export const VIEW_LONGITUDE_TURN_DEG = 360;

const FOLLOW_TRUE_ALIASES = new Set([VIEW_FOLLOW_ENABLED, 'true']);
const DEFAULT_TOOL_ID: ToolId = CONFIG.TOOLS.DEFAULT_ID;
const CAMERA_ORBIT_MODE_VALUES = new Set<string>(Object.values(CameraOrbitMode));

export interface ShareableCameraPose {
    latitude: number;
    longitude: number;
    zoom: number;
    azimuth: number | null;
    polar: number | null;
    targetRadius: number | null;
}

export interface ShareableViewState {
    satNoradId: number | null;
    groups: string[];
    follow: boolean;
    tool: ToolId;
    cameraOrbitMode: CameraOrbitModeId;
    cameraPose: ShareableCameraPose | null;
}

const isActiveToolId = (value: string): value is ToolId =>
    (ACTIVE_TOOL_IDS as readonly string[]).includes(value);

const isCameraOrbitMode = (value: string): value is CameraOrbitModeId =>
    CAMERA_ORBIT_MODE_VALUES.has(value);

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

const parseCameraOrbitMode = (raw: string | null): CameraOrbitModeId => {
    if (raw == null || raw.trim() === '') {
        return DEFAULT_CAMERA_ORBIT_MODE;
    }
    const normalized = raw.trim().toLowerCase();
    return isCameraOrbitMode(normalized) ? normalized : DEFAULT_CAMERA_ORBIT_MODE;
};

const parseFiniteNumber = (raw: string | null): number | null => {
    if (raw == null || raw.trim() === '') {
        return null;
    }
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : null;
};

export const wrapLongitudeDegrees = (longitude: number): number => {
    const wrapped = ((longitude + VIEW_LONGITUDE_HALF_TURN_DEG) % VIEW_LONGITUDE_TURN_DEG
        + VIEW_LONGITUDE_TURN_DEG) % VIEW_LONGITUDE_TURN_DEG
        - VIEW_LONGITUDE_HALF_TURN_DEG;
    return wrapped === -VIEW_LONGITUDE_HALF_TURN_DEG
        ? VIEW_LONGITUDE_HALF_TURN_DEG
        : wrapped;
};

const clampLatitudeDegrees = (latitude: number): number =>
    Math.min(VIEW_LATITUDE_MAX_DEG, Math.max(VIEW_LATITUDE_MIN_DEG, latitude));

const parseCameraPose = (params: URLSearchParams): ShareableCameraPose | null => {
    const latitude = parseFiniteNumber(params.get(VIEW_QUERY_LAT));
    const longitude = parseFiniteNumber(params.get(VIEW_QUERY_LNG));
    const zoom = parseFiniteNumber(params.get(VIEW_QUERY_ZOOM));
    if (latitude == null || longitude == null || zoom == null || zoom <= 0) {
        return null;
    }
    const azimuth = parseFiniteNumber(params.get(VIEW_QUERY_AZIMUTH));
    const polar = parseFiniteNumber(params.get(VIEW_QUERY_POLAR));
    const targetRadius = parseFiniteNumber(params.get(VIEW_QUERY_TARGET_RADIUS));
    const hasSpherical = azimuth != null && polar != null;
    return {
        latitude: clampLatitudeDegrees(latitude),
        longitude: wrapLongitudeDegrees(longitude),
        zoom,
        azimuth: hasSpherical ? azimuth : null,
        polar: hasSpherical ? polar : null,
        targetRadius: targetRadius != null && targetRadius > 0 ? targetRadius : null,
    };
};

const groupsMatchDefault = (groups: readonly string[]): boolean => {
    if (groups.length !== DEFAULT_SELECTED_CELESTRAK_GROUPS.length) {
        return false;
    }
    return groups.every((groupId, index) => groupId === DEFAULT_SELECTED_CELESTRAK_GROUPS[index]);
};

export const formatViewNumber = (value: number, decimals: number): string => {
    const factor = 10 ** decimals;
    return String(Math.round(value * factor) / factor);
};

export const hasShareableCameraPose = (
    pose: ShareableCameraPose | null | undefined,
): pose is ShareableCameraPose => pose != null;

export const parseShareableView = (search: string): ShareableViewState => {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const satNoradId = parseNoradId(params.get(VIEW_QUERY_SAT));
    return {
        satNoradId,
        groups: parseGroups(params.get(VIEW_QUERY_GROUPS)),
        follow: parseFollow(params.get(VIEW_QUERY_FOLLOW), satNoradId),
        tool: parseTool(params.get(VIEW_QUERY_TOOL)),
        cameraOrbitMode: parseCameraOrbitMode(params.get(VIEW_QUERY_CAM)),
        cameraPose: parseCameraPose(params),
    };
};

const serializeCameraPose = (params: URLSearchParams, pose: ShareableCameraPose): void => {
    params.set(VIEW_QUERY_LAT, formatViewNumber(clampLatitudeDegrees(pose.latitude), VIEW_LAT_LNG_DECIMALS));
    params.set(
        VIEW_QUERY_LNG,
        formatViewNumber(wrapLongitudeDegrees(pose.longitude), VIEW_LAT_LNG_DECIMALS),
    );
    params.set(VIEW_QUERY_ZOOM, formatViewNumber(pose.zoom, VIEW_DISTANCE_DECIMALS));
    if (pose.azimuth != null && Number.isFinite(pose.azimuth)) {
        params.set(VIEW_QUERY_AZIMUTH, formatViewNumber(pose.azimuth, VIEW_ANGLE_DECIMALS));
    }
    if (pose.polar != null && Number.isFinite(pose.polar)) {
        params.set(VIEW_QUERY_POLAR, formatViewNumber(pose.polar, VIEW_ANGLE_DECIMALS));
    }
    if (pose.targetRadius != null && Number.isFinite(pose.targetRadius) && pose.targetRadius > 0) {
        params.set(VIEW_QUERY_TARGET_RADIUS, formatViewNumber(pose.targetRadius, VIEW_DISTANCE_DECIMALS));
    }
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
    if (state.cameraPose) {
        serializeCameraPose(params, state.cameraPose);
    }
    if (state.cameraOrbitMode !== DEFAULT_CAMERA_ORBIT_MODE) {
        params.set(VIEW_QUERY_CAM, state.cameraOrbitMode);
    }
    if (typeof window !== 'undefined') {
        copyDebugQueryParams(window.location.search, params);
    }
    const query = params.toString();
    return query.length > 0 ? `?${query}` : '';
};

export const shareableViewHref = (state: ShareableViewState): string => {
    const search = serializeShareableView(state);
    return buildPublicHref(
        window.location.pathname,
        search,
        window.location.hash,
    );
};

export const shareableViewPath = (state: ShareableViewState): string =>
    `${window.location.pathname}${serializeShareableView(state)}${window.location.hash}`;
