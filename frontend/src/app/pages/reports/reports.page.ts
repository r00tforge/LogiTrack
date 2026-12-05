import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Customer,
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_META,
  SERVICE_META,
  ShipmentService as ShipmentServiceType,
  ShipmentStatus,
  ShipmentView,
} from '../../core/models';
import { ShipmentService } from '../../core/services/shipment.service';
import { errorMessage } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { addDays, downloadCsv, formatDate, formatNumber, toISODate } from '../../core/utils/format';
import { DoughnutChartComponent } from '../../shared/components/charts/doughnut-chart.component';
import { TrendChartComponent } from '../../shared/components/charts/trend-chart.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { SummaryCardComponent } from '../../shared/components/summary-card.component';

const STATUS_COLORS: Record<ShipmentStatus, string> = {
  REGISTERED: '#94a3b8',
  PICKED_UP: '#4f46e5',
  IN_TRANSIT: '#0891b2',
  OUT_FOR_DELIVERY: '#7c3aed',
  DELIVERED: '#16a34a',
};

const SERVICE_COLORS: Record<ShipmentServiceType, string> = {
  EXPRESS: '#7c3aed',
  STANDARD: '#64748b',
  FREIGHT: '#d97706',
};

type Preset = '7' | '30' | '90' | 'all' | 'custom';

interface TopCustomer {
  customer: Customer;
  shipments: number;
  delivered: number;
  weight: number;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    SummaryCardComponent,
    DoughnutChartComponent,
    TrendChartComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Insights"
        title="Reports"
        subtitle="Performance analytics for the selected period. Filter by date, inspect distribution and export the underlying rows."
      >
        <button class="btn btn-secondary" type="button" [disabled]="loading()" (click)="printReport()">
          <app-icon name="printer" [size]="16" />Print
        </button>
        <button class="btn btn-primary" type="button" [disabled]="loading()" (click)="exportCsv()">
          <app-icon name="download" [size]="16" />Export CSV
        </button>
      </app-page-header>

      <div class="card mb">
        <div class="toolbar" style="border-bottom: 0; flex-wrap: wrap">
          <div class="card-tabs">
            @for (option of presets; track option.value) {
              <button type="button" [class.on]="preset() === option.value" (click)="setPreset(option.value)">
                {{ option.label }}
              </button>
            }
          </div>
          <span class="sep" style="width: 1px; height: 22px; background: var(--line); margin: 0 4px"></span>
          <label class="flex items-center gap-2 small muted">
            From
            <input class="input input-sm" style="width: 148px" type="date" [ngModel]="from()" (ngModelChange)="setFrom($event)" />
          </label>
          <label class="flex items-center gap-2 small muted">
            To
            <input class="input input-sm" style="width: 148px" type="date" [ngModel]="to()" (ngModelChange)="setTo($event)" />
          </label>
          <span class="chip accent" style="margin-left: auto">
            <app-icon name="calendar-days" [size]="12" />{{ rangeLabel() }}
          </span>
        </div>
      </div>

      @if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1"><strong>Report data could not be loaded</strong><p>{{ error() }}</p></div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      }

      <div class="grid cols-4 mb">
        <app-summary-card
          label="Shipments in period"
          [value]="stats().total"
          icon="package"
          tone="indigo"
          [hint]="rangeLabel()"
          [progress]="100"
        />
        <app-summary-card
          label="Delivered"
          [value]="stats().delivered"
          icon="circle-check"
          tone="green"
          [hint]="stats().deliveryRate + '% completion rate'"
          [progress]="stats().deliveryRate"
        />
        <app-summary-card
          label="Total weight"
          [value]="formatNumber(stats().weight) + ' kg'"
          icon="weight"
          tone="violet"
          [hint]="formatNumber(stats().pieces) + ' pieces handled'"
          [progress]="weightPercent()"
        />
        <app-summary-card
          label="Needs attention"
          [value]="stats().overdue"
          icon="clock-alert"
          tone="amber"
          [hint]="stats().overdue + ' overdue shipments'"
          [progress]="attentionPercent()"
        />
      </div>

