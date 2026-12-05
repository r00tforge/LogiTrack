import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { AppSettings, SettingsService } from '../../core/services/settings.service';
import { MockDbService } from '../../core/services/mock-db.service';
import { ToastService } from '../../core/services/toast.service';
import { initials } from '../../core/utils/format';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { FormFieldComponent } from '../../shared/components/form-field.component';
import { AppIconComponent } from '../../shared/components/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';

type SettingsTab = 'profile' | 'notifications' | 'preferences' | 'api';

interface Tab {
  id: SettingsTab;
  label: string;
  icon: string;
}

const TABS: Tab[] = [
  { id: 'profile', label: 'Profile', icon: 'user-round' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'preferences', label: 'Preferences', icon: 'sliders-horizontal' },
  { id: 'api', label: 'API & data', icon: 'server' },
];

const TIMEZONES = [
  'Asia/Kolkata (GMT+5:30)',
  'Asia/Dubai (GMT+4:00)',
  'Europe/London (GMT+0:00)',
  'Europe/Berlin (GMT+1:00)',
  'America/New_York (GMT-5:00)',
  'America/Los_Angeles (GMT-8:00)',
  'Asia/Singapore (GMT+8:00)',
  'Australia/Sydney (GMT+11:00)',
];

const ENDPOINTS = [
  ['GET', '/api/shipments'],
  ['POST', '/api/shipments'],
  ['GET', '/api/shipments/dashboard'],
  ['GET', '/api/shipments/{trackingNumber}/timeline'],
  ['GET', '/api/customers'],
  ['GET', '/api/drivers'],
  ['GET', '/api/hubs'],
  ['GET', '/api/tracking-events'],
];

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeaderComponent,
    FormFieldComponent,
    ConfirmDialogComponent,
    AppIconComponent,
  ],
  template: `
    <div class="page-enter">
      <app-page-header
        eyebrow="Workspace"
        title="Settings"
        subtitle="Manage your profile, notification preferences and the connection to the Spring Boot API."
      >
        <button class="btn btn-secondary" type="button" (click)="resetPreferences()">
          <app-icon name="refresh-cw" [size]="16" />Reset defaults
        </button>
        <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving()">
          @if (saving()) {
            <app-icon name="loader" [size]="16" class="spin" />
          } @else {
            <app-icon name="save" [size]="16" />
          }
          {{ saving() ? 'Saving…' : 'Save changes' }}
        </button>
      </app-page-header>

      <div class="settings-grid">
        <div class="card" style="overflow: hidden">
          <div class="settings-nav">
            @for (tab of tabs; track tab.id) {
              <button type="button" [class.on]="activeTab() === tab.id" (click)="activeTab.set(tab.id)">
                <app-icon [name]="tab.icon" [size]="16" />{{ tab.label }}
              </button>
            }
          </div>
          <div style="padding: 14px 16px; border-top: 1px solid var(--line)">
            <div class="status-line"><i></i>{{ environment.useMockApi ? 'Mock API connected' : 'Live API connected' }}</div>
            <p class="xs muted mt-2" style="line-height: 1.5">
              {{ environment.useMockApi ? 'Changes persist in memory for this session.' : 'Changes sync with the configured backend.' }}
            </p>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 18px">
          @if (activeTab() === 'profile') {
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="user-round" [size]="18" />Profile</div>
                  <div class="card-sub">This identity appears on tracking events and the topbar.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="profile-card mb-4">
                  <span class="avatar xl">{{ initials(draft().name) }}</span>
                  <span>
                    <strong>{{ draft().name || 'Unnamed operator' }}</strong>
                    <span>{{ draft().role || 'Operations' }} · {{ draft().email || 'No email set' }}</span>
                  </span>
                </div>
                <div class="form-grid">
                  <app-field label="Full name" [required]="true" [error]="nameError()">
                    <input class="input" type="text" [ngModel]="draft().name" (ngModelChange)="patch('name', $event)" placeholder="Your name" />
                  </app-field>
                  <app-field label="Role" [error]="''">
                    <input class="input" type="text" [ngModel]="draft().role" (ngModelChange)="patch('role', $event)" placeholder="Operations Lead" />
                  </app-field>
                  <app-field label="Email" [required]="true" [error]="emailError()" [spanTwo]="true">
                    <input class="input" type="email" [ngModel]="draft().email" (ngModelChange)="patch('email', $event)" placeholder="name@logitrack.io" />
                  </app-field>
                  <app-field label="Timezone" [spanTwo]="true" hint="Used for reporting cut-offs and event timestamps.">
                    <select class="select" [ngModel]="draft().timezone" (ngModelChange)="patch('timezone', $event)">
                      @for (zone of timezones; track zone) {
                        <option [value]="zone">{{ zone }}</option>
                      }
                    </select>
                  </app-field>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="shield-check" [size]="18" />Session</div>
                  <div class="card-sub">Authentication is intentionally out of scope for this assignment.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="setting-row">
                  <div>
                    <strong>Single-operator workspace</strong>
                    <p>{{ environment.useMockApi ? 'Changes persist in memory for this session.' : 'Data is stored in MySQL and shared with the Spring Boot API.' }}</p>
                  </div>
                  <span class="sbadge tone-indigo"><i></i>{{ environment.useMockApi ? 'Mock mode' : 'Live API' }}</span>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Signed in as</strong>
                    <p>{{ draft().email || 'No email on file' }}</p>
                  </div>
                  <span class="small muted">Local session</span>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'notifications') {
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="bell" [size]="18" />Notification preferences</div>
                  <div class="card-sub">Choose which operational alerts appear in the topbar and emails.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="setting-row">
                  <div>
                    <strong>Delay alerts</strong>
                    <p>Notify me when a shipment misses its promised delivery window.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().notifyDelays" (change)="toggle('notifyDelays', $event)" aria-label="Delay alerts" />
                    <span></span>
                  </label>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Delivery confirmations</strong>
                    <p>Notify me each time a shipment is marked as delivered by the operations team.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().notifyDelivered" (change)="toggle('notifyDelivered', $event)" aria-label="Delivery confirmations" />
                    <span></span>
                  </label>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Weekly summary</strong>
                    <p>Receive a weekly digest of volume, delivery rate and exceptions across the network.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().notifyWeekly" (change)="toggle('notifyWeekly', $event)" aria-label="Weekly summary" />
                    <span></span>
                  </label>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Email digest</strong>
                    <p>Send the same alerts to {{ draft().email || 'your email' }} in addition to in-app notifications.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().emailDigest" (change)="toggle('emailDigest', $event)" aria-label="Email digest" />
                    <span></span>
                  </label>
                </div>
              </div>
            </div>

            <div class="card insight-card">
              <div class="card-body">
                <div class="card-title"><app-icon name="info" [size]="17" />Notification centre</div>
                <p class="small muted mt-2" style="line-height: 1.6">
                  The topbar notification panel is generated from live shipment and tracking-event data.
                  These switches show how preferences would be stored for an operator profile.
                </p>
              </div>
            </div>
          }

          @if (activeTab() === 'preferences') {
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="sliders-horizontal" [size]="18" />Display preferences</div>
                  <div class="card-sub">Tune the console for your working style. Changes apply immediately on save.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="setting-row">
                  <div>
                    <strong>Compact tables</strong>
                    <p>Reduce row padding on data tables to fit more records on screen.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().compactTables" (change)="toggle('compactTables', $event)" aria-label="Compact tables" />
                    <span></span>
                  </label>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Reduce motion</strong>
                    <p>Disable page transitions and chart animations for calmer browsing.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().reduceMotion" (change)="toggle('reduceMotion', $event)" aria-label="Reduce motion" />
                    <span></span>
                  </label>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Show helpful tips</strong>
                    <p>Display contextual guidance in empty states and operational insight cards.</p>
                  </div>
                  <label class="switch">
                    <input type="checkbox" [checked]="draft().showTips" (change)="toggle('showTips', $event)" aria-label="Show helpful tips" />
                    <span></span>
                  </label>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="gauge" [size]="18" />Workspace snapshot</div>
                  <div class="card-sub">The current workspace configuration.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="detail-list">
                  <div class="detail-row"><span class="dl">API mode</span><span class="dv">{{ environment.useMockApi ? 'Mock generator' : 'Spring Boot' }}</span></div>
                  <div class="detail-row"><span class="dl">Base URL</span><span class="dv mono">{{ environment.apiBaseUrl }}</span></div>
                  <div class="detail-row"><span class="dl">Compaction</span><span class="dv">{{ draft().compactTables ? 'On' : 'Off' }}</span></div>
                  <div class="detail-row"><span class="dl">Motion</span><span class="dv">{{ draft().reduceMotion ? 'Reduced' : 'Standard' }}</span></div>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'api') {
            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="server" [size]="18" />API connection</div>
                  <div class="card-sub">The application uses the Spring Boot REST API configured below.</div>
                </div>
                <span class="sbadge" [ngClass]="environment.useMockApi ? 'tone-amber' : 'tone-green'">
                  <i></i>{{ environment.useMockApi ? 'Mock data' : 'Live' }}
                </span>
              </div>
              <div class="card-body">
                <div class="detail-list">
                  <div class="detail-row"><span class="dl">Base URL</span><span class="dv mono">{{ environment.apiBaseUrl }}</span></div>
                  <div class="detail-row"><span class="dl">Data source</span><span class="dv">{{ environment.useMockApi ? 'In-memory mock service' : 'HttpClient' }}</span></div>
                  <div class="detail-row"><span class="dl">Auth</span><span class="dv">Out of scope</span></div>
                </div>
                <div class="flex gap-2 mt-4">
                  <button class="btn btn-secondary btn-sm" type="button" (click)="copyBaseUrl()">
                    <app-icon name="copy" [size]="14" />Copy base URL
                  </button>
                  <button class="btn btn-ghost btn-sm" type="button" (click)="toggleApiModeInfo()">
                    <app-icon name="circle-help" [size]="14" />How to switch
                  </button>
                </div>
                @if (showSwitchHelp()) {
                  <div class="notice tone-indigo mt-3">
                    <app-icon name="info" [size]="15" />
                    <span>
                      Edit <code>src/environments/environment.ts</code>, set <code>useMockApi: false</code> and point
                      <code>apiBaseUrl</code> at your running Spring Boot server. Every service already calls the matching
                      REST endpoints.
                    </span>
                  </div>
                }
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="layers" [size]="18" />REST endpoints</div>
                  <div class="card-sub">Consumed by the frontend domain services.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="code-block">
                  @for (endpoint of endpoints; track endpoint[1] + endpoint[0]) {
                    <div><span class="k">{{ endpoint[0] }}</span> {{ endpoint[1] }}</div>
                  }
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <div class="card-title"><app-icon name="database" [size]="18" />Demo data</div>
                  <div class="card-sub">Restore the seeded workspace if your edits get out of hand.</div>
                </div>
              </div>
              <div class="card-body">
                <div class="setting-row">
                  <div>
                    <strong>Reset demo data</strong>
                    <p>Restores all seeded customers, drivers, hubs, shipments and tracking events. This reloads the app.</p>
                  </div>
                  <button class="btn btn-danger btn-sm" type="button" (click)="confirmReset.set(true)">
                    <app-icon name="refresh-cw" [size]="14" />Reset data
                  </button>
                </div>
                <div class="setting-row">
                  <div>
                    <strong>Reset preferences</strong>
                    <p>Returns profile, notification and display settings to their defaults.</p>
                  </div>
                  <button class="btn btn-secondary btn-sm" type="button" (click)="resetPreferences()">
                    <app-icon name="sliders-horizontal" [size]="14" />Reset settings
                  </button>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    <app-confirm-dialog
      [open]="confirmReset()"
      title="Reset demo data?"
      message="This restores every seeded customer, driver, hub, shipment and tracking event. Any changes made in this session will be lost and the page will reload."
      confirmLabel="Reset demo data"
      icon="refresh-cw"
      tone="red"
      [busy]="resetting()"
      (cancel)="confirmReset.set(false)"
      (confirm)="resetDemo()"
    />
  `,
  styles: [
    ':host { display: block; } .settings-grid { display: grid; grid-template-columns: 232px minmax(0, 1fr); gap: 18px; align-items: start; } @media (max-width: 900px) { .settings-grid { grid-template-columns: minmax(0, 1fr); } .settings-nav { flex-direction: row; overflow-x: auto; } .settings-nav button { white-space: nowrap; } }',
  ],
})
export class SettingsPage {
  private readonly settings = inject(SettingsService);
  private readonly mockDb = inject(MockDbService);
  private readonly toast = inject(ToastService);

