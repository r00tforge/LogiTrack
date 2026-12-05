import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  Hub,
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_META,
  ShipmentStatus,
  ShipmentView,
  TrackingEventView,
} from '../../core/models';
import { EventPayload, TrackingEventService } from '../../core/services/tracking-event.service';
import { errorMessage } from '../../core/services/api.service';
import { HubService } from '../../core/services/hub.service';
import { SettingsService } from '../../core/services/settings.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, formatDateTime, formatNumber } from '../../core/utils/format';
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

interface EventRow {
  id: number;
  dateTime: string;
  trackingNumber: string;
  customerName: string;
  status: ShipmentStatus;
  hubName: string;
  remarks: string;
  updatedBy: string;
  edited: boolean;
}

const COLUMNS: TableColumn[] = [
  { key: 'dateTime', label: 'Recorded', type: 'datetime' },
  { key: 'trackingNumber', label: 'Shipment', type: 'tracking', subKey: 'customerName' },
  { key: 'status', label: 'Status', type: 'badge' },
  { key: 'hubName', label: 'Hub', empty: '—' },
  { key: 'remarks', label: 'Remarks' },
  { key: 'updatedBy', label: 'Recorded by', empty: 'Operations' },
  { key: 'actions', label: '', type: 'actions', width: '150px' },
];

function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

