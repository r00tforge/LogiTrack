import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  CUSTOMER_TYPE_META,
  Customer,
  CustomerPayload,
  CustomerType,
  ShipmentView,
} from '../../core/models';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/services/api.service';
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

interface CustomerRow {
  id: number;
  name: string;
  code: string;
  company: string;
  phone: string;
  email: string;
  type: CustomerType;
  city: string;
  shipmentCount: number;
}

const COLUMNS: TableColumn[] = [
  { key: 'name', label: 'Customer', type: 'user', subKey: 'code' },
  { key: 'company', label: 'Company', empty: 'Individual' },
  { key: 'phone', label: 'Contact', subKey: 'email' },
  { key: 'type', label: 'Type', type: 'badge', badgeKind: 'customer' },
  { key: 'city', label: 'City', empty: '—' },
  { key: 'shipmentCount', label: 'Shipments', type: 'number', align: 'right' },
  { key: 'actions', label: '', type: 'actions', width: '110px' },
];

@Component({
  selector: 'app-customers',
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
        title="Customers"
        subtitle="The consignors behind every shipment. Maintain contact details and review their shipping footprint."
      >
        <button class="btn btn-secondary" type="button" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export
        </button>
        <button class="btn btn-primary" type="button" (click)="openCreate()">
          <app-icon name="user-plus" [size]="16" />Add customer
        </button>
      </app-page-header>

      <div class="grid cols-4 mb">
        <app-summary-card label="Total customers" [value]="all().length" icon="users" tone="indigo" hint="Across all account types" />
        <app-summary-card label="Business accounts" [value]="counts().business" icon="building-2" tone="violet" hint="Company consignors" />
        <app-summary-card label="Individuals" [value]="counts().individual" icon="user-round" tone="cyan" hint="Personal consignors" />
        <app-summary-card label="With active shipments" [value]="counts().active" icon="truck" tone="green" hint="Not yet delivered" />
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1"><strong>Customers could not be loaded</strong><p>{{ error() }}</p></div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="card flush">
        <app-filter-bar
          [search]="search()"
          placeholder="Search name, code, company, email…"
          [resultText]="filtered().length + ' customer' + (filtered().length === 1 ? '' : 's')"
          (searchChange)="search.set($event)"
          (reset)="resetFilters()"
        >
          <select class="select" [ngModel]="typeFilter()" (ngModelChange)="setType($event)" aria-label="Filter by customer type">
            <option value="">All types</option>
            <option value="BUSINESS">Business</option>
            <option value="INDIVIDUAL">Individual</option>
          </select>
          <select class="select" [ngModel]="cityFilter()" (ngModelChange)="cityFilter.set($event)" aria-label="Filter by city">
            <option value="">All cities</option>
            @for (city of cities(); track city) {
              <option [value]="city">{{ city }}</option>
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
          emptyTitle="No customers found"
          emptyMessage="Try a different search, or add the first customer to your network."
          (action)="onAction($event)"
        >
          <ng-container emptyAction>
            <button class="btn btn-primary btn-sm" type="button" (click)="openCreate()">
              <app-icon name="user-plus" [size]="14" />Add customer
            </button>
          </ng-container>
        </app-data-table>
      </div>
    </div>

    <app-drawer
      [open]="formOpen()"
      [title]="editingId() ? 'Edit customer' : 'Add customer'"
      [subtitle]="editingId() ? 'Update the consignor record.' : 'Create a new consignor account.'"
      icon="user-plus"
      (close)="closeForm()"
    >
      <form id="customerForm" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <app-field label="Customer code" [required]="true" [error]="fieldError('code')" hint="Short unique code, e.g. CUS-009.">
            <input class="input mono" type="text" formControlName="code" placeholder="CUS-009" autocomplete="off" />
          </app-field>
          <app-field label="Account type" [required]="true" [error]="fieldError('type')">
            <select class="select" formControlName="type">
              <option value="BUSINESS">Business</option>
              <option value="INDIVIDUAL">Individual</option>
            </select>
          </app-field>
          <app-field label="Full name" [required]="true" [error]="fieldError('name')" [spanTwo]="true">
            <input class="input" type="text" formControlName="name" placeholder="Contact person name" autocomplete="off" />
          </app-field>
          <app-field
            label="Company"
            [required]="form.controls.type.value === 'BUSINESS'"
            [error]="fieldError('company')"
            [spanTwo]="true"
          >
            <input class="input" type="text" formControlName="company" placeholder="Company or trading name" autocomplete="off" />
          </app-field>
          <app-field label="Phone" [required]="true" [error]="fieldError('phone')">
            <input class="input" type="tel" formControlName="phone" maxlength="15" placeholder="+91 98450 21840" autocomplete="off" />
          </app-field>
          <app-field label="Email" [required]="true" [error]="fieldError('email')">
            <input class="input" type="email" formControlName="email" placeholder="name@company.com" autocomplete="off" />
          </app-field>
          <app-field label="City" [error]="fieldError('city')">
            <input class="input" type="text" formControlName="city" placeholder="Bengaluru" autocomplete="off" />
          </app-field>
          <app-field label="Address" [error]="fieldError('address')" [spanTwo]="true">
            <textarea class="textarea" formControlName="address" rows="3" placeholder="Street, area and postal code"></textarea>
          </app-field>
        </div>
      </form>

      <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
        <button class="btn btn-secondary" type="button" (click)="closeForm()" [disabled]="saving()">Cancel</button>
        <button class="btn btn-primary" type="submit" form="customerForm" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="15" class="spin" />
          } @else {
            <app-icon name="save" [size]="15" />
          }
          {{ saving() ? 'Saving…' : editingId() ? 'Save changes' : 'Add customer' }}
        </button>
      </div>
    </app-drawer>

    <app-drawer
      [open]="!!viewing()"
      title="Customer profile"
      [subtitle]="viewing()?.code || ''"
      icon="user-round"
      (close)="viewing.set(null)"
    >
      @if (viewing(); as customer) {
        <div class="profile-card">
          <span class="avatar xl">{{ initials(customer.name) }}</span>
          <span>
            <strong>{{ customer.name }}</strong>
            <span>{{ customer.company || 'Individual customer' }}</span>
            <div class="mt-2"><app-status-badge [value]="customer.type" kind="customer" /></div>
          </span>
        </div>

        <div class="detail-list mt-4">
          <div class="detail-row"><span class="dl">Customer code</span><span class="dv mono">{{ customer.code }}</span></div>
          <div class="detail-row"><span class="dl">Phone</span><span class="dv">{{ customer.phone }}</span></div>
          <div class="detail-row"><span class="dl">Email</span><span class="dv">{{ customer.email }}</span></div>
          <div class="detail-row"><span class="dl">City</span><span class="dv">{{ customer.city || '—' }}</span></div>
          <div class="detail-row"><span class="dl">Address</span><span class="dv">{{ customer.address || '—' }}</span></div>
          <div class="detail-row"><span class="dl">Customer since</span><span class="dv">{{ formatDate(customer.createdAt) }}</span></div>
        </div>

        <div class="grid cols-3 mt-4" style="gap: 10px">
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-indigo" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="package" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ linkedShipments(customer.id).length }}</div>
            <div class="xs muted">Total shipments</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-cyan" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="truck" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ activeShipments(customer.id) }}</div>
            <div class="xs muted">Active</div>
          </div>
          <div class="card pad" style="padding: 12px">
            <div class="mk-ico tone-green" style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center"><app-icon name="circle-check" [size]="15" /></div>
            <div class="strong mt-2" style="font-size: 16px">{{ deliveredShipments(customer.id) }}</div>
            <div class="xs muted">Delivered</div>
          </div>
        </div>

        <div class="card-head" style="padding: 20px 0 6px">
          <div class="card-title" style="font-size: 13px"><app-icon name="package" [size]="16" />Recent shipments</div>
          <a class="card-link" routerLink="/shipments" [queryParams]="{ customer: customer.id }">View all</a>
        </div>
        @for (shipment of linkedShipments(customer.id).slice(0, 4); track shipment.id) {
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
            <h3>No shipments yet</h3>
            <p>This customer has no shipment records.</p>
          </div>
        }

      }
      @if (viewing(); as customer) {
        <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
          <button class="btn btn-secondary" type="button" (click)="viewing.set(null)">Close</button>
          <button class="btn btn-primary" type="button" (click)="editFromView(customer)">
            <app-icon name="pencil" [size]="15" />Edit customer
          </button>
        </div>
      }
    </app-drawer>

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete customer?"
      [message]="deleteMessage()"
      confirmLabel="Delete customer"
      icon="trash-2"
      tone="red"
      [busy]="deleting()"
      (cancel)="deleteTarget.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
})
export class CustomersPage {
  private readonly customerService = inject(CustomerService);
  private readonly shipmentService = inject(ShipmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;
  readonly typeMeta = CUSTOMER_TYPE_META;

  readonly all = signal<Customer[]>([]);
  readonly shipments = signal<ShipmentView[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly typeFilter = signal<CustomerType | ''>('');
  readonly cityFilter = signal('');

  readonly viewing = signal<Customer | null>(null);
  readonly deleteTarget = signal<Customer | null>(null);
  readonly deleting = signal(false);

  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(16)]],
    name: ['', [Validators.required, Validators.maxLength(80)]],
    type: ['BUSINESS' as CustomerType, [Validators.required]],
    company: ['', [Validators.maxLength(120)]],
    phone: ['', [Validators.required, Validators.maxLength(15), Validators.pattern(/^[0-9+ -]{7,15}$/)]],
    email: ['', [Validators.required, Validators.email]],
    address: ['', [Validators.maxLength(220)]],
    city: ['', [Validators.maxLength(80)]],
  });

  readonly cities = computed(() =>
    [...new Set(this.all().map((customer) => customer.city).filter((city): city is string => !!city))].sort(),
  );

  readonly counts = computed(() => {
    const rows = this.all();
    return {
      business: rows.filter((customer) => customer.type === 'BUSINESS').length,
      individual: rows.filter((customer) => customer.type === 'INDIVIDUAL').length,
      active: rows.filter((customer) =>
        this.shipments().some(
          (shipment) =>
            shipment.customerId === customer.id && shipment.status !== 'DELIVERED',
        ),
      ).length,
    };
  });

  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    const type = this.typeFilter();
    const city = this.cityFilter();
    return this.all().filter((customer) => {
      if (type && customer.type !== type) return false;
      if (city && customer.city !== city) return false;
      if (!search) return true;
      return [customer.code, customer.name, customer.company ?? '', customer.phone, customer.email, customer.city ?? '']
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
  });

  readonly rows = computed<CustomerRow[]>(() =>
    this.filtered().map((customer) => ({
      id: customer.id,
      name: customer.name,
      code: customer.code,
      company: customer.company ?? '',
      phone: customer.phone,
      email: customer.email,
      type: customer.type,
      city: customer.city ?? '',
      shipmentCount: this.linkedShipments(customer.id).length,
    })),
  );

  constructor() {
    this.form.controls.type.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((type) => this.syncCompanyValidator(type === 'BUSINESS'));

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const q = params.get('q');
      if (q) this.search.set(q);
    });

    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      customers: this.customerService.list(),
      shipments: this.shipmentService.getShipmentViews(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ customers, shipments }) => {
          this.all.set(customers);
          this.shipments.set(shipments);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  setType(value: string): void {
    this.typeFilter.set(value === 'BUSINESS' || value === 'INDIVIDUAL' ? value : '');
  }

  resetFilters(): void {
    this.search.set('');
    this.typeFilter.set('');
    this.cityFilter.set('');
  }

  openCreate(): void {
    this.editingId.set(null);
    const nextNumber = Math.max(0, ...this.all().map((customer) => customer.id)) + 1;
    this.form.reset({
      code: `CUS-${String(nextNumber).padStart(3, '0')}`,
      name: '',
      type: 'BUSINESS',
      company: '',
      phone: '',
      email: '',
      address: '',
      city: '',
    });
    this.syncCompanyValidator(true);
    this.formOpen.set(true);
  }

  openEdit(customer: Customer): void {
    this.editingId.set(customer.id);
    this.form.reset({
      code: customer.code,
      name: customer.name,
      type: customer.type,
      company: customer.company ?? '',
      phone: customer.phone,
      email: customer.email,
      address: customer.address ?? '',
      city: customer.city ?? '',
    });
    this.syncCompanyValidator(customer.type === 'BUSINESS');
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.form.reset();
  }

  editFromView(customer: Customer): void {
    this.viewing.set(null);
    this.openEdit(customer);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning('Check the customer form', 'Required contact details are missing or invalid.');
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const payload: CustomerPayload = {
      code: (value.code ?? '').trim().toUpperCase(),
      name: (value.name ?? '').trim(),
      type: value.type ?? 'INDIVIDUAL',
      company: value.company?.trim() || undefined,
      phone: (value.phone ?? '').trim(),
      email: (value.email ?? '').trim(),
      address: value.address?.trim() || undefined,
      city: value.city?.trim() || undefined,
    };
    const id = this.editingId();
    const request$ = id ? this.customerService.update(id, payload) : this.customerService.create(payload);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (customer) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Customer updated' : 'Customer added', `${customer.name} is ready for new shipments.`);
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error('Could not save customer', errorMessage(error));
      },
    });
  }

  onAction(event: { type: TableActionType; row: CustomerRow }): void {
    const customer = this.all().find((item) => item.id === event.row.id);
    if (!customer) return;
    if (event.type === 'view') this.viewing.set(customer);
    if (event.type === 'edit') this.openEdit(customer);
    if (event.type === 'delete') this.deleteTarget.set(customer);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.customerService
      .delete(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.toast.success('Customer deleted', `${target.name} was removed from the directory.`);
          this.load();
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.toast.error('Could not delete customer', errorMessage(error));
        },
      });
  }

  deleteMessage(): string {
    const target = this.deleteTarget();
    if (!target) return '';
    const linked = this.linkedShipments(target.id).length;
    if (linked) {
      return `${target.name} has ${linked} linked shipment${linked === 1 ? '' : 's'}. The record cannot be deleted until those shipments are removed or reassigned.`;
    }
    return `${target.name} will be permanently removed from the customer directory. This cannot be undone.`;
  }

  linkedShipments(customerId: number): ShipmentView[] {
    return this.shipments().filter((shipment) => shipment.customerId === customerId);
  }

  activeShipments(customerId: number): number {
    return this.linkedShipments(customerId).filter((shipment) => shipment.status !== 'DELIVERED')
      .length;
  }

  deliveredShipments(customerId: number): number {
    return this.linkedShipments(customerId).filter((shipment) => shipment.status === 'DELIVERED').length;
  }

  exportCsv(): void {
    const rows = this.rows().map((row) => ({
      Code: row.code,
      Name: row.name,
      Company: row.company,
      Type: row.type,
      Phone: row.phone,
      Email: row.email,
      City: row.city,
      Shipments: row.shipmentCount,
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'Adjust the filters so at least one customer is visible.');
      return;
    }
    downloadCsv(`logitrack-customers-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    this.toast.success('Export ready', `${rows.length} customers exported to CSV.`);
  }

  fieldError(name: string): string {
    const control = this.form.get(name);
    if (!control || !(control.touched || control.dirty)) return '';
    if (control.errors?.['required']) return 'This field is required.';
    if (control.errors?.['email']) return 'Enter a valid email address.';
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

  private syncCompanyValidator(required: boolean): void {
    const company = this.form.controls.company;
    const validators = [Validators.maxLength(120), ...(required ? [Validators.required] : [])];
    company.setValidators(validators);
    company.updateValueAndValidity({ emitEvent: false });
  }
}
