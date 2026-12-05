import { Injectable, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  type: ToastType;
  title: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);
  private sequence = 0;
  /** Kept for compatibility; Material MatSnackBar is the visible notification surface. */
  readonly toasts = signal<Toast[]>([]);

  show(type: ToastType, title: string, message = ''): number {
    const id = ++this.sequence;
    const text = message ? `${title} — ${message}` : title;
    const panelClass = ['lt-snack', `lt-snack-${type}`];
    this.snackBar.open(text, 'Dismiss', {
      duration: type === 'error' ? 6500 : 4200,
      horizontalPosition: 'right',
      verticalPosition: 'bottom',
      panelClass,
    });
    return id;
  }

  success(title: string, message = ''): void {
    this.show('success', title, message);
  }

  error(title: string, message = ''): void {
    this.show('error', title, message);
  }

  warning(title: string, message = ''): void {
    this.show('warning', title, message);
  }

  info(title: string, message = ''): void {
    this.show('info', title, message);
  }

  dismiss(id: number): void {
    this.toasts.update((items) => items.filter((item) => item.id !== id));
    this.snackBar.dismiss();
  }
}
