import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import {
  CUSTOMER_TYPE_META,
  CustomerType,
  DRIVER_STATUS_META,
  DriverAvailability,
  SERVICE_META,
  SHIPMENT_STATUS_META,
  ShipmentService,
  ShipmentStatus,
} from '../../core/models';

export type BadgeKind = 'shipment' | 'driver' | 'customer' | 'service';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `<span class="sbadge" [ngClass]="'tone-' + meta.tone"><i></i>{{ meta.label }}</span>`,
})
export class StatusBadgeComponent {
  @Input() value = '';
  @Input() kind: BadgeKind = 'shipment';

  get meta(): { label: string; tone: string } {
    const normalized = this.value.trim().toUpperCase().replaceAll(' ', '_');
    if (this.kind === 'driver') {
      return DRIVER_STATUS_META[normalized as DriverAvailability] ?? { label: this.value || 'Unknown', tone: 'slate' };
    }
    if (this.kind === 'customer') {
      return CUSTOMER_TYPE_META[normalized as CustomerType] ?? { label: this.value || 'Unknown', tone: 'slate' };
    }
    if (this.kind === 'service') {
      return SERVICE_META[normalized as ShipmentService] ?? { label: this.value || 'Unknown', tone: 'slate' };
    }
    return SHIPMENT_STATUS_META[normalized as ShipmentStatus] ?? { label: this.value || 'Unknown', tone: 'slate' };
  }
}
