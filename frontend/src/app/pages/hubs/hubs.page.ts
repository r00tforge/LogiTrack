import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Driver, Hub, HubPayload, ShipmentView } from '../../core/models';
import { DriverService } from '../../core/services/driver.service';
import { errorMessage } from '../../core/services/api.service';
import { HubService } from '../../core/services/hub.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, formatDate, formatNumber } from '../../core/utils/format';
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

interface HubRow {
  id: number;
  code: string;
  name: string;
  city: string;
  address: string;
  contactNumber: string;
  manager: string;
  capacity: number;
  drivers: number;
  shipments: number;
  createdAt: string;
}

const COLUMNS: TableColumn[] = [
  { key: 'name', label: 'Hub', type: 'user', subKey: 'code' },
  { key: 'city', label: 'City' },
  { key: 'manager', label: 'Manager', empty: 'Unassigned' },
  { key: 'contactNumber', label: 'Contact' },
  { key: 'capacity', label: 'Capacity', type: 'number', align: 'right' },
  { key: 'drivers', label: 'Drivers', type: 'number', align: 'right' },
  { key: 'shipments', label: 'Shipments', type: 'number', align: 'right' },
  { key: 'actions', label: '', type: 'actions', width: '110px' },
];

@Component({
  selector: 'app-hubs',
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
        title="Hubs"
        subtitle="The physical nodes of the network. Track capacity, contacts and the shipments originating from each hub."
      >
        <button class="btn btn-secondary" type="button" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export
        </button>
        <button class="btn btn-primary" type="button" (click)="openCreate()">
          <app-icon name="plus" [size]="16" />Add hub
        </button>
      </app-page-header>

      <div class="grid cols-4 mb">
        <app-summary-card label="Total hubs" [value]="all().length" icon="warehouse" tone="indigo" hint="Active network nodes" />
        <app-summary-card label="Total capacity" [value]="capacityLabel()" icon="layers" tone="violet" hint="Parcels per day" />
        <app-summary-card label="Fleet assigned" [value]="counts().drivers" icon="user-check" tone="cyan" hint="Drivers based at hubs" />
        <app-summary-card label="Origin shipments" [value]="counts().shipments" icon="package" tone="green" hint="Dispatched from all hubs" />
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1"><strong>Hubs could not be loaded</strong><p>{{ error() }}</p></div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="card flush">
        <app-filter-bar
          [search]="search()"
          placeholder="Search hub name, code, city, manager…"
          [resultText]="filtered().length + ' hub' + (filtered().length === 1 ? '' : 's')"
          (searchChange)="search.set($event)"
          (reset)="resetFilters()"
        >
          <select class="select" [ngModel]="cityFilter()" (ngModelChange)="cityFilter.set($event)" aria-label="Filter by city">
            <option value="">All cities</option>
            @for (city of cities(); track city) {
              <option [value]="city">{{ city }}</option>
            }
          </select>
          <select class="select" [ngModel]="sortBy()" (ngModelChange)="sortBy.set($event)" aria-label="Sort hubs">
            <option value="name">Name</option>
            <option value="capacity">Capacity</option>
            <option value="shipments">Shipments</option>
          </select>
        </app-filter-bar>

        <app-data-table
          [columns]="columns"
          [rows]="rows()"
          [actions]="['view', 'edit', 'delete']"
          [loading]="loading()"
          [pageSize]="8"
          minWidth="1020px"
          emptyTitle="No hubs found"
          emptyMessage="Try a different search or city, or add a new hub to the network."
          (action)="onAction($event)"
        >
          <ng-container emptyAction>
            <button class="btn btn-primary btn-sm" type="button" (click)="openCreate()">
              <app-icon name="plus" [size]="14" />Add hub
            </button>
          </ng-container>
        </app-data-table>
      </div>
    </div>

    <app-drawer
      [open]="formOpen()"
      [title]="editingId() ? 'Edit hub' : 'Add hub'"
      [subtitle]="editingId() ? 'Update facility details and capacity.' : 'Register a new facility in the network.'"
      icon="warehouse"
      (close)="closeForm()"
    >
      <form id="hubForm" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <app-field label="Hub code" [required]="true" [error]="fieldError('code')" hint="Short unique code, e.g. HUB-DEL.">
            <input class="input mono" type="text" formControlName="code" placeholder="HUB-DEL" autocomplete="off" />
          </app-field>
          <app-field label="City" [required]="true" [error]="fieldError('city')">
            <input class="input" type="text" formControlName="city" placeholder="New Delhi" autocomplete="off" />
          </app-field>
          <app-field label="Hub name" [required]="true" [error]="fieldError('name')" [spanTwo]="true">
            <input class="input" type="text" formControlName="name" placeholder="Delhi NCR Distribution Hub" autocomplete="off" />
          </app-field>
          <app-field label="Contact number" [required]="true" [error]="fieldError('contactNumber')">
            <input class="input" type="tel" formControlName="contactNumber" maxlength="15" placeholder="+91 11 4000 0000" autocomplete="off" />
          </app-field>
          <app-field label="Manager" [error]="fieldError('manager')">
            <input class="input" type="text" formControlName="manager" placeholder="Facility manager name" autocomplete="off" />
          </app-field>
          <app-field label="Daily capacity" [error]="fieldError('capacity')" hint="Maximum parcels handled per day.">
            <input class="input" type="number" min="1" max="1000000" formControlName="capacity" placeholder="18000" />
          </app-field>
          <app-field label="Address" [required]="true" [error]="fieldError('address')" [spanTwo]="true">
            <textarea class="textarea" formControlName="address" rows="3" placeholder="Street, industrial area, city and postal code"></textarea>
          </app-field>
        </div>
      </form>

      <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
        <button class="btn btn-secondary" type="button" (click)="closeForm()" [disabled]="saving()">Cancel</button>
        <button class="btn btn-primary" type="submit" form="hubForm" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="15" class="spin" />
          } @else {
            <app-icon name="save" [size]="15" />
          }
          {{ saving() ? 'Saving…' : editingId() ? 'Save changes' : 'Add hub' }}
        </button>
      </div>
    </app-drawer>

    <app-drawer [open]="!!viewing()" title="Hub details" [subtitle]="viewing()?.code || ''" icon="warehouse" (close)="viewing.set(null)">
      @if (viewing(); as hub) {
        <div class="profile-card">
          <span class="avatar xl tone-violet">{{ hub.code.slice(-3) }}</span>
          <span>
            <strong>{{ hub.name }}</strong>
            <span>{{ hub.city }} · {{ hub.manager || 'No manager assigned' }}</span>
          </span>
        </div>

        <div class="detail-list mt-4">
          <div class="detail-row"><span class="dl">Hub code</span><span class="dv mono">{{ hub.code }}</span></div>
          <div class="detail-row"><span class="dl">Contact</span><span class="dv">{{ hub.contactNumber }}</span></div>
          <div class="detail-row"><span class="dl">Manager</span><span class="dv">{{ hub.manager || '—' }}</span></div>
          <div class="detail-row"><span class="dl">Daily capacity</span><span class="dv">{{ formatNumber(hub.capacity) }} parcels</span></div>
          <div class="detail-row"><span class="dl">Address</span><span class="dv">{{ hub.address }}</span></div>
          <div class="detail-row"><span class="dl">Operating since</span><span class="dv">{{ formatDate(hub.createdAt) }}</span></div>
        </div>

        <div class="grid cols-3 mt-4" style="gap: 10px">
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-indigo" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="package" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ originShipments(hub.id).length }}</div>
            <div class="xs muted">Origin loads</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-cyan" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="user-check" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ hubDrivers(hub.id).length }}</div>
            <div class="xs muted">Drivers</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-green" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="truck" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ activeAtHub(hub.id) }}</div>
            <div class="xs muted">Active</div>
          </div>
        </div>

        <div class="card-head" style="padding: 20px 0 6px">
          <div class="card-title" style="font-size: 13px"><app-icon name="package" [size]="16" />Recent origin shipments</div>
          <a class="card-link" routerLink="/shipments">View registry</a>
        </div>
        @for (shipment of originShipments(hub.id).slice(0, 4); track shipment.id) {
          <a class="task-row" [routerLink]="['/tracking', shipment.trackingNumber]">
            <span class="tr-ico tone-indigo"><app-icon name="package-check" [size]="15" /></span>
            <span class="flex-1" style="min-width: 0">
              <strong class="mono">{{ shipment.trackingNumber }}</strong>
              <span>{{ shipment.customer.name }} → {{ shipment.destinationCity }}</span>
            </span>
            <app-status-badge [value]="shipment.status" />
          </a>
        } @empty {
          <div class="empty compact" style="padding: 20px">
            <h3>No origin shipments</h3>
            <p>No shipments have been dispatched from this hub yet.</p>
          </div>
        }

      }
      @if (viewing(); as hub) {
        <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
          <button class="btn btn-secondary" type="button" (click)="viewing.set(null)">Close</button>
          <button class="btn btn-primary" type="button" (click)="editFromView(hub)">
            <app-icon name="pencil" [size]="15" />Edit hub
          </button>
        </div>
      }
    </app-drawer>

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete hub?"
      [message]="deleteMessage()"
      confirmLabel="Delete hub"
      icon="trash-2"
      tone="red"
      [busy]="deleting()"
      (cancel)="deleteTarget.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
})
export class HubsPage {
  private readonly hubService = inject(HubService);
  private readonly driverService = inject(DriverService);
  private readonly shipmentService = inject(ShipmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;

  readonly all = signal<Hub[]>([]);
  readonly drivers = signal<Driver[]>([]);
  readonly shipments = signal<ShipmentView[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly cityFilter = signal('');
  readonly sortBy = signal<'name' | 'capacity' | 'shipments'>('name');

  readonly viewing = signal<Hub | null>(null);
  readonly deleteTarget = signal<Hub | null>(null);
  readonly deleting = signal(false);

  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(16)]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    city: ['', [Validators.required, Validators.maxLength(80)]],
    address: ['', [Validators.required, Validators.maxLength(220)]],
    contactNumber: ['', [Validators.required, Validators.maxLength(15), Validators.pattern(/^[0-9+ -]{7,15}$/)]],
    manager: ['', [Validators.maxLength(80)]],
    capacity: [null as number | null, [Validators.min(1), Validators.max(1000000)]],
  });

  readonly cities = computed(() => [...new Set(this.all().map((hub) => hub.city))].sort());

  readonly counts = computed(() => ({
    drivers: this.drivers().length,
    shipments: this.shipments().length,
  }));

  readonly capacityLabel = computed(() => {
    const total = this.all().reduce((sum, hub) => sum + (hub.capacity ?? 0), 0);
    return formatNumber(total);
  });

  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    const city = this.cityFilter();
    return this.all().filter((hub) => {
      if (city && hub.city !== city) return false;
      if (!search) return true;
      return [hub.code, hub.name, hub.city, hub.address, hub.contactNumber, hub.manager ?? '']
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
  });

  readonly rows = computed<HubRow[]>(() => {
    const sortKey = this.sortBy();
    return this.filtered()
      .map((hub) => ({
        id: hub.id,
        code: hub.code,
        name: hub.name,
        city: hub.city,
        address: hub.address,
        contactNumber: hub.contactNumber,
        manager: hub.manager ?? '',
        capacity: hub.capacity ?? 0,
        drivers: this.hubDrivers(hub.id).length,
        shipments: this.originShipments(hub.id).length,
        createdAt: hub.createdAt,
      }))
      .sort((a, b) => {
        if (sortKey === 'capacity') return b.capacity - a.capacity;
        if (sortKey === 'shipments') return b.shipments - a.shipments;
        return a.name.localeCompare(b.name);
      });
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      hubs: this.hubService.list(),
      drivers: this.driverService.list(),
      shipments: this.shipmentService.getShipmentViews(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ hubs, drivers, shipments }) => {
          this.all.set(hubs);
          this.drivers.set(drivers);
          this.shipments.set(shipments);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  resetFilters(): void {
    this.search.set('');
    this.cityFilter.set('');
    this.sortBy.set('name');
  }

  hubDrivers(hubId: number): Driver[] {
    return this.drivers().filter((driver) => driver.hubId === hubId);
  }

  originShipments(hubId: number): ShipmentView[] {
    return this.shipments().filter((shipment) => shipment.originHubId === hubId);
  }

  activeAtHub(hubId: number): number {
    return this.originShipments(hubId).filter((shipment) => shipment.status !== 'DELIVERED')
      .length;
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      code: 'HUB-',
      name: '',
      city: '',
      address: '',
      contactNumber: '',
      manager: '',
      capacity: 12000,
    });
    this.formOpen.set(true);
  }

  openEdit(hub: Hub): void {
    this.editingId.set(hub.id);
    this.form.reset({
      code: hub.code,
      name: hub.name,
      city: hub.city,
      address: hub.address,
      contactNumber: hub.contactNumber,
      manager: hub.manager ?? '',
      capacity: hub.capacity ?? null,
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.form.reset();
  }

  editFromView(hub: Hub): void {
    this.viewing.set(null);
    this.openEdit(hub);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning('Check the hub form', 'Required facility details are missing.');
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const payload: HubPayload = {
      code: (value.code ?? '').trim().toUpperCase(),
      name: (value.name ?? '').trim(),
      city: (value.city ?? '').trim(),
      address: (value.address ?? '').trim(),
      contactNumber: (value.contactNumber ?? '').trim(),
      manager: value.manager?.trim() || undefined,
      capacity: value.capacity ? Number(value.capacity) : undefined,
    };
    const id = this.editingId();
    const request$ = id ? this.hubService.update(id, payload) : this.hubService.create(payload);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (hub) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Hub updated' : 'Hub added', `${hub.name} was saved to the network.`);
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error('Could not save hub', errorMessage(error));
      },
    });
  }

  onAction(event: { type: TableActionType; row: HubRow }): void {
    const hub = this.all().find((item) => item.id === event.row.id);
    if (!hub) return;
    if (event.type === 'view') this.viewing.set(hub);
    if (event.type === 'edit') this.openEdit(hub);
    if (event.type === 'delete') this.deleteTarget.set(hub);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.hubService
      .delete(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.toast.success('Hub deleted', `${target.name} was removed from the network.`);
          this.load();
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.toast.error('Could not delete hub', errorMessage(error));
        },
      });
  }

  deleteMessage(): string {
    const target = this.deleteTarget();
    if (!target) return '';
    const linked = this.originShipments(target.id).length;
    if (linked) {
      return `${target.name} is the origin hub for ${linked} shipment${linked === 1 ? '' : 's'}. Reassign those shipments before deleting this hub.`;
    }
    return `${target.name} will be permanently removed from the network. This cannot be undone.`;
  }

  exportCsv(): void {
    const rows = this.rows().map((row) => ({
      Code: row.code,
      Name: row.name,
      City: row.city,
      Manager: row.manager,
      Contact: row.contactNumber,
      Address: row.address,
      Capacity: row.capacity,
      Drivers: row.drivers,
      Shipments: row.shipments,
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'Adjust the filters so at least one hub is visible.');
      return;
    }
    downloadCsv(`logitrack-hubs-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    this.toast.success('Export ready', `${rows.length} hubs exported to CSV.`);
  }

  fieldError(name: string): string {
    const control = this.form.get(name);
    if (!control || !(control.touched || control.dirty)) return '';
    if (control.errors?.['required']) return 'This field is required.';
    if (control.errors?.['pattern']) return 'Phone must be 7-15 digits (numbers, +, space or -).';
    if (control.errors?.['maxlength']) return `Keep this under ${control.errors['maxlength'].requiredLength} characters.`;
    if (control.errors?.['min']) return `Enter a value of at least ${control.errors['min'].min}.`;
    if (control.errors?.['max']) return `Enter a value no higher than ${control.errors['max'].max}.`;
    return '';
  }

  formatDate(value: string): string {
    return formatDate(value);
  }

  formatNumber(value: number | null | undefined): string {
    return formatNumber(value);
  }
}
