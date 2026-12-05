import { BadgeKind } from './status-badge.component';

export type TableCellType = 'text' | 'user' | 'tracking' | 'badge' | 'date' | 'datetime' | 'mono' | 'number' | 'actions';

export interface TableColumn {
  key: string;
  label: string;
  type?: TableCellType;
  subKey?: string;
  sortable?: boolean;
  width?: string;
  align?: 'left' | 'right';
  badgeKind?: BadgeKind;
  empty?: string;
}

export type TableActionType = 'view' | 'edit' | 'delete' | 'track';
