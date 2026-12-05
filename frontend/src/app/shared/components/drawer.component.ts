import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { AppIconComponent } from './icon.component';

@Component({
  selector: 'app-drawer',
  standalone: true,
  imports: [CommonModule, AppIconComponent],
  template: `
    @if (open) {
      <div class="overlay" (click)="close.emit()"></div>
      <aside class="drawer" [style.max-width]="width" role="dialog" aria-modal="true" [attr.aria-label]="title">
        <header class="drawer-head">
          <div class="drawer-title-wrap">
            @if (icon) {
              <div class="drawer-ico"><app-icon [name]="icon" [size]="20" /></div>
            }
            <div>
              <h2>{{ title }}</h2>
              @if (subtitle) {
                <p>{{ subtitle }}</p>
              }
            </div>
          </div>
          <button class="icon-btn" type="button" aria-label="Close panel" (click)="close.emit()">
            <app-icon name="x" [size]="19" />
          </button>
        </header>
        <div class="drawer-body"><ng-content></ng-content></div>
        <footer class="drawer-foot"><ng-content select="[drawerFooter]"></ng-content></footer>
      </aside>
    }
  `,
  styles: [
    ':host { display: contents; } .drawer-title-wrap { display: flex; align-items: flex-start; gap: 12px; min-width: 0; } .drawer-ico { width: 40px; height: 40px; border-radius: 11px; background: var(--accent-50); color: var(--accent); display: grid; place-items: center; flex: none; } .drawer-head p { color: var(--slate); font-size: 13px; margin-top: 3px; }',
  ],
})
export class DrawerComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() subtitle = '';
  @Input() icon = '';
  @Input() width = '540px';
  @Output() close = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.close.emit();
  }
}