@Component({
  selector: 'app-tracking-events',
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
        eyebrow="Operations"
        title="Tracking events"
        subtitle="Every status change is driven by an event. Record milestones here and correct mistakes with an audit-friendly remark."
      >
        <button class="btn btn-secondary" type="button" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export
        </button>
        <button class="btn btn-primary" type="button" (click)="openCreate()">
          <app-icon name="plus" [size]="16" />Add event
        </button>
      </app-page-header>

      <div class="grid cols-4 mb">
        <app-summary-card label="Total events" [value]="all().length" icon="list-checks" tone="indigo" hint="Across all shipments" />
        <app-summary-card label="Delivered milestones" [value]="counts().delivered" icon="circle-check" tone="green" hint="Successful delivery events" />
        <app-summary-card label="In-transit scans" [value]="counts().inTransit" icon="truck" tone="amber" hint="Active network movement" />
        <app-summary-card label="Corrected events" [value]="counts().edited" icon="history" tone="violet" hint="Revised with audit remarks" />
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1"><strong>Tracking events could not be loaded</strong><p>{{ error() }}</p></div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="card flush">
        <app-filter-bar
          [search]="search()"
          placeholder="Search tracking, customer, remarks…"
          [resultText]="filtered().length + ' event' + (filtered().length === 1 ? '' : 's')"
          (searchChange)="search.set($event)"
          (reset)="resetFilters()"
        >
          <select class="select" [ngModel]="statusFilter()" (ngModelChange)="setStatusFilter($event)" aria-label="Filter by status">
            <option value="">All statuses</option>
            @for (option of statuses; track option) {
              <option [value]="option">{{ statusMeta[option].label }}</option>
            }
          </select>
          <select class="select" [ngModel]="hubFilter()" (ngModelChange)="hubFilter.set($event)" aria-label="Filter by hub">
            <option [ngValue]="null">All hubs</option>
            @for (hub of hubs(); track hub.id) {
              <option [ngValue]="hub.id">{{ hub.name }}</option>
            }
          </select>
          @if (shipmentFilter(); as tracking) {
            <button class="chip accent" type="button" (click)="clearShipmentFilter()">
              <app-icon name="package" [size]="12" />{{ tracking }}
              <app-icon name="x" [size]="12" />
            </button>
          }
        </app-filter-bar>

        <app-data-table
          [columns]="columns"
          [rows]="rows()"
          [actions]="['view', 'edit', 'delete']"
          [loading]="loading()"
          [pageSize]="10"
          minWidth="1040px"
          emptyTitle="No tracking events found"
          emptyMessage="Try a different search or status, or record a new milestone for a shipment."
          (action)="onAction($event)"
        >
          <ng-container emptyAction>
            <button class="btn btn-primary btn-sm" type="button" (click)="openCreate()">
              <app-icon name="plus" [size]="14" />Add event
            </button>
          </ng-container>
        </app-data-table>
      </div>

      <div class="notice tone-indigo mt-4">
        <app-icon name="info" [size]="16" />
        <span>
          Events form the audit trail. The latest event by timestamp sets the shipment status, and edits are always
          marked as corrected.
        </span>
      </div>
    </div>

    <app-drawer
      [open]="formOpen()"
      [title]="editingId() ? 'Edit tracking event' : 'Add tracking event'"
      [subtitle]="editingId() ? 'Corrections require a reason and are marked in the audit trail.' : 'Record a new milestone against a shipment.'"
      icon="list-checks"
      (close)="closeForm()"
    >
      <form id="eventForm" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <app-field label="Shipment" [required]="true" [error]="fieldError('shipmentId')" [spanTwo]="true">
            <select class="select" formControlName="shipmentId">
              <option [ngValue]="null" disabled>Select a shipment</option>
              @for (shipment of shipments(); track shipment.id) {
                <option [ngValue]="shipment.id">
                  {{ shipment.trackingNumber }} — {{ shipment.customer.name }} → {{ shipment.destinationCity }}
                </option>
              }
            </select>
          </app-field>

          <app-field label="Status" [required]="true" [error]="fieldError('status')" hint="This becomes the shipment's current status.">
            <select class="select" formControlName="status">
              @for (option of statuses; track option) {
                <option [value]="option">{{ statusMeta[option].label }}</option>
              }
            </select>
          </app-field>

          <app-field label="Hub" [error]="fieldError('hubId')" hint="Optional. The facility where the event occurred.">
            <select class="select" formControlName="hubId">
              <option [ngValue]="null">No hub</option>
              @for (hub of hubs(); track hub.id) {
                <option [ngValue]="hub.id">{{ hub.name }} — {{ hub.city }}</option>
              }
            </select>
          </app-field>

          <app-field label="Event date &amp; time" [required]="true" [error]="fieldError('dateTime')">
            <input class="input" type="datetime-local" formControlName="dateTime" />
          </app-field>

          <app-field label="Recorded by" [required]="true" [error]="fieldError('updatedBy')">
            <input class="input" type="text" formControlName="updatedBy" placeholder="Operator name" autocomplete="off" />
          </app-field>

          <app-field
            label="Event remarks"
            [required]="true"
            [spanTwo]="true"
            [error]="fieldError('remarks')"
            hint="What happened at this milestone? Visible on the customer timeline."
          >
            <textarea class="textarea" formControlName="remarks" rows="3" maxlength="300" placeholder="Departed Bengaluru hub on the overnight linehaul."></textarea>
          </app-field>

          @if (editingId()) {
            <app-field
              label="Correction remarks"
              [required]="true"
              [spanTwo]="true"
              [error]="fieldError('correctionRemarks')"
              hint="Required when editing. Explain why this event is being corrected so the audit trail stays clear."
            >
              <textarea
                class="textarea"
                formControlName="correctionRemarks"
                rows="2"
                maxlength="200"
                placeholder="Timestamp was recorded in the wrong timezone."
              ></textarea>
            </app-field>
            <div class="notice tone-amber" style="grid-column: 1 / -1">
              <app-icon name="triangle-alert" [size]="15" />
              <span>The original remarks stay visible. Your correction reason is appended and the event is flagged as corrected.</span>
            </div>
          }
        </div>
      </form>

      <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
        <button class="btn btn-secondary" type="button" (click)="closeForm()" [disabled]="saving()">Cancel</button>
        <button class="btn btn-primary" type="submit" form="eventForm" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="15" class="spin" />
          } @else {
            <app-icon name="save" [size]="15" />
          }
          {{ saving() ? 'Saving…' : editingId() ? 'Save correction' : 'Add event' }}
        </button>
      </div>
    </app-drawer>

    <app-drawer [open]="!!viewing()" title="Event details" [subtitle]="viewing()?.shipment?.trackingNumber || ''" icon="history" (close)="viewing.set(null)">
      @if (viewing(); as event) {
        <div class="flex items-center justify-between mb-4">
          <app-status-badge [value]="event.status" />
          @if (event.edited) {
            <span class="chip amber"><app-icon name="history" [size]="12" />Corrected</span>
          }
        </div>

        <div class="detail-list">
          <div class="detail-row"><span class="dl">Shipment</span><span class="dv mono">{{ event.shipment.trackingNumber }}</span></div>
          <div class="detail-row"><span class="dl">Customer</span><span class="dv">{{ event.customer.name }}</span></div>
          <div class="detail-row"><span class="dl">Hub</span><span class="dv">{{ event.hub?.name || '—' }}</span></div>
          <div class="detail-row"><span class="dl">Recorded at</span><span class="dv">{{ formatDateTime(event.dateTime) }}</span></div>
          <div class="detail-row"><span class="dl">Recorded by</span><span class="dv">{{ event.updatedBy || 'Operations' }}</span></div>
          <div class="detail-row"><span class="dl">Destination</span><span class="dv">{{ event.shipment.destinationCity }}</span></div>
        </div>

        <div class="card mt-4" style="border-color: var(--line); box-shadow: none">
          <div class="card-body" style="padding: 14px 16px">
            <div class="xs caps muted">Remarks</div>
            <p class="mt-2" style="font-size: 13.5px; line-height: 1.6">{{ event.remarks || 'No remarks recorded.' }}</p>
          </div>
        </div>

      }
      @if (viewing(); as event) {
        <div drawerFooter class="flex gap-2" style="width: 100%; justify-content: flex-end">
          <button class="btn btn-secondary" type="button" (click)="viewing.set(null)">Close</button>
          <a class="btn btn-secondary" [routerLink]="['/tracking', event.shipment.trackingNumber]">
            <app-icon name="navigation" [size]="15" />Open timeline
          </a>
          <button class="btn btn-primary" type="button" (click)="editFromView(event)">
            <app-icon name="pencil" [size]="15" />Edit event
          </button>
        </div>
      }
    </app-drawer>
    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete tracking event?"
      [message]="deleteMessage()"
      confirmLabel="Delete event"
      icon="trash-2"
      tone="red"
      [busy]="deleting()"
      (cancel)="deleteTarget.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
})
export class TrackingEventsPage {
  private readonly eventService = inject(TrackingEventService);
  private readonly shipmentService = inject(ShipmentService);
  private readonly hubService = inject(HubService);
  private readonly settings = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;
  readonly statuses = SHIPMENT_STATUSES;
  readonly statusMeta = SHIPMENT_STATUS_META;

