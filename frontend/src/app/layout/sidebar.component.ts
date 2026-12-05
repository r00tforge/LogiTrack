import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { environment } from '../../environments/environment';
import { DashboardStats } from '../core/models';
import { LayoutService } from '../core/services/layout.service';
import { ShipmentService } from '../core/services/shipment.service';
import { AppIconComponent } from '../shared/components/icon.component';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  badgeKey?: 'overdue';
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', route: '/dashboard', icon: 'layout-dashboard' }],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Shipments', route: '/shipments', icon: 'package', badgeKey: 'overdue' },
      { label: 'Tracking', route: '/tracking', icon: 'navigation' },
      { label: 'Tracking Events', route: '/tracking-events', icon: 'list-checks' },
    ],
  },
  {
    label: 'Network',
    items: [
      { label: 'Customers', route: '/customers', icon: 'users' },
      { label: 'Drivers', route: '/drivers', icon: 'user-check' },
      { label: 'Hubs', route: '/hubs', icon: 'warehouse' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', route: '/reports', icon: 'chart-column' },
      { label: 'Settings', route: '/settings', icon: 'settings' },
    ],
  },
];

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, AppIconComponent],
  template: `
    <aside class="sidebar" aria-label="Primary navigation">
      <div class="sidebar-head">
        <a class="brand" routerLink="/dashboard" aria-label="LogiTrack dashboard">
          <span class="brand-mark"><app-icon name="truck" [size]="20" [strokeWidth]="2.1" /></span>
          <span class="brand-text">
            <strong>LOGITRACK</strong>
            <span>Operations console</span>
          </span>
        </a>
        <button
          class="sidebar-collapse"
          type="button"
          [attr.aria-label]="layout.collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
          (click)="layout.setCollapsed(!layout.collapsed())"
        >
          <app-icon [name]="layout.collapsed() ? 'panel-left-open' : 'panel-left-close'" [size]="16" />
        </button>
      </div>

      <nav class="sidebar-nav">
        @for (group of groups; track group.label) {
          <div class="nav-group">
            <div class="nav-label">{{ group.label }}</div>
            @for (item of group.items; track item.route) {
              <a
                class="nav-item"
                [routerLink]="item.route"
                routerLinkActive="active"
                (click)="onNavigate()"
                [attr.title]="layout.collapsed() ? item.label : null"
              >
                <app-icon [name]="item.icon" [size]="18" />
                <span class="nav-text">{{ item.label }}</span>
                @if (badgeFor(item); as badge) {
                  <span class="nav-badge" [class.red]="item.badgeKey === 'overdue'">{{ badge }}</span>
                }
              </a>
            }
          </div>
        }
      </nav>

      <div class="sidebar-foot">
        <div class="sidebar-card">
          <strong><app-icon name="server" [size]="14" /> {{ environment.useMockApi ? 'Demo workspace' : 'Live workspace' }}</strong>
          <p>{{ environment.useMockApi ? 'Sample logistics data. Switch to the Spring Boot API when the backend is running.' : 'Connected to the Spring Boot API and MySQL database.' }}</p>
          <span class="conn"><i></i>{{ environment.useMockApi ? 'Mock API connected' : 'Spring Boot API connected' }}</span>
        </div>
      </div>
    </aside>
  `,
})
export class SidebarComponent {
  readonly environment = environment;
  readonly layout = inject(LayoutService);
  private readonly shipmentService = inject(ShipmentService);
  private readonly destroyRef = inject(DestroyRef);

  readonly groups = NAV_GROUPS;
  readonly stats = signal<DashboardStats | null>(null);

  constructor() {
    this.shipmentService
      .getStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => this.stats.set(stats),
        error: () => this.stats.set(null),
      });
  }

  badgeFor(item: NavItem): string {
    const stats = this.stats();
    if (!stats || !item.badgeKey) return '';
    return stats.overdue > 0 ? String(stats.overdue) : '';
  }

  onNavigate(): void {
    this.layout.closeMobile();
  }
}
