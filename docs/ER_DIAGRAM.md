# ER Diagram — LogiTrack

This diagram reflects the **five required entities** and the actual MySQL schema in `database/schema.sql` / the JPA models.

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : "places (mandatory)"
    HUB      ||--o{ SHIPMENT : "origin hub (mandatory)"
    DRIVER   |o--o{ SHIPMENT : "assigned to (optional)"
    SHIPMENT ||--o{ TRACKING_EVENT : "has (mandatory)"
    HUB      |o--o{ TRACKING_EVENT : "occurs at (optional)"
    HUB      |o--o{ DRIVER : "base hub (optional)"

    CUSTOMER {
        BIGINT customer_id PK "PK"
        VARCHAR(20) customer_code UK "UK, NOT NULL"
        VARCHAR(100) name "NOT NULL"
        VARCHAR(15) phone "NOT NULL"
        VARCHAR(150) email "NOT NULL"
        VARCHAR(20) customer_type "NOT NULL, CHECK"
        VARCHAR(100) company "NULL; addition beyond suggested fields"
        VARCHAR(255) address "NULL; addition beyond suggested fields"
        VARCHAR(60) city "NULL; addition beyond suggested fields"
        DATETIME created_at "NULL; addition beyond suggested fields"
    }

    HUB {
        BIGINT hub_id PK "PK"
        VARCHAR(20) hub_code UK "UK, NOT NULL"
        VARCHAR(100) hub_name "NOT NULL"
        VARCHAR(60) city "NOT NULL"
        VARCHAR(255) address "NOT NULL"
        VARCHAR(15) contact_number "NOT NULL"
        VARCHAR(100) manager "NULL; addition beyond suggested fields"
        INT capacity "NULL, CHECK ≥ 1; addition beyond suggested fields"
        DATETIME created_at "NULL; addition beyond suggested fields"
    }

    DRIVER {
        BIGINT driver_id PK "PK"
        VARCHAR(20) driver_code UK "UK, NOT NULL"
        VARCHAR(100) full_name "NOT NULL"
        VARCHAR(15) phone "NOT NULL"
        VARCHAR(30) licence_number UK "UK, NOT NULL"
        VARCHAR(20) availability_status "NOT NULL, CHECK"
        BIGINT hub_id FK "FK → HUB, NULL; addition beyond suggested fields"
        DATETIME created_at "NULL; addition beyond suggested fields"
    }

    SHIPMENT {
        BIGINT shipment_id PK "PK"
        VARCHAR(30) tracking_number UK "UK, NOT NULL"
        BIGINT customer_id FK "FK → CUSTOMER, NOT NULL"
        BIGINT driver_id FK "FK → DRIVER, NULL"
        BIGINT origin_hub_id FK "FK → HUB, NOT NULL"
        VARCHAR(255) destination_address "NOT NULL"
        VARCHAR(60) destination_city "NOT NULL"
        DATE created_date "NOT NULL"
        DATE expected_delivery_date "NOT NULL, ≥ created"
        VARCHAR(20) shipment_status "NOT NULL, CHECK"
        DECIMAL(10_2) weight "NOT NULL"
        VARCHAR(20) service "NULL; addition beyond suggested fields"
        INT pieces "NULL; addition beyond suggested fields"
        VARCHAR(500) notes "NULL; addition beyond suggested fields"
        DATETIME updated_at "NULL; addition beyond suggested fields"
    }

    TRACKING_EVENT {
        BIGINT event_id PK "PK"
        BIGINT shipment_id FK "FK → SHIPMENT, NOT NULL"
        DATETIME(6) event_date_time "NOT NULL"
        VARCHAR(20) event_status "NOT NULL, CHECK"
        BIGINT hub_id FK "FK → HUB, NULL"
        VARCHAR(255) remarks "NULL"
        VARCHAR(60) updated_by "NOT NULL"
        BOOLEAN edited "NOT NULL, default FALSE; addition beyond suggested fields"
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
