-- LogiTrack MySQL schema (five entities).
-- MySQL 8.0+. Run this once in MySQL Workbench or the mysql CLI.
-- The Spring Boot app can also create/update these tables automatically
-- (spring.jpa.hibernate.ddl-auto=update), but this script is the source of
-- truth for schema and ER-diagram evidence.

CREATE DATABASE IF NOT EXISTS logistics_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE logistics_db;

CREATE TABLE IF NOT EXISTS customer (
  customer_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  customer_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(150) NOT NULL,
  customer_type VARCHAR(20) NOT NULL,
  company VARCHAR(100) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(60) NULL,
  created_at DATETIME NULL,
  CONSTRAINT chk_customer_type CHECK (customer_type IN ('INDIVIDUAL', 'BUSINESS'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS hub (
  hub_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  hub_code VARCHAR(20) NOT NULL UNIQUE,
  hub_name VARCHAR(100) NOT NULL,
  city VARCHAR(60) NOT NULL,
  address VARCHAR(255) NOT NULL,
  contact_number VARCHAR(15) NOT NULL,
  manager VARCHAR(100) NULL,
  capacity INT NULL,
  created_at DATETIME NULL,
  CONSTRAINT chk_hub_capacity CHECK (capacity IS NULL OR capacity >= 1)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS driver (
  driver_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  driver_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  licence_number VARCHAR(30) NOT NULL UNIQUE,
  availability_status VARCHAR(20) NOT NULL,
  hub_id BIGINT NULL,
  created_at DATETIME NULL,
  CONSTRAINT chk_driver_availability CHECK (availability_status IN ('AVAILABLE', 'ON_DUTY', 'OFF_DUTY')),
  CONSTRAINT fk_driver_hub FOREIGN KEY (hub_id) REFERENCES hub(hub_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS shipment (
  shipment_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  tracking_number VARCHAR(30) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL,
  driver_id BIGINT NULL,
  origin_hub_id BIGINT NOT NULL,
  destination_address VARCHAR(255) NOT NULL,
  destination_city VARCHAR(60) NOT NULL,
  created_date DATE NOT NULL,
  expected_delivery_date DATE NOT NULL,
  shipment_status VARCHAR(20) NOT NULL,
  weight DECIMAL(10,2) NOT NULL,
  service VARCHAR(20) NULL DEFAULT 'STANDARD',
  pieces INT NULL DEFAULT 1,
  notes VARCHAR(500) NULL,
  updated_at DATETIME NULL,
  CONSTRAINT chk_shipment_status CHECK (
    shipment_status IN ('REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED')
  ),
  CONSTRAINT chk_shipment_weight CHECK (weight >= 0.01),
  CONSTRAINT chk_shipment_service CHECK (service IS NULL OR service IN ('EXPRESS', 'STANDARD', 'FREIGHT')),
  CONSTRAINT chk_shipment_pieces CHECK (pieces IS NULL OR pieces >= 1),
  CONSTRAINT chk_shipment_dates CHECK (expected_delivery_date >= created_date),
  CONSTRAINT fk_shipment_customer FOREIGN KEY (customer_id) REFERENCES customer(customer_id),
  CONSTRAINT fk_shipment_driver FOREIGN KEY (driver_id) REFERENCES driver(driver_id),
  CONSTRAINT fk_shipment_hub FOREIGN KEY (origin_hub_id) REFERENCES hub(hub_id),
  INDEX idx_shipment_status (shipment_status),
  INDEX idx_shipment_created (created_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tracking_event (
  event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  shipment_id BIGINT NOT NULL,
  event_date_time DATETIME(6) NOT NULL,
  event_status VARCHAR(20) NOT NULL,
  hub_id BIGINT NULL,
  remarks VARCHAR(255) NULL,
  updated_by VARCHAR(60) NOT NULL,
  edited BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT chk_event_status CHECK (
    event_status IN ('REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED')
  ),
  CONSTRAINT fk_event_shipment FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id),
  CONSTRAINT fk_event_hub FOREIGN KEY (hub_id) REFERENCES hub(hub_id),
  CONSTRAINT uq_event_milestone UNIQUE (shipment_id, event_date_time, event_status),
  INDEX idx_event_shipment_time (shipment_id, event_date_time)
) ENGINE=InnoDB;
