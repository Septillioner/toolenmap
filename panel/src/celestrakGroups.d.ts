declare module '@shared/celestrakGroups.json' {
    export interface CelestrakGroupClass {
        id: string;
        label: string;
    }

    export interface CelestrakGroupFamily {
        id: string;
        classId: string;
        label: string;
    }

    export interface CelestrakGroupEntry {
        id: string;
        label: string;
        classId: string;
        familyId: string;
        kind: string;
        celestrakCategory: string;
    }

    const catalog: {
        classes: CelestrakGroupClass[];
        families: CelestrakGroupFamily[];
        groups: CelestrakGroupEntry[];
    };
    export default catalog;
}
