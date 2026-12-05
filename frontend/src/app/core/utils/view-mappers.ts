import {
  Customer,
  CustomerPayload,
  CustomerType,
  Driver,
  DriverAvailability,
  DriverPayload,
  Hub,
  HubPayload,
  MILESTONE_STATUSES,
  SHIPMENT_STATUS_META,
  SHIPMENT_STATUSES,
  Shipment,
  ShipmentStatus,
  ShipmentTimelineView,
  ShipmentView,
  TimelineMilestone,
  TrackingEvent,
  TrackingEventView,
} from '../models';
import { isOverdue } from './format';

function text(value: unknown, fallback = ''): string {
  return value === null || value === undefined ? fallback : String(value);
}

function dateText(value: unknown): string {
  return text(value);
}

function validStatus(value: unknown): ShipmentStatus {
  const status = text(value).toUpperCase() as ShipmentStatus;
  return (SHIPMENT_STATUSES as readonly string[]).includes(status) ? status : 'REGISTERED';
}

export function normalizeCustomer(raw: any): Customer {
  const type = text(raw?.type ?? raw?.customerType, 'INDIVIDUAL').toUpperCase() as CustomerType;
  return {
    id: Number(raw?.id ?? raw?.customerId ?? 0),
    code: text(raw?.code ?? raw?.customerCode),
    name: text(raw?.name),
    phone: text(raw?.phone),
    email: text(raw?.email),
    type: type === 'BUSINESS' ? 'BUSINESS' : 'INDIVIDUAL',
    company: raw?.company ?? undefined,
    address: raw?.address ?? undefined,
    city: raw?.city ?? undefined,
    createdAt: dateText(raw?.createdAt ?? raw?.created_at),
  };
}

export function normalizeDriver(raw: any): Driver {
  const availability = text(raw?.availability ?? raw?.availabilityStatus, 'AVAILABLE').toUpperCase() as DriverAvailability;
  const hubId = raw?.hubId ?? raw?.hub?.hubId ?? raw?.hub?.id ?? null;
  return {
    id: Number(raw?.id ?? raw?.driverId ?? 0),
    code: text(raw?.code ?? raw?.driverCode),
    name: text(raw?.name ?? raw?.fullName),
    phone: text(raw?.phone),
    licenseNumber: text(raw?.licenseNumber ?? raw?.licenceNumber),
    availability: ['AVAILABLE', 'ON_DUTY', 'OFF_DUTY'].includes(availability) ? availability : 'AVAILABLE',
    hubId: hubId === null || hubId === undefined ? null : Number(hubId),
    createdAt: dateText(raw?.createdAt ?? raw?.created_at),
  };
}

export function normalizeHub(raw: any): Hub {
  return {
    id: Number(raw?.id ?? raw?.hubId ?? 0),
    code: text(raw?.code ?? raw?.hubCode),
    name: text(raw?.name ?? raw?.hubName),
    city: text(raw?.city),
    address: text(raw?.address),
    contactNumber: text(raw?.contactNumber),
    manager: raw?.manager ?? undefined,
    capacity: raw?.capacity === null || raw?.capacity === undefined ? undefined : Number(raw.capacity),
    createdAt: dateText(raw?.createdAt ?? raw?.created_at),
  };
}

export function normalizeShipment(raw: any): Shipment {
  const customerId = raw.customerId ?? raw.customer?.customerId ?? raw.customer?.id ?? 0;
  const originHubId = raw.originHubId ?? raw.originHub?.hubId ?? raw.originHub?.id ?? 0;
  const driverId = raw.driverId ?? raw.driver?.driverId ?? raw.driver?.id ?? null;
  return {
    id: Number(raw.id ?? raw.shipmentId ?? 0),
    trackingNumber: text(raw.trackingNumber),
    customerId: Number(customerId),
    originHubId: Number(originHubId),
    driverId: driverId === null || driverId === undefined ? null : Number(driverId),
    destinationAddress: text(raw.destinationAddress),
    destinationCity: text(raw.destinationCity),
    createdDate: dateText(raw.createdDate).slice(0, 10),
    expectedDeliveryDate: dateText(raw.expectedDeliveryDate).slice(0, 10),
    status: validStatus(raw.status ?? raw.shipmentStatus),
    weight: Number(raw.weight ?? 0),
    service: raw.service ?? 'STANDARD',
    pieces: Number(raw.pieces ?? 1),
    notes: raw.notes ?? undefined,
    updatedAt: dateText(raw.updatedAt ?? raw.updated_at) || new Date().toISOString(),
  };
}

export function normalizeEvent(raw: any): TrackingEvent {
  return {
    id: Number(raw?.id ?? raw?.eventId ?? 0),
    shipmentId: Number(raw?.shipmentId ?? raw?.shipment?.shipmentId ?? 0),
    status: validStatus(raw?.status ?? raw?.eventStatus),
    hubId: raw?.hubId ?? raw?.hub?.hubId ?? null,
    dateTime: dateText(raw?.dateTime ?? raw?.eventDateTime),
    remarks: text(raw?.remarks),
    updatedBy: text(raw?.updatedBy),
    edited: Boolean(raw?.edited ?? false),
  };
}

