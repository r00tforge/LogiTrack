import {
  Customer,
  Driver,
  Hub,
  Shipment,
  ShipmentService,
  ShipmentStatus,
  TrackingEvent,
} from '../models';
import { addDays, parseLocalDate, toISODate } from '../utils/format';

const today = new Date();
const iso = (offset: number) => toISODate(addDays(today, offset));
const timestamp = (offset: number, hour = 9, minute = 20) => {
  const d = addDays(today, offset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export const MOCK_CUSTOMERS: Customer[] = [
  {
    id: 1,
    code: 'CUS-001',
    name: 'Ananya Rao',
    company: 'Meridian Retail Group',
    phone: '+91 98450 21840',
    email: 'ananya@meridianretail.in',
    type: 'BUSINESS',
    address: '14 MG Road, Bengaluru',
    city: 'Bengaluru',
    createdAt: iso(-380),
  },
  {
    id: 2,
    code: 'CUS-002',
    name: 'Kabir Shah',
    company: 'Northwind Traders',
    phone: '+91 98200 44721',
    email: 'kabir@northwindtraders.in',
    type: 'BUSINESS',
    address: '88 Marine Drive, Mumbai',
    city: 'Mumbai',
    createdAt: iso(-342),
  },
  {
    id: 3,
    code: 'CUS-003',
    name: 'Dr. Meera Iyer',
    company: 'Horizon Medical Supplies',
    phone: '+91 99490 67125',
    email: 'meera@horizonmed.in',
    type: 'BUSINESS',
    address: '22 Hitech City Road, Hyderabad',
    city: 'Hyderabad',
    createdAt: iso(-300),
  },
  {
    id: 4,
    code: 'CUS-004',
    name: 'Rahul Bansal',
    company: 'Apex Electronics',
    phone: '+91 98110 76320',
    email: 'rahul@apexelectronics.in',
    type: 'BUSINESS',
    address: '9 FC Road, Pune',
    city: 'Pune',
    createdAt: iso(-265),
  },
  {
    id: 5,
    code: 'CUS-005',
    name: 'Kavya Menon',
    phone: '+91 97440 58231',
    email: 'kavya.menon@example.com',
    type: 'INDIVIDUAL',
    address: '31 Marine Enclave, Kochi',
    city: 'Kochi',
    createdAt: iso(-210),
  },
  {
    id: 6,
    code: 'CUS-006',
    name: 'Arjun Kapoor',
    phone: '+91 98100 31245',
    email: 'arjun.kapoor@example.com',
    type: 'INDIVIDUAL',
    address: '7 Greater Kailash, New Delhi',
    city: 'New Delhi',
    createdAt: iso(-180),
  },
  {
    id: 7,
    code: 'CUS-007',
    name: 'Nisha Verma',
    company: 'Lumen Home Studio',
    phone: '+91 98400 77412',
    email: 'nisha@lumenhome.in',
    type: 'BUSINESS',
    address: '18 Nungambakkam High Road, Chennai',
    city: 'Chennai',
    createdAt: iso(-132),
  },
  {
    id: 8,
    code: 'CUS-008',
    name: 'Sanjay Gowda',
    company: 'GreenLeaf Organics',
    phone: '+91 98860 55108',
    email: 'sanjay@greenleaforganics.in',
    type: 'BUSINESS',
    address: '6 Sayyaji Rao Road, Mysuru',
    city: 'Mysuru',
    createdAt: iso(-96),
  },
];

export const MOCK_HUBS: Hub[] = [
  {
    id: 1,
    code: 'HUB-BLR',
    name: 'Bengaluru Central Hub',
    city: 'Bengaluru',
    address: '42 Peenya Industrial Area, Bengaluru 560058',
    contactNumber: '+91 80 4712 8800',
    manager: 'Rakesh Menon',
    capacity: 18000,
    createdAt: iso(-720),
  },
  {
    id: 2,
    code: 'HUB-MUM',
    name: 'Mumbai Gateway Hub',
    city: 'Mumbai',
    address: '18 Andheri East Logistics Park, Mumbai 400069',
    contactNumber: '+91 22 6812 4400',
    manager: 'Priya Deshmukh',
    capacity: 24000,
    createdAt: iso(-690),
  },
  {
    id: 3,
    code: 'HUB-HYD',
    name: 'Hyderabad Distribution Center',
    city: 'Hyderabad',
    address: '7 Medchal Road, Hyderabad 500055',
    contactNumber: '+91 40 2988 1120',
    manager: 'Imtiaz Ahmed',
    capacity: 16000,
    createdAt: iso(-610),
  },
  {
    id: 4,
    code: 'HUB-DEL',
    name: 'Delhi North Hub',
    city: 'New Delhi',
    address: '91 GT Karnal Road, New Delhi 110033',
    contactNumber: '+91 11 4012 7700',
    manager: 'Harpreet Singh',
    capacity: 22000,
    createdAt: iso(-580),
  },
  {
    id: 5,
    code: 'HUB-CHN',
    name: 'Chennai South Hub',
    city: 'Chennai',
    address: '23 Guindy Industrial Estate, Chennai 600032',
    contactNumber: '+91 44 4210 6600',
    manager: 'Lakshmi Narayan',
    capacity: 14000,
    createdAt: iso(-470),
  },
  {
    id: 6,
    code: 'HUB-PUN',
    name: 'Pune Fulfilment Hub',
    city: 'Pune',
    address: '5 Chakan MIDC, Pune 410501',
    contactNumber: '+91 20 6711 0800',
    manager: 'Amit Kulkarni',
    capacity: 12000,
    createdAt: iso(-390),
  },
];

export const MOCK_DRIVERS: Driver[] = [
  {
    id: 1,
    code: 'DRV-001',
    name: 'Rohan Mehta',
    phone: '+91 98201 44510',
    licenseNumber: 'MH-01-2021-004781',
    availability: 'AVAILABLE',
    hubId: 2,
    createdAt: iso(-510),
  },
  {
    id: 2,
    code: 'DRV-002',
    name: 'Imran Khan',
    phone: '+91 98451 22078',
    licenseNumber: 'KA-05-2019-008914',
    availability: 'ON_DUTY',
    hubId: 1,
    createdAt: iso(-480),
  },
  {
    id: 3,
    code: 'DRV-003',
    name: 'Vikram Singh',
    phone: '+91 98102 68114',
    licenseNumber: 'DL-01-2020-006220',
    availability: 'AVAILABLE',
    hubId: 4,
    createdAt: iso(-440),
  },
  {
    id: 4,
    code: 'DRV-004',
    name: 'Suresh Patil',
    phone: '+91 98221 77340',
    licenseNumber: 'MH-12-2018-003112',
    availability: 'ON_DUTY',
    hubId: 6,
    createdAt: iso(-410),
  },
  {
    id: 5,
    code: 'DRV-005',
    name: 'Naveen Kumar',
    phone: '+91 99401 85672',
    licenseNumber: 'TN-09-2019-005540',
    availability: 'AVAILABLE',
    hubId: 5,
    createdAt: iso(-360),
  },
  {
    id: 6,
    code: 'DRV-006',
    name: 'Arjun Nair',
    phone: '+91 97441 20863',
    licenseNumber: 'KL-07-2021-002711',
    availability: 'OFF_DUTY',
    hubId: 3,
    createdAt: iso(-330),
  },
  {
    id: 7,
    code: 'DRV-007',
    name: 'Deepak Rao',
    phone: '+91 98452 31907',
    licenseNumber: 'KA-01-2022-010225',
    availability: 'AVAILABLE',
    hubId: 1,
    createdAt: iso(-280),
  },
  {
    id: 8,
    code: 'DRV-008',
    name: 'Farhan Ali',
    phone: '+91 98111 55620',
    licenseNumber: 'DL-03-2020-007430',
    availability: 'ON_DUTY',
    hubId: 4,
    createdAt: iso(-250),
  },
];

interface Seed {
  customerId: number;
  hubId: number;
  driverId: number | null;
  destinationCity: string;
  destinationAddress: string;
  createdOffset: number;
  etaOffset: number;
  status: ShipmentStatus;
  weight: number;
  service: ShipmentService;
  pieces: number;
  notes?: string;
}

const SHIPMENT_SEEDS: Seed[] = [
  { customerId: 1, hubId: 1, driverId: 2, destinationCity: 'Mumbai', destinationAddress: 'Level 4, Meridian House, Lower Parel, Mumbai 400013', createdOffset: -3, etaOffset: 2, status: 'IN_TRANSIT', weight: 12.4, service: 'EXPRESS', pieces: 3, notes: 'Handle as fragile. Priority retail replenishment.' },
  { customerId: 3, hubId: 3, driverId: 4, destinationCity: 'Chennai', destinationAddress: '22 Hitech City Road, Guindy, Chennai 600032', createdOffset: -5, etaOffset: 0, status: 'OUT_FOR_DELIVERY', weight: 8.2, service: 'STANDARD', pieces: 2, notes: 'Medical equipment. Signature required.' },
  { customerId: 2, hubId: 2, driverId: 1, destinationCity: 'Pune', destinationAddress: '9 FC Road, Shivajinagar, Pune 411004', createdOffset: -8, etaOffset: -2, status: 'DELIVERED', weight: 18.9, service: 'STANDARD', pieces: 4 },
  { customerId: 4, hubId: 6, driverId: 3, destinationCity: 'New Delhi', destinationAddress: '91 GT Karnal Road, New Delhi 110033', createdOffset: -2, etaOffset: 3, status: 'IN_TRANSIT', weight: 24.1, service: 'FREIGHT', pieces: 6, notes: 'Call the recipient 30 minutes before arrival.' },
  { customerId: 5, hubId: 5, driverId: null, destinationCity: 'Kochi', destinationAddress: '31 Marine Enclave, Willingdon Island, Kochi 682003', createdOffset: 0, etaOffset: 5, status: 'REGISTERED', weight: 2.3, service: 'EXPRESS', pieces: 1 },
  { customerId: 6, hubId: 4, driverId: 8, destinationCity: 'Jaipur', destinationAddress: '14 Civil Lines, Jaipur 302006', createdOffset: -7, etaOffset: -1, status: 'IN_TRANSIT', weight: 6.7, service: 'STANDARD', pieces: 2, notes: 'Customer requested a revised delivery window.' },
  { customerId: 7, hubId: 5, driverId: 5, destinationCity: 'Bengaluru', destinationAddress: '42 Peenya Industrial Area, Bengaluru 560058', createdOffset: -10, etaOffset: -4, status: 'DELIVERED', weight: 9.4, service: 'STANDARD', pieces: 2 },
  { customerId: 8, hubId: 6, driverId: 7, destinationCity: 'Hyderabad', destinationAddress: '7 Medchal Road, Hyderabad 500055', createdOffset: -4, etaOffset: 0, status: 'OUT_FOR_DELIVERY', weight: 11.8, service: 'EXPRESS', pieces: 3 },
  { customerId: 1, hubId: 1, driverId: 2, destinationCity: 'Kolkata', destinationAddress: '36 Park Street, Kolkata 700016', createdOffset: -2, etaOffset: 2, status: 'IN_TRANSIT', weight: 15.2, service: 'STANDARD', pieces: 5 },
  { customerId: 2, hubId: 2, driverId: 1, destinationCity: 'Ahmedabad', destinationAddress: '27 SG Highway, Ahmedabad 380054', createdOffset: -9, etaOffset: -3, status: 'DELIVERED', weight: 21.5, service: 'FREIGHT', pieces: 4 },
  { customerId: 3, hubId: 3, driverId: 6, destinationCity: 'Bengaluru', destinationAddress: '18 Lavelle Road, Bengaluru 560001', createdOffset: -1, etaOffset: 4, status: 'REGISTERED', weight: 7.1, service: 'EXPRESS', pieces: 2 },
  { customerId: 4, hubId: 6, driverId: 3, destinationCity: 'Mumbai', destinationAddress: '64 Linking Road, Bandra West, Mumbai 400050', createdOffset: -6, etaOffset: -2, status: 'IN_TRANSIT', weight: 13.6, service: 'STANDARD', pieces: 3, notes: 'Delayed by carrier capacity constraints.' },
  { customerId: 5, hubId: 5, driverId: 5, destinationCity: 'Coimbatore', destinationAddress: '11 RS Puram, Coimbatore 641002', createdOffset: -12, etaOffset: -5, status: 'DELIVERED', weight: 3.9, service: 'EXPRESS', pieces: 1 },
  { customerId: 6, hubId: 4, driverId: 8, destinationCity: 'Lucknow', destinationAddress: '58 Hazratganj, Lucknow 226001', createdOffset: -3, etaOffset: 1, status: 'IN_TRANSIT', weight: 10.2, service: 'STANDARD', pieces: 2 },
  { customerId: 7, hubId: 5, driverId: 7, destinationCity: 'Pune', destinationAddress: '44 Koregaon Park, Pune 411001', createdOffset: -4, etaOffset: 1, status: 'REGISTERED', weight: 4.6, service: 'STANDARD', pieces: 1, notes: 'Registration completed and awaiting pickup.' },
  { customerId: 8, hubId: 6, driverId: null, destinationCity: 'Chennai', destinationAddress: '23 Guindy Industrial Estate, Chennai 600032', createdOffset: 0, etaOffset: 6, status: 'REGISTERED', weight: 17.3, service: 'FREIGHT', pieces: 8 },
  { customerId: 1, hubId: 1, driverId: 2, destinationCity: 'Surat', destinationAddress: '19 Ring Road, Surat 395002', createdOffset: -14, etaOffset: -7, status: 'DELIVERED', weight: 19.8, service: 'FREIGHT', pieces: 5 },
  { customerId: 2, hubId: 2, driverId: 4, destinationCity: 'Nagpur', destinationAddress: '8 Dharampeth, Nagpur 440010', createdOffset: -3, etaOffset: 0, status: 'OUT_FOR_DELIVERY', weight: 5.4, service: 'EXPRESS', pieces: 2 },
  { customerId: 3, hubId: 3, driverId: 6, destinationCity: 'Visakhapatnam', destinationAddress: '29 Beach Road, Visakhapatnam 530002', createdOffset: -1, etaOffset: 3, status: 'IN_TRANSIT', weight: 9.9, service: 'STANDARD', pieces: 3 },
  { customerId: 4, hubId: 6, driverId: 3, destinationCity: 'New Delhi', destinationAddress: '63 Connaught Place, New Delhi 110001', createdOffset: -1, etaOffset: 2, status: 'PICKED_UP', weight: 6.2, service: 'EXPRESS', pieces: 2 },
  { customerId: 5, hubId: 5, driverId: 5, destinationCity: 'Mysuru', destinationAddress: '6 Sayyaji Rao Road, Mysuru 570001', createdOffset: -6, etaOffset: -1, status: 'DELIVERED', weight: 2.8, service: 'STANDARD', pieces: 1 },
  { customerId: 6, hubId: 4, driverId: 7, destinationCity: 'Noida', destinationAddress: '12 Sector 18, Noida 201301', createdOffset: -4, etaOffset: -1, status: 'IN_TRANSIT', weight: 8.8, service: 'EXPRESS', pieces: 2, notes: 'Address verification completed.' },
  { customerId: 7, hubId: 5, driverId: null, destinationCity: 'Goa', destinationAddress: '5 Miramar Beach Road, Panaji 403001', createdOffset: -1, etaOffset: 4, status: 'PICKED_UP', weight: 7.7, service: 'STANDARD', pieces: 3 },
  { customerId: 8, hubId: 6, driverId: 8, destinationCity: 'Bhopal', destinationAddress: '31 MP Nagar Zone II, Bhopal 462011', createdOffset: -5, etaOffset: -2, status: 'DELIVERED', weight: 14.1, service: 'FREIGHT', pieces: 4 },
];

export const MOCK_SHIPMENTS: Shipment[] = SHIPMENT_SEEDS.map((seed, index) => ({
  id: index + 1,
  trackingNumber: `LTK-${10482 + index}`,
  customerId: seed.customerId,
  originHubId: seed.hubId,
  driverId: seed.driverId,
  destinationAddress: seed.destinationAddress,
  destinationCity: seed.destinationCity,
  createdDate: iso(seed.createdOffset),
  expectedDeliveryDate: iso(seed.etaOffset),
  status: seed.status,
  weight: seed.weight,
  service: seed.service,
  pieces: seed.pieces,
  notes: seed.notes,
  updatedAt: timestamp(seed.createdOffset, 15, 30),
}));

const STATUS_SEQUENCE: Record<ShipmentStatus, ShipmentStatus[]> = {
  REGISTERED: ['REGISTERED'],
  PICKED_UP: ['REGISTERED', 'PICKED_UP'],
  IN_TRANSIT: ['REGISTERED', 'PICKED_UP', 'IN_TRANSIT'],
  OUT_FOR_DELIVERY: ['REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'],
  DELIVERED: ['REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'],
};

const REMARKS: Partial<Record<ShipmentStatus, string>> = {
  REGISTERED: 'Shipment registered and queued for pickup.',
  PICKED_UP: 'Parcel collected from the sender and scanned into the origin hub.',
  IN_TRANSIT: 'Departed the origin hub and is moving through the network.',
  OUT_FOR_DELIVERY: 'Assigned to the last-mile delivery team.',
  DELIVERED: 'Delivered to the recipient. Proof of delivery captured.',
};

function buildEvents(): TrackingEvent[] {
  const events: TrackingEvent[] = [];
  let eventId = 1;
  const maxNow = Date.now();

  for (const shipment of MOCK_SHIPMENTS) {
    const sequence = STATUS_SEQUENCE[shipment.status];
    const customer = MOCK_CUSTOMERS.find((c) => c.id === shipment.customerId);
    const origin = MOCK_HUBS.find((h) => h.id === shipment.originHubId) ?? MOCK_HUBS[0];
    const destinationHub = MOCK_HUBS.find((h) => h.city === shipment.destinationCity) ?? origin;
    const driver = MOCK_DRIVERS.find((d) => d.id === shipment.driverId);
    let eventDate = parseLocalDate(shipment.createdDate);
    eventDate.setHours(9, 20, 0, 0);

    sequence.forEach((status, index) => {
      if (index > 0) eventDate = new Date(eventDate.getTime() + 8 * 60 * 60 * 1000);
      const clamped = Math.min(eventDate.getTime(), maxNow - (sequence.length - 1 - index) * 35 * 60 * 1000);
      const hub = status === 'REGISTERED' || status === 'PICKED_UP' ? origin : destinationHub;
      let remarks = REMARKS[status] ?? '';
      if (status === 'DELIVERED' && customer) {
        remarks = `Delivered to ${customer.name}. Proof of delivery captured.`;
      }
      if (status === 'OUT_FOR_DELIVERY' && driver) {
        remarks = `Out for delivery with ${driver.name}. Recipient has been notified.`;
      }

      events.push({
        id: eventId++,
        shipmentId: shipment.id,
        status,
        hubId: hub?.id ?? null,
        dateTime: new Date(clamped).toISOString(),
        remarks,
        updatedBy: status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED' ? driver?.name ?? 'Ops Center' : `${origin.code}.ops`,
        edited: false,
      });
      eventDate = new Date(clamped);
    });
  }

  return events;
}

export const MOCK_EVENTS: TrackingEvent[] = buildEvents();
