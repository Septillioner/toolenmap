declare module '@shared/celestrakGroups.json' {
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
        | 'catalogIndex';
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

    export interface CelestrakGroupCatalog {
        classes: CelestrakGroupClass[];
        families: CelestrakGroupFamily[];
        groups: CelestrakGroupEntry[];
    }

    const catalog: CelestrakGroupCatalog;
    export default catalog;
}
