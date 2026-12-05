# ER Diagram — LogiTrack

This diagram reflects the **five required entities** and the actual MySQL schema in `database/schema.sql` / the JPA models.

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : "places"
    DRIVER   ||--o{ SHIPMENT : "assigned to"
    HUB      ||--o{ SHIPMENT : "origin hub"
    SHIPMENT ||--o{ TRACKING_EVENT : "has"
    HUB      ||--o{ TRACKING_EVENT : "occurs at"
    HUB      ||--o{ DRIVER : "base hub (optional)"

    CUSTOMER {
        BIGINT customer_id PK
        VARCHAR(20) customer_code UK
        VARCHAR(80) name
        VARCHAR(20) phone
        VARCHAR(120) email
        VARCHAR(20) customer_type
        VARCHAR(120) company "nullable, approved addition"
        VARCHAR(220) address "nullable, approved addition"
        VARCHAR(80) city "nullable, approved addition"
        DATETIME created_at "nullable, approved addition"
    }

    DRIVER {
        BIGINT driver_id PK
        VARCHAR(20) driver_code UK
        VARCHAR(80) full_name
        VARCHAR(20) phone
        VARCHAR(30) licence_number UK
        VARCHAR(20) availability_status
        BIGINT hub_id FK "nullable -> HUB"
        DATETIME created_at "nullable, approved addition"
    }

    HUB {
        BIGINT hub_id PK
        VARCHAR(20) hub_code UK
        VARCHAR(100) hub_name
        VARCHAR(80) city
        VARCHAR(220) address
        VARCHAR(20) contact_number
        VARCHAR(80) manager "nullable, approved addition"
        INT capacity "nullable, approved addition"
        DATETIME created_at "nullable, approved addition"
    }

    SHIPMENT {
        BIGINT shipment_id PK
        VARCHAR(30) tracking_number UK
        BIGINT customer_id FK "NOT NULL -> CUSTOMER"
        BIGINT driver_id FK "nullable -> DRIVER"
        BIGINT origin_hub_id FK "NOT NULL -> HUB"
        VARCHAR(220) destination_address
        VARCHAR(80) destination_city
        DATE created_date
        DATE expected_delivery_date
        VARCHAR(20) shipment_status
        DECIMAL(10_2) weight
        VARCHAR(20) service "nullable, approved addition"
        INT pieces "nullable, approved addition"
        VARCHAR(500) notes "nullable, approved addition"
        DATETIME updated_at "nullable, approved addition"
    }

    TRACKING_EVENT {
        BIGINT event_id PK
        BIGINT shipment_id FK "NOT NULL -> SHIPMENT"
        DATETIME event_date_time
        VARCHAR(20) event_status
        BIGINT hub_id FK "nullable -> HUB"
        VARCHAR(300) remarks
        VARCHAR(80) updated_by
        BOOLEAN edited "default false, approved addition"
    }
```

## Relationship and constraint notes

- **Customer 1..* Shipment**: a shipment must belong to a customer (`customer_id` NOT NULL). A customer cannot be deleted while shipments reference it (service-level guard, 409).
- **Driver 0..1 .. * Shipment**: `driver_id` is nullable (shipment can be registered before assignment). A driver cannot be deleted while assigned to shipments (409).
- **Hub 1..* Shipment (origin)**: `origin_hub_id` is NOT NULL. A hub cannot be deleted while referenced by shipments or tracking events (409).
- **Shipment 1..* TrackingEvent**: each event belongs to a shipment (`shipment_id` NOT NULL). A shipment cannot be deleted while tracking history exists (409). Status is event-driven (latest event sets shipment status).
- **Hub 0..1 .. * TrackingEvent**: `hub_id` is nullable because some events (e.g. departed/in-transit) may not be tied to a facility.
- **Hub 0..1 .. * Driver**: `driver.hub_id` is nullable (driver may be unassigned).

## Status rules (assignment compliance)

- Shipment/Tracking status values: `REGISTERED`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED` only.
- Driver availability values: `AVAILABLE`, `ON_DUTY`, `OFF_DUTY` only.
- No GPS, route optimisation, SMS, payment, authentication, or extra entities.
