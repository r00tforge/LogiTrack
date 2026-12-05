import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  Customer,
  DRIVER_STATUS_META,
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_META,
  SERVICE_META,
  ShipmentStatus,
  ShipmentView,
  isShipmentStatus,
} from '../../core/models';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/services/api.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, formatDate, formatDateTime } from '../../core/utils/format';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { DrawerComponent } from '../../shared/components/drawer.component';
import { FilterBarComponent } from '../../shared/components/filter-bar.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { SummaryCardComponent } from '../../shared/components/summary-card.component';
import { TableActionType, TableColumn } from '../../shared/components/table.model';

interface ShipmentRow {
  id: number;
  trackingNumber: string;
  customerName: string;
  customerCompany: string;
  originHubName: string;
  destinationCity: string;
  destinationAddress: string;
  driverName: string;
  service: string;
  createdDate: string;
  expectedDeliveryDate: string;
  status: ShipmentStatus;
  isOverdue: boolean;
  raw: ShipmentView;
}

const COLUMNS: TableColumn[] = [
  { key: 'trackingNumber', label: 'Tracking', type: 'tracking', subKey: 'customerName' },
  { key: 'destinationCity', label: 'Route', subKey: 'originHubName' },
  { key: 'service', label: 'Service', type: 'badge', badgeKind: 'service' },
  { key: 'driverName', label: 'Driver', empty: 'Unassigned' },
  { key: 'createdDate', label: 'Created', type: 'date' },
  { key: 'expectedDeliveryDate', label: 'Expected', type: 'date' },
  { key: 'status', label: 'Status', type: 'badge' },
  { key: 'actions', label: '', type: 'actions', width: '110px' },
];

