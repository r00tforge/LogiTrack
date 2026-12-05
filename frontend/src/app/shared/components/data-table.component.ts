import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { formatDate, formatDateTime, initials } from '../../core/utils/format';
import { AppIconComponent } from './icon.component';
import { EmptyStateComponent } from './empty-state.component';
import { StatusBadgeComponent } from './status-badge.component';
import { TableActionType, TableColumn } from './table.model';

const ACTION_META: Record<TableActionType, { label: string; icon: string; tone: string }> = {
  view: { label: 'View details', icon: 'eye', tone: 'accent' },
  edit: { label: 'Edit record', icon: 'pencil', tone: 'accent' },
  delete: { label: 'Delete record', icon: 'trash-2', tone: 'danger' },
  track: { label: 'Track shipment', icon: 'navigation', tone: 'accent' },
};

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, MatTooltipModule, MatPaginatorModule, AppIconComponent, EmptyStateComponent, StatusBadgeComponent],
  template: `
    <div class="table-wrap">
      <table class="dt" [class.compact]="compact" [style.min-width]="minWidth">
        <thead>
          <tr>
            @for (col of columns; track col.key) {
              <th
                [class.actions]="col.type === 'actions'"
                [style.width]="col.width || null"
                [style.text-align]="col.align || null"
              >
                @if (col.type === 'actions') {
                  {{ col.label || 'Actions' }}
                } @else if (col.sortable !== false) {
                  <button
                    class="th-sort"
                    [class.on]="sortKey === col.key"
                    type="button"
                    (click)="sortBy(col.key)"
                    [attr.aria-label]="'Sort by ' + col.label"
                  >
                    {{ col.label }}
                    <app-icon
                      [name]="sortKey === col.key && sortDir === 'desc' ? 'chevron-down' : 'arrow-up-down'"
                      [size]="13"
                    />
                  </button>
                } @else {
                  {{ col.label }}
                }
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @if (loading) {
            @for (row of skeletonRows; track row) {
              <tr>
                @for (col of columns; track col.key) {
                  <td>
                    <div class="skel" [style.width]="col.type === 'actions' ? '70px' : '70%'" style="height: 14px"></div>
                  </td>
                }
              </tr>
            }
          } @else if (!rows.length) {
            <tr>
              <td [attr.colspan]="columns.length">
                <app-empty-state [title]="emptyTitle" [message]="emptyMessage" [compact]="true">
                  <ng-content select="[emptyAction]"></ng-content>
                </app-empty-state>
              </td>
            </tr>
          } @else {
            @for (row of pageRows; track rowId(row)) {
              <tr>
                @for (col of columns; track col.key) {
                  <td [class.actions]="col.type === 'actions'" [style.text-align]="col.align || null">
                    @switch (col.type || 'text') {
                      @case ('user') {
                        <div class="cell-user">
                          <span class="avatar sm" [ngClass]="toneFor(row[col.key])">{{ initials(row[col.key]) }}</span>
                          <div>
                            <div class="cell-main">{{ row[col.key] || '—' }}</div>
                            @if (col.subKey) {
                              <div class="cell-sub">{{ display(row[col.subKey], col.empty) }}</div>
                            }
                          </div>
                        </div>
                      }
                      @case ('tracking') {
                        <button class="track-link" type="button" (click)="emitAction('track', row)" [matTooltip]="'Track ' + row[col.key]">
                          {{ row[col.key] }}
                        </button>
                        @if (col.subKey) {
                          <div class="cell-sub">{{ display(row[col.subKey], col.empty) }}</div>
                        }
                      }
                      @case ('badge') {
                        <app-status-badge [value]="row[col.key] || ''" [kind]="col.badgeKind || 'shipment'" />
                      }
                      @case ('date') {
                        <span class="nowrap">{{ formatDate(row[col.key]) }}</span>
                      }
                      @case ('datetime') {
                        <span class="nowrap">{{ formatDateTime(row[col.key]) }}</span>
                      }
                      @case ('mono') {
                        <span class="mono">{{ display(row[col.key], col.empty) }}</span>
                      }
                      @case ('number') {
                        <span class="strong">{{ row[col.key] ?? 0 }}</span>
                      }
                      @case ('actions') {
                        <div class="row-actions">
                          @for (action of actions; track action) {
                            <button
                              class="icon-btn sm"
                              [class.danger]="action === 'delete'"
                              [class.accent]="action !== 'delete'"
                              type="button"
                              [matTooltip]="actionMeta[action].label"
                              [attr.aria-label]="actionMeta[action].label"
                              (click)="emitAction(action, row)"
                            >
                              <app-icon [name]="actionMeta[action].icon" [size]="15" />
                            </button>
                          }
                        </div>
                      }
                      @default {
                        <div class="cell-main">{{ display(row[col.key], col.empty) }}</div>
                        @if (col.subKey) {
                          <div class="cell-sub">{{ display(row[col.subKey], col.empty) }}</div>
                        }
                      }
                    }
                  </td>
                }
              </tr>
            }
          }
        </tbody>
      </table>
    </div>

    @if (!loading && rows.length) {
      <div class="pager mat-pager-wrap">
        <span class="muted small">
          Showing {{ rangeStart }}–{{ rangeEnd }} of {{ processedRows.length }} records
        </span>
        <mat-paginator
          [length]="processedRows.length"
          [pageIndex]="page - 1"
          [pageSize]="pageSize"
          [pageSizeOptions]="pageSizeOptions"
          [showFirstLastButtons]="true"
          (page)="onPage($event)"
          aria-label="Table pagination">
        </mat-paginator>
      </div>
    }
  `,
  styles: [
    ':host { display: block; } .track-link { border: 0; background: transparent; padding: 0; text-align: left; } .track-link:hover { text-decoration: underline; }',
  ],
})
export class DataTableComponent implements OnChanges {
  @Input({ required: true }) columns: TableColumn[] = [];
  @Input({ required: true }) rows: unknown[] = [];
  @Input() actions: TableActionType[] = ['view', 'edit', 'delete'];
  @Input() pageSize = 8;
  @Input() pageSizeOptions: number[] = [5, 8, 10, 20];
  @Input() loading = false;
  @Input() compact = false;
  @Input() minWidth = '720px';
  @Input() emptyTitle = 'No records found';
  @Input() emptyMessage = 'Try adjusting your search or filters, or add a new record.';
  @Output() action = new EventEmitter<{ type: TableActionType; row: any }>();

