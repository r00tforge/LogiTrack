import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppIconComponent } from './icon.component';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  imports: [CommonModule, FormsModule, AppIconComponent],
  template: `
    <div class="toolbar">
      <div class="search-box">
        <app-icon name="search" [size]="17" />
        <input
          class="input"
          type="search"
          [placeholder]="placeholder"
          [ngModel]="search"
          (ngModelChange)="onSearch($event)"
          [attr.aria-label]="placeholder"
        />
      </div>
      <ng-content></ng-content>
      @if (resultText) {
        <span class="filter-count">{{ resultText }}</span>
      }
      <button class="btn btn-ghost btn-sm" type="button" (click)="resetAll()">
        <app-icon name="refresh-cw" [size]="14" />
        Reset
      </button>
    </div>
  `,
  styles: [
    ':host { display: block; } .filter-count { font-size: 12.5px; color: var(--slate); font-weight: 500; margin-left: auto; white-space: nowrap; } @media (max-width: 639px) { .filter-count { margin-left: 0; } }',
  ],
})
export class FilterBarComponent {
  @Input() search = '';
  @Input() placeholder = 'Search…';
  @Input() resultText = '';
  @Output() searchChange = new EventEmitter<string>();
  @Output() reset = new EventEmitter<void>();

  onSearch(value: string): void {
    this.search = value;
    this.searchChange.emit(value);
  }

  resetAll(): void {
    this.search = '';
    this.searchChange.emit('');
    this.reset.emit();
  }
}
