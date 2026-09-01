import { CELESTRAK_GROUP_ALL, mapUiGroupIdsToCelestrak } from '../../../../../types/earth';
import { getCelestrakGroupLabel } from '../../../../../types/celestrakGroups';
import type { SelectedGroupChip } from '../GroupDockHeader';

export const ALL_SATELLITES_LABEL = 'All Satellites';

/**
 * The chips the Layers panel shows, and the count its summary reports. The
 * "all" pseudo-group collapses to a single chip because it subsumes the rest.
 */
export const selectedGroupChips = (activeGroups: readonly string[]): SelectedGroupChip[] => {
    const celestrakIds = mapUiGroupIdsToCelestrak([...activeGroups]);
    if (celestrakIds.includes(CELESTRAK_GROUP_ALL)) {
        return [{ id: CELESTRAK_GROUP_ALL, label: ALL_SATELLITES_LABEL }];
    }
    return celestrakIds.map((groupId) => ({
        id: groupId,
        label: getCelestrakGroupLabel(groupId),
    }));
};