      <div class="grid split-5-7 mb">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title"><app-icon name="chart-column" [size]="17" />Status distribution</div>
              <div class="card-sub">Shipment mix for the selected period.</div>
            </div>
            <span class="chip">{{ stats().total }} total</span>
          </div>
          <div class="card-body">
            <div class="donut-wrap">
              <div class="chart-box" style="height: 218px; flex: 1 1 190px; min-width: 170px">
                <app-doughnut-chart
                  [labels]="donutLabels()"
                  [values]="donutValues()"
                  [colors]="donutColors()"
                  [centerValue]="stats().total"
                  centerLabel="Shipments"
                />
              </div>
              <div class="chart-legend">
                @for (slice of distribution(); track slice.status) {
                  <div class="legend-item">
                    <i [style.background]="slice.color"></i>
                    <span class="lbl">{{ slice.label }}</span>
                    <strong>{{ slice.value }}</strong>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title"><app-icon name="activity" [size]="17" />Daily activity</div>
              <div class="card-sub">Shipments registered on each day of the period.</div>
            </div>
            <span class="chip accent"><app-icon name="activity" [size]="12" />Peak {{ peakDay() }}</span>
          </div>
          <div class="card-body">
            <div class="chart-box" style="height: 258px">
              <app-trend-chart
                type="line"
                label="Registered shipments"
                [labels]="activityLabels()"
                [values]="activityValues()"
                color="#4f46e5"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="grid split-7-5">
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title"><app-icon name="layers" [size]="17" />Service mix</div>
              <div class="card-sub">Volume by shipping service level.</div>
            </div>
          </div>
          <div class="card-body">
            <div class="chart-box" style="height: 230px">
              <app-trend-chart
                type="bar"
                label="Shipments"
                [labels]="serviceLabels()"
                [values]="serviceValues()"
                color="#4f46e5"
                [showGrid]="true"
              />
            </div>
            <div class="grid cols-3 mt-4" style="gap: 10px">
              @for (item of serviceMix(); track item.service) {
                <div class="card pad" style="padding: 12px; border-color: var(--line); box-shadow: none">
                  <div class="flex items-center gap-2">
                    <i class="svc-dot" [style.background]="item.color"></i>
                    <span class="xs muted">{{ item.label }}</span>
                  </div>
                  <div class="strong mt-1" style="font-size: 18px">{{ item.value }}</div>
                  <div class="xs muted">{{ item.share }}% of volume</div>
                </div>
              }
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title"><app-icon name="users" [size]="17" />Top customers</div>
              <div class="card-sub">Ranked by shipment volume in this period.</div>
            </div>
            <a class="card-link" routerLink="/customers">Directory</a>
          </div>
          <div class="card-body" style="padding-top: 6px">
            @for (entry of topCustomers(); track entry.customer.id; let index = $index) {
              <div class="task-row">
                <span class="tr-ico" [ngClass]="index === 0 ? 'tone-amber' : 'tone-indigo'" style="font-size: 11px; font-weight: 700">
                  {{ index + 1 }}
                </span>
                <span class="flex-1" style="min-width: 0">
                  <strong>{{ entry.customer.name }}</strong>
                  <span>{{ entry.customer.company || 'Individual' }} · {{ entry.delivered }} delivered</span>
                </span>
                <span class="strong small">{{ entry.shipments }}</span>
              </div>
            } @empty {
              <div class="empty compact" style="padding: 24px">
                <h3>No shipments in this period</h3>
                <p>Adjust the date range to include shipment records.</p>
              </div>
            }
          </div>
        </div>
      </div>

      <div class="card flush mt-4">
        <div class="card-head">
          <div>
            <div class="card-title"><app-icon name="table" [size]="17" />Shipment register</div>
            <div class="card-sub">{{ filtered().length }} records in the selected period · export at any time.</div>
          </div>
          <button class="btn btn-secondary btn-sm" type="button" [disabled]="loading()" (click)="exportCsv()">
            <app-icon name="download" [size]="14" />Export
          </button>
        </div>
        <div class="table-wrap">
          <table class="dt" style="min-width: 820px">
            <thead>
              <tr>
                <th>Tracking</th>
                <th>Customer</th>
                <th>Route</th>
                <th>Service</th>
                <th>Created</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (shipment of filtered().slice(0, 8); track shipment.id) {
                <tr>
                  <td><a class="mono strong" [routerLink]="['/tracking', shipment.trackingNumber]">{{ shipment.trackingNumber }}</a></td>
                  <td>
                    <div class="cell-main">{{ shipment.customer.name }}</div>
                    <div class="cell-sub">{{ shipment.customer.company || 'Individual' }}</div>
                  </td>
                  <td>{{ shipment.originHub.code }} → {{ shipment.destinationCity }}</td>
                  <td><app-status-badge [value]="shipment.service" kind="service" /></td>
                  <td class="nowrap">{{ formatDate(shipment.createdDate) }}</td>
                  <td><app-status-badge [value]="shipment.status" /></td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="empty compact" style="padding: 26px">
                      <h3>No records</h3>
                      <p>No shipments were registered in the selected period.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [
    ':host { display: block; } .svc-dot { width: 9px; height: 9px; border-radius: 3px; display: inline-block; } .legend-item { cursor: default; }',
  ],
})
export class ReportsPage {
  private readonly shipmentService = inject(ShipmentService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly presets: Array<{ value: Preset; label: string }> = [
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
    { value: '90', label: '90 days' },
    { value: 'all', label: 'All time' },
  ];
  readonly statusMeta = SHIPMENT_STATUS_META;
  readonly serviceMeta = SERVICE_META;

  readonly all = signal<ShipmentView[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly preset = signal<Preset>('30');
  readonly from = signal(toISODate(addDays(new Date(), -29)));
  readonly to = signal(toISODate(new Date()));

  readonly filtered = computed(() => {
    const from = this.from();
    const to = this.to();
    return this.all().filter((shipment) => {
      if (from && shipment.createdDate < from) return false;
      if (to && shipment.createdDate > to) return false;
      return true;
    });
  });

  readonly stats = computed(() => {
    const rows = this.filtered();
    const delivered = rows.filter((row) => row.status === 'DELIVERED').length;
    const active = rows.filter((row) => row.status !== 'DELIVERED').length;
    return {
      total: rows.length,
      delivered,
      active,
      overdue: rows.filter((row) => row.isOverdue).length,
      weight: rows.reduce((sum, row) => sum + (row.weight || 0), 0),
      pieces: rows.reduce((sum, row) => sum + (row.pieces || 0), 0),
      deliveryRate: rows.length ? Math.round((delivered / rows.length) * 100) : 0,
    };
  });

  readonly distribution = computed(() => {
    const rows = this.filtered();
    return SHIPMENT_STATUSES.map((status) => ({
      status,
      label: SHIPMENT_STATUS_META[status].label,
      value: rows.filter((row) => row.status === status).length,
      color: STATUS_COLORS[status],
    })).filter((slice) => slice.value > 0);
  });

  readonly activity = computed(() => {
    const rows = this.filtered();
    const to = this.to() ? new Date(`${this.to()}T00:00:00`) : new Date();
    const from = this.from() ? new Date(`${this.from()}T00:00:00`) : addDays(to, -29);
    const span = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1);
    const step = Math.max(1, Math.ceil(span / 14));
    const points: Array<{ label: string; value: number }> = [];
    for (let offset = span - 1; offset >= 0; offset -= step) {
      const date = addDays(to, -offset);
      const iso = toISODate(date);
      const next = addDays(date, step);
      const nextIso = toISODate(next);
      points.push({
        label: formatDate(date, 'short'),
        value: rows.filter((row) => row.createdDate >= iso && row.createdDate < nextIso).length,
      });
    }
    return points;
  });

  readonly serviceMix = computed(() => {
    const rows = this.filtered();
    const total = rows.length || 1;
    return (['EXPRESS', 'STANDARD', 'FREIGHT'] as ShipmentServiceType[]).map((service) => {
      const value = rows.filter((row) => row.service === service).length;
      return {
        service,
        label: SERVICE_META[service].label,
        value,
        color: SERVICE_COLORS[service],
        share: Math.round((value / total) * 100),
      };
    });
  });

  readonly donutLabels = computed(() => this.distribution().map((item) => item.label));
  readonly donutValues = computed(() => this.distribution().map((item) => item.value));
  readonly donutColors = computed(() => this.distribution().map((item) => item.color));
  readonly activityLabels = computed(() => this.activity().map((point) => point.label));
  readonly activityValues = computed(() => this.activity().map((point) => point.value));
  readonly serviceLabels = computed(() => this.serviceMix().map((item) => item.label));
  readonly serviceValues = computed(() => this.serviceMix().map((item) => item.value));

  readonly topCustomers = computed<TopCustomer[]>(() => {
    const rows = this.filtered();
    const byId = new Map<number, TopCustomer>();
    for (const row of rows) {
      const existing = byId.get(row.customerId);
      if (existing) {
        existing.shipments += 1;
        existing.weight += row.weight || 0;
        if (row.status === 'DELIVERED') existing.delivered += 1;
      } else {
        byId.set(row.customerId, {
          customer: row.customer,
          shipments: 1,
          delivered: row.status === 'DELIVERED' ? 1 : 0,
          weight: row.weight || 0,
        });
      }
    }
    return [...byId.values()].sort((a, b) => b.shipments - a.shipments).slice(0, 5);
  });

  readonly peakDay = computed(() => {
    const points = this.activity();
    if (!points.length) return '—';
    const peak = points.reduce((best, point) => (point.value > best.value ? point : best), points[0]);
    return peak.value ? peak.label : '—';
  });

  readonly rangeLabel = computed(() => {
    if (!this.stats().total && this.preset() === 'all') return 'No shipments in range';
    return `${formatDate(this.from())} – ${formatDate(this.to())}`;
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.shipmentService
      .getShipmentViews()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.all.set(rows);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  setPreset(value: Preset): void {
    this.preset.set(value);
    if (value === 'all') {
      const dates = this.all().map((shipment) => shipment.createdDate).sort();
      this.from.set(dates[0] ?? toISODate(addDays(new Date(), -365)));
      this.to.set(toISODate(new Date()));
      return;
    }
    if (value === 'custom') return;
    const days = Number(value);
    this.from.set(toISODate(addDays(new Date(), -(days - 1))));
    this.to.set(toISODate(new Date()));
  }

  setFrom(value: string): void {
    this.from.set(value);
    this.preset.set('custom');
  }

  setTo(value: string): void {
    this.to.set(value);
    this.preset.set('custom');
  }

  weightPercent(): number {
    const weight = this.stats().weight;
    const max = Math.max(...this.filtered().map((row) => row.weight || 0), 1);
    return Math.min(100, Math.round((weight / (max * this.filtered().length || 1)) * 100));
  }

  attentionPercent(): number {
    const total = this.stats().total;
    if (!total) return 0;
    return Math.round((this.stats().overdue / total) * 100);
  }

  exportCsv(): void {
    const rows = this.filtered().map((shipment) => ({
      Tracking: shipment.trackingNumber,
      Customer: shipment.customer.name,
      Company: shipment.customer.company ?? '',
      OriginHub: shipment.originHub.name,
      Destination: shipment.destinationCity,
      Driver: shipment.driver?.name ?? '',
      Service: shipment.service,
      Status: shipment.status,
      Weight: shipment.weight,
      Pieces: shipment.pieces,
      Created: shipment.createdDate,
      Expected: shipment.expectedDeliveryDate,
      Overdue: shipment.isOverdue ? 'Yes' : 'No',
    }));
    if (!rows.length) {
      this.toast.warning('Nothing to export', 'The selected date range has no shipments.');
      return;
    }
    downloadCsv(`logitrack-report-${this.from()}-to-${this.to()}.csv`, rows);
    this.toast.success('Report exported', `${rows.length} shipments exported for the selected period.`);
  }

  printReport(): void {
    this.toast.info('Preparing print view', 'Use your browser print dialog to save this report as PDF.');
    window.setTimeout(() => window.print(), 350);
  }

  formatDate(value: string): string {
    return formatDate(value);
  }

  formatNumber(value: number | null | undefined): string {
    return formatNumber(value);
  }
}
