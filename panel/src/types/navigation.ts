import type { LucideIcon } from 'lucide-react';

export type ViewId = 'overview' | 'sync' | 'catalog' | 'history' | 'health' | 'account';

export interface NavigationItem {
    id: ViewId;
    label: string;
    subtitle: string;
    icon: LucideIcon;
}
