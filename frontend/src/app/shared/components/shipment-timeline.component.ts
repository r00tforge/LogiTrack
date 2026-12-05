import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { SHIPMENT_STATUS_META, ShipmentTimelineView, TrackingEventView } from '../../core/models';
import { formatDateTime } from '../../core/utils/format';
import { AppIconComponent } from './icon.component';
import { StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-shipment-timeline',
  standalone: true,
  imports: [CommonModule, AppIconComponent, StatusBadgeComponent],
  template: `
    @if (timeline) {
      <div class="card mb">
        <div class="card-head">
          <div>
            <div class="card-title"><app-icon name="route" [size]="18" />Shipment progress</div>
            <div class="card-sub">Milestones update automatically when a tracking event is recorded.</div>
          </div>
          <div class="flex items-center gap-3">
            <span class="small muted">{{ timeline.progress }}% complete</span>
            <app-status-badge [value]="timeline.shipment.status" />
          </div>
        </div>
        <div class="card-body timeline-body">
          <div class="progress-line">
            <i [style.width.%]="timeline.progress"></i>
          </div>
          <div class="stepper">
            @for (milestone of timeline.milestones; track milestone.status) {
              <div class="step" [ngClass]="milestone.state">
                <div class="step-dot">
                  <app-icon [name]="milestone.state === 'done' ? 'check' : milestone.icon" [size]="21" />
                </div>
                <div class="step-copy">
                  <div class="step-title">{{ milestone.label }}</div>
                  @if (milestone.dateTime) {
                    <div class="step-meta">{{ formatDateTime(milestone.dateTime) }}</div>
                  } @else if (milestone.state === 'pending') {
                    <div class="step-meta">Awaiting update</div>
                  }
                  @if (milestone.hubName) {
                    <div class="step-meta">{{ milestone.hubName }}</div>
                  }
                  @if (milestone.remarks) {
                    <div class="step-note" [title]="milestone.remarks">{{ milestone.remarks }}</div>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      </div>

      @if (showLog) {
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title"><app-icon name="history" [size]="18" />Activity timeline</div>
              <div class="card-sub">{{ timeline.events.length }} tracking events recorded for this shipment.</div>
            </div>
            <span class="sbadge tone-slate"><i></i>Newest first</span>
          </div>
          @if (timeline.events.length) {
            <ul class="log">
              @for (event of timeline.events; track event.id) {
                <li [ngClass]="'tone-' + eventTone(event.status)">
                  <span class="dot"><app-icon [name]="eventIcon(event.status)" [size]="16" /></span>
                  <div>
                    <div class="event-line">
                      <strong>{{ event.statusLabel }}</strong>
                      @if (event.hub) {
                        <span class="chip"><app-icon name="map-pin" [size]="12" />{{ event.hub.name }}</span>
                      }
                      @if (event.edited) {
                        <span class="chip">Corrected</span>
                      }
                    </div>
                    <p class="event-remark">{{ event.remarks || 'No remarks recorded.' }}</p>
                    <span class="small muted">Updated by {{ event.updatedBy || 'Operations' }}</span>
                  </div>
                  <time>{{ formatDateTime(event.dateTime) }}</time>
                </li>
              }
            </ul>
          } @else {
            <div class="empty compact">
              <h3>No tracking events</h3>
              <p>No milestones have been recorded yet.</p>
            </div>
          }
        </div>
      }
    }
  `,
  styles: [
    ':host { display: block; } .timeline-body { padding-top: 20px; } .timeline-body .progress-line { margin: 0 0 4px; } .step-copy { min-width: 0; } .step-note { color: var(--slate); font-size: 11.5px; line-height: 1.4; margin-top: 6px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .step.done .step-note, .step.current .step-note { color: #475569; } .event-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .event-remark { color: var(--slate); font-size: 13px; margin: 4px 0 5px; } .notice { margin: 0 0 18px; } @media (max-width: 799px) { .step-copy { padding-bottom: 2px; } .step-note { max-width: 460px; } }',
  ],
})
export class ShipmentTimelineComponent {
  @Input() timeline: ShipmentTimelineView | null = null;
  @Input() showLog = true;

  formatDateTime(value: string): string {
    return formatDateTime(value);
  }

  eventTone(status: string): string {
    return SHIPMENT_STATUS_META[status as keyof typeof SHIPMENT_STATUS_META]?.tone ?? 'slate';
  }

  eventIcon(status: string): string {
    return SHIPMENT_STATUS_META[status as keyof typeof SHIPMENT_STATUS_META]?.icon ?? 'circle-dot';
  }
}
