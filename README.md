# LogiTrack — Logistics Shipment and Delivery Tracking System

LogiTrack is a full-stack web application for managing customers, drivers, hubs, shipments and shipment tracking events. It uses an Angular 21 frontend, a Spring Boot 3 REST API and a MySQL 8 database.

## Objective

To replace spreadsheet-based shipment tracking with a single application where logistics staff can register shipments, assign drivers and hubs, record shipment milestones and quickly identify delayed deliveries.

## Scope

- Exactly five entities: **Customer, Driver, Hub, Shipment, TrackingEvent**.
- Manual operational tracking with a full event history and status reporting.
- Delivery addresses are stored on the shipment itself (no separate address entity).
- Out of scope: GPS tracking, route optimisation, customer SMS and authentication/security.

## Features

- **Dashboard:** total, in-transit, delivered and overdue counts, status chart, activity trend, overdue and recent shipments.
- **Master data:** add, edit, view, search and delete customers, drivers and hubs.
- **Shipments:** register, edit, search by tracking number, filter by status and date range, assign customer, hub and driver.
- **Tracking:** timeline of each shipment by tracking number; record, correct (with remarks) and delete tracking events.
- **Automatic status:** shipment status follows its latest tracking event (Registered → Picked Up → In Transit → Out for Delivery → Delivered); backward changes are rejected.
- **Validation:** form validation in Angular and Bean Validation in Spring Boot; unique tracking numbers; expected delivery date cannot be before the created date.
- **Delete guards:** records that are in use cannot be deleted (HTTP 409 with a clear message).
- **Reports:** status report with CSV export and print.

## Technology

| Layer | Technology |
|---|---|
| Frontend | Angular 21, TypeScript, Reactive Forms, Chart.js |
| Backend | Spring Boot 3.3.5, Java 17, Spring Data JPA |
| Database | MySQL 8 |

## How to Run

### Prerequisites

Java JDK 17+, Node.js 20.19+ with npm, and MySQL 8. Maven is not needed (the Maven Wrapper is included).

### 1. Database

Run the schema (and optionally the sample data) in MySQL Workbench, or from the command line:

```
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

This creates the `logistics_db` database with the five tables. The backend also inserts sample data automatically when the database is empty.

### 2. Backend (port 8080)

Set your MySQL password through an environment variable (it is not stored in the code).

Windows PowerShell:

```
cd backend
$env:DB_USER="root"
$env:DB_PASSWORD="your-mysql-password"
.\mvnw.cmd spring-boot:run
```

Windows Command Prompt:

```
cd backend
set DB_USER=root
set DB_PASSWORD=your-mysql-password
mvnw.cmd spring-boot:run
```

Linux / macOS:

```
cd backend
export DB_USER=root
export DB_PASSWORD=your-mysql-password
./mvnw spring-boot:run
```

Check that it works: open http://localhost:8080/api/customers (it returns a JSON list).

### 3. Frontend (port 4200)

In a new terminal:

```
cd frontend
npm install
npm start
```

Open http://localhost:4200 in the browser.

Start order: MySQL, then backend, then frontend. Try tracking number `TRK1001` in the Tracking page to see a sample timeline.
