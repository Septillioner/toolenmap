import { useState } from 'react';
import { CONFIG } from '../../../../config';
import type { PassesSortDirection, PassesSortKey } from './PassesList';

export interface PassesSortState {
    sortKey: PassesSortKey;
    sortDirection: PassesSortDirection;
    onSortChange: (key: PassesSortKey) => void;
}

/** Panel-local ordering for a pass list. Never touches the pass engine. */
export const usePassesSort = (): PassesSortState => {
    const [sortKey, setSortKey] = useState<PassesSortKey>(CONFIG.PASSES.DEFAULT_SORT_KEY);
    const [sortDirection, setSortDirection] = useState<PassesSortDirection>(
        CONFIG.PASSES.DEFAULT_SORT_DIRECTION,
    );

    const onSortChange = (key: PassesSortKey) => {
        if (key === sortKey) {
            setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
            return;
        }
        setSortKey(key);
        setSortDirection(CONFIG.PASSES.DEFAULT_SORT_DIRECTION);
    };

    return { sortKey, sortDirection, onSortChange };
};
