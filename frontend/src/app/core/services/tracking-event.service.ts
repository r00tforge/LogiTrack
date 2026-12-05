import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Customer, Hub, Shipment, ShipmentStatus, TrackingEvent, TrackingEventView } from '../models';
import { mockResult } from '../utils/mock-observable';
import { normalizeCustomer, normalizeEvent, normalizeHub, normalizeShipment, toEventView } from '../utils/view-mappers';
import { ApiService } from './api.service';
import { MockDbService } from './mock-db.service';

export interface EventFilters {
  search?: string;
  status?: ShipmentStatus | '';
  shipmentId?: number | null;
}

export interface EventPayload {
  shipmentId: number;
  status: ShipmentStatus;
  hubId: number | null;
  dateTime: string;
  remarks: string;
  updatedBy: string;
}

interface EventMasterData {
  shipments: Shipment[];
  customers: Customer[];
  hubs: Hub[];
}

@Injectable({ providedIn: 'root' })
export class TrackingEventService {
  private readonly api = inject(ApiService);
  private readonly mock = inject(MockDbService);
  private readonly useMock = environment.useMockApi;

  getEventViews(filters: EventFilters = {}): Observable<TrackingEventView[]> {
    return this.eventData().pipe(
      map(({ events, master }) =>
        events
          .map((event) => toEventView(event, master.shipments, master.customers, master.hubs))
          .filter((event) => this.matchesFilters(event, filters))
          .sort((a, b) => b.dateTime.localeCompare(a.dateTime)),
      ),
    );
  }

  create(payload: EventPayload): Observable<TrackingEvent> {
    if (this.useMock) {
      return mockResult(() =>
        this.mock.createEvent({
          shipmentId: payload.shipmentId,
          status: payload.status,
          hubId: payload.hubId,
          dateTime: payload.dateTime,
          remarks: payload.remarks,
          updatedBy: payload.updatedBy,
        }),
      );
    }
    return this.api.create<any>('tracking-events', this.toApiPayload(payload)).pipe(map(normalizeEvent));
  }

  update(id: number, payload: EventPayload): Observable<TrackingEvent> {
    if (this.useMock) {
      return mockResult(() =>
        this.mock.updateEvent(id, {
          status: payload.status,
          hubId: payload.hubId,
          dateTime: payload.dateTime,
          remarks: payload.remarks,
          updatedBy: payload.updatedBy,
        }),
      );
    }
    return this.api
      .update<any>('tracking-events', id, {
        ...this.toApiPayload(payload),
        remarks: payload.remarks,
      })
      .pipe(map(normalizeEvent));
  }

  delete(id: number): Observable<void> {
    if (this.useMock) {
      return mockResult(() => this.mock.deleteEvent(id));
    }
    return this.api.remove('tracking-events', id);
  }

  private eventData(): Observable<{ events: TrackingEvent[]; master: EventMasterData }> {
    if (this.useMock) {
      return mockResult(() => ({
        events: this.mock.getEvents(),
        master: {
          shipments: this.mock.getShipments(),
          customers: this.mock.getCustomers(),
          hubs: this.mock.getHubs(),
        },
      }));
    }
    return forkJoin({
      events: this.api.list<any>('tracking-events').pipe(map((rows) => rows.map(normalizeEvent))),
      master: forkJoin({
        shipments: this.api.list<any>('shipments').pipe(map((rows) => rows.map(normalizeShipment))),
        customers: this.api.list<any>('customers').pipe(map((rows) => rows.map(normalizeCustomer))),
        hubs: this.api.list<any>('hubs').pipe(map((rows) => rows.map(normalizeHub))),
      }),
    });
  }

  private matchesFilters(event: TrackingEventView, filters: EventFilters): boolean {
    const query = filters.search?.trim().toLowerCase();
    if (query) {
      const haystack = [
        event.shipment.trackingNumber,
        event.customer.name,
        event.customer.company ?? '',
        event.hub?.name ?? '',
        event.remarks,
        event.updatedBy,
        event.statusLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (filters.status && event.status !== filters.status) return false;
    if (filters.shipmentId && event.shipmentId !== filters.shipmentId) return false;
    return true;
  }

  private toApiPayload(payload: EventPayload): Record<string, unknown> {
    return {
      shipment: { shipmentId: payload.shipmentId },
      eventStatus: payload.status,
      hub: payload.hubId ? { hubId: payload.hubId } : null,
      eventDateTime: payload.dateTime || null,
      remarks: payload.remarks,
      updatedBy: payload.updatedBy,
    };
  }

}
