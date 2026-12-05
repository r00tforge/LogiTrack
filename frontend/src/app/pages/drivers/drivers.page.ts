import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  DRIVER_STATUS_META,
  Driver,
  DriverAvailability,
  DriverPayload,
  Hub,
  ShipmentView,
} from '../../core/models';
import { DriverService } from '../../core/services/driver.service';
import { errorMessage } from '../../core/services/api.service';
import { HubService } from '../../core/services/hub.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, formatDate, initials } from '../../core/utils/format';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { DrawerComponent } from '../../shared/components/drawer.component';
import { FilterBarComponent } from '../../shared/components/filter-bar.component';
import { FormFieldComponent } from '../../shared/components/form-field.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { SummaryCardComponent } from '../../shared/components/summary-card.component';
import { TableActionType, TableColumn } from '../../shared/components/table.model';

interface DriverRow {
  id: number;
  name: string;
  code: string;
  phone: string;
  licenseNumber: string;
  hubName: string;
  availability: DriverAvailability;
  activeShipments: number;
  createdAt: string;
}

const COLUMNS: TableColumn[] = [
  { key: 'name', label: 'Driver', type: 'user', subKey: 'code' },
  { key: 'phone', label: 'Contact', subKey: 'licenseNumber' },
  { key: 'hubName', label: 'Base hub', empty: 'Unassigned' },
  { key: 'availability', label: 'Availability', type: 'badge', badgeKind: 'driver' },
  { key: 'activeShipments', label: 'Active loads', type: 'number', align: 'right' },
  { key: 'createdAt', label: 'Added', type: 'date' },
  { key: 'actions', label: '', type: 'actions', width: '110px' },
];

const AVAILABILITIES: DriverAvailability[] = ['AVAILABLE', 'ON_DUTY', 'OFF_DUTY'];

