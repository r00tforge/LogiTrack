import { Injectable, effect, signal } from '@angular/core';

export interface AppSettings {
  name: string;
  email: string;
  role: string;
  timezone: string;
  notifyDelays: boolean;
  notifyDelivered: boolean;
  notifyWeekly: boolean;
  emailDigest: boolean;
  compactTables: boolean;
  reduceMotion: boolean;
  showTips: boolean;
}

const STORAGE_KEY = 'logitrack.settings';

const DEFAULTS: AppSettings = {
  name: 'Mohammed',
  email: 'mohammed@logitrack.io',
  role: 'Operations Lead',
  timezone: 'Asia/Kolkata (GMT+5:30)',
  notifyDelays: true,
  notifyDelivered: true,
  notifyWeekly: true,
  emailDigest: false,
  compactTables: false,
  reduceMotion: false,
  showTips: true,
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly settings = signal<AppSettings>(this.read());

  constructor() {
    effect(() => {
      const value = this.settings();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      } catch {
        // Ignore storage restrictions.
      }
      document.body.classList.toggle('reduce-motion', value.reduceMotion);
      document.body.classList.toggle('compact-ui', value.compactTables);
    });
  }

  update(patch: Partial<AppSettings>): void {
    this.settings.update((current) => ({ ...current, ...patch }));
  }

  replace(value: AppSettings): void {
    this.settings.set(value);
  }

  reset(): void {
    this.settings.set({ ...DEFAULTS });
  }

  private read(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    } catch {
      return { ...DEFAULTS };
    }
  }
}
