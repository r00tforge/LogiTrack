import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { AppIconComponent } from './icon.component';

@Component({
  selector: 'app-field',
  standalone: true,
  imports: [CommonModule, AppIconComponent],
  template: `
    <div class="field" [class.has-error]="!!error" [class.span-2]="spanTwo">
      <label class="field-label">
        <span class="lt">{{ label }}@if (required) {<span class="req">*</span>}</span>
        <ng-content></ng-content>
      </label>
      @if (error) {
        <div class="field-error"><app-icon name="circle-alert" [size]="13" />{{ error }}</div>
      } @else if (hint) {
        <div class="field-hint">{{ hint }}</div>
      }
    </div>
  `,
  styles: [':host { display: block; min-width: 0; }'],
})
export class FormFieldComponent {
  @Input({ required: true }) label = '';
  @Input() required = false;
  @Input() error = '';
  @Input() hint = '';
  @Input() spanTwo = false;
}
