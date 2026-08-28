const catalog = require('../../../shared/celestrakGroups.json');

const DEFAULT_CATEGORY_NAME = 'Unknown';

const ALL_GROUPS = catalog.groups.map((group) => group.id);

const entryById = new Map(catalog.groups.map((group) => [group.id, group]));

const CELESTRAK_GROUPS = catalog.groups.reduce((byCategory, group) => {
    const category = group.celestrakCategory;
    if (!Object.prototype.hasOwnProperty.call(byCategory, category)) {
        byCategory[category] = [];
    }
    byCategory[category].push(group.id);
    return byCategory;
}, {});

function getGroupCategory(groupName) {
    const entry = entryById.get(groupName);
    if (entry == null) {
        return DEFAULT_CATEGORY_NAME;
    }
    return entry.celestrakCategory;
}

module.exports = {
    CELESTRAK_GROUPS,
    ALL_GROUPS,
    getGroupCategory,
};
