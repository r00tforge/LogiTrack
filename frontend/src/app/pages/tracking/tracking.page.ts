import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, distinctUntilChanged, map } from 'rxjs';
import {
  DRIVER_STATUS_META,
  SERVICE_META,
  ShipmentTimelineView,
  ShipmentView,
} from '../../core/models';
import { errorMessage } from '../../core/services/api.service';
import { ShipmentService } from '../../core/services/shipment.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDate, formatDateTime, initials, relativeDay } from '../../core/utils/format';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { ShipmentTimelineComponent } from '../../shared/components/shipment-timeline.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-tracking',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    ShipmentTimelineComponent,
    StatusBadgeComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Visibility"
        title="Track a shipment"
        subtitle="Search any tracking number to see live milestone progress and the complete event audit trail."
      >
        <a class="btn btn-secondary" routerLink="/tracking-events">
          <app-icon name="list-checks" [size]="16" />Tracking events
        </a>
        <a class="btn btn-primary" routerLink="/shipments/new">
          <app-icon name="plus" [size]="16" />Create shipment
        </a>
      </app-page-header>

      <section class="track-hero">
        <div class="hero-eyebrow"><app-icon name="navigation" [size]="13" />Live shipment visibility</div>
        <h1>Every parcel, every hand-off, one clear timeline.</h1>
        <p>
          Enter a LogiTrack number to follow a shipment from registration to delivery. Milestones are driven by
          tracking events recorded by the operations team.
        </p>

        <form class="hero-form" (submit)="submitSearch($event)">
          <div class="track-input">
            <app-icon name="package-search" [size]="20" />
            <input
              type="text"
              name="tracking"
              [formControl]="searchControl"
              placeholder="Enter tracking number, e.g. TRK1001"
              autocomplete="off"
              spellcheck="false"
              aria-label="Tracking number"
            />
          </div>
          <button class="btn btn-primary btn-lg" type="submit">
            <app-icon name="search" [size]="17" />Track shipment
          </button>
        </form>

        <div class="hero-hint">
          <span>Try a sample:</span>
          @for (shipment of suggestions(); track shipment.id) {
            <button type="button" (click)="searchSample(shipment.trackingNumber)">{{ shipment.trackingNumber }}</button>
          }
        </div>

        <div class="hero-stat">
          <div><strong>{{ liveStats().inTransit }}</strong><span>In transit</span></div>
          <div><strong>{{ liveStats().delivered }}</strong><span>Delivered</span></div>
          <div><strong>{{ liveStats().onTime }}%</strong><span>On-time rate</span></div>
          <div><strong>{{ liveStats().open }}</strong><span>Open shipments</span></div>
        </div>
      </section>

      @if (loading()) {
        <div class="card loading-block" style="min-height: 320px">
          <span class="spinner"></span>
          Fetching milestones for {{ searchedNumber() }}…
        </div>
      } @else if (error()) {
        <div class="card pad mb">
          <div class="error-box">
            <span class="e-ico"><app-icon name="package-search" [size]="20" /></span>
            <div class="flex-1">
              <strong>We could not find that shipment</strong>
              <p>{{ error() }}</p>
            </div>
            <button class="btn btn-secondary btn-sm" type="button" (click)="clearSearch()">
              <app-icon name="x" [size]="14" />Clear
            </button>
          </div>
        </div>
      } @else if (timeline(); as t) {
        <div class="card mb" style="overflow: hidden">
          <div class="summary-strip">
            <div>
              <div class="ss-label">Tracking number</div>
              <div class="ss-value mono">{{ t.shipment.trackingNumber }}</div>
            </div>
            <div>
              <div class="ss-label">Current status</div>
              <div class="ss-value"><app-status-badge [value]="t.shipment.status" /></div>
            </div>
            <div>
              <div class="ss-label">Expected delivery</div>
              <div class="ss-value">{{ formatDate(t.shipment.expectedDeliveryDate) }} <span class="muted xs">· {{ relativeDay(t.shipment.expectedDeliveryDate) }}</span></div>
            </div>
            <div>
              <div class="ss-label">Assigned driver</div>
              <div class="ss-value">{{ t.shipment.driver?.name || 'Awaiting assignment' }}</div>
            </div>
          </div>
        </div>

        <div class="grid split-7-5" style="align-items: start">
          <app-shipment-timeline [timeline]="t" />

          <div style="display: flex; flex-direction: column; gap: 18px; position: sticky; top: 90px">
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="package" [size]="17" />Shipment details</div>
                  <div class="card-sub">Consignor, route and package information.</div>
                </div>
                <button class="icon-btn sm" type="button" aria-label="Copy tracking number" (click)="copyTracking(t.shipment.trackingNumber)">
                  <app-icon name="copy" [size]="15" />
                </button>
              </div>
              <div class="card-body">
                <div class="profile-card">
                  <span class="avatar lg">{{ initials(t.shipment.customer.name) }}</span>
                  <span>
                    <strong>{{ t.shipment.customer.name }}</strong>
                    <span>{{ t.shipment.customer.company || 'Individual customer' }}</span>
                  </span>
                </div>

                <div class="route-visual mt-4">
                  <div class="route-node">
                    <span class="rn-ico"><app-icon name="warehouse" [size]="14" /></span>
                    <strong>{{ t.shipment.originHub.code }}</strong>
                    <span>{{ t.shipment.originHub.city }}</span>
                  </div>
                  <div class="route-line"><app-icon name="truck" [size]="14" /></div>
                  <div class="route-node end">
                    <span class="rn-ico tone-violet"><app-icon name="map-pin" [size]="14" /></span>
                    <strong>{{ t.shipment.destinationCity }}</strong>
                    <span>Destination</span>
                  </div>
                </div>

                <div class="detail-list mt-4">
                  <div class="detail-row"><span class="dl">Service</span><span class="dv"><app-status-badge [value]="t.shipment.service" kind="service" /></span></div>
                  <div class="detail-row"><span class="dl">Weight</span><span class="dv">{{ t.shipment.weight }} kg · {{ t.shipment.pieces }} piece{{ t.shipment.pieces === 1 ? '' : 's' }}</span></div>
                  <div class="detail-row"><span class="dl">Destination</span><span class="dv">{{ t.shipment.destinationAddress }}</span></div>
                  <div class="detail-row"><span class="dl">Driver</span><span class="dv">{{ t.shipment.driver?.name || 'Unassigned' }}</span></div>
                  @if (t.shipment.driver) {
                    <div class="detail-row"><span class="dl">Driver status</span><span class="dv">{{ driverLabel(t.shipment.driver.availability) }}</span></div>
                  }
                  <div class="detail-row"><span class="dl">Registered</span><span class="dv">{{ formatDate(t.shipment.createdDate) }}</span></div>
                  <div class="detail-row"><span class="dl">Last event</span><span class="dv">{{ t.events[0] ? formatDateTime(t.events[0].dateTime) : '—' }}</span></div>
                  @if (t.shipment.notes) {
                    <div class="detail-row"><span class="dl">Notes</span><span class="dv">{{ t.shipment.notes }}</span></div>
                  }
                </div>

                <div class="flex gap-2 mt-4" style="flex-wrap: wrap">
                  <a class="btn btn-primary btn-sm flex-1" [routerLink]="['/tracking-events']" [queryParams]="{ shipment: t.shipment.trackingNumber }">
                    <app-icon name="plus" [size]="14" />Add event
                  </a>
                  <a class="btn btn-secondary btn-sm flex-1" [routerLink]="['/shipments', t.shipment.id, 'edit']">
                    <app-icon name="pencil" [size]="14" />Edit
                  </a>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="scan-line" [size]="17" />Shipment QR code</div>
                  <div class="card-sub">Scan to open this tracking page (QR Server API).</div>
                </div>
              </div>
              <div class="card-body" style="display: flex; align-items: center; gap: 16px">
                <img
                  [src]="qrUrl(t.shipment.trackingNumber)"
                  width="132"
                  height="132"
                  [alt]="'QR code for ' + t.shipment.trackingNumber"
                  style="border-radius: 8px; border: 1px solid var(--border, #e5e7eb); background: #fff"
                />
                <div>
                  <strong class="mono">{{ t.shipment.trackingNumber }}</strong>
                  <p class="xs muted" style="margin: 6px 0 10px">Print it on the parcel label so hub staff can scan straight to the timeline.</p>
                  <a class="btn btn-secondary btn-sm" [href]="qrUrl(t.shipment.trackingNumber, 600)" target="_blank" rel="noopener">
                    <app-icon name="scan-line" [size]="14" />Open printable QR
                  </a>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="shield-check" [size]="17" />Tracking integrity</div>
                  <div class="card-sub">Milestones are data-driven, not GPS-based.</div>
                </div>
              </div>
              <div class="card-body">
                <ul class="task-list">
                  <li class="task-row">
                    <span class="tr-ico tone-green"><app-icon name="check" [size]="14" /></span>
                    <span><strong>Event-sourced status</strong><span>The latest tracking event sets the current status.</span></span>
                  </li>
                  <li class="task-row">
                    <span class="tr-ico tone-indigo"><app-icon name="history" [size]="14" /></span>
                    <span><strong>Audit friendly</strong><span>Corrections are preserved and marked as edited.</span></span>
                  </li>
                  <li class="task-row">
                    <span class="tr-ico tone-cyan"><app-icon name="route" [size]="14" /></span>
                    <span><strong>Milestone progress</strong><span>Five checkpoints from registration to delivery.</span></span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      } @else {
        <div class="grid split-7-5" style="align-items: start">
          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title"><app-icon name="clock" [size]="17" />Recent shipments</div>
                <div class="card-sub">Open a record to see its full tracking timeline.</div>
              </div>
              <a class="card-link" routerLink="/shipments">All shipments</a>
            </div>
            <div class="card-body" style="padding-top: 8px">
              @for (shipment of suggestions(); track shipment.id) {
                <a class="task-row" [routerLink]="['/tracking', shipment.trackingNumber]">
                  <span class="tr-ico tone-indigo"><app-icon name="package" [size]="15" /></span>
                  <span class="flex-1" style="min-width: 0">
                    <strong class="mono">{{ shipment.trackingNumber }}</strong>
                    <span>{{ shipment.customer.name }} · {{ shipment.originHub.city }} → {{ shipment.destinationCity }}</span>
                  </span>
                  <span class="flex items-center gap-2">
                    <span class="xs muted nowrap">{{ relativeDay(shipment.expectedDeliveryDate) }}</span>
                    <app-status-badge [value]="shipment.status" />
                  </span>
                </a>
              } @empty {
                <div class="empty compact">
                  <h3>No shipments yet</h3>
                  <p>Register a shipment to begin tracking it.</p>
                </div>
              }
            </div>
          </div>

          <div class="card insight-card">
            <div class="card-head">
              <div>
                <div class="card-title"><app-icon name="info" [size]="17" />How tracking works</div>
                <div class="card-sub">Three steps from search to delivery confirmation.</div>
              </div>
            </div>
            <div class="card-body">
              <div class="insight-row">
                <span class="i-ico">1</span>
                <div>
                  <strong>Find the shipment</strong>
                  <p>Search using the LTK tracking number printed on the consignment note.</p>
                </div>
              </div>
              <div class="insight-row">
                <span class="i-ico">2</span>
                <div>
                  <strong>Read the milestone timeline</strong>
                  <p>Completed, current and pending checkpoints show exactly where the parcel is in the process.</p>
                </div>
              </div>
              <div class="insight-row">
                <span class="i-ico">3</span>
                <div>
                  <strong>Review the audit history</strong>
                  <p>Every event includes its hub, timestamp, remarks and the operator who recorded it.</p>
                </div>
              </div>
              <a class="btn btn-secondary btn-sm btn-block mt-4" routerLink="/shipments">
                <app-icon name="package-search" [size]="14" />Browse shipments
              </a>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [':host { display: block; } .track-hero .hero-form { margin-top: 20px; } .summary-strip .ss-value { white-space: normal; }'],
})
export class TrackingPage {
  private readonly shipmentService = inject(ShipmentService);