export function toCustomerPayload(payload: CustomerPayload): Record<string, unknown> {
  return {
    customerCode: payload.code,
    name: payload.name,
    phone: payload.phone,
    email: payload.email,
    customerType: payload.type,
    company: payload.company ?? null,
    address: payload.address ?? null,
    city: payload.city ?? null,
  };
}

export function toDriverPayload(payload: DriverPayload): Record<string, unknown> {
  return {
    driverCode: payload.code,
    fullName: payload.name,
    phone: payload.phone,
    licenceNumber: payload.licenseNumber,
    availabilityStatus: payload.availability,
    hub: payload.hubId ? { hubId: payload.hubId } : null,
  };
}

export function toHubPayload(payload: HubPayload): Record<string, unknown> {
  return {
    hubCode: payload.code,
    hubName: payload.name,
    city: payload.city,
    address: payload.address,
    contactNumber: payload.contactNumber,
    manager: payload.manager ?? null,
    capacity: payload.capacity ?? null,
  };
}

export function toShipmentView(
  shipment: Shipment,
  customers: Customer[],
  drivers: Driver[],
  hubs: Hub[],
): ShipmentView {
  const customer = customers.find((item) => item.id === shipment.customerId) ?? fallbackCustomer(shipment.customerId);
  const originHub = hubs.find((item) => item.id === shipment.originHubId) ?? fallbackHub(shipment.originHubId);
  const driver = drivers.find((item) => item.id === shipment.driverId) ?? null;
  return {
    ...shipment,
    customer,
    originHub,
    driver,
    isOverdue: isOverdue(shipment),
    progress: statusProgress(shipment.status),
    statusLabel: SHIPMENT_STATUS_META[shipment.status]?.label ?? shipment.status,
  };
}

export function toEventView(
  event: TrackingEvent,
  shipments: Shipment[],
  customers: Customer[],
  hubs: Hub[],
): TrackingEventView {
  const shipment =
    shipments.find((item) => item.id === event.shipmentId) ??
    ({
      id: event.shipmentId,
      trackingNumber: `#${event.shipmentId}`,
      customerId: 0,
      originHubId: 0,
      driverId: null,
      destinationAddress: '',
      destinationCity: '',
      createdDate: '',
      expectedDeliveryDate: '',
      status: event.status,
      weight: 0,
      service: 'STANDARD',
      pieces: 0,
      updatedAt: '',
    } satisfies Shipment);
  const customer = customers.find((item) => item.id === shipment.customerId) ?? fallbackCustomer(shipment.customerId);
  const hub = hubs.find((item) => item.id === event.hubId) ?? null;
  return {
    ...event,
    shipment,
    customer,
    hub,
    statusLabel: SHIPMENT_STATUS_META[event.status]?.label ?? event.status,
  };
}

export function statusProgress(status: ShipmentStatus): number {
  if (status === 'DELIVERED') return 100;
  const step = SHIPMENT_STATUS_META[status]?.step ?? 0;
  return Math.min(92, Math.round((step / 4) * 100));
}

export function buildTimeline(
  shipment: ShipmentView,
  events: TrackingEventView[],
  hubs: Hub[],
): ShipmentTimelineView {
  const sorted = [...events].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const currentStep = shipment.status === 'DELIVERED' ? 4 : (SHIPMENT_STATUS_META[shipment.status]?.step ?? 0);
  const terminal = shipment.status === 'DELIVERED';

  const milestones: TimelineMilestone[] = MILESTONE_STATUSES.map((status, index) => {
    const meta = SHIPMENT_STATUS_META[status];
    const matching = sorted.find((event) => event.status === status);
    const isReached = index <= currentStep;
    const isCurrent = index === currentStep && !terminal;
    return {
      status,
      label: meta.label,
      description: meta.description,
      icon: meta.icon,
      state: isReached ? (isCurrent ? 'current' : 'done') : 'pending',
      dateTime: matching?.dateTime,
      hubName: matching?.hub?.name ?? (matching?.hubId ? hubs.find((h) => h.id === matching.hubId)?.name : undefined),
      remarks: matching?.remarks,
    };
  });

  return {
    shipment,
    events: sorted.reverse(),
    milestones,
    progress: statusProgress(shipment.status),
  };
}

function fallbackCustomer(id: number): Customer {
  return {
    id,
    code: `CUS-${String(id).padStart(3, '0')}`,
    name: 'Unknown customer',
    phone: '',
    email: '',
    type: 'INDIVIDUAL',
    createdAt: '',
  };
}

function fallbackHub(id: number): Hub {
  return {
    id,
    code: `HUB-${String(id).padStart(3, '0')}`,
    name: 'Unknown hub',
    city: '',
    address: '',
    contactNumber: '',
    createdAt: '',
  };
}
