/* Domain models intentionally mirror the Spring Boot REST resources. */

export const SHIPMENT_STATUSES = [
  'REGISTERED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export type DriverAvailability = 'AVAILABLE' | 'ON_DUTY' | 'OFF_DUTY';
export type CustomerType = 'INDIVIDUAL' | 'BUSINESS';
export type ShipmentService = 'EXPRESS' | 'STANDARD' | 'FREIGHT';
export type Tone = 'slate' | 'indigo' | 'cyan' | 'violet' | 'green' | 'amber' | 'red';

export interface Customer {
  id: number;
  code: string;
  name: string;
  phone: string;
  email: string;
  type: CustomerType;
  company?: string;
  address?: string;
  city?: string;
  createdAt: string;
}

export interface Driver {
  id: number;
  code: string;
  name: string;
  phone: string;
  licenseNumber: string;
  availability: DriverAvailability;
  hubId?: number | null;
  createdAt: string;
}

export interface Hub {
  id: number;
  code: string;
  name: string;
  city: string;
  address: string;
  contactNumber: string;
  manager?: string;
  capacity?: number;
  createdAt: string;
}

export interface Shipment {
  id: number;
  trackingNumber: string;
  customerId: number;
  originHubId: number;
  driverId: number | null;
  destinationAddress: string;
  destinationCity: string;
  createdDate: string;
  expectedDeliveryDate: string;
  status: ShipmentStatus;
  weight: number;
  service: ShipmentService;
  pieces: number;
  notes?: string;
  updatedAt: string;
}

export interface TrackingEvent {
  id: number;
  shipmentId: number;
  status: ShipmentStatus;
  hubId: number | null;
  dateTime: string;
  remarks: string;
  updatedBy: string;
  edited?: boolean;
}

export interface ShipmentView extends Shipment {
  customer: Customer;
  originHub: Hub;
  driver: Driver | null;
  isOverdue: boolean;
  progress: number;
  statusLabel: string;
}

export interface TrackingEventView extends TrackingEvent {
  shipment: Shipment;
  customer: Customer;
  hub: Hub | null;
  statusLabel: string;
}

export interface StatusMeta {
  label: string;
  shortLabel: string;
  tone: Tone;
  icon: string;
  step: number;
  description: string;
}

export interface DriverStatusMeta {
  label: string;
  tone: Tone;
  icon: string;
  description: string;
}

export interface DashboardStats {
  total: number;
  registered: number;
  pickedUp: number;
  inTransit: number;
  outForDelivery: number;
  delivered: number;
  overdue: number;
  approaching: number;
  statusCounts: Record<ShipmentStatus, number>;
}

export interface DistributionSlice {
  status: ShipmentStatus;
  label: string;
  value: number;
  tone: Tone;
  color: string;
}

export interface ActivityPoint {
  label: string;
  value: number;
}

export interface TimelineMilestone {
  status: ShipmentStatus;
  label: string;
  description: string;
  icon: string;
  state: 'done' | 'current' | 'pending';
  dateTime?: string;
  hubName?: string;
  remarks?: string;
}

export interface ShipmentTimelineView {
  shipment: ShipmentView;
  events: TrackingEventView[];
  milestones: TimelineMilestone[];
  progress: number;
}

export interface ShipmentFilters {
  search?: string;
  status?: ShipmentStatus | '';
  customerId?: number | null;
  driverId?: number | null;
  hubId?: number | null;
  from?: string;
  to?: string;
}

export interface ShipmentPayload {
  trackingNumber?: string;
  customerId: number;
  originHubId: number;
  driverId: number | null;
  destinationAddress: string;
  destinationCity: string;
  createdDate: string;
  expectedDeliveryDate: string;
  weight: number;
  service: ShipmentService;
  pieces: number;
  notes?: string;
}

export interface CustomerPayload {
  code: string;
  name: string;
  phone: string;
  email: string;
  type: CustomerType;
  company?: string;
  address?: string;
  city?: string;
}

export interface DriverPayload {
  code: string;
  name: string;
  phone: string;
  licenseNumber: string;
  availability: DriverAvailability;
  hubId?: number | null;
}

export interface HubPayload {
  code: string;
  name: string;
  city: string;
  address: string;
  contactNumber: string;
  manager?: string;
  capacity?: number;
}

export const SHIPMENT_STATUS_META: Record<ShipmentStatus, StatusMeta> = {
  REGISTERED: {
    label: 'Registered',
    shortLabel: 'Registered',
    tone: 'slate',
    icon: 'file-text',
    step: 0,
    description: 'Shipment has been registered and is awaiting pickup.',
  },
  PICKED_UP: {
    label: 'Picked Up',
    shortLabel: 'Picked up',
    tone: 'indigo',
    icon: 'package-check',
    step: 1,
    description: 'Parcel has been collected from the sender.',
  },
  IN_TRANSIT: {
    label: 'In Transit',
    shortLabel: 'In transit',
    tone: 'cyan',
    icon: 'truck',
    step: 2,
    description: 'Shipment is moving through the logistics network.',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    shortLabel: 'Out for delivery',
    tone: 'violet',
    icon: 'navigation',
    step: 3,
    description: 'Shipment is with the last-mile delivery team.',
  },
  DELIVERED: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    tone: 'green',
    icon: 'circle-check',
    step: 4,
    description: 'Shipment has reached its destination.',
  },
};

export const DRIVER_STATUS_META: Record<DriverAvailability, DriverStatusMeta> = {
  AVAILABLE: {
    label: 'Available',
    tone: 'green',
    icon: 'circle-check',
    description: 'Ready for a new shipment assignment.',
  },
  ON_DUTY: {
    label: 'On duty',
    tone: 'indigo',
    icon: 'truck',
    description: 'Currently on duty and assigned to an active shipment.',
  },
  OFF_DUTY: {
    label: 'Off duty',
    tone: 'slate',
    icon: 'circle-pause',
    description: 'Not currently available for dispatch.',
  },
};

export const CUSTOMER_TYPE_META: Record<CustomerType, { label: string; tone: Tone; icon: string }> = {
  BUSINESS: { label: 'Business', tone: 'indigo', icon: 'building-2' },
  INDIVIDUAL: { label: 'Individual', tone: 'cyan', icon: 'user-round' },
};

export const SERVICE_META: Record<ShipmentService, { label: string; tone: Tone; icon: string }> = {
  EXPRESS: { label: 'Express', tone: 'violet', icon: 'zap' },
  STANDARD: { label: 'Standard', tone: 'slate', icon: 'package' },
  FREIGHT: { label: 'Freight', tone: 'amber', icon: 'truck' },
};

export const MILESTONE_STATUSES: ShipmentStatus[] = [
  'REGISTERED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export function statusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  const key = status.toUpperCase().replaceAll(' ', '_') as ShipmentStatus;
  return SHIPMENT_STATUS_META[key]?.label ?? status;
}

export function isShipmentStatus(value: string | null | undefined): value is ShipmentStatus {
  return !!value && (SHIPMENT_STATUSES as readonly string[]).includes(value);
}
