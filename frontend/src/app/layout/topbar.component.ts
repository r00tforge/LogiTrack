import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { Customer, ShipmentView, TrackingEventView } from '../core/models';
import { LayoutService } from '../core/services/layout.service';
import { MockDbService } from '../core/services/mock-db.service';
import { SettingsService } from '../core/services/settings.service';
import { ShipmentService } from '../core/services/shipment.service';
import { CustomerService } from '../core/services/customer.service';
import { ToastService } from '../core/services/toast.service';
import { TrackingEventService } from '../core/services/tracking-event.service';
import { formatDate, formatDateTime, initials, relativeDay } from '../core/utils/format';
import { environment } from '../../environments/environment';
import { AppIconComponent } from '../shared/components/icon.component';

interface Crumb {
  label: string;
  link?: string;
}

interface SearchResult {
  kind: 'Shipment' | 'Customer';
  title: string;
  subtitle: string;
  link: (string | number)[];
  queryParams: Record<string, string>;
  icon: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  tone: string;
  icon: string;
  link: (string | number)[];
  queryParams: Record<string, string>;
}

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  shipments: 'Shipments',
  tracking: 'Tracking',
  customers: 'Customers',
  drivers: 'Drivers',
  hubs: 'Hubs',
  'tracking-events': 'Tracking Events',
  reports: 'Reports',
  settings: 'Settings',
};

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AppIconComponent],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <button class="menu-toggle" type="button" aria-label="Toggle navigation" (click)="layout.toggleSidebar()">
          <app-icon name="menu" [size]="20" />
        </button>

        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <a routerLink="/dashboard" class="crumb" aria-label="Dashboard">
            <app-icon name="layout-dashboard" [size]="15" />
          </a>
          @for (crumb of crumbs(); track crumb.label) {
            <app-icon name="chevron-right" [size]="13" />
            @if (crumb.link) {
              <a class="crumb" [routerLink]="crumb.link">{{ crumb.label }}</a>
            } @else {
              <span class="crumb current">{{ crumb.label }}</span>
            }
          }
        </nav>
      </div>

      <div class="topbar-right">
        <div class="dropdown-wrap">
          <div class="global-search">
            <app-icon name="search" [size]="16" />
            <input
              #searchInput
              type="search"
              placeholder="Search shipments, customers…"
              aria-label="Global search"
              [ngModel]="searchTerm()"
              (ngModelChange)="onSearchChange($event)"
              (keydown)="onSearchKeydown($event)"
              (focus)="searchOpen.set(true)"
            />
            <kbd>⌘K</kbd>
          </div>

          @if (searchOpen() && searchTerm().trim().length > 0) {
            <div class="dropdown wide">
              <div class="dropdown-head">
                <strong>Search results</strong>
                <span>{{ results().length }} match{{ results().length === 1 ? '' : 'es' }}</span>
              </div>
              <div class="dropdown-list">
                @for (result of results(); track result.kind + result.title) {
                  <a
                    class="search-result"
                    [routerLink]="result.link"
                    [queryParams]="result.queryParams"
                    (click)="closeSearch()"
                  >
                    <app-icon [name]="result.icon" [size]="16" />
                    <span class="flex-1">
                      <span class="sr-title" style="display:block">{{ result.title }}</span>
                      <span class="sr-sub">{{ result.subtitle }}</span>
                    </span>
                    <span class="sr-kind">{{ result.kind }}</span>
                  </a>
                } @empty {
                  <div class="empty compact" style="padding: 22px 18px">
                    <h3>No matches</h3>
                    <p>Try a tracking number, customer name or destination city.</p>
                  </div>
                }
              </div>
              <div class="dropdown-foot">
                <a routerLink="/shipments" [queryParams]="{ q: searchTerm() }" (click)="closeSearch()">
                  Search all shipments →
                </a>
              </div>
            </div>
          }
        </div>

        <span class="topbar-date">
          <app-icon name="calendar-days" [size]="15" />
          {{ currentDate }}
        </span>

        <div class="dropdown-wrap">
          <button
            class="icon-btn"
            type="button"
            aria-label="Notifications"
            (click)="togglePanel('notifications')"
          >
            <app-icon name="bell" [size]="19" />
            @if (notifications().length) {
              <span class="dot"></span>
            }
          </button>

          @if (panel() === 'notifications') {
            <div class="dropdown">
              <div class="dropdown-head">
                <strong>Notifications</strong>
                <span class="count-pill accent">{{ notifications().length }} new</span>
              </div>
              <div class="dropdown-list">
                @for (item of notifications(); track item.id) {
                  <a
                    class="dropdown-item"
                    [routerLink]="item.link"
                    [queryParams]="item.queryParams"
                    (click)="panel.set(null)"
                  >
                    <span class="di-ico" [ngClass]="'tone-' + item.tone">
                      <app-icon [name]="item.icon" [size]="16" />
                    </span>
                    <span class="di-body">
                      <strong>{{ item.title }}</strong>
                      <span>{{ item.message }}</span>
                    </span>
                    <time>{{ item.time }}</time>
                  </a>
                } @empty {
                  <div class="empty compact" style="padding: 26px 18px">
                    <h3>You're all caught up</h3>
                    <p>No overdue shipments or exceptions right now.</p>
                  </div>
                }
              </div>
              <div class="dropdown-foot">
                <a routerLink="/tracking-events" (click)="panel.set(null)">Open the exception queue →</a>
              </div>
            </div>
          }
        </div>

        <div class="dropdown-wrap">
          <button class="profile-trigger" type="button" aria-label="Open profile menu" (click)="togglePanel('profile')">
            <span class="avatar">{{ initials(settings.settings().name) }}</span>
            <span class="pf-meta">
              <strong>{{ settings.settings().name }}</strong>
              <span>{{ settings.settings().role }}</span>
            </span>
            <app-icon name="chevron-down" [size]="14" />
          </button>

          @if (panel() === 'profile') {
            <div class="dropdown" style="width: 270px">
              <div class="dropdown-head" style="display: block">
                <div class="profile-card">
                  <span class="avatar lg">{{ initials(settings.settings().name) }}</span>
                  <span>
                    <strong>{{ settings.settings().name }}</strong>
                    <span>{{ settings.settings().email }}</span>
                  </span>
                </div>
              </div>
              <div class="dropdown-list">
                <a class="dropdown-item" routerLink="/settings" (click)="panel.set(null)">
                  <span class="di-ico tone-indigo"><app-icon name="settings" [size]="16" /></span>
                  <span class="di-body"><strong>Workspace settings</strong><span>Profile, alerts and API</span></span>
                </a>
                <a class="dropdown-item" routerLink="/reports" (click)="panel.set(null)">
                  <span class="di-ico tone-cyan"><app-icon name="chart-column" [size]="16" /></span>
                  <span class="di-body"><strong>Reports</strong><span>Export operational data</span></span>
                </a>
                <div class="dropdown-sep"></div>
                @if (environment.useMockApi) {
                  <button class="dropdown-item" type="button" (click)="resetDemo()">
                    <span class="di-ico tone-amber"><app-icon name="refresh-cw" [size]="16" /></span>
                    <span class="di-body"><strong>Reset demo data</strong><span>Restore the seeded mock workspace</span></span>
                  </button>
                }
                <button class="dropdown-item" type="button" (click)="signOut()">
                  <span class="di-ico tone-red"><app-icon name="log-out" [size]="16" /></span>
                  <span class="di-body"><strong>Sign out</strong><span>Authentication is not part of this assignment</span></span>
                </button>
              </div>
            </div>
          }
        </div>
      </div>
    </header>
  `,
})
export class TopbarComponent {
  readonly environment = environment;
  readonly layout = inject(LayoutService);
  readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly shipmentService = inject(ShipmentService);
  private readonly customerService = inject(CustomerService);
  private readonly eventService = inject(TrackingEventService);
  private readonly mockDb = inject(MockDbService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  readonly currentDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  readonly panel = signal<'notifications' | 'profile' | null>(null);
  readonly searchTerm = signal('');
  readonly searchOpen = signal(false);

  private readonly url = signal(this.router.url);
  private readonly shipments = signal<ShipmentView[]>([]);
  private readonly customers = signal<Customer[]>([]);
  private readonly events = signal<TrackingEventView[]>([]);

  readonly crumbs = computed<Crumb[]>(() => {
    const path = this.url().split('?')[0];
    const segments = path.split('/').filter(Boolean);
    if (!segments.length) return [{ label: 'Dashboard' }];
    const [first, second, third] = segments;

    if (first === 'shipments') {
      if (second === 'new') return [{ label: 'Shipments', link: '/shipments' }, { label: 'New shipment' }];
      if (third === 'edit') return [{ label: 'Shipments', link: '/shipments' }, { label: 'Edit shipment' }];
      return [{ label: 'Shipments' }];
    }
    if (first === 'tracking' && second) {
      return [{ label: 'Tracking', link: '/tracking' }, { label: decodeURIComponent(second) }];
    }
    return [{ label: SEGMENT_LABELS[first] ?? 'Dashboard' }];
  });

  readonly results = computed<SearchResult[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    if (term.length < 1) return [];
    const shipmentResults: SearchResult[] = this.shipments()
      .filter((shipment) =>
        [
          shipment.trackingNumber,
          shipment.customer.name,
          shipment.customer.company ?? '',
          shipment.destinationCity,
          shipment.destinationAddress,
          shipment.statusLabel,
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
      .slice(0, 5)
      .map((shipment) => ({
        kind: 'Shipment' as const,
        title: shipment.trackingNumber,
        subtitle: `${shipment.customer.name} · ${shipment.destinationCity} · ${shipment.statusLabel}`,
        link: ['/tracking', shipment.trackingNumber],
        queryParams: {},
        icon: 'package',
      }));

    const customerResults: SearchResult[] = this.customers()
      .filter((customer) =>
        [customer.name, customer.company ?? '', customer.email, customer.phone, customer.city ?? '']
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
      .slice(0, 3)
      .map((customer) => ({
        kind: 'Customer' as const,
        title: customer.name,
        subtitle: `${customer.company || 'Individual'} · ${customer.city || customer.email}`,
        link: ['/customers'],
        queryParams: { q: customer.name },
        icon: 'users',
      }));

    return [...shipmentResults, ...customerResults].slice(0, 8);
  });

  readonly notifications = computed<NotificationItem[]>(() => {
    const overdue: NotificationItem[] = this.shipments()
      .filter((shipment) => shipment.isOverdue)
      .slice(0, 3)
      .map((shipment) => ({
        id: `overdue-${shipment.id}`,
        title: `${shipment.trackingNumber} is overdue`,
        message: `${shipment.customer.name} · was due ${formatDate(shipment.expectedDeliveryDate)}`,
        time: relativeDay(shipment.expectedDeliveryDate),
        tone: 'amber',
        icon: 'clock-alert',
        link: ['/tracking', shipment.trackingNumber],
        queryParams: {},
      }));

    return overdue.slice(0, 5);
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.url.set((event as NavigationEnd).urlAfterRedirects);
        this.panel.set(null);
        this.searchOpen.set(false);
        this.searchTerm.set('');
      });

    this.shipmentService
      .getShipmentViews()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (rows) => this.shipments.set(rows), error: () => undefined });

    this.customerService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (rows) => this.customers.set(rows), error: () => undefined });

    this.eventService
      .getEventViews()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (rows) => this.events.set(rows.slice(0, 12)), error: () => undefined });
  }

  initials(name: string): string {
    return initials(name);
  }

  togglePanel(panel: 'notifications' | 'profile'): void {
    this.searchOpen.set(false);
    this.panel.update((current) => (current === panel ? null : panel));
  }

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.searchOpen.set(true);
    this.panel.set(null);
  }

  onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.closeSearch();
      const term = this.searchTerm().trim();
      void this.router.navigate(['/shipments'], { queryParams: term ? { q: term } : {} });
    }
    if (event.key === 'Escape') {
      this.closeSearch();
      this.searchInput?.nativeElement.blur();
    }
  }

  closeSearch(): void {
    this.searchOpen.set(false);
    this.searchTerm.set('');
  }

  resetDemo(): void {
    if (!environment.useMockApi) return;
    this.mockDb.reset();
    this.panel.set(null);
    this.toast.success('Demo data restored', 'All seeded shipments, customers and events are back.');
    window.setTimeout(() => window.location.reload(), 700);
  }

  signOut(): void {
    this.panel.set(null);
    this.toast.info('Single-user console', 'Authentication is out of scope for this assignment.');
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.dropdown-wrap')) {
      this.panel.set(null);
      this.searchOpen.set(false);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.searchInput?.nativeElement.focus();
    }
    if (event.key === 'Escape') {
      this.panel.set(null);
      this.searchOpen.set(false);
    }
  }
}
