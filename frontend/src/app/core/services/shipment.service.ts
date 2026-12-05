import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActivityPoint,
  Customer,
  DashboardStats,
  DistributionSlice,
  Driver,
  Hub,
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_META,
  Shipment,
  ShipmentFilters,
  ShipmentPayload,
  ShipmentStatus,
  ShipmentTimelineView,
  ShipmentView,
  TrackingEvent,
} from '../models';
import { addDays, daysUntil, formatDate, toISODate } from '../utils/format';
import { mockResult } from '../utils/mock-observable';
import {
  buildTimeline,
  normalizeCustomer,
  normalizeDriver,
  normalizeEvent,
  normalizeHub,
  normalizeShipment,
  toEventView,
  toShipmentView,
} from '../utils/view-mappers';
import { ApiService } from './api.service';
import { MockDbService } from './mock-db.service';

interface MasterData {
  customers: Customer[];
  drivers: Driver[];
  hubs: Hub[];
}

const DISTRIBUTION_COLORS: Record<ShipmentStatus, string> = {
  REGISTERED: '#94a3b8',
  PICKED_UP: '#4f46e5',
  IN_TRANSIT: '#0891b2',
  OUT_FOR_DELIVERY: '#7c3aed',
  DELIVERED: '#16a34a',
};

@Injectable({ providedIn: 'root' })
export class ShipmentService {
  private readonly api = inject(ApiService);
  private readonly mock = inject(MockDbService);
  private readonly useMock = environment.useMockApi;

  getShipmentViews(filters: ShipmentFilters = {}): Observable<ShipmentView[]> {
    const shipments$ = this.useMock
      ? mockResult(() => this.mock.getShipments())
      : this.api.list<any>('shipments', this.toQuery(filters)).pipe(map((rows) => rows.map(normalizeShipment)));

    return forkJoin({ shipments: shipments$, master: this.masterData() }).pipe(
      map(({ shipments, master }) =>
        shipments
          .map((shipment) => toShipmentView(shipment, master.customers, master.drivers, master.hubs))
          .filter((shipment) => this.matchesFilters(shipment, filters))
          .sort((a, b) => b.createdDate.localeCompare(a.createdDate)),
      ),
    );
  }

  getShipmentView(id: number): Observable<ShipmentView> {
    if (this.useMock) {
      return mockResult(() => {
        const shipment = this.mock.getShipments().find((item) => item.id === id);
        if (!shipment) throw new Error('Shipment not found.');
        return toShipmentView(shipment, this.mock.getCustomers(), this.mock.getDrivers(), this.mock.getHubs());
      });
    }
    return forkJoin({
      shipment: this.api.get<any>('shipments', id).pipe(map(normalizeShipment)),
      master: this.masterData(),
    }).pipe(map(({ shipment, master }) => toShipmentView(shipment, master.customers, master.drivers, master.hubs)));
  }

  getShipmentByTracking(trackingNumber: string): Observable<ShipmentView | undefined> {
    return this.getShipmentViews().pipe(
      map((rows) => rows.find((row) => row.trackingNumber.toLowerCase() === trackingNumber.trim().toLowerCase())),
    );
  }

  getStats(): Observable<DashboardStats> {
    return this.getShipmentViews().pipe(map((rows) => this.statsFrom(rows)));
  }

