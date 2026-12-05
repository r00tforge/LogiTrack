import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';
import { AppIconComponent } from './icon.component';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  tone?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, AppIconComponent],
  template: `
    @if (open) {
      <div class="overlay" (click)="cancel.emit()"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" [attr.aria-label]="title">
        <div class="d-ico" [ngClass]="'tone-' + tone">
          <app-icon [name]="icon" [size]="25" />
        </div>
        <h3>{{ title }}</h3>
        <p>{{ message }}</p>
        <div class="d-actions">
          <button class="btn btn-secondary" type="button" (click)="cancel.emit()" [disabled]="busy">
            {{ cancelLabel }}
          </button>
          <button class="btn" [class.btn-danger]="tone === 'red'" [class.btn-primary]="tone !== 'red'" type="button" (click)="confirm.emit()" [disabled]="busy">
            @if (busy) {
              <app-icon name="loader" [size]="15" class="spin" />
            }
            {{ busy ? 'Working...' : confirmLabel }}
          </button>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Confirm action';
  @Input() message = 'Are you sure you want to continue?';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';
  @Input() icon = 'triangle-alert';
  @Input() tone = 'red';
  @Input() busy = false;
  @Output() confirm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.cancel.emit();
  }
}