  readonly tabs = TABS;
  readonly timezones = TIMEZONES;
  readonly endpoints = ENDPOINTS;
  readonly environment = environment;

  readonly activeTab = signal<SettingsTab>('profile');
  readonly draft = signal<AppSettings>({ ...this.settings.settings() });
  readonly saving = signal(false);
  readonly confirmReset = signal(false);
  readonly resetting = signal(false);
  readonly showSwitchHelp = signal(false);
  readonly touched = signal(false);

  patch<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
    this.draft.update((current) => ({ ...current, [key]: value }));
    this.touched.set(true);
  }

  toggle(key: 'notifyDelays' | 'notifyDelivered' | 'notifyWeekly' | 'emailDigest' | 'compactTables' | 'reduceMotion' | 'showTips', event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.patch(key, checked);
  }

  nameError(): string {
    if (!this.touched()) return '';
    if (!this.draft().name.trim()) return 'Your name is required.';
    return '';
  }

  emailError(): string {
    if (!this.touched()) return '';
    const email = this.draft().email.trim();
    if (!email) return 'An email address is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
    return '';
  }

  save(): void {
    this.touched.set(true);
    if (this.nameError() || this.emailError()) {
      this.toast.warning('Check your profile', 'A valid name and email address are required.');
      this.activeTab.set('profile');
      return;
    }
    this.saving.set(true);
    window.setTimeout(() => {
      this.settings.replace({ ...this.draft() });
      this.saving.set(false);
      this.toast.success('Settings saved', 'Your workspace preferences were updated.');
    }, 450);
  }

  resetPreferences(): void {
    this.settings.reset();
    this.draft.set({ ...this.settings.settings() });
    this.touched.set(false);
    this.toast.info('Preferences reset', 'Profile, notifications and display settings are back to defaults.');
  }

  resetDemo(): void {
    if (this.resetting()) return;
    this.resetting.set(true);
    this.mockDb.reset();
    window.setTimeout(() => {
      this.resetting.set(false);
      this.confirmReset.set(false);
      this.toast.success('Demo data restored', 'Reloading the seeded workspace…');
      window.setTimeout(() => window.location.reload(), 500);
    }, 400);
  }

  copyBaseUrl(): void {
    const value = environment.apiBaseUrl;
    const done = () => this.toast.success('Base URL copied', value);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(done).catch(() => this.fallbackCopy(value, done));
    } else {
      this.fallbackCopy(value, done);
    }
  }

  toggleApiModeInfo(): void {
    this.showSwitchHelp.update((value) => !value);
  }

  initials(name: string): string {
    return initials(name);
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
}
