import catalog from '@shared/celestrakGroups.json';
import { PINNED_CELESTRAK_GROUPS } from './earth';

export type CelestrakGroupClassId = 'payload' | 'debris' | 'catalogSlice';
export type CelestrakGroupFamilyId =
    | 'megaConstellation'
    | 'communications'
    | 'navigation'
    | 'weatherEarth'
    | 'science'
    | 'stations'
    | 'other'
    | 'namedBreakup'
    | 'catalogIndex'
    | 'unlisted';
export type CelestrakGroupKind = 'collection' | 'union' | 'temporal' | 'observational';

export interface CelestrakGroupClass {
    id: CelestrakGroupClassId;
    label: string;
}

export interface CelestrakGroupFamily {
    id: CelestrakGroupFamilyId;
    classId: CelestrakGroupClassId;
    label: string;
}

export interface CelestrakGroupEntry {
    id: string;
    label: string;
    classId: CelestrakGroupClassId;
    familyId: CelestrakGroupFamilyId;
    kind: CelestrakGroupKind;
    celestrakCategory: string;
}

export interface TaxonomyGroupRow {
    id: string;
    label: string;
    satelliteCount: number;
    kind: CelestrakGroupKind;
    catalogIndex: number;
}

export interface TaxonomyFamilySection {
    id: CelestrakGroupFamilyId;
    label: string;
    groups: TaxonomyGroupRow[];
}

export interface TaxonomyClassSection {
    id: CelestrakGroupClassId;
    label: string;
    families: TaxonomyFamilySection[];
}

const UNLISTED_FAMILY_ID: CelestrakGroupFamilyId = 'unlisted';
const UNLISTED_FAMILY_LABEL = 'Unlisted';
const UNLISTED_CLASS_ID: CelestrakGroupClassId = 'payload';
const FALLBACK_KIND: CelestrakGroupKind = 'collection';
const NAME_SPLIT_PATTERN = /[-_]/;

export const CELESTRAK_GROUP_CLASSES: readonly CelestrakGroupClass[] = catalog.classes;
export const CELESTRAK_GROUP_FAMILIES: readonly CelestrakGroupFamily[] = catalog.families;
export const CELESTRAK_GROUP_ENTRIES: readonly CelestrakGroupEntry[] = catalog.groups;

const entryById = new Map<string, CelestrakGroupEntry>(
    CELESTRAK_GROUP_ENTRIES.map((entry) => [entry.id, entry]),
);
const familyById = new Map<string, CelestrakGroupFamily>(
    CELESTRAK_GROUP_FAMILIES.map((family) => [family.id, family]),
);
const catalogIndexById = new Map<string, number>(
    CELESTRAK_GROUP_ENTRIES.map((entry, index) => [entry.id, index]),
);

export const UNKNOWN_CELESTRAK_CATEGORY = 'General';

export function formatCelestrakGroupIdLabel(name: string): string {
    return name
        .split(NAME_SPLIT_PATTERN)
        .filter((part) => part.length > 0)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

export function getCelestrakGroupEntry(groupId: string): CelestrakGroupEntry | undefined {
    return entryById.get(groupId);
}

export function getCelestrakGroupLabel(groupId: string): string {
    return entryById.get(groupId)?.label ?? formatCelestrakGroupIdLabel(groupId);
}

export function getCelestrakGroupClassLabel(groupId: string): string {
    const entry = entryById.get(groupId);
    if (entry == null) {
        return CELESTRAK_GROUP_CLASSES.find((item) => item.id === UNLISTED_CLASS_ID)?.label
            ?? UNLISTED_FAMILY_LABEL;
    }
    return CELESTRAK_GROUP_CLASSES.find((item) => item.id === entry.classId)?.label
        ?? entry.classId;
}

export function getCelestrakGroupFamilyLabel(groupId: string): string {
    const entry = entryById.get(groupId);
    if (entry == null) {
        return UNLISTED_FAMILY_LABEL;
    }
    return familyById.get(entry.familyId)?.label ?? entry.familyId;
}

export function getCelestrakCategory(groupId: string): string {
    return entryById.get(groupId)?.celestrakCategory ?? UNKNOWN_CELESTRAK_CATEGORY;
}

const compareTaxonomyGroups = (left: TaxonomyGroupRow, right: TaxonomyGroupRow): number => {
    const leftPinnedIndex = PINNED_CELESTRAK_GROUPS.indexOf(left.id);
    const rightPinnedIndex = PINNED_CELESTRAK_GROUPS.indexOf(right.id);
    const leftIsPinned = leftPinnedIndex !== -1;
    const rightIsPinned = rightPinnedIndex !== -1;
    if (leftIsPinned && rightIsPinned) {
        return leftPinnedIndex - rightPinnedIndex;
    }
    if (leftIsPinned) {
        return -1;
    }
    if (rightIsPinned) {
        return 1;
    }
    return left.catalogIndex - right.catalogIndex;
};

export function buildCelestrakGroupTaxonomy(
    groups: readonly { name: string; satellite_count: number }[],
): TaxonomyClassSection[] {
    const rowsByFamily = new Map<CelestrakGroupFamilyId, TaxonomyGroupRow[]>();

    for (const group of groups) {
        const entry = entryById.get(group.name);
        const familyId = entry?.familyId ?? UNLISTED_FAMILY_ID;
        const rows = rowsByFamily.get(familyId) ?? [];
        rows.push({
            id: group.name,
            label: entry?.label ?? formatCelestrakGroupIdLabel(group.name),
            satelliteCount: group.satellite_count,
            kind: entry?.kind ?? FALLBACK_KIND,
            catalogIndex: catalogIndexById.get(group.name) ?? Number.MAX_SAFE_INTEGER,
        });
        rowsByFamily.set(familyId, rows);
    }

    const sections: TaxonomyClassSection[] = [];
    for (const classDef of CELESTRAK_GROUP_CLASSES) {
        const families: TaxonomyFamilySection[] = [];
        for (const familyDef of CELESTRAK_GROUP_FAMILIES) {
            if (familyDef.classId !== classDef.id) {
                continue;
            }
            const rows = rowsByFamily.get(familyDef.id);
            if (rows == null || rows.length === 0) {
                continue;
            }
            families.push({
                id: familyDef.id,
                label: familyDef.label,
                groups: [...rows].sort(compareTaxonomyGroups),
            });
        }
        if (classDef.id === UNLISTED_CLASS_ID) {
            const unlistedRows = rowsByFamily.get(UNLISTED_FAMILY_ID);
            if (unlistedRows != null && unlistedRows.length > 0) {
                families.push({
                    id: UNLISTED_FAMILY_ID,
                    label: UNLISTED_FAMILY_LABEL,
                    groups: [...unlistedRows].sort(compareTaxonomyGroups),
                });
            }
        }
        if (families.length === 0) {
            continue;
        }
        sections.push({
            id: classDef.id,
            label: classDef.label,
            families,
        });
    }
    return sections;
}