  readonly all = signal<TrackingEventView[]>([]);
  readonly shipments = signal<ShipmentView[]>([]);
  readonly hubs = signal<Hub[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly statusFilter = signal<ShipmentStatus | ''>('');
  readonly hubFilter = signal<number | null>(null);
  readonly shipmentFilter = signal('');

  readonly viewing = signal<TrackingEventView | null>(null);
  readonly deleteTarget = signal<TrackingEventView | null>(null);
  readonly deleting = signal(false);
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    shipmentId: [null as number | null, [Validators.required]],
    status: ['IN_TRANSIT' as ShipmentStatus, [Validators.required]],
    hubId: [null as number | null],
    dateTime: [toDateTimeLocal(new Date()), [Validators.required]],
    remarks: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(300)]],
    updatedBy: [this.settings.settings().name, [Validators.required]],
    correctionRemarks: ['', [Validators.maxLength(200)]],
  });

  readonly counts = computed(() => {
    const rows = this.all();
    return {
      delivered: rows.filter((event) => event.status === 'DELIVERED').length,
      inTransit: rows.filter((event) => event.status === 'IN_TRANSIT').length,
      edited: rows.filter((event) => event.edited).length,
    };
  });

  readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    const hubId = this.hubFilter();
    const tracking = this.shipmentFilter().toLowerCase();
    return this.all().filter((event) => {
      if (status && event.status !== status) return false;
      if (hubId && (event.hub?.id ?? null) !== hubId) return false;
      if (tracking && event.shipment.trackingNumber.toLowerCase() !== tracking) return false;
      if (!search) return true;
      return [
        event.shipment.trackingNumber,
        event.customer.name,
        event.customer.company ?? '',
        event.hub?.name ?? '',
        event.remarks,
        event.updatedBy,
        event.statusLabel,
      ]
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
  });

  readonly rows = computed<EventRow[]>(() =>
    this.filtered().map((event) => ({
      id: event.id,
      dateTime: event.dateTime,
      trackingNumber: event.shipment.trackingNumber,
      customerName: event.customer.name,
      status: event.status,
      hubName: event.hub?.name ?? '',
      remarks: event.remarks,
      updatedBy: event.updatedBy,
      edited: event.edited ?? false,
    })),
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const tracking = params.get('shipment');
      if (tracking) {
        this.shipmentFilter.set(tracking.toUpperCase());
        this.pendingShipment = tracking.toUpperCase();
      }
    });
    this.load();
  }

  private pendingShipment = '';

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      events: this.eventService.getEventViews(),
      shipments: this.shipmentService.getShipmentViews(),
      hubs: this.hubService.list(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ events, shipments, hubs }) => {
          this.all.set(events);
          this.shipments.set(shipments);
          this.hubs.set(hubs);
          this.loading.set(false);
          if (this.pendingShipment) {
            const target = shipments.find((shipment) => shipment.trackingNumber === this.pendingShipment);
            const tracking = this.pendingShipment;
            this.pendingShipment = '';
            if (target) this.openCreateFor(target, tracking);
          }
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  setStatusFilter(value: string): void {
    this.statusFilter.set((SHIPMENT_STATUSES as readonly string[]).includes(value) ? (value as ShipmentStatus) : '');
  }

  resetFilters(): void {
    this.search.set('');
    this.statusFilter.set('');
    this.hubFilter.set(null);
    this.shipmentFilter.set('');
  }

  clearShipmentFilter(): void {
    this.shipmentFilter.set('');
    this.search.set('');
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      shipmentId: this.shipments()[0]?.id ?? null,
      status: 'IN_TRANSIT',
      hubId: this.hubs()[0]?.id ?? null,
      dateTime: toDateTimeLocal(new Date()),
      remarks: '',
      updatedBy: this.settings.settings().name,
      correctionRemarks: '',
    });
    this.setCorrectionRequired(false);
    this.formOpen.set(true);
  }

  openCreateFor(shipment: ShipmentView, tracking = shipment.trackingNumber): void {
    this.editingId.set(null);
    this.form.reset({
      shipmentId: shipment.id,
      status: shipment.status,
      hubId: shipment.originHubId,
      dateTime: toDateTimeLocal(new Date()),
      remarks: '',
      updatedBy: this.settings.settings().name,
      correctionRemarks: '',
    });
    this.setCorrectionRequired(false);
    this.formOpen.set(true);
    this.shipmentFilter.set(tracking);
  }

  openEdit(event: TrackingEventView): void {
    this.editingId.set(event.id);
    this.form.reset({
      shipmentId: event.shipmentId,
      status: event.status,
      hubId: event.hubId,
      dateTime: toDateTimeLocal(event.dateTime),
      remarks: event.remarks,
      updatedBy: event.updatedBy || this.settings.settings().name,
      correctionRemarks: '',
    });
    this.form.controls.shipmentId.disable({ emitEvent: false });
    this.setCorrectionRequired(true);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.form.controls.shipmentId.enable({ emitEvent: false });
    this.form.reset();
  }

  editFromView(event: TrackingEventView): void {
    this.viewing.set(null);
    this.openEdit(event);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning(
        'Check the event form',
        this.editingId() ? 'Event details and a correction reason are required.' : 'Required event details are missing.',
      );
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const id = this.editingId();
    const base = (value.remarks ?? '').trim();
    const correction = value.correctionRemarks?.trim();
    const remarks = correction ? `${base} (Correction: ${correction})` : base;
    const payload: EventPayload = {
      shipmentId: Number(value.shipmentId),
      status: value.status ?? 'IN_TRANSIT',
      hubId: value.hubId ? Number(value.hubId) : null,
      dateTime: new Date(value.dateTime ?? new Date()).toISOString(),
      remarks,
      updatedBy: (value.updatedBy ?? '').trim(),
    };
    const request$ = id ? this.eventService.update(id, payload) : this.eventService.create(payload);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.form.controls.shipmentId.enable({ emitEvent: false });
        this.toast.success(
          id ? 'Tracking event corrected' : 'Tracking event recorded',
          id ? 'The correction is saved and flagged in the audit trail.' : 'The shipment timeline and status are updated.',
        );
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error('Could not save event', errorMessage(error));
      },
    });
  }

  onAction(event: { type: TableActionType; row: EventRow }): void {
    const record = this.all().find((item) => item.id === event.row.id);
    if (event.type === 'track') {
      void this.router.navigate(['/tracking', event.row.trackingNumber]);
      return;
    }
    if (!record) return;
    if (event.type === 'view') this.viewing.set(record);
    if (event.type === 'edit') this.openEdit(record);
    if (event.type === 'delete') this.deleteTarget.set(record);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.eventService
      .delete(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          this.deleteTarget.set(null);
          this.toast.success('Tracking event deleted', 'Event for ' + target.shipment.trackingNumber + ' was removed and the shipment status was resynced.');
          this.load();
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.toast.error('Could not delete tracking event', errorMessage(error));
        },
      });
  }

  deleteMessage(): string {
    const target = this.deleteTarget();
    if (!target) return '';
    return 'Delete the ' + target.statusLabel.toLowerCase() + ' event for ' + target.shipment.trackingNumber + '? The timeline will be recalculated from the remaining events.';
  }

  exportCsv(): void {
    const rows = this.rows().map((row) => ({
      RecordedAt: row.dateTime,
      Tracking: row.trackingNumber,
      Customer: row.customerName,
      Status: row.status,
      Hub: row.hubName,
      Remarks: row.remarks,
      RecordedBy: row.updatedBy,
      Corrected: row.edited ? 'Yes' : 'No',
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'Adjust the filters so at least one event is visible.');
      return;
    }
    downloadCsv(`logitrack-tracking-events-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    this.toast.success('Export ready', `${rows.length} events exported to CSV.`);
  }

  fieldError(name: string): string {
    const control = this.form.get(name);
    if (!control || !(control.touched || control.dirty)) return '';
    if (control.errors?.['required']) return 'This field is required.';
    if (control.errors?.['minlength']) return `Enter at least ${control.errors['minlength'].requiredLength} characters.`;
    if (control.errors?.['maxlength']) return `Keep this under ${control.errors['maxlength'].requiredLength} characters.`;
    return '';
  }

  formatDateTime(value: string): string {
    return formatDateTime(value);
  }

  formatNumber(value: number): string {
    return formatNumber(value);
  }

  private setCorrectionRequired(required: boolean): void {
    const control = this.form.controls.correctionRemarks;
    control.setValidators([Validators.maxLength(200), ...(required ? [Validators.required] : [])]);
    control.updateValueAndValidity({ emitEvent: false });
  }
}
