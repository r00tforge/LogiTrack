-- Verification queries for MySQL Workbench screenshots / evidence.
USE logistics_db;

-- 1. Tables in the schema
SHOW TABLES;

-- 2. Row counts
SELECT 'customer' AS table_name, COUNT(*) AS rows_count FROM customer
UNION ALL SELECT 'driver', COUNT(*) FROM driver
UNION ALL SELECT 'hub', COUNT(*) FROM hub
UNION ALL SELECT 'shipment', COUNT(*) FROM shipment
UNION ALL SELECT 'tracking_event', COUNT(*) FROM tracking_event;

-- 3. Relationships / foreign keys
SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME,
       REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'logistics_db'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

-- 4. Sample joined shipment view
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

-- 5. Timeline for the sample shipment
SELECT e.event_id, s.tracking_number, e.event_date_time, e.event_status,
       h.hub_name, e.remarks, e.updated_by, e.edited
FROM tracking_event e
JOIN shipment s ON s.shipment_id = e.shipment_id
LEFT JOIN hub h ON h.hub_id = e.hub_id
WHERE s.tracking_number = 'TRK1001'
ORDER BY e.event_date_time;

-- 6. Dashboard counts (same logic as ShipmentService.dashboard)
SELECT shipment_status, COUNT(*) AS total
FROM shipment
GROUP BY shipment_status;

SELECT COUNT(*) AS overdue
FROM shipment
WHERE shipment_status <> 'DELIVERED'
  AND expected_delivery_date < CURDATE();
