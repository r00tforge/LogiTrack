import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  ActivityPoint,
  DashboardStats,
  DistributionSlice,
  ShipmentView,
} from '../../core/models';
import { SettingsService } from '../../core/services/settings.service';
import { errorMessage } from '../../core/services/api.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDate, initials, relativeDay } from '../../core/utils/format';
import { DoughnutChartComponent } from '../../shared/components/charts/doughnut-chart.component';
import { TrendChartComponent } from '../../shared/components/charts/trend-chart.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { SummaryCardComponent } from '../../shared/components/summary-card.component';
import { TableColumn } from '../../shared/components/table.model';

interface Insight {
  icon: string;
  tone: string;
  title: string;
  message: string;
}

const OVERDUE_COLUMNS: TableColumn[] = [
  { key: 'trackingNumber', label: 'Tracking', type: 'tracking' },
  { key: 'customerName', label: 'Customer' },
  { key: 'destinationCity', label: 'Destination' },
  { key: 'expectedDeliveryDate', label: 'Promised', type: 'date' },
  { key: 'status', label: 'Status', type: 'badge' },
  { key: 'actions', label: '', type: 'actions', width: '90px' },
];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    PageHeaderComponent,
    SummaryCardComponent,
    DoughnutChartComponent,
    TrendChartComponent,
    DataTableComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Operations overview"
        [title]="greeting + ', ' + firstName"
        subtitle="Here is what is moving through your network today. Priorities, exceptions and delivery performance at a glance."
      >
        <a class="btn btn-secondary" routerLink="/reports">
          <app-icon name="chart-column" [size]="16" />View reports
        </a>
        <a class="btn btn-primary" routerLink="/shipments/new">
          <app-icon name="plus" [size]="16" />Create shipment
        </a>
      </app-page-header>

      @if (loading()) {
        <div class="grid cols-4 mb">
          @for (row of [1, 2, 3, 4]; track row) {
            <div class="card stat">
              <div class="skel" style="height: 42px; width: 42px; border-radius: 12px"></div>
              <div class="skel" style="height: 28px; width: 55%"></div>
              <div class="skel" style="height: 11px; width: 75%"></div>
            </div>
          }
        </div>
        <div class="grid split-5-7 mb">
          <div class="card loading-block"><span class="spinner"></span>Loading shipment distribution…</div>
          <div class="card loading-block"><span class="spinner"></span>Loading movement activity…</div>
        </div>
      } @else if (error()) {
        <div class="card pad">
          <div class="error-box">
            <span class="e-ico"><app-icon name="triangle-alert" [size]="20" /></span>
            <div class="flex-1">
              <strong>Dashboard data could not be loaded</strong>
              <p>{{ error() }}</p>
            </div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="load()">
              <app-icon name="refresh-cw" [size]="14" />Retry
            </button>
          </div>
        </div>
      } @else if (stats(); as s) {
        <div class="grid cols-4 mb">
          <app-summary-card
            label="Total shipments"
            [value]="s.total"
            icon="package"
            tone="indigo"
            hint="All registered shipments"
            [progress]="100"
            link="/shipments"
          />
          <app-summary-card
            label="In transit"
            [value]="s.inTransit + s.outForDelivery"
            icon="truck"
            tone="cyan"
            hint="Moving through the network now"
            [progress]="percent(s.inTransit + s.outForDelivery)"
            link="/shipments"
            [queryParams]="{ status: 'IN_TRANSIT' }"
          />
          <app-summary-card
            label="Delivered"
            [value]="s.delivered"
            icon="circle-check"
            tone="green"
            [hint]="deliveryRate() + '% completion rate'"
            [progress]="deliveryRate()"
            link="/shipments"
            [queryParams]="{ status: 'DELIVERED' }"
          />
          <app-summary-card
            label="Needs attention"
            [value]="s.overdue"
            icon="clock-alert"
            tone="amber"
            [delta]="s.overdue + ' overdue'"
            trend="down"
            hint="Shipments past the promised date"
            [progress]="percent(s.overdue)"
            link="/shipments"
            [queryParams]="{ overdue: '1' }"
          />
        </div>

        <div class="grid split-5-7 mb">
          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title"><app-icon name="chart-column" [size]="17" />Shipment status</div>
                <div class="card-sub">Current distribution across all active records.</div>
              </div>
              <a class="card-link" routerLink="/shipments">Open registry <app-icon name="arrow-right" [size]="13" /></a>
            </div>
            <div class="card-body">
              <div class="donut-wrap">
                <div class="chart-box" style="height: 218px; flex: 1 1 190px; min-width: 170px">
                  <app-doughnut-chart
                    [labels]="donutLabels()"
                    [values]="donutValues()"
                    [colors]="donutColors()"
                    [centerValue]="s.total"
                    centerLabel="Shipments"
                  />
                </div>
                <div class="chart-legend">
                  @for (slice of distribution(); track slice.status) {
                    <a class="legend-item" routerLink="/shipments" [queryParams]="{ status: slice.status }">
                      <i [style.background]="slice.color"></i>
                      <span class="lbl">{{ slice.label }}</span>
                      <strong>{{ slice.value }}</strong>
                    </a>
                  }
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title"><app-icon name="activity" [size]="17" />Shipment activity</div>
                <div class="card-sub">New shipments registered per day.</div>
              </div>
              <div class="card-tabs">
                @for (option of activityRanges; track option) {
                  <button type="button" [class.on]="range() === option" (click)="changeRange(option)">
                    {{ option }}d
                  </button>
                }
              </div>
            </div>
            <div class="card-body">
              <div class="chart-box" style="height: 258px">
                <app-trend-chart
                  type="line"
                  label="Shipments registered"
                  [labels]="activityLabels()"
                  [values]="activityValues()"
                  color="#4f46e5"
                />
              </div>
              <div class="flex items-center gap-4 mt-3" style="justify-content: space-between; flex-wrap: wrap">
                <span class="small muted">
                  <span class="strong">{{ activityTotal() }}</span> shipments registered in the last {{ range() }} days
                </span>
                <span class="chip accent"><app-icon name="sparkles" [size]="12" />Weekly average {{ weeklyAverage() }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="grid split-7-5">
          <div class="card" style="align-self: start">
            <div class="card-head">
              <div>
                <div class="card-title"><app-icon name="clock-alert" [size]="17" />Overdue shipments</div>
                <div class="card-sub">Past the promised delivery date and still open.</div>
              </div>
              <a class="card-link" routerLink="/shipments" [queryParams]="{ overdue: '1' }">View all <app-icon name="arrow-right" [size]="13" /></a>
            </div>
            <app-data-table
              [columns]="overdueColumns"
              [rows]="overdueRows()"
              [actions]="['view', 'track']"
              [pageSize]="4"
              [pageSizeOptions]="[4, 8, 12]"
              [compact]="true"
              minWidth="620px"
              emptyTitle="No overdue shipments"
              emptyMessage="Every open shipment is still within its promised delivery window."
              (action)="onOverdueAction($event)"
            />
          </div>

          <div style="display: flex; flex-direction: column; gap: 18px">
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="package-check" [size]="17" />Recent shipments</div>
                  <div class="card-sub">Latest records added to the registry.</div>
                </div>
                <a class="card-link" routerLink="/shipments">View all</a>
              </div>
              <div class="card-body" style="padding-top: 8px">
                @for (shipment of recent(); track shipment.id) {
                  <a class="task-row" [routerLink]="['/tracking', shipment.trackingNumber]">
                    <span class="tr-ico tone-indigo" style="font-size: 11px; font-weight: 700">
                      {{ initials(shipment.customer.name) }}
                    </span>
                    <span class="flex-1" style="min-width: 0">
                      <strong class="mono" style="font-size: 12px">{{ shipment.trackingNumber }}</strong>
                      <span>{{ shipment.customer.name }} · {{ shipment.destinationCity }}</span>
                    </span>
                    <app-status-badge [value]="shipment.status" />
                  </a>
                }
              </div>
            </div>

            <div class="card insight-card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="wand-sparkles" [size]="17" />Operational insights</div>
                  <div class="card-sub">Rule-based suggestions computed from live shipment data.</div>
                </div>
                <span class="chip accent">Rule-based</span>
              </div>
              <div class="card-body">
                @for (insight of insights(); track insight.title) {
                  <div class="insight-row">
                    <span class="i-ico" [ngClass]="'tone-' + insight.tone">
                      <app-icon [name]="insight.icon" [size]="15" />
                    </span>
                    <div>
                      <strong>{{ insight.title }}</strong>
                      <p>{{ insight.message }}</p>
                    </div>
                  </div>
                }
                <div class="flex items-center justify-between mt-4">
                  <span class="xs muted">Updated {{ lastInsightAt }}</span>
                  <button class="btn btn-ghost btn-sm" type="button" (click)="refreshInsights()">
                    <app-icon name="refresh-cw" [size]="13" />Refresh
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    ':host { display: block; } .legend-item { width: 100%; } .legend-item:hover .lbl { color: var(--accent); } .task-row:hover strong { color: var(--accent); }',
  ],
})
export class DashboardPage {
  private readonly shipmentService = inject(ShipmentService);
  private readonly toast = inject(ToastService);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly overdueColumns = OVERDUE_COLUMNS;
  readonly activityRanges = [7, 14, 30];