@Component({
  selector: 'app-shipments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    SummaryCardComponent,
    DataTableComponent,
    FilterBarComponent,
    DrawerComponent,
    ConfirmDialogComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Operations"
        title="Shipments"
        subtitle="Register, dispatch and maintain every shipment in the network. Search by tracking number, customer or destination."
      >
        <button class="btn btn-secondary" type="button" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export CSV
        </button>
        <a class="btn btn-primary" routerLink="/shipments/new">
          <app-icon name="plus" [size]="16" />New shipment
        </a>
      </app-page-header>

      <div class="grid cols-4 mb">
        <app-summary-card label="Matching shipments" [value]="filtered().length" icon="package" tone="indigo" hint="After search and filters" />
        <app-summary-card label="In transit" [value]="counts().transit" icon="truck" tone="cyan" hint="Picked up and moving" />
        <app-summary-card label="Delivered" [value]="counts().delivered" icon="circle-check" tone="green" hint="Completed deliveries" />
        <app-summary-card label="Overdue" [value]="counts().overdue" icon="clock-alert" tone="amber" hint="Past expected date" />
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1">
              <strong>Shipments could not be loaded</strong>
              <p>{{ error() }}</p>
            </div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="card flush">
        <app-filter-bar
          [search]="search()"
          placeholder="Search tracking, customer, destination…"
          [resultText]="filtered().length + ' shipment' + (filtered().length === 1 ? '' : 's')"
          (searchChange)="search.set($event)"
          (reset)="resetFilters()"
        >
          <select class="select" [ngModel]="status()" (ngModelChange)="setStatus($event)" aria-label="Filter by status">
            <option value="">All statuses</option>
            @for (option of statuses; track option) {
              <option [value]="option">{{ statusMeta[option].label }}</option>
            }
          </select>

          <select
            class="select"
            [ngModel]="customerId()"
            (ngModelChange)="setCustomer($event)"
            aria-label="Filter by customer"
          >
            <option [ngValue]="null">All customers</option>
            @for (customer of customers(); track customer.id) {
              <option [ngValue]="customer.id">{{ customer.name }}</option>
            }
          </select>

          <input
            class="input input-sm"
            style="width: 148px"
            type="date"
            [ngModel]="from()"
            (ngModelChange)="from.set($event)"
            aria-label="Created from date"
          />
          <input
            class="input input-sm"
            style="width: 148px"
            type="date"
            [ngModel]="to()"
            (ngModelChange)="to.set($event)"
            aria-label="Created to date"
          />

          <button
            class="btn btn-sm"
            type="button"
            [class.btn-primary]="overdueOnly()"
            [class.btn-secondary]="!overdueOnly()"
            (click)="overdueOnly.set(!overdueOnly())"
          >
            <app-icon name="clock-alert" [size]="14" />Overdue only
          </button>
        </app-filter-bar>

        <app-data-table
          [columns]="columns"
          [rows]="rows()"
          [actions]="['view', 'edit', 'delete', 'track']"
          [loading]="loading()"
          [pageSize]="8"
          minWidth="1060px"
          emptyTitle="No shipments match these filters"
          emptyMessage="Try clearing the search, dates or status filter — or register a new shipment."
          (action)="onAction($event)"
        >
          <ng-container emptyAction>
            <a class="btn btn-primary btn-sm" routerLink="/shipments/new"><app-icon name="plus" [size]="14" />New shipment</a>
            <button class="btn btn-secondary btn-sm" type="button" (click)="resetFilters()">Clear filters</button>
          </ng-container>
        </app-data-table>
      </div>
    </div>

    <app-drawer
      [open]="!!viewing()"
      title="Shipment details"
      [subtitle]="viewing()?.trackingNumber || ''"
      icon="package-search"
      (close)="viewing.set(null)"
    >
      @if (viewing(); as shipment) {
        <div class="flex items-center justify-between mb-4">
          <app-status-badge [value]="shipment.status" />
          @if (shipment.isOverdue) {
            <span class="chip amber"><app-icon name="clock-alert" [size]="12" />Overdue</span>
          }
        </div>

        <div class="card" style="border-color: var(--line); box-shadow: none">
          <div class="card-body" style="padding: 14px 16px">
            <div class="profile-card">
              <span class="avatar lg">{{ customerInitials(shipment) }}</span>
              <span>
                <strong>{{ shipment.customer.name }}</strong>
                <span>{{ shipment.customer.company || 'Individual customer' }} · {{ shipment.customer.phone }}</span>
              </span>
            </div>
          </div>
        </div>

        <div class="grid cols-2 mt-4" style="gap: 12px">
          <div class="card pad" style="padding: 14px">
            <span class="xs caps muted">Origin hub</span>
            <div class="strong mt-1" style="font-size: 13px">{{ shipment.originHub.name }}</div>
            <div class="xs muted">{{ shipment.originHub.city }}</div>
          </div>
          <div class="card pad" style="padding: 14px">
            <span class="xs caps muted">Destination</span>
            <div class="strong mt-1" style="font-size: 13px">{{ shipment.destinationCity }}</div>
            <div class="xs muted">{{ shipment.destinationAddress }}</div>
          </div>
        </div>

        <div class="detail-list mt-4">
          <div class="detail-row"><span class="dl">Service</span><span class="dv"><app-status-badge [value]="shipment.service" kind="service" /></span></div>
          <div class="detail-row"><span class="dl">Driver</span><span class="dv">{{ shipment.driver?.name || 'Unassigned' }}</span></div>
          <div class="detail-row"><span class="dl">Driver status</span><span class="dv">{{ shipment.driver ? driverLabel(shipment.driver.availability) : '—' }}</span></div>
          <div class="detail-row"><span class="dl">Weight</span><span class="dv">{{ shipment.weight }} kg</span></div>
          <div class="detail-row"><span class="dl">Pieces</span><span class="dv">{{ shipment.pieces }}</span></div>
          <div class="detail-row"><span class="dl">Created</span><span class="dv">{{ formatDate(shipment.createdDate) }}</span></div>
          <div class="detail-row"><span class="dl">Expected delivery</span><span class="dv">{{ formatDate(shipment.expectedDeliveryDate) }}</span></div>
          <div class="detail-row"><span class="dl">Last update</span><span class="dv">{{ formatDateTime(shipment.updatedAt) }}</span></div>
          @if (shipment.notes) {
            <div class="detail-row"><span class="dl">Notes</span><span class="dv">{{ shipment.notes }}</span></div>
          }
        </div>

        <div class="notice mt-4 tone-indigo">
          <app-icon name="info" [size]="15" />
          <span>Status changes are recorded through tracking events. Open the tracking timeline to see the full audit history.</span>
        </div>

      }
      @if (viewing(); as shipment) {
        <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end; flex-wrap: wrap">
          <button class="btn btn-secondary" type="button" (click)="viewing.set(null)">Close</button>
          <a class="btn btn-secondary" [routerLink]="['/shipments', shipment.id, 'edit']">
            <app-icon name="pencil" [size]="15" />Edit
          </a>
          <a class="btn btn-primary" [routerLink]="['/tracking', shipment.trackingNumber]">
            <app-icon name="navigation" [size]="15" />Track shipment
          </a>
        </div>
      }
    </app-drawer>

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete shipment?"
      [message]="'This permanently removes ' + (deleteTarget()?.trackingNumber || 'this shipment') + ' and all of its tracking events. This action cannot be undone.'"
      confirmLabel="Delete shipment"
      icon="trash-2"
      tone="red"
      [busy]="deleting()"
      (cancel)="deleteTarget.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
})
export class ShipmentsPage {
  private readonly shipmentService = inject(ShipmentService);
  private readonly customerService = inject(CustomerService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;
  readonly statuses = SHIPMENT_STATUSES;
  readonly statusMeta = SHIPMENT_STATUS_META;

  readonly all = signal<ShipmentView[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly status = signal<ShipmentStatus | ''>('');
  readonly customerId = signal<number | null>(null);
  readonly from = signal('');
  readonly to = signal('');
  readonly overdueOnly = signal(false);

  readonly viewing = signal<ShipmentView | null>(null);
  readonly deleteTarget = signal<ShipmentView | null>(null);
  readonly deleting = signal(false);

  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    const status = this.status();
    const customerId = this.customerId();
    const from = this.from();
    const to = this.to();
    const overdueOnly = this.overdueOnly();

    return this.all().filter((shipment) => {
      if (status && shipment.status !== status) return false;
      if (customerId && shipment.customerId !== customerId) return false;
      if (from && shipment.createdDate < from) return false;
      if (to && shipment.createdDate > to) return false;
      if (overdueOnly && !shipment.isOverdue) return false;
      if (!search) return true;
      return [
        shipment.trackingNumber,
        shipment.customer.name,
        shipment.customer.company ?? '',
        shipment.originHub.name,
        shipment.destinationCity,
        shipment.destinationAddress,
        shipment.driver?.name ?? '',
        shipment.statusLabel,
        shipment.service,
      ]
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
  });

  readonly rows = computed<ShipmentRow[]>(() =>
    this.filtered().map((shipment) => ({
      id: shipment.id,
      trackingNumber: shipment.trackingNumber,
      customerName: shipment.customer.name,
      customerCompany: shipment.customer.company ?? '',
      originHubName: shipment.originHub.name,
      destinationCity: shipment.destinationCity,
      destinationAddress: shipment.destinationAddress,
      driverName: shipment.driver?.name ?? '',
      service: shipment.service,
      createdDate: shipment.createdDate,
      expectedDeliveryDate: shipment.expectedDeliveryDate,
      status: shipment.status,
      isOverdue: shipment.isOverdue,
      raw: shipment,
    })),
  );

  readonly counts = computed(() => {
    const rows = this.filtered();
    return {
      transit: rows.filter((row) => ['PICKED_UP', 'IN_TRANSIT'].includes(row.status)).length,
      delivered: rows.filter((row) => row.status === 'DELIVERED').length,
      overdue: rows.filter((row) => row.isOverdue).length,
    };
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const q = params.get('q');
      if (q !== null) this.search.set(q);
      const status = params.get('status');
      if (status && isShipmentStatus(status)) this.status.set(status);
      if (params.get('overdue') === '1') this.overdueOnly.set(true);
      const customer = Number(params.get('customer'));
      if (customer) this.customerId.set(customer);
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      shipments: this.shipmentService.getShipmentViews(),
      customers: this.customerService.list(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ shipments, customers }) => {
          this.all.set(shipments);
          this.customers.set(customers);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  setStatus(value: string): void {
    this.status.set(isShipmentStatus(value) ? value : '');
  }

  setCustomer(value: number | string | null): void {
    this.customerId.set(value === null || value === '' ? null : Number(value));
  }

  resetFilters(): void {
    this.search.set('');
    this.status.set('');
    this.customerId.set(null);
    this.from.set('');
    this.to.set('');
    this.overdueOnly.set(false);
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  onAction(event: { type: TableActionType; row: ShipmentRow }): void {
    const shipment = event.row.raw;
    switch (event.type) {
      case 'view':
        this.viewing.set(shipment);
        break;
      case 'edit':
        void this.router.navigate(['/shipments', shipment.id, 'edit']);
        break;
      case 'delete':
        this.deleteTarget.set(shipment);
        break;
      case 'track':
        void this.router.navigate(['/tracking', shipment.trackingNumber]);
        break;
    }
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.shipmentService
      .delete(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.all.update((rows) => rows.filter((row) => row.id !== target.id));
          this.deleteTarget.set(null);
          this.deleting.set(false);
          this.toast.success('Shipment deleted', `${target.trackingNumber} and its tracking events were removed.`);
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.toast.error('Could not delete shipment', errorMessage(error));
        },
      });
  }

  exportCsv(): void {
    const rows = this.rows().map((row) => ({
      Tracking: row.trackingNumber,
      Customer: row.customerName,
      Company: row.customerCompany,
      OriginHub: row.originHubName,
      Destination: row.destinationCity,
      Address: row.destinationAddress,
      Driver: row.driverName,
      Service: row.service,
      Created: row.createdDate,
      ExpectedDelivery: row.expectedDeliveryDate,
      Status: row.status,
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'Adjust the filters so at least one shipment is visible.');
      return;
    }
    downloadCsv(`logitrack-shipments-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    this.toast.success('Export ready', `${rows.length} shipments exported to CSV.`);
  }

  customerInitials(shipment: ShipmentView): string {
    return shipment.customer.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  driverLabel(value: string): string {
    return DRIVER_STATUS_META[value as keyof typeof DRIVER_STATUS_META]?.label ?? value;
  }

  formatDate(value: string): string {
    return formatDate(value);
  }

  formatDateTime(value: string): string {
    return formatDateTime(value);
  }

  serviceLabel(value: string): string {
    return SERVICE_META[value as keyof typeof SERVICE_META]?.label ?? value;
  }
}
