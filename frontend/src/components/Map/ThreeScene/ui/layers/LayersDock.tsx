import React, { useCallback, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { DEFAULT_LAYERS_DOCK_OPEN } from '../../../../../types/earth';
import { useHudLayout } from '../../hooks/useHudLayout';
import DockedPanel from '../DockedPanel';
import DockTabButton from '../DockTabButton';
import HudBottomSheet from '../HudBottomSheet';
import { groupSummaryLabel } from '../GroupDockHeader';
import LayersPanel, { type LayerSectionId, type LayersPanelProps } from './LayersPanel';
import { selectedGroupChips } from './satelliteGroupSelection';
import {
    HUD_COLORS,
    HUD_DOCK,
    HUD_FONT,
    HUD_LAYERS,
    HUD_SAFE_AREA,
    HUD_STACK,
    hudAboveClockBottomCss,
    hudCornerTabBottomCss,
    hudNumericTextStyle,
} from '../toolbarStyles';

const PANEL_TITLE = 'Layers';
const HIDDEN_SUFFIX = 'hidden';
const SUMMARY_SEPARATOR = ' · ';

type LayersDockContent = Omit<
    LayersPanelProps,
    'isCompact' | 'expandedSections' | 'onSectionExpandedChange' | 'satelliteSummaryLabel' | 'selectedChips'
>;

interface LayersDockProps extends LayersDockContent {
    hudRootRef: React.RefObject<HTMLElement | null>;
    /** Compact only: the shared single-bottom-sheet slot owns this. */
    isCompactSheetOpen: boolean;
    onCompactSheetOpenChange: (isOpen: boolean) => void;
}

const DEFAULT_EXPANDED: readonly LayerSectionId[] = ['satellites'];

/**
 * Presentation shell for the Layers panel: a right-edge dock on desktop, the
 * shared bottom sheet in compact. Both entry points report the same summary so
 * the closed surface still says what is on the map.
 */
const LayersDock: React.FC<LayersDockProps> = ({
    hudRootRef,
    isCompactSheetOpen,
    onCompactSheetOpenChange,
    ...panelProps
}) => {
    const { isCompact } = useHudLayout();
    const [isSheetExpanded, setIsSheetExpanded] = useState(true);
    const [expandedSections, setExpandedSections] = useState<ReadonlySet<LayerSectionId>>(
        () => new Set(DEFAULT_EXPANDED),
    );

    const onSectionExpandedChange = useCallback((sectionId: LayerSectionId, isExpanded: boolean) => {
        setExpandedSections((current) => {
            const next = new Set(current);
            if (isExpanded) {
                next.add(sectionId);
            } else {
                next.delete(sectionId);
            }
            return next;
        });
    }, []);

    const selectedChips = useMemo(
        () => selectedGroupChips(panelProps.activeGroups),
        [panelProps.activeGroups],
    );
    const satelliteSummaryLabel = groupSummaryLabel(
        selectedChips.length,
        panelProps.satelliteCount,
    );

    const hiddenLayers = [
        panelProps.satelliteLayerVisible ? null : 'Satellites',
        panelProps.skyLayerVisible ? null : 'Sky',
    ].filter(Boolean);
    const dockSummary = hiddenLayers.length > 0
        ? `${satelliteSummaryLabel}${SUMMARY_SEPARATOR}${hiddenLayers.join(', ')} ${HIDDEN_SUFFIX}`
        : satelliteSummaryLabel;

    const panel = (
        <LayersPanel
            {...panelProps}
            isCompact={isCompact}
            expandedSections={expandedSections}
            onSectionExpandedChange={onSectionExpandedChange}
            satelliteSummaryLabel={satelliteSummaryLabel}
            selectedChips={selectedChips}
        />
    );

    const tabIcon = <Layers size={HUD_DOCK.TAB_ICON_SIZE_PX} />;
    const tabTitle = `${PANEL_TITLE} (${dockSummary})`;
    const tabBadge = String(selectedChips.length);

    // Compact drops the full-height dock: it would cover the map it configures
    // and cannot fit three accordions beside the toolbar.
    if (isCompact) {
        return (
            <>
                <div
                    style={{
                        position: 'absolute',
                        right: HUD_SAFE_AREA.RIGHT,
                        bottom: hudCornerTabBottomCss(),
                        zIndex: HUD_STACK.DOCK_Z_INDEX,
                        display: 'flex',
                        pointerEvents: 'none',
                    }}
                >
                    <DockTabButton
                        title={tabTitle}
                        icon={tabIcon}
                        badge={tabBadge}
                        isOpen={isCompactSheetOpen}
                        onClick={() => {
                            setIsSheetExpanded(true);
                            onCompactSheetOpenChange(!isCompactSheetOpen);
                        }}
                    />
                </div>

                {isCompactSheetOpen && (
                    <HudBottomSheet
                        ariaLabel={PANEL_TITLE}
                        bottomCss={hudAboveClockBottomCss()}
                        isExpanded={isSheetExpanded}
                        onExpandedChange={setIsSheetExpanded}
                        onDismiss={() => onCompactSheetOpenChange(false)}
                        collapsedContent={
                            <div
                                style={{
                                    ...hudNumericTextStyle(HUD_COLORS.TEXT),
                                    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                                    fontWeight: 600,
                                }}
                            >
                                {dockSummary}
                            </div>
                        }
                    >
                        {panel}
                    </HudBottomSheet>
                )}
            </>
        );
    }

    return (
        <DockedPanel
            title={PANEL_TITLE}
            tabTitle={tabTitle}
            tabBadge={tabBadge}
            tabIcon={tabIcon}
            defaultOpen={DEFAULT_LAYERS_DOCK_OPEN}
            hudRootRef={hudRootRef}
        >
            <div style={{ padding: `${HUD_LAYERS.PADDING_PX}px` }}>
                {panel}
            </div>
        </DockedPanel>
    );
};

export default LayersDock;
