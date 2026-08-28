import catalog from '@shared/celestrakGroups.json';

const DEFAULT_CLASS_ID = 'payload';
const UNLISTED_FAMILY_LABEL = 'Unlisted';

const classById = new Map(catalog.classes.map((item) => [item.id, item]));
const familyById = new Map(catalog.families.map((item) => [item.id, item]));
const groupById = new Map(catalog.groups.map((item) => [item.id, item]));

export const ALL_CATEGORIES = [
    'All',
    ...catalog.classes.map((item) => item.label),
] as const;

export type CategoryName = (typeof ALL_CATEGORIES)[number];

export const DEFAULT_CATEGORY: CategoryName = 'All';
export const UNKNOWN_CATEGORY = 'General';

const CLASS_LABEL_SATELLITES = catalog.classes.find((item) => item.id === DEFAULT_CLASS_ID)?.label
    ?? 'Satellites';

export const CATEGORY_COLOR_MAP: Record<string, string> = {
    Satellites: '#818cf8',
    Debris: '#f87171',
    'Catalog slices': '#94a3b8',
    General: '#64748b',
};

export function getGroupClassLabel(groupName: string): string {
    const entry = groupById.get(groupName);
    if (entry == null) {
        return CLASS_LABEL_SATELLITES;
    }
    return classById.get(entry.classId)?.label ?? CLASS_LABEL_SATELLITES;
}

export function getGroupFamilyLabel(groupName: string): string {
    const entry = groupById.get(groupName);
    if (entry == null) {
        return UNLISTED_FAMILY_LABEL;
    }
    return familyById.get(entry.familyId)?.label ?? UNLISTED_FAMILY_LABEL;
}

export function getGroupCategory(groupName: string): string {
    return getGroupFamilyLabel(groupName);
}

export function getGroupColor(groupName: string): string {
    return CATEGORY_COLOR_MAP[getGroupClassLabel(groupName)] ?? CATEGORY_COLOR_MAP[UNKNOWN_CATEGORY];
}

export function groupMatchesCategory(groupName: string, category: CategoryName): boolean {
    if (category === DEFAULT_CATEGORY) {
        return true;
    }
    return getGroupClassLabel(groupName) === category;
}
