import { Injectable } from '@angular/core';
import { MOCK_CUSTOMERS, MOCK_DRIVERS, MOCK_EVENTS, MOCK_HUBS, MOCK_SHIPMENTS } from '../data/mock-data';
import {
  Customer,
  CustomerPayload,
  Driver,
  DriverPayload,
  Hub,
  HubPayload,
  Shipment,
  ShipmentPayload,
  ShipmentStatus,
  TrackingEvent,
} from '../models';
import { todayISO } from '../utils/format';

const TRACKABLE_STATUSES: ShipmentStatus[] = [
  'REGISTERED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

/**
 * In-memory demo store. It is deliberately isolated from the pages so replacing
 * it with the real API does not require changing component templates.
 */
@Injectable({ providedIn: 'root' })
export class MockDbService {
  private customers: Customer[] = this.clone(MOCK_CUSTOMERS);
  private drivers: Driver[] = this.clone(MOCK_DRIVERS);
  private hubs: Hub[] = this.clone(MOCK_HUBS);
  private shipments: Shipment[] = this.clone(MOCK_SHIPMENTS);
  private events: TrackingEvent[] = this.clone(MOCK_EVENTS);
  private counters = {
    customers: Math.max(...MOCK_CUSTOMERS.map((x) => x.id)),
    drivers: Math.max(...MOCK_DRIVERS.map((x) => x.id)),
    hubs: Math.max(...MOCK_HUBS.map((x) => x.id)),
    shipments: Math.max(...MOCK_SHIPMENTS.map((x) => x.id)),
    events: Math.max(...MOCK_EVENTS.map((x) => x.id)),
  };

  getCustomers(): Customer[] {
    return this.clone(this.customers);
  }

  getDrivers(): Driver[] {
    return this.clone(this.drivers);
  }

  getHubs(): Hub[] {
    return this.clone(this.hubs);
  }

  getShipments(): Shipment[] {
    return this.clone(this.shipments);
  }

  getEvents(): TrackingEvent[] {
    return this.clone(this.events);
  }

  getShipmentById(id: number): Shipment | undefined {
    return this.shipments.find((shipment) => shipment.id === id);
  }

  getShipmentByTracking(trackingNumber: string): Shipment | undefined {
    return this.shipments.find((shipment) => shipment.trackingNumber.toLowerCase() === trackingNumber.toLowerCase());
  }

  createCustomer(payload: CustomerPayload): Customer {
    this.assertUniqueCustomerCode(payload.code);
    const customer: Customer = {
      ...payload,
      id: ++this.counters.customers,
      createdAt: todayISO(),
    };
    this.customers.unshift(customer);
    return this.clone(customer);
  }

  updateCustomer(id: number, payload: CustomerPayload): Customer {
    const index = this.customers.findIndex((customer) => customer.id === id);
    if (index < 0) throw new Error('Customer not found.');
    this.assertUniqueCustomerCode(payload.code, id);
    this.customers[index] = { ...this.customers[index], ...payload };
    return this.clone(this.customers[index]);
  }

  deleteCustomer(id: number): void {
    if (this.shipments.some((shipment) => shipment.customerId === id)) {
      throw new Error('This customer has linked shipments. Reassign or remove those shipments first.');
    }
    this.customers = this.customers.filter((customer) => customer.id !== id);
  }

  createDriver(payload: DriverPayload): Driver {
    this.assertUniqueDriverCode(payload.code);
    const driver: Driver = {
      ...payload,
      id: ++this.counters.drivers,
      createdAt: todayISO(),
    };
    this.drivers.unshift(driver);
    return this.clone(driver);
  }

  updateDriver(id: number, payload: DriverPayload): Driver {
    const index = this.drivers.findIndex((driver) => driver.id === id);
    if (index < 0) throw new Error('Driver not found.');
    this.assertUniqueDriverCode(payload.code, id);
    this.drivers[index] = { ...this.drivers[index], ...payload };
    return this.clone(this.drivers[index]);
  }

  deleteDriver(id: number): void {
    if (this.shipments.some((shipment) => shipment.driverId === id)) {
      throw new Error('This driver is assigned to shipments. Reassign those shipments before deleting the driver.');
    }
    this.drivers = this.drivers.filter((driver) => driver.id !== id);
  }

  createHub(payload: HubPayload): Hub {
    this.assertUniqueHubCode(payload.code);
    const hub: Hub = {
      ...payload,
      id: ++this.counters.hubs,
      createdAt: todayISO(),
    };
    this.hubs.unshift(hub);
    return this.clone(hub);
  }

  updateHub(id: number, payload: HubPayload): Hub {
    const index = this.hubs.findIndex((hub) => hub.id === id);
    if (index < 0) throw new Error('Hub not found.');
    this.assertUniqueHubCode(payload.code, id);
    this.hubs[index] = { ...this.hubs[index], ...payload };
    return this.clone(this.hubs[index]);
  }

  deleteHub(id: number): void {
    if (this.shipments.some((shipment) => shipment.originHubId === id)) {
      throw new Error('This hub is the origin for existing shipments. Reassign those shipments first.');
    }
    this.hubs = this.hubs.filter((hub) => hub.id !== id);
  }

  createShipment(payload: ShipmentPayload): Shipment {
    const trackingNumber = (payload.trackingNumber?.trim() || this.nextTrackingNumber()).toUpperCase();
    this.assertUniqueTracking(trackingNumber);
    if (payload.expectedDeliveryDate < payload.createdDate) {
      throw new Error('Expected delivery date cannot be before the created date.');
    }
    const shipment: Shipment = {
      id: ++this.counters.shipments,
      trackingNumber,
      customerId: payload.customerId,
      originHubId: payload.originHubId,
      driverId: payload.driverId,
      destinationAddress: payload.destinationAddress,
      destinationCity: payload.destinationCity,
      createdDate: payload.createdDate,
      expectedDeliveryDate: payload.expectedDeliveryDate,
      status: 'REGISTERED',
      weight: payload.weight,
      service: payload.service,
      pieces: payload.pieces,
      notes: payload.notes?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    this.shipments.unshift(shipment);
    this.createEventInternal({
      shipmentId: shipment.id,
      status: 'REGISTERED',
      hubId: shipment.originHubId,
      dateTime: new Date().toISOString(),
      remarks: 'Shipment registered through the operations console.',
      updatedBy: 'Aarav Kapoor',
    });
    return this.clone(shipment);
  }

  updateShipment(id: number, payload: ShipmentPayload): Shipment {
    const index = this.shipments.findIndex((shipment) => shipment.id === id);
    if (index < 0) throw new Error('Shipment not found.');
    const current = this.shipments[index];
    const trackingNumber = (payload.trackingNumber?.trim() || current.trackingNumber).toUpperCase();
    this.assertUniqueTracking(trackingNumber, id);
    if (payload.expectedDeliveryDate < payload.createdDate) {
      throw new Error('Expected delivery date cannot be before the created date.');
    }
    const updated: Shipment = {
      ...current,
      trackingNumber,
      customerId: payload.customerId,
      originHubId: payload.originHubId,
      driverId: payload.driverId,
      destinationAddress: payload.destinationAddress,
      destinationCity: payload.destinationCity,
      createdDate: payload.createdDate,
      expectedDeliveryDate: payload.expectedDeliveryDate,
      weight: payload.weight,
      service: payload.service,
      pieces: payload.pieces,
      notes: payload.notes?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    this.shipments[index] = updated;
    return this.clone(updated);
  }

  deleteShipment(id: number): void {
    this.shipments = this.shipments.filter((shipment) => shipment.id !== id);
    this.events = this.events.filter((event) => event.shipmentId !== id);
  }

  createEvent(payload: Omit<TrackingEvent, 'id'>): TrackingEvent {
    return this.clone(this.createEventInternal(payload));
  }

  updateEvent(id: number, payload: Partial<Omit<TrackingEvent, 'id' | 'shipmentId'>>): TrackingEvent {
    const index = this.events.findIndex((event) => event.id === id);
    if (index < 0) throw new Error('Tracking event not found.');
    if (!payload.remarks?.trim()) throw new Error('Correction remarks are required when editing a tracking event.');
    this.events[index] = {
      ...this.events[index],
      ...payload,
      remarks: payload.remarks.trim(),
      edited: true,
    };
    this.syncShipmentStatus(this.events[index].shipmentId);
    return this.clone(this.events[index]);
  }

  deleteEvent(id: number): void {
    const event = this.events.find((item) => item.id === id);
    if (!event) throw new Error('Tracking event not found.');
    const shipmentId = event.shipmentId;
    this.events = this.events.filter((item) => item.id !== id);
    this.syncShipmentStatus(shipmentId);
  }

  reset(): void {
    this.customers = this.clone(MOCK_CUSTOMERS);
    this.drivers = this.clone(MOCK_DRIVERS);
    this.hubs = this.clone(MOCK_HUBS);
    this.shipments = this.clone(MOCK_SHIPMENTS);
    this.events = this.clone(MOCK_EVENTS);
    this.counters = {
      customers: Math.max(...MOCK_CUSTOMERS.map((x) => x.id)),
      drivers: Math.max(...MOCK_DRIVERS.map((x) => x.id)),
      hubs: Math.max(...MOCK_HUBS.map((x) => x.id)),
      shipments: Math.max(...MOCK_SHIPMENTS.map((x) => x.id)),
      events: Math.max(...MOCK_EVENTS.map((x) => x.id)),
    };
  }

  private createEventInternal(payload: Omit<TrackingEvent, 'id'>): TrackingEvent {
    const shipment = this.shipments.find((item) => item.id === payload.shipmentId);
    if (!shipment) throw new Error('Select a valid shipment.');
    if (!TRACKABLE_STATUSES.includes(payload.status)) throw new Error('Select a valid tracking status.');
    const event: TrackingEvent = {
      ...payload,
      remarks: payload.remarks.trim(),
      id: ++this.counters.events,
      edited: false,
    };
    this.events.push(event);
    this.syncShipmentStatus(payload.shipmentId);
    return event;
  }

  private syncShipmentStatus(shipmentId: number): void {
    const shipment = this.shipments.find((item) => item.id === shipmentId);
    if (!shipment) return;
    const latest = this.events
      .filter((event) => event.shipmentId === shipmentId)
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime))[0];
    if (latest) shipment.status = latest.status;
    shipment.updatedAt = new Date().toISOString();
  }

  private nextTrackingNumber(): string {
    let next = 10482 + this.shipments.length;
    let candidate = `LTK-${next}`;
    while (this.shipments.some((shipment) => shipment.trackingNumber === candidate)) {
      next += 1;
      candidate = `LTK-${next}`;
    }
    return candidate;
  }

  private assertUniqueTracking(trackingNumber: string, exceptId?: number): void {
    const duplicate = this.shipments.some(
      (shipment) => shipment.trackingNumber.toLowerCase() === trackingNumber.toLowerCase() && shipment.id !== exceptId,
    );
    if (duplicate) throw new Error(`Tracking number ${trackingNumber} already exists.`);
  }

  private assertUniqueCustomerCode(code: string, exceptId?: number): void {
    const duplicate = this.customers.some(
      (customer) => customer.code.toLowerCase() === code.toLowerCase() && customer.id !== exceptId,
    );
    if (duplicate) throw new Error(`Customer code ${code} already exists.`);
  }

  private assertUniqueDriverCode(code: string, exceptId?: number): void {
    const duplicate = this.drivers.some(
      (driver) => driver.code.toLowerCase() === code.toLowerCase() && driver.id !== exceptId,
    );
    if (duplicate) throw new Error(`Driver code ${code} already exists.`);
  }

  private assertUniqueHubCode(code: string, exceptId?: number): void {
    const duplicate = this.hubs.some((hub) => hub.code.toLowerCase() === code.toLowerCase() && hub.id !== exceptId);
    if (duplicate) throw new Error(`Hub code ${code} already exists.`);
  }

  private clone<T>(value: T): T {
    return structuredClone(value);
  }
}