@Component({
  selector: 'app-drivers',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    SummaryCardComponent,
    DataTableComponent,
    FilterBarComponent,
    DrawerComponent,
    ConfirmDialogComponent,
    FormFieldComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Network"
        title="Drivers"
        subtitle="Manage the delivery fleet, availability and hub assignments. Driver status drives dispatch decisions."
      >
        <button class="btn btn-secondary" type="button" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export
        </button>
        <button class="btn btn-primary" type="button" (click)="openCreate()">
          <app-icon name="user-plus" [size]="16" />Add driver
        </button>
      </app-page-header>

      <div class="grid cols-4 mb">
        <app-summary-card label="Total drivers" [value]="all().length" icon="user-check" tone="indigo" hint="Across all hubs" />
        <app-summary-card label="Available" [value]="counts().available" icon="circle-check" tone="green" hint="Ready for dispatch" />
        <app-summary-card label="On duty" [value]="counts().onDuty" icon="truck" tone="cyan" hint="Currently on an active load" />
        <app-summary-card label="Off duty" [value]="counts().offDuty" icon="circle-pause" tone="slate" hint="Not dispatchable" />
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1"><strong>Drivers could not be loaded</strong><p>{{ error() }}</p></div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="card flush">
        <app-filter-bar
          [search]="search()"
          placeholder="Search name, code, phone, licence…"
          [resultText]="filtered().length + ' driver' + (filtered().length === 1 ? '' : 's')"
          (searchChange)="search.set($event)"
          (reset)="resetFilters()"
        >
          <select class="select" [ngModel]="availabilityFilter()" (ngModelChange)="setAvailability($event)" aria-label="Filter by availability">
            <option value="">All availability</option>
            @for (option of availabilities; track option) {
              <option [value]="option">{{ statusMeta[option].label }}</option>
            }
          </select>
          <select class="select" [ngModel]="hubFilter()" (ngModelChange)="hubFilter.set($event)" aria-label="Filter by hub">
            <option [ngValue]="null">All hubs</option>
            @for (hub of hubs(); track hub.id) {
              <option [ngValue]="hub.id">{{ hub.name }}</option>
            }
          </select>
        </app-filter-bar>

        <app-data-table
          [columns]="columns"
          [rows]="rows()"
          [actions]="['view', 'edit', 'delete']"
          [loading]="loading()"
          [pageSize]="8"
          minWidth="940px"
          emptyTitle="No drivers found"
          emptyMessage="Try a different search, or add the first driver to your fleet."
          (action)="onAction($event)"
        >
          <ng-container emptyAction>
            <button class="btn btn-primary btn-sm" type="button" (click)="openCreate()">
              <app-icon name="user-plus" [size]="14" />Add driver
            </button>
          </ng-container>
        </app-data-table>
      </div>
    </div>

    <app-drawer
      [open]="formOpen()"
      [title]="editingId() ? 'Edit driver' : 'Add driver'"
      [subtitle]="editingId() ? 'Update fleet details and availability.' : 'Register a new driver in the fleet.'"
      icon="user-plus"
      (close)="closeForm()"
    >
      <form id="driverForm" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <app-field label="Driver code" [required]="true" [error]="fieldError('code')" hint="Short unique code, e.g. DRV-009.">
            <input class="input mono" type="text" formControlName="code" placeholder="DRV-009" autocomplete="off" />
          </app-field>
          <app-field label="Availability" [required]="true" [error]="fieldError('availability')">
            <select class="select" formControlName="availability">
              @for (option of availabilities; track option) {
                <option [value]="option">{{ statusMeta[option].label }}</option>
              }
            </select>
          </app-field>
          <app-field label="Full name" [required]="true" [error]="fieldError('name')" [spanTwo]="true">
            <input class="input" type="text" formControlName="name" placeholder="Driver full name" autocomplete="off" />
          </app-field>
          <app-field label="Phone" [required]="true" [error]="fieldError('phone')">
            <input class="input" type="tel" formControlName="phone" maxlength="15" placeholder="+91 98450 00000" autocomplete="off" />
          </app-field>
          <app-field label="Licence number" [required]="true" [error]="fieldError('licenseNumber')">
            <input class="input mono" type="text" formControlName="licenseNumber" placeholder="KA-01-2024-000000" autocomplete="off" />
          </app-field>
          <app-field label="Base hub" [error]="fieldError('hubId')" hint="Optional. The hub this driver reports to." [spanTwo]="true">
            <select class="select" formControlName="hubId">
              <option [ngValue]="null">Unassigned</option>
              @for (hub of hubs(); track hub.id) {
                <option [ngValue]="hub.id">{{ hub.name }} — {{ hub.city }}</option>
              }
            </select>
          </app-field>
        </div>
      </form>

      <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
        <button class="btn btn-secondary" type="button" (click)="closeForm()" [disabled]="saving()">Cancel</button>
        <button class="btn btn-primary" type="submit" form="driverForm" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="15" class="spin" />
          } @else {
            <app-icon name="save" [size]="15" />
          }
          {{ saving() ? 'Saving…' : editingId() ? 'Save changes' : 'Add driver' }}
        </button>
      </div>
    </app-drawer>

    <app-drawer [open]="!!viewing()" title="Driver profile" [subtitle]="viewing()?.code || ''" icon="user-check" (close)="viewing.set(null)">
      @if (viewing(); as driver) {
        <div class="profile-card">
          <span class="avatar xl">{{ initials(driver.name) }}</span>
          <span>
            <strong>{{ driver.name }}</strong>
            <span>{{ hubName(driver.hubId) }}</span>
            <div class="mt-2"><app-status-badge [value]="driver.availability" kind="driver" /></div>
          </span>
        </div>

        <div class="detail-list mt-4">
          <div class="detail-row"><span class="dl">Driver code</span><span class="dv mono">{{ driver.code }}</span></div>
          <div class="detail-row"><span class="dl">Phone</span><span class="dv">{{ driver.phone }}</span></div>
          <div class="detail-row"><span class="dl">Licence</span><span class="dv mono">{{ driver.licenseNumber }}</span></div>
          <div class="detail-row"><span class="dl">Base hub</span><span class="dv">{{ hubName(driver.hubId) }}</span></div>
          <div class="detail-row"><span class="dl">Added</span><span class="dv">{{ formatDate(driver.createdAt) }}</span></div>
        </div>

        <div class="grid cols-3 mt-4" style="gap: 10px">
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-indigo" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="package" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ linkedShipments(driver.id).length }}</div>
            <div class="xs muted">Total loads</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-cyan" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="truck" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ activeShipments(driver.id) }}</div>
            <div class="xs muted">Active</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-green" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="circle-check" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ completedShipments(driver.id) }}</div>
            <div class="xs muted">Delivered</div>
          </div>
        </div>

        <div class="card-head" style="padding: 20px 0 6px">
          <div class="card-title" style="font-size: 13px"><app-icon name="package" [size]="16" />Assigned shipments</div>
          <a class="card-link" routerLink="/shipments">View registry</a>
        </div>
        @for (shipment of linkedShipments(driver.id).slice(0, 4); track shipment.id) {
          <a class="task-row" [routerLink]="['/tracking', shipment.trackingNumber]">
            <span class="tr-ico tone-indigo"><app-icon name="package-check" [size]="15" /></span>
            <span class="flex-1" style="min-width: 0">
              <strong class="mono">{{ shipment.trackingNumber }}</strong>
              <span>{{ shipment.destinationCity }} · {{ shipment.statusLabel }}</span>
            </span>
            <app-status-badge [value]="shipment.status" />
          </a>
        } @empty {
          <div class="empty compact" style="padding: 20px">
            <h3>No assigned shipments</h3>
            <p>This driver has no shipment records.</p>
          </div>
        }

      }
      @if (viewing(); as driver) {
        <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
          <button class="btn btn-secondary" type="button" (click)="viewing.set(null)">Close</button>
          <button class="btn btn-primary" type="button" (click)="editFromView(driver)">
            <app-icon name="pencil" [size]="15" />Edit driver
          </button>
        </div>
      }
    </app-drawer>

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete driver?"
      [message]="deleteMessage()"
      confirmLabel="Delete driver"
      icon="trash-2"
      tone="red"
      [busy]="deleting()"
      (cancel)="deleteTarget.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
})
export class DriversPage {
  private readonly driverService = inject(DriverService);
  private readonly hubService = inject(HubService);
  private readonly shipmentService = inject(ShipmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;
  readonly availabilities = AVAILABILITIES;
  readonly statusMeta = DRIVER_STATUS_META;

  readonly all = signal<Driver[]>([]);
  readonly hubs = signal<Hub[]>([]);
  readonly shipments = signal<ShipmentView[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly availabilityFilter = signal<DriverAvailability | ''>('');
  readonly hubFilter = signal<number | null>(null);

  readonly viewing = signal<Driver | null>(null);
  readonly deleteTarget = signal<Driver | null>(null);
  readonly deleting = signal(false);

  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(16)]],
    name: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.maxLength(15), Validators.pattern(/^[0-9+ -]{7,15}$/)]],
    licenseNumber: ['', [Validators.required, Validators.maxLength(30)]],
    availability: ['AVAILABLE' as DriverAvailability, [Validators.required]],
    hubId: [null as number | null],
  });

  readonly counts = computed(() => {
    const rows = this.all();
    return {
      available: rows.filter((driver) => driver.availability === 'AVAILABLE').length,
      onDuty: rows.filter((driver) => driver.availability === 'ON_DUTY').length,
      offDuty: rows.filter((driver) => driver.availability === 'OFF_DUTY').length,
    };
  });

  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    const availability = this.availabilityFilter();
    const hubId = this.hubFilter();
    return this.all().filter((driver) => {
      if (availability && driver.availability !== availability) return false;
      if (hubId && driver.hubId !== hubId) return false;
      if (!search) return true;
      return [driver.code, driver.name, driver.phone, driver.licenseNumber, this.hubName(driver.hubId)]
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
  });

  readonly rows = computed<DriverRow[]>(() =>
    this.filtered().map((driver) => ({
      id: driver.id,
      name: driver.name,
      code: driver.code,
      phone: driver.phone,
      licenseNumber: driver.licenseNumber,
      hubName: this.hubName(driver.hubId),
      availability: driver.availability,
      activeShipments: this.activeShipments(driver.id),
      createdAt: driver.createdAt,
    })),
  );

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      drivers: this.driverService.list(),
      hubs: this.hubService.list(),
      shipments: this.shipmentService.getShipmentViews(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ drivers, hubs, shipments }) => {
          this.all.set(drivers);
          this.hubs.set(hubs);
          this.shipments.set(shipments);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  setAvailability(value: string): void {
    this.availabilityFilter.set(AVAILABILITIES.includes(value as DriverAvailability) ? (value as DriverAvailability) : '');
  }

  resetFilters(): void {
    this.search.set('');
    this.availabilityFilter.set('');
    this.hubFilter.set(null);
  }

  hubName(hubId: number | null | undefined): string {
    if (!hubId) return 'Unassigned';
    return this.hubs().find((hub) => hub.id === hubId)?.name ?? 'Unassigned';
  }

  linkedShipments(driverId: number): ShipmentView[] {
    return this.shipments().filter((shipment) => shipment.driverId === driverId);
  }

  activeShipments(driverId: number): number {
    return this.linkedShipments(driverId).filter((shipment) => shipment.status !== 'DELIVERED').length;
  }

  completedShipments(driverId: number): number {
    return this.linkedShipments(driverId).filter((shipment) => shipment.status === 'DELIVERED').length;
  }

  openCreate(): void {
    this.editingId.set(null);
    const nextNumber = Math.max(0, ...this.all().map((driver) => driver.id)) + 1;
    this.form.reset({
      code: `DRV-${String(nextNumber).padStart(3, '0')}`,
      name: '',
      phone: '',
      licenseNumber: '',
      availability: 'AVAILABLE',
      hubId: this.hubs()[0]?.id ?? null,
    });
    this.formOpen.set(true);
  }

  openEdit(driver: Driver): void {
    this.editingId.set(driver.id);
    this.form.reset({
      code: driver.code,
      name: driver.name,
      phone: driver.phone,
      licenseNumber: driver.licenseNumber,
      availability: driver.availability,
      hubId: driver.hubId ?? null,
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.form.reset();
  }

  editFromView(driver: Driver): void {
    this.viewing.set(null);
    this.openEdit(driver);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning('Check the driver form', 'Required fleet details are missing.');
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const payload: DriverPayload = {
      code: (value.code ?? '').trim().toUpperCase(),
      name: (value.name ?? '').trim(),
      phone: (value.phone ?? '').trim(),
      licenseNumber: (value.licenseNumber ?? '').trim().toUpperCase(),
      availability: value.availability ?? 'AVAILABLE',
      hubId: value.hubId ? Number(value.hubId) : null,
    };
    const id = this.editingId();
    const request$ = id ? this.driverService.update(id, payload) : this.driverService.create(payload);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (driver) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Driver updated' : 'Driver added', `${driver.name} was saved to the fleet.`);
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error('Could not save driver', errorMessage(error));
      },
    });
  }

  onAction(event: { type: TableActionType; row: DriverRow }): void {
    const driver = this.all().find((item) => item.id === event.row.id);
    if (!driver) return;
    if (event.type === 'view') this.viewing.set(driver);
    if (event.type === 'edit') this.openEdit(driver);
    if (event.type === 'delete') this.deleteTarget.set(driver);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.driverService
      .delete(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.toast.success('Driver deleted', `${target.name} was removed from the fleet.`);
          this.load();
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.toast.error('Could not delete driver', errorMessage(error));
        },
      });
  }

  deleteMessage(): string {
    const target = this.deleteTarget();
    if (!target) return '';
    const linked = this.linkedShipments(target.id).length;
    if (linked) {
      return `${target.name} is assigned to ${linked} shipment${linked === 1 ? '' : 's'}. Reassign those loads before deleting this driver.`;
    }
    return `${target.name} will be permanently removed from the fleet. This cannot be undone.`;
  }

  exportCsv(): void {
    const rows = this.rows().map((row) => ({
      Code: row.code,
      Name: row.name,
      Phone: row.phone,
      Licence: row.licenseNumber,
      Hub: row.hubName,
      Availability: row.availability,
      ActiveLoads: row.activeShipments,
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'Adjust the filters so at least one driver is visible.');
      return;
    }
    downloadCsv(`logitrack-drivers-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    this.toast.success('Export ready', `${rows.length} drivers exported to CSV.`);
  }

  fieldError(name: string): string {
    const control = this.form.get(name);
    if (!control || !(control.touched || control.dirty)) return '';
    if (control.errors?.['required']) return 'This field is required.';
    if (control.errors?.['pattern']) return 'Phone must be 7-15 digits (numbers, +, space or -).';
    if (control.errors?.['maxlength']) return `Keep this under ${control.errors['maxlength'].requiredLength} characters.`;
    return '';
  }

  initials(name: string): string {
    return initials(name);
  }

  formatDate(value: string): string {
    return formatDate(value);
  }
}
