# LogiTrack — MySQL Workbench Proof Guide

This guide explains how to prove the database layer of the LogiTrack assignment in MySQL Workbench: create the schema, load sample data, inspect the five tables, show relationships, and generate an ER diagram.

A captured command-line equivalent of every query below is stored in `evidence/mysql/query-results.txt` (MySQL 8.0.37), so the evidence is also available without Workbench.

---

## 1. Prerequisites

- MySQL Server 8.0 or newer running on `localhost:3306` (any port works).
- MySQL Workbench 8.0 or newer (optional; the CLI output is already captured).
- The scripts in this folder:
  - `database/schema.sql` — database, tables, checks, foreign keys, indexes
  - `database/seed.sql` — idempotent sample data
  - `database/queries.sql` — verification queries

---

## 2. Create the connection

1. Open MySQL Workbench.
2. Click **+** next to **MySQL Connections**.
3. Connection name: `LogiTrack Local`.
4. Hostname: `127.0.0.1`, Port: `3306`.
5. Username: `root`.
6. Click **Store in Vault** and enter the MySQL password.
7. Click **Test Connection**, then **OK**.

---

## 3. Create the schema

1. Open the `LogiTrack Local` connection.
2. **File → Open SQL Script…** and choose `database/schema.sql`.
3. Click the lightning-bolt **Execute** button (or press `Ctrl+Shift+Enter`).
4. Refresh the **SCHEMAS** panel on the left. `logistics_db` should appear with five tables:
   - `customer`
   - `driver`
   - `hub`
   - `shipment`
   - `tracking_event`

Optional but recommended for consistent evidence:

5. Open and execute `database/seed.sql`. It inserts the baseline rows and is safe to run more than once.

---

## 4. Show the tables

Run in a new query tab:

```sql
USE logistics_db;
SHOW TABLES;
```

Expected result:

| Tables_in_logistics_db |
|---|
| customer |
| driver |
| hub |
| shipment |
| tracking_event |

---

## 5. Show sample data

### Row counts

```sql
SELECT 'customer' AS table_name, COUNT(*) AS rows_count FROM customer
UNION ALL SELECT 'driver', COUNT(*) FROM driver
UNION ALL SELECT 'hub', COUNT(*) FROM hub
UNION ALL SELECT 'shipment', COUNT(*) FROM shipment
UNION ALL SELECT 'tracking_event', COUNT(*) FROM tracking_event;
```

Expected baseline: `customer 2`, `driver 2`, `hub 2`, `shipment 2`, `tracking_event 4`.

### Joined shipment view

```sql
SELECT s.tracking_number,
       c.name AS customer,
       CONCAT(d.full_name, ' (', d.driver_code, ')') AS driver,
       h.hub_name AS origin_hub,
       s.destination_city,
       s.shipment_status,
       s.created_date,
       s.expected_delivery_date,
       s.weight,
       s.service,
       s.pieces
FROM shipment s
JOIN customer c ON c.customer_id = s.customer_id
JOIN hub h ON h.hub_id = s.origin_hub_id
LEFT JOIN driver d ON d.driver_id = s.driver_id
ORDER BY s.shipment_id;
```

Expected rows: `TRK1001` (Asha Traders, Manoj Singh, Bengaluru Central Hub, IN_TRANSIT) and `TRK1002` (Ravi Kumar, no driver, Bengaluru Central Hub, REGISTERED).

### Tracking timeline for TRK1001

```sql
SELECT e.event_id, s.tracking_number, e.event_date_time, e.event_status,
       h.hub_name, e.remarks, e.updated_by, e.edited
FROM tracking_event e
JOIN shipment s ON s.shipment_id = e.shipment_id
LEFT JOIN hub h ON h.hub_id = e.hub_id
WHERE s.tracking_number = 'TRK1001'
ORDER BY e.event_date_time;
```

Expected: `REGISTERED`, `PICKED_UP`, `IN_TRANSIT` in chronological order.

### Dashboard counts

```sql
SELECT shipment_status, COUNT(*) AS total
FROM shipment
GROUP BY shipment_status;

SELECT COUNT(*) AS overdue
FROM shipment
WHERE shipment_status <> 'DELIVERED'
  AND expected_delivery_date < CURDATE();
```

---

## 6. Show relationships

### Foreign keys

```sql
SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME,
       REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'logistics_db'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
```

Expected relationships:

| Child table | Column | Constraint | Parent |
|---|---|---|---|
| driver | hub_id | fk_driver_hub | hub.hub_id |
| shipment | customer_id | fk_shipment_customer | customer.customer_id |
| shipment | driver_id | fk_shipment_driver | driver.driver_id |
| shipment | origin_hub_id | fk_shipment_hub | hub.hub_id |
| tracking_event | shipment_id | fk_event_shipment | shipment.shipment_id |
| tracking_event | hub_id | fk_event_hub | hub.hub_id |