  readonly stats = signal<DashboardStats | null>(null);
  readonly distribution = signal<DistributionSlice[]>([]);
  readonly activity = signal<ActivityPoint[]>([]);
  readonly overdue = signal<ShipmentView[]>([]);
  readonly recent = signal<ShipmentView[]>([]);
  readonly range = signal(7);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly insightTick = signal(0);
  readonly lastInsightAt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date());

  readonly greeting = (() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  })();

  get firstName(): string {
    return this.settings.settings().name.split(' ')[0] ?? 'there';
  }

  readonly donutLabels = computed(() => this.distribution().filter((slice) => slice.value > 0).map((slice) => slice.label));
  readonly donutValues = computed(() => this.distribution().filter((slice) => slice.value > 0).map((slice) => slice.value));
  readonly donutColors = computed(() => this.distribution().filter((slice) => slice.value > 0).map((slice) => slice.color));

  readonly activityLabels = computed(() => this.activity().map((point) => point.label));
  readonly activityValues = computed(() => this.activity().map((point) => point.value));
  readonly activityTotal = computed(() => this.activityValues().reduce((sum, value) => sum + value, 0));
  readonly weeklyAverage = computed(() =>
    this.activity().length ? (this.activityTotal() / (this.activity().length / 7 || 1)).toFixed(1) : '0.0',
  );

  readonly deliveryRate = computed(() => {
    const s = this.stats();
    if (!s || !s.total) return 0;
    return Math.round((s.delivered / s.total) * 100);
  });

  readonly overdueRows = computed(() =>
    this.overdue().map((shipment) => ({
      id: shipment.id,
      trackingNumber: shipment.trackingNumber,
      customerName: shipment.customer.name,
      destinationCity: shipment.destinationCity,
      expectedDeliveryDate: shipment.expectedDeliveryDate,
      status: shipment.status,
    })),
  );

  readonly insights = computed<Insight[]>(() => {
    this.insightTick();
    const s = this.stats();
    if (!s) return [];
    const list: Insight[] = [];

    if (s.overdue) {
      list.push({
        icon: 'clock-alert',
        tone: 'amber',
        title: `${s.overdue} shipment${s.overdue === 1 ? '' : 's'} past the promised date`,
        message: 'Open the overdue queue and confirm revised delivery windows with the affected customers.',
      });
    }
    if (s.approaching) {
      list.push({
        icon: 'target',
        tone: 'cyan',
        title: `${s.approaching} deliveries due within 48 hours`,
        message: 'Prioritise dispatch loading for shipments approaching their expected delivery window.',
      });
    }
    if (list.length < 3) {
      list.push({
        icon: 'circle-check',
        tone: 'green',
        title: `${this.deliveryRate()}% of shipments delivered`,
        message: this.deliveryRate() >= 50
          ? 'Delivery completion is healthy. Keep recording events at every hand-off for clean proof of delivery.'
          : 'Most shipments are still open. Record events at every hand-off so the status stays accurate.',
      });
    }
    return list.slice(0, 3);
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      stats: this.shipmentService.getStats(),
      distribution: this.shipmentService.getStatusDistribution(),
      activity: this.shipmentService.getActivity(this.range()),
      overdue: this.shipmentService.getOverdue(12),
      recent: this.shipmentService.getRecent(5),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payload) => {
          this.stats.set(payload.stats);
          this.distribution.set(payload.distribution);
          this.activity.set(payload.activity);
          this.overdue.set(payload.overdue);
          this.recent.set(payload.recent);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  changeRange(days: number): void {
    if (this.range() === days) return;
    this.range.set(days);
    this.shipmentService
      .getActivity(days)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (points) => this.activity.set(points) });
  }

  percent(value: number): number {
    const total = this.stats()?.total ?? 0;
    if (!total) return 0;
    return Math.round((value / total) * 100);
  }

  initials(name: string): string {
    return initials(name);
  }

  onOverdueAction(event: { type: string; row: any }): void {
    const trackingNumber = event.row?.trackingNumber as string | undefined;
    if (!trackingNumber) return;
    void this.router.navigate(['/tracking', trackingNumber]);
  }

  refreshInsights(): void {
    this.insightTick.update((value) => value + 1);
    this.toast.info('Insights refreshed', 'Recommendations recalculated from the latest shipment data.');
  }
}
