import React, { useCallback, useEffect, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { Satellite, SatelliteLiveTrack } from '../../types/satellite';
import {
    HUD_COLORS,
    HUD_DETAIL,
    HUD_FONT,
    HUD_SAFE_AREA,
    HUD_SURFACE,
    hudAboveClockBottomCss,
    hudDetailMaxWidthCss,
    hudDetailRightCss,
    hudNumericTextStyle,
    hudOffsetBottomCss,
    hudOffsetTopCss,
    hudPanelSurfaceStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import { useHudLayout } from '../Map/ThreeScene/hooks/useHudLayout';
import HudBottomSheet from '../Map/ThreeScene/ui/HudBottomSheet';
import HudTabBar, { type HudTab } from '../Map/ThreeScene/ui/HudTabBar';
import type {
    SelectedOverlayId,
    SelectedOverlayVisibility,
} from '../Map/ThreeScene/hooks/useSelectedOverlayVisibility';
import type { ObserverLocation } from '../Map/ThreeScene/tools/types';
import SatelliteCardHeader from './satelliteCard/SatelliteCardHeader';
import SatelliteOverviewTab from './satelliteCard/SatelliteOverviewTab';
import SatelliteOrbitTab from './satelliteCard/SatelliteOrbitTab';
import SatellitePassesTab from './satelliteCard/SatellitePassesTab';
import SatelliteRadioTab from './satelliteCard/SatelliteRadioTab';
import SatelliteTleTab from './satelliteCard/SatelliteTleTab';
import { resolveSatelliteGroupId } from './satelliteCard/satelliteCardGroup';
import {
    CardActionButton,
    CardActionRow,
    MISSING_VALUE,
    formatAltitudeKm,
} from './satelliteCard/satelliteCardParts';
import { shareOrCopyText } from '../../utils/shareText';

type SatelliteCardTabId = 'overview' | 'passes' | 'orbit' | 'radio' | 'tle';

const SATELLITE_CARD_TABS: readonly HudTab<SatelliteCardTabId>[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'passes', label: 'Passes' },
    { id: 'orbit', label: 'Orbit' },
    { id: 'radio', label: 'Radio' },
    { id: 'tle', label: 'TLE' },
];

const CARD_ARIA_LABEL = 'Selected satellite';
const TABS_ARIA_LABEL = 'Satellite details';
const ALTITUDE_LABEL = 'Altitude';
const COPY_VIEW_LABEL = 'Copy view';
const COPIED_VIEW_LABEL = 'Copied';
const SHARED_VIEW_LABEL = 'Shared';
const COPY_VIEW_FAILED_LABEL = 'Copy failed';
const SHARE_VIEW_TITLE = 'ToolenMap view';
const FOCUS_ACTION_LABEL = 'Focus';
const SET_RADAR_TARGET_LABEL = 'Set radar target';
const FIND_PASSES_LABEL = 'Find passes';
const COPY_FEEDBACK_MS = 2000;

interface SatelliteInfoProps {
    satellite: Satellite | null;
    /** Another compact bottom sheet holds the slot; selection is untouched. */
    isHidden?: boolean;
    onClose: () => void;
    isInVisibleGroup?: boolean;
    onShowInGroup?: (groupId: string) => void;
    liveTrack?: SatelliteLiveTrack | null;
    viewHref?: string;
    onFocus?: () => void;
    onSetRadarTarget?: (noradId: number) => void;
    onFindPasses?: (satellite: Satellite) => void;
    overlayVisibility?: SelectedOverlayVisibility;
    onOverlayToggle?: (id: SelectedOverlayId) => void;
    homePosition?: ObserverLocation | null;
    sceneTimeMsRef?: MutableRefObject<number> | null;
    sceneDisplayTimeMs?: number;
}

/**
 * Selected-satellite detail surface. Desktop docks it beside the group dock;
 * compact turns it into a draggable bottom sheet whose collapsed state answers
 * "what is this and what can I do with it" without expanding.
 */
const SatelliteInfo: React.FC<SatelliteInfoProps> = ({
    satellite,
    isHidden = false,
    onClose,
    isInVisibleGroup = true,
    onShowInGroup,
    liveTrack = null,
    viewHref,
    onFocus,
    onSetRadarTarget,
    onFindPasses,
    overlayVisibility,
    onOverlayToggle,
    homePosition = null,
    sceneTimeMsRef = null,
    sceneDisplayTimeMs,
}) => {
    const { isCompact } = useHudLayout();
    const [activeTab, setActiveTab] = useState<SatelliteCardTabId>('overview');
    const [isSheetExpanded, setIsSheetExpanded] = useState(false);
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'shared' | 'failed'>('idle');
    const openRadioTab = useCallback(() => setActiveTab('radio'), []);

    useEffect(() => {
        setActiveTab('overview');
        setIsSheetExpanded(false);
        setCopyStatus('idle');
    }, [satellite?.noradId]);

    useEffect(() => {
        if (copyStatus === 'idle') {
            return;
        }
        const timeoutId = window.setTimeout(() => {
            setCopyStatus('idle');
        }, COPY_FEEDBACK_MS);
        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [copyStatus]);

    if (!satellite || isHidden) {
        return null;
    }

    const nowMs = sceneDisplayTimeMs ?? Date.now();
    const canFocus = Boolean(onFocus) && isInVisibleGroup;
    const copyViewLabel = copyStatus === 'copied'
        ? COPIED_VIEW_LABEL
        : copyStatus === 'shared'
            ? SHARED_VIEW_LABEL
            : copyStatus === 'failed'
                ? COPY_VIEW_FAILED_LABEL
                : COPY_VIEW_LABEL;

    const copyView = () => {
        if (!viewHref) {
            return;
        }
        void shareOrCopyText({
            title: SHARE_VIEW_TITLE,
            text: SHARE_VIEW_TITLE,
            url: viewHref,
        }).then((result) => {
            setCopyStatus(result);
        });
    };

    const header = (
        <SatelliteCardHeader
            satellite={satellite}
            isInVisibleGroup={isInVisibleGroup}
            resolvedGroupId={resolveSatelliteGroupId(satellite)}
            onShowInGroup={onShowInGroup}
            onClose={onClose}
        />
    );

    const tabBody = (() => {
        if (activeTab === 'passes') {
            return (
                <SatellitePassesTab
                    satellite={satellite}
                    homePosition={homePosition}
                    sceneTimeMsRef={sceneTimeMsRef}
                    nowMs={nowMs}
                    isActive
                />
            );
        }
        if (activeTab === 'orbit') {
            return <SatelliteOrbitTab satellite={satellite} nowMs={nowMs} />;
        }
        if (activeTab === 'radio') {
            return <SatelliteRadioTab satellite={satellite} />;
        }
        if (activeTab === 'tle') {
            return <SatelliteTleTab satellite={satellite} />;
        }
        return (
            <SatelliteOverviewTab
                satellite={satellite}
                liveTrack={liveTrack}
                canFocus={canFocus}
                onFocus={onFocus}
                onSetRadarTarget={onSetRadarTarget}
                onFindPasses={onFindPasses}
                copyViewLabel={viewHref ? copyViewLabel : null}
                onCopyView={copyView}
                overlayVisibility={overlayVisibility}
                onOverlayToggle={onOverlayToggle}
                onOpenRadio={openRadioTab}
            />
        );
    })();

    const tabs = (
        <HudTabBar
            tabs={SATELLITE_CARD_TABS}
            activeId={activeTab}
            isCompact={isCompact}
            ariaLabel={TABS_ARIA_LABEL}
            onSelect={setActiveTab}
        />
    );

    if (isCompact) {
        return (
            <HudBottomSheet
                ariaLabel={CARD_ARIA_LABEL}
                bottomCss={hudAboveClockBottomCss()}
                isExpanded={isSheetExpanded}
                onExpandedChange={setIsSheetExpanded}
                collapsedContent={
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
                        }}
                    >
                        {header}
                        <div
                            style={{
                                ...hudNumericTextStyle(HUD_COLORS.TEXT),
                                fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                            }}
                        >
                            {`${ALTITUDE_LABEL} ${liveTrack ? formatAltitudeKm(liveTrack.altitudeKm) : MISSING_VALUE}`}
                        </div>
                        <CardActionRow>
                            <CardActionButton disabled={!canFocus} onClick={() => onFocus?.()}>
                                {FOCUS_ACTION_LABEL}
                            </CardActionButton>
                            <CardActionButton
                                disabled={!onSetRadarTarget}
                                onClick={() => onSetRadarTarget?.(satellite.noradId)}
                            >
                                {SET_RADAR_TARGET_LABEL}
                            </CardActionButton>
                            <CardActionButton
                                disabled={!onFindPasses}
                                onClick={() => onFindPasses?.(satellite)}
                            >
                                {FIND_PASSES_LABEL}
                            </CardActionButton>
                        </CardActionRow>
                    </div>
                }
            >
                {tabs}
                <div style={{ paddingTop: `${HUD_SURFACE.SECTION_GAP_PX}px` }}>{tabBody}</div>
            </HudBottomSheet>
        );
    }

    return (
        <section
            aria-label={CARD_ARIA_LABEL}
            style={{
                ...hudPanelSurfaceStyle(),
                position: 'absolute',
                top: hudOffsetTopCss(HUD_DETAIL.EDGE_INSET_PX),
                bottom: hudOffsetBottomCss(HUD_DETAIL.EDGE_INSET_PX),
                right: hudDetailRightCss(),
                width: hudDetailMaxWidthCss(),
                maxWidth: hudDetailMaxWidthCss(),
                zIndex: HUD_DETAIL.Z_INDEX,
                display: 'flex',
                flexDirection: 'column',
                gap: `${HUD_DETAIL.HEADER_GAP_PX}px`,
                padding: `${HUD_DETAIL.PADDING_Y_PX}px ${HUD_DETAIL.PADDING_X_PX}px`,
                paddingRight: `calc(${HUD_DETAIL.PADDING_X_PX}px + ${HUD_SAFE_AREA.RIGHT})`,
                pointerEvents: 'auto',
                touchAction: 'manipulation',
            }}
        >
            {header}
            {tabs}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>{tabBody}</div>
        </section>
    );
};

export default SatelliteInfo;