### Indexes and uniqueness

```sql
SHOW INDEX FROM customer;
SHOW INDEX FROM driver;
SHOW INDEX FROM hub;
SHOW INDEX FROM shipment;
SHOW INDEX FROM tracking_event;
```

Key unique constraints: `customer.customer_code`, `hub.hub_code`, `driver.driver_code`, `driver.licence_number`, `shipment.tracking_number`, and `tracking_event (shipment_id, event_date_time, event_status)`.

### Check constraints

```sql
SELECT TABLE_NAME, CONSTRAINT_NAME, CHECK_CLAUSE
FROM information_schema.CHECK_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'logistics_db'
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
```

This proves the five-status shipment enum, three-value driver availability, positive weight, valid service level, positive pieces, and date order.

---

## 7. ER diagram

### Mermaid source

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : places
    HUB ||--o{ SHIPMENT : originates
    DRIVER ||--o{ SHIPMENT : delivers
    HUB ||--o{ DRIVER : bases
    SHIPMENT ||--o{ TRACKING_EVENT : has
    HUB ||--o{ TRACKING_EVENT : occurs_at

    CUSTOMER {
        BIGINT customer_id PK
        VARCHAR customer_code UK
        VARCHAR name
        VARCHAR phone
        VARCHAR email
        VARCHAR customer_type
        VARCHAR company
        VARCHAR address
        VARCHAR city
        DATETIME created_at
    }

    HUB {
        BIGINT hub_id PK
        VARCHAR hub_code UK
        VARCHAR hub_name
        VARCHAR city
        VARCHAR address
        VARCHAR contact_number
        VARCHAR manager
        INT capacity
        DATETIME created_at
    }

    DRIVER {
        BIGINT driver_id PK
        VARCHAR driver_code UK
        VARCHAR full_name
        VARCHAR phone
        VARCHAR licence_number UK
        VARCHAR availability_status
        BIGINT hub_id FK
        DATETIME created_at
    }

    SHIPMENT {
        BIGINT shipment_id PK
        VARCHAR tracking_number UK
        BIGINT customer_id FK
        BIGINT driver_id FK
        BIGINT origin_hub_id FK
        VARCHAR destination_address
        VARCHAR destination_city
        DATE created_date
        DATE expected_delivery_date
        VARCHAR shipment_status
        DECIMAL weight
        VARCHAR service
        INT pieces
        VARCHAR notes
        DATETIME updated_at
    }

    TRACKING_EVENT {
        BIGINT event_id PK
        BIGINT shipment_id FK
        DATETIME event_date_time
        VARCHAR event_status
        BIGINT hub_id FK
        VARCHAR remarks
        VARCHAR updated_by
        BOOLEAN edited
    }
```

### Generate the diagram in Workbench

1. In MySQL Workbench, open **Database → Reverse Engineer…**.
2. Select the `LogiTrack Local` connection and click **Next**.
3. Choose **logistics_db** and complete the wizard.
4. Workbench creates an EER model with the five tables.
5. Open **File → Export → Export as PNG** (or use the diagram toolbar screenshot) and save it as `evidence/mysql/er-diagram.png`.

If Reverse Engineer is unavailable, use **File → New Model**, then **Database → Synchronize Model…** against `logistics_db` to import the tables and draw the relationship lines.

---

## 8. Workbench screenshot checklist

If you are capturing Workbench screenshots for submission, take these five:

| # | Screenshot | How to produce it |
|---|---|---|
| 1 | Schemas panel | Refresh **SCHEMAS**; show `logistics_db` with all five tables |
| 2 | Table data | Right-click `shipment` → **Select Rows – Limit 1000**; show both seeded shipments |
| 3 | Relationships | Run the foreign-key query from section 6 |
| 4 | Check constraints | Run the `CHECK_CONSTRAINTS` query from section 6 |
| 5 | ER diagram | Reverse Engineer `logistics_db` and capture the diagram |

The command-line equivalents of these queries are in `evidence/mysql/query-results.txt`, captured against a real MySQL 8.0.37 instance.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `Unknown database 'logistics_db'` | Execute `database/schema.sql` first |
| `Access denied` | Re-enter the password in the connection settings |
| Tables already exist | `schema.sql` uses `CREATE TABLE IF NOT EXISTS`; drop and recreate the database for a clean run |
| Duplicate sample rows | `seed.sql` uses unique business keys and `ON DUPLICATE KEY UPDATE`; it is safe to rerun |
| ER diagram has no lines | Confirm the foreign-key query returns six rows before reverse engineering |
| Date check fails | Ensure `expected_delivery_date >= created_date`; the database enforces it |