  readonly actionMeta = ACTION_META;
  readonly skeletonRows = [1, 2, 3, 4, 5];
  page = 1;
  sortKey = '';
  sortDir: 'asc' | 'desc' = 'asc';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['rows'] || changes['columns']) {
      this.page = 1;
      if (this.sortKey && !this.columns.some((column) => column.key === this.sortKey)) {
        this.sortKey = '';
      }
    }
  }

  get processedRows(): any[] {
    if (!this.sortKey) return this.rows as any[];
    const direction = this.sortDir === 'asc' ? 1 : -1;
    return [...(this.rows as any[])].sort((a, b) => {
      const left = a?.[this.sortKey];
      const right = b?.[this.sortKey];
      if (left === right) return 0;
      if (left === null || left === undefined) return 1;
      if (right === null || right === undefined) return -1;
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction;
      return String(left).localeCompare(String(right)) * direction;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.processedRows.length / this.pageSize));
  }

  get pageRows(): any[] {
    const safePage = Math.min(this.page, this.totalPages);
    const start = (safePage - 1) * this.pageSize;
    return this.processedRows.slice(start, start + this.pageSize);
  }

  get pageList(): number[] {
    const total = this.totalPages;
    const current = Math.min(this.page, total);
    const start = Math.max(1, Math.min(current - 2, total - 4));
    const end = Math.min(total, start + 4);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }

  get rangeStart(): number {
    return this.processedRows.length ? (Math.min(this.page, this.totalPages) - 1) * this.pageSize + 1 : 0;
  }

  get rangeEnd(): number {
    return Math.min(this.page * this.pageSize, this.processedRows.length);
  }

  sortBy(key: string): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = 'asc';
    }
    this.page = 1;
  }

  goToPage(page: number): void {
    this.page = Math.max(1, Math.min(page, this.totalPages));
  }

  changePageSize(value: string): void {
    this.pageSize = Number(value);
    this.page = 1;
  }

  onPage(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.page = event.pageIndex + 1;
  }

  emitAction(type: TableActionType, row: any): void {
    this.action.emit({ type, row });
  }

  rowId(row: any): unknown {
    return row?.id ?? row?.trackingNumber ?? row;
  }

  display(value: unknown, fallback = '—'): string {
    if (value === null || value === undefined || value === '') return fallback;
    return String(value);
  }

  initials(name: string): string {
    return initials(name);
  }

  formatDate(value: string): string {
    return formatDate(value);
  }

  formatDateTime(value: string): string {
    return formatDateTime(value);
  }

  toneFor(value: string): string {
    const tones = ['tone-indigo', 'tone-cyan', 'tone-violet', 'tone-green', 'tone-amber'];
    const text = String(value ?? '');
    let sum = 0;
    for (let index = 0; index < text.length; index += 1) sum += text.charCodeAt(index);
    return tones[sum % tones.length];
  }
}
