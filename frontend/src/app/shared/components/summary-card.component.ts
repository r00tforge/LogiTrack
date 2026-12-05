import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Tone } from '../../core/models';
import { AppIconComponent } from './icon.component';

@Component({
  selector: 'app-summary-card',
  standalone: true,
  imports: [CommonModule, RouterLink, AppIconComponent],
  template: `
    <ng-template #body>
      <div class="stat-top">
        <div class="stat-ico"><app-icon [name]="icon" [size]="22" /></div>
        @if (delta) {
          <span class="stat-delta">
            <app-icon [name]="trend === 'down' ? 'arrow-down-right' : 'arrow-up-right'" [size]="12" />
            {{ delta }}
          </span>
        }
      </div>
      <div>
        <div class="stat-value">{{ value }}</div>
        <div class="stat-label">{{ label }}</div>
      </div>
      @if (progress !== null) {
        <div class="stat-bar"><i [style.width.%]="progress"></i></div>
      }
      @if (hint) {
        <div class="stat-hint">{{ hint }}</div>
      }
    </ng-template>

    @if (link) {
      <a class="card stat" [ngClass]="'tone-' + tone" [routerLink]="link" [queryParams]="queryParams">
        <ng-container *ngTemplateOutlet="body"></ng-container>
      </a>
    } @else {
      <div class="card stat" [ngClass]="'tone-' + tone">
        <ng-container *ngTemplateOutlet="body"></ng-container>
      </div>
    }
  `,
  styles: [':host { display: block; min-width: 0; } .stat-delta { display: inline-flex; align-items: center; gap: 3px; }'],
})
export class SummaryCardComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value: string | number = 0;
  @Input() icon = 'package';
  @Input() tone: Tone = 'indigo';
  @Input() delta = '';
  @Input() trend: 'up' | 'down' = 'up';
  @Input() hint = '';
  @Input() progress: number | null = null;
  @Input() link: string | null = null;
  @Input() queryParams: Record<string, string> | null = null;
}
