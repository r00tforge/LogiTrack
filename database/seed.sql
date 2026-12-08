-- Optional sample data for screenshots / manual testing.
-- The Spring Boot DataSeeder also inserts this baseline when the database is empty.
-- Safe to run more than once: unique business keys prevent duplicates.

USE logistics_db;

INSERT INTO hub (hub_code, hub_name, city, address, contact_number, manager, capacity, created_at) VALUES
  ('HUB001', 'Bengaluru Central Hub', 'Bengaluru', 'Peenya Industrial Area', '8012345678', 'Rakesh Menon', 18000, NOW()),
  ('HUB002', 'Chennai Hub', 'Chennai', 'Guindy Industrial Estate', '4412345678', 'Lakshmi Narayan', 14000, NOW())
ON DUPLICATE KEY UPDATE hub_name = VALUES(hub_name);

INSERT INTO customer (customer_code, name, phone, email, customer_type, company, address, city, created_at) VALUES
  ('CUS001', 'Asha Traders', '9876543210', 'asha@example.com', 'BUSINESS', 'Asha Traders Pvt Ltd', '12 MG Road', 'Bengaluru', NOW()),
  ('CUS002', 'Ravi Kumar', '9123456780', 'ravi@example.com', 'INDIVIDUAL', NULL, '45 Park Street', 'Chennai', NOW())
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO driver (driver_code, full_name, phone, licence_number, availability_status, hub_id, created_at)
SELECT 'DRV001', 'Manoj Singh', '9988776655', 'KA0120230001', 'AVAILABLE', hub_id, NOW()
FROM hub WHERE hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO driver (driver_code, full_name, phone, licence_number, availability_status, hub_id, created_at)
SELECT 'DRV002', 'Suresh Babu', '9871234560', 'KA0120230002', 'ON_DUTY', hub_id, NOW()
FROM hub WHERE hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO shipment (
  tracking_number, customer_id, driver_id, origin_hub_id, destination_address, destination_city,
  created_date, expected_delivery_date, shipment_status, weight, service, pieces, notes, updated_at
)
SELECT 'TRK1001', c.customer_id, d.driver_id, h.hub_id,
       '12 MG Road', 'Chennai', DATE_SUB(CURDATE(), INTERVAL 4 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),
       'IN_TRANSIT', 12.50, 'EXPRESS', 3, 'Handle as fragile. Priority retail replenishment.', NOW()
FROM customer c, driver d, hub h
WHERE c.customer_code = 'CUS001' AND d.driver_code = 'DRV001' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE shipment_status = VALUES(shipment_status), updated_at = NOW();

INSERT INTO shipment (
  tracking_number, customer_id, driver_id, origin_hub_id, destination_address, destination_city,
  created_date, expected_delivery_date, shipment_status, weight, service, pieces, notes, updated_at
)
SELECT 'TRK1002', c.customer_id, NULL, h.hub_id,
       '45 Park Street', 'Mumbai', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 7 DAY),
       'REGISTERED', 3.20, 'STANDARD', 1, 'Awaiting pickup.', NOW()
FROM customer c, hub h
WHERE c.customer_code = 'CUS002' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE shipment_status = VALUES(shipment_status), updated_at = NOW();

-- Overdue scenario: non-delivered shipment with a past expected delivery date (for dashboard/report evidence).
INSERT INTO shipment (
  tracking_number, customer_id, driver_id, origin_hub_id, destination_address, destination_city,
  created_date, expected_delivery_date, shipment_status, weight, service, pieces, notes, updated_at
)
SELECT 'TRK1003', c.customer_id, d.driver_id, h.hub_id,
       '8 Industrial Layout', 'Hyderabad', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 2 DAY),
       'OUT_FOR_DELIVERY', 8.00, 'STANDARD', 2, 'Overdue sample: delivery missed expected date.', NOW()
