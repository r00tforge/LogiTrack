import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="empty" [class.compact]="compact">
      <svg class="illus" viewBox="0 0 220 150" fill="none" aria-hidden="true">
        <rect x="22" y="34" width="176" height="94" rx="18" fill="#F8FAFC" stroke="#E2E8F0" />
        <path d="M62 118V62h48l14 16h34v40H62Z" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2" />
        <path d="M62 62 50 48h52l12 14" stroke="#C7D2FE" stroke-width="2" stroke-linecap="round" />
        <path d="M78 82h46M78 94h30" stroke="#A5B4FC" stroke-width="3" stroke-linecap="round" />
        <circle cx="164" cy="54" r="17" fill="#fff" stroke="#E2E8F0" />
        <path d="m157 54 4.5 4.5L172 49" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="41" cy="112" r="6" fill="#E0E7FF" />
        <circle cx="189" cy="29" r="4" fill="#C7D2FE" />
        <path d="M168 30h14M175 23v14" stroke="#CBD5E1" stroke-width="1.5" stroke-linecap="round" />
      </svg>
      <h3>{{ title }}</h3>
      <p>{{ message }}</p>
      <div class="acts"><ng-content></ng-content></div>
    </div>
  `,
  styles: [
    ':host { display: block; } .empty.compact { padding: 30px 20px; } .empty.compact svg.illus { width: 112px; margin-bottom: 12px; }',
  ],
})
export class EmptyStateComponent {
  @Input() title = 'Nothing here yet';
  @Input() message = 'When records are available, they will appear here.';
  @Input() compact = false;
}
