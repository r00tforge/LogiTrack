import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ToastType, ToastService } from '../../core/services/toast.service';
import { AppIconComponent } from './icon.component';

const ICONS: Record<ToastType, string> = {
  success: 'circle-check',
  error: 'circle-x',
  warning: 'triangle-alert',
  info: 'info',
};

const TONES: Record<ToastType, string> = {
  success: 'green',
  error: 'red',
  warning: 'amber',
  info: 'indigo',
};

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule, AppIconComponent],
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [ngClass]="'tone-' + tones[toast.type]" role="status">
          <app-icon class="t-ico" [name]="icons[toast.type]" [size]="20" />
          <div>
            <strong>{{ toast.title }}</strong>
            @if (toast.message) {
              <p>{{ toast.message }}</p>
            }
          </div>
          <button type="button" aria-label="Dismiss notification" (click)="toastService.dismiss(toast.id)">
            <app-icon name="x" [size]="15" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [':host { display: contents; }'],
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
  readonly icons = ICONS;
  readonly tones = TONES;
}