FROM customer c, driver d, hub h
WHERE c.customer_code = 'CUS001' AND d.driver_code = 'DRV002' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE shipment_status = VALUES(shipment_status), updated_at = NOW();

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 4 DAY), 'REGISTERED', h.hub_id, 'Shipment registered', 'dispatch1', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1001' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 3 DAY), 'PICKED_UP', h.hub_id, 'Picked up by driver', 'hub1', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1001' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 2 DAY), 'IN_TRANSIT', NULL, 'Departed Bengaluru hub', 'hub1', FALSE
FROM shipment s
WHERE s.tracking_number = 'TRK1001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, NOW(), 'REGISTERED', h.hub_id, 'Shipment registered', 'dispatch1', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1002' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 10 DAY), 'REGISTERED', h.hub_id, 'Shipment registered', 'dispatch1', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1003' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 9 DAY), 'PICKED_UP', h.hub_id, 'Picked up by driver', 'hub1', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1003' AND h.hub_code = 'HUB001'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 4 DAY), 'IN_TRANSIT', NULL, 'Departed origin hub', 'hub1', FALSE
FROM shipment s
WHERE s.tracking_number = 'TRK1003'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, DATE_SUB(NOW(), INTERVAL 3 DAY), 'OUT_FOR_DELIVERY', h.hub_id, 'Out for delivery but delayed', 'hub2', FALSE
FROM shipment s, hub h
WHERE s.tracking_number = 'TRK1003' AND h.hub_code = 'HUB002'
ON DUPLICATE KEY UPDATE remarks = VALUES(remarks);

-- Delivered scenario: shipment with the full milestone history REGISTERED -> DELIVERED.
INSERT INTO shipment (
  tracking_number, customer_id, driver_id, origin_hub_id, destination_address, destination_city,
  created_date, expected_delivery_date, shipment_status, weight, service, pieces, notes, updated_at
)
SELECT 'TRK1004', c.customer_id, d.driver_id, h.hub_id,
       '45 Park Street', 'Chennai', DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_SUB(CURDATE(), INTERVAL 1 DAY),
       'DELIVERED', 5.75, 'EXPRESS', 1, 'Delivered sample: full milestone history.', NOW()
FROM customer c, driver d, hub h
WHERE c.customer_code = 'CUS002' AND d.driver_code = 'DRV001' AND h.hub_code = 'HUB002'
ON DUPLICATE KEY UPDATE shipment_status = VALUES(shipment_status), updated_at = NOW();

INSERT INTO tracking_event (shipment_id, event_date_time, event_status, hub_id, remarks, updated_by, edited)
SELECT s.shipment_id, e.at, e.st, e.hub, e.rem, e.by_user, FALSE
FROM shipment s
JOIN (
  SELECT DATE_SUB(NOW(), INTERVAL 6 DAY) AS at, 'REGISTERED' AS st, (SELECT hub_id FROM hub WHERE hub_code='HUB002') AS hub, 'Shipment registered' AS rem, 'dispatch1' AS by_user
  UNION ALL SELECT DATE_SUB(NOW(), INTERVAL 5 DAY), 'PICKED_UP', (SELECT hub_id FROM hub WHERE hub_code='HUB002'), 'Picked up by driver', 'hub2'
  UNION ALL SELECT DATE_SUB(NOW(), INTERVAL 4 DAY), 'IN_TRANSIT', NULL, 'In transit to destination city', 'hub2'
  UNION ALL SELECT DATE_SUB(NOW(), INTERVAL 50 HOUR), 'OUT_FOR_DELIVERY', (SELECT hub_id FROM hub WHERE hub_code='HUB002'), 'Out for delivery', 'hub2'
  UNION ALL SELECT DATE_SUB(NOW(), INTERVAL 44 HOUR), 'DELIVERED', NULL, 'Delivered and signed by recipient', 'driver1'
) e
WHERE s.tracking_number = 'TRK1004'
  AND NOT EXISTS (SELECT 1 FROM tracking_event t WHERE t.shipment_id = s.shipment_id);