  getOverdue(limit?: number): Observable<ShipmentView[]> {
    return this.getShipmentViews().pipe(
      map((rows) => {
        const overdue = rows
          .filter((row) => row.isOverdue)
          .sort((a, b) => a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate));
        return limit ? overdue.slice(0, limit) : overdue;
      }),
    );
  }

  getRecent(limit = 6): Observable<ShipmentView[]> {
    return this.getShipmentViews().pipe(map((rows) => rows.slice(0, limit)));
  }

  getStatusDistribution(): Observable<DistributionSlice[]> {
    return this.getShipmentViews().pipe(
      map((rows) => {
        const counts = this.statusCounts(rows);
        return SHIPMENT_STATUSES.map((status) => ({
          status,
          label: SHIPMENT_STATUS_META[status].label,
          value: counts[status],
          tone: SHIPMENT_STATUS_META[status].tone,
          color: DISTRIBUTION_COLORS[status],
        }));
      }),
    );
  }

  getActivity(days = 7): Observable<ActivityPoint[]> {
    return this.getShipmentViews().pipe(
      map((rows) => {
        const points: ActivityPoint[] = [];
        for (let index = days - 1; index >= 0; index -= 1) {
          const date = addDays(new Date(), -index);
          const iso = toISODate(date);
          points.push({
            label: formatDate(date, 'short'),
            value: rows.filter((row) => row.createdDate === iso).length,
          });
        }
        return points;
      }),
    );
  }

  getTimeline(trackingNumber: string): Observable<ShipmentTimelineView> {
    if (this.useMock) {
      return mockResult(() => {
        const shipment = this.mock.getShipments().find(
          (item) => item.trackingNumber.toLowerCase() === trackingNumber.trim().toLowerCase(),
        );
        if (!shipment) throw new Error(`No shipment found for ${trackingNumber}. Check the tracking number and try again.`);
        const customers = this.mock.getCustomers();
        const drivers = this.mock.getDrivers();
        const hubs = this.mock.getHubs();
        const events = this.mock
          .getEvents()
          .filter((event) => event.shipmentId === shipment.id)
          .map((event) => toEventView(event, [shipment], customers, hubs));
        return buildTimeline(toShipmentView(shipment, customers, drivers, hubs), events, hubs);
      });
    }

    return this.api.timeline(trackingNumber).pipe(
      switchMap((payload) =>
        this.masterData().pipe(
          map((master) => {
            const shipment = normalizeShipment(payload.shipment);
            const events = payload.events.map((event: any) => {
              const normalized: TrackingEvent = normalizeEvent({
                ...event,
                shipmentId: event.shipmentId ?? event.shipment?.shipmentId ?? shipment.id,
              });
              return toEventView(normalized, [shipment], master.customers, master.hubs);
            });
            return buildTimeline(
              toShipmentView(shipment, master.customers, master.drivers, master.hubs),
              events,
              master.hubs,
            );
          }),
        ),
      ),
    );
  }

  create(payload: ShipmentPayload): Observable<Shipment> {
    if (this.useMock) return mockResult(() => this.mock.createShipment(payload));
    return this.api.create<any>('shipments', this.toApiPayload(payload)).pipe(map(normalizeShipment));
  }

  update(id: number, payload: ShipmentPayload): Observable<Shipment> {
    if (this.useMock) return mockResult(() => this.mock.updateShipment(id, payload));
    return this.api.update<any>('shipments', id, this.toApiPayload(payload)).pipe(map(normalizeShipment));
  }

  delete(id: number): Observable<void> {
    if (this.useMock) {
      return mockResult(() => {
        this.mock.deleteShipment(id);
      });
    }
    return this.api.remove('shipments', id);
  }

  private masterData(): Observable<MasterData> {
    if (this.useMock) {
      return mockResult(
        () => ({
          customers: this.mock.getCustomers(),
          drivers: this.mock.getDrivers(),
          hubs: this.mock.getHubs(),
        }),
        80,
      );
    }
    return forkJoin({
      customers: this.api.list<any>('customers').pipe(map((rows) => rows.map(normalizeCustomer))),
      drivers: this.api.list<any>('drivers').pipe(map((rows) => rows.map(normalizeDriver))),
      hubs: this.api.list<any>('hubs').pipe(map((rows) => rows.map(normalizeHub))),
    });
  }

  private statsFrom(rows: ShipmentView[]): DashboardStats {
    const statusCounts = this.statusCounts(rows);
    return {
      total: rows.length,
      registered: statusCounts.REGISTERED,
      pickedUp: statusCounts.PICKED_UP,
      inTransit: statusCounts.IN_TRANSIT,
      outForDelivery: statusCounts.OUT_FOR_DELIVERY,
      delivered: statusCounts.DELIVERED,
      overdue: rows.filter((row) => row.isOverdue).length,
      approaching: rows.filter((row) => {
        const days = daysUntil(row.expectedDeliveryDate);
        return days >= 0 && days <= 2 && row.status !== 'DELIVERED';
      }).length,
      statusCounts,
    };
  }

  private statusCounts(rows: ShipmentView[]): Record<ShipmentStatus, number> {
    return SHIPMENT_STATUSES.reduce(
      (counts, status) => {
        counts[status] = rows.filter((row) => row.status === status).length;
        return counts;
      },
      {} as Record<ShipmentStatus, number>,
    );
  }

  private matchesFilters(shipment: ShipmentView, filters: ShipmentFilters): boolean {
    const query = filters.search?.trim().toLowerCase();
    if (query) {
      const haystack = [
        shipment.trackingNumber,
        shipment.customer.name,
        shipment.customer.company ?? '',
        shipment.originHub.name,
        shipment.destinationCity,
        shipment.destinationAddress,
        shipment.driver?.name ?? '',
        shipment.statusLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (filters.status && shipment.status !== filters.status) return false;
    if (filters.customerId && shipment.customerId !== filters.customerId) return false;
    if (filters.driverId && shipment.driverId !== filters.driverId) return false;
    if (filters.hubId && shipment.originHubId !== filters.hubId) return false;
    if (filters.from && shipment.createdDate < filters.from) return false;
    if (filters.to && shipment.createdDate > filters.to) return false;
    return true;
  }

  private toQuery(filters: ShipmentFilters): Record<string, string | number | undefined> {
    return {
      trackingNumber: filters.search || undefined,
      status: filters.status || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
    };
  }

  private toApiPayload(payload: ShipmentPayload): unknown {
    return {
      trackingNumber: payload.trackingNumber?.trim() || null,
      customer: { customerId: payload.customerId },
      originHub: { hubId: payload.originHubId },
      driver: payload.driverId ? { driverId: payload.driverId } : null,
      destinationAddress: payload.destinationAddress,
      destinationCity: payload.destinationCity,
      createdDate: payload.createdDate,
      expectedDeliveryDate: payload.expectedDeliveryDate,
      weight: payload.weight,
      service: payload.service,
      pieces: payload.pieces,
      notes: payload.notes || null,
    };
  }
}