  // Additional feature: QR code for the tracking page (QR Server API).
  qrUrl(trackingNumber: string, size = 264): string {
    const target = `${window.location.origin}/tracking/${encodeURIComponent(trackingNumber)}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(target)}`;
  }
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchControl = this.fb.nonNullable.control('');
  readonly timeline = signal<ShipmentTimelineView | null>(null);
  readonly suggestions = signal<ShipmentView[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly searchedNumber = signal('');

  private readonly recent = signal<ShipmentView[]>([]);

  readonly liveStats = computed(() => {
    const rows = this.recent();
    const open = rows.filter((row) => row.status !== 'DELIVERED');
    const delivered = rows.filter((row) => row.status === 'DELIVERED');
    const onTime = rows.length ? Math.round((delivered.length / rows.length) * 100) : 0;
    return {
      inTransit: rows.filter((row) => ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(row.status)).length,
      delivered: delivered.length,
      open: open.length,
      onTime,
    };
  });

  constructor() {
    this.shipmentService
      .getRecent(5)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.recent.set(rows);
          this.suggestions.set(rows.slice(0, 3));
        },
      });

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(
        map(([params, query]) => params.get('trackingNumber') ?? query.get('number') ?? ''),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((number) => {
        if (number) {
          this.searchControl.setValue(number);
          this.loadTracking(number);
        } else {
          this.timeline.set(null);
          this.error.set('');
          this.loading.set(false);
          this.searchedNumber.set('');
        }
      });
  }

  submitSearch(event?: Event): void {
    event?.preventDefault();
    this.track(this.searchControl.value);
  }

  searchSample(trackingNumber: string): void {
    this.searchControl.setValue(trackingNumber);
    this.track(trackingNumber);
  }

  private track(value: string): void {
    const number = value.trim().toUpperCase();
    if (!number) {
      this.toast.warning('Enter a tracking number', 'Use a number like TRK1001 to search the registry.');
      return;
    }
    void this.router.navigate(['/tracking', number]);
  }

  private loadTracking(trackingNumber: string): void {
    this.searchedNumber.set(trackingNumber.toUpperCase());
    this.loading.set(true);
    this.error.set('');
    this.timeline.set(null);
    this.shipmentService
      .getTimeline(trackingNumber)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (timeline) => {
          this.timeline.set(timeline);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.timeline.set(null);
    this.error.set('');
    void this.router.navigate(['/tracking']);
  }

  copyTracking(trackingNumber: string): void {
    const done = () => this.toast.success('Tracking number copied', trackingNumber);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(trackingNumber).then(done).catch(() => this.fallbackCopy(trackingNumber, done));
    } else {
      this.fallbackCopy(trackingNumber, done);
    }
  }

  private fallbackCopy(value: string, done: () => void): void {
    const input = document.createElement('textarea');
    input.value = value;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    done();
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

  relativeDay(value: string): string {
    return relativeDay(value);
  }

  driverLabel(value: string): string {
    return DRIVER_STATUS_META[value as keyof typeof DRIVER_STATUS_META]?.label ?? value;
  }

  serviceLabel(value: string): string {
    return SERVICE_META[value as keyof typeof SERVICE_META]?.label ?? value;
  }
}
