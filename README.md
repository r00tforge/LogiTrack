# LogiTrack — Full-Stack Logistics Tracking System

LogiTrack is a complete logistics operations console. It manages **Customers**, **Drivers**, **Hubs**, **Shipments**, and **Tracking Events** through an Angular 21 single-page application backed by a Spring Boot 3 REST API and a MySQL 8 database.

The application runs against the real API by default (`useMockApi: false`), and every screen — dashboard, master data, shipment forms, tracking timeline, tracking events, and reports — reads and writes live data.

---

## 1. Student and submission details

> Replace every bracketed placeholder before submitting.

| Field | Value |
|---|---|
| Student name | **[YOUR NAME]** |
| Roll number | **[ROLL NO]** |
| Batch | **[BATCH]** |
| Course | **[COURSE NAME]** |
| Instructor | **[INSTRUCTOR NAME]** |
| Submission date | **[SUBMISSION DATE]** |
| Project title | LogiTrack — Logistics Tracking System |
| Repository / ZIP | **[REPOSITORY OR ZIP NAME]** |
| GitHub URL | **<PASTE_REPO_URL>** |

---

## 2. Project overview

| Layer | Technology |
|---|---|
| Frontend | Angular 21.2, TypeScript 5.9, Reactive Forms, RxJS, Chart.js, Lucide icons |
| Backend | Spring Boot 3.3.5, Java 17+ (tested 17 and 23), Spring Web, Spring Data JPA, Bean Validation |
| Database | MySQL 8.0 (InnoDB, foreign keys, check constraints, indexes) |
| Build tools | Angular CLI, npm 10, Maven Wrapper 3.9.9 |
| API style | REST / JSON over HTTP |
| Default ports | Frontend `4200`, backend `8080`, MySQL `3306` |

### Architecture

```
Angular SPA (localhost:4200)
        │  HTTP / JSON  (CORS enabled for :4200)
        ▼
Spring Boot REST API (localhost:8080/api)
        │  JPA / Hibernate
        ▼
MySQL 8 database — logistics_db
      customer --< shipment >-- driver (optional)
                  |  |\n                  |  +---- hub (origin)
                  +----< tracking_event >---- hub (optional)
```

### Folder structure

```
.
├── frontend/                          Angular 21 application
│   ├── src/app/core/                  models, services, API mappers, mock fallback
│   ├── src/app/pages/                 dashboard, shipments, tracking, master data, reports
│   ├── src/app/shared/                reusable UI components
│   └── src/environments/              API base URL and mock switch
├── backend/                           Spring Boot REST API + Maven wrapper
│   └── src/main/java/com/logistics/
│       ├── controller/                REST endpoints
│       ├── service/                   business rules and delete guards
│       ├── repository/                Spring Data JPA repositories
│       ├── model/                     five JPA entities
│       ├── exception/                 consistent JSON error responses
│       └── config/                    CORS and demo data seeding
├── database/
│   ├── schema.sql                     database, five tables, constraints and indexes
│   ├── seed.sql                       idempotent sample data (includes overdue scenario)
│   └── queries.sql                    verification queries for MySQL Workbench
├── docs/
│   ├── ER_DIAGRAM.md                  Mermaid ER diagram (5 entities)
│   └── er-diagram.png                 exported ER diagram image (if generated)
├── evidence/
│   ├── postman/                       Postman collection + smoke test + results
│   ├── mysql/                         query output and MySQL Workbench proof guide
│   └── screenshots/                   UI screenshots + capture checklist
├── .gitignore
├── README.md
```

---

## 3. Prerequisites

| Tool | Version used | Notes |
|---|---|---|
| Java JDK | 17 (tested on 17 and 23) | `JAVA_HOME` must point to JDK 17+; Lombok is configured for JDK 23+ |
| Node.js | 20.19+ (tested on 20.20.2) | npm 10+ |
| MySQL | 8.0+ | MySQL Workbench optional |
| Maven | Not required | `backend/mvnw` / `mvnw.cmd` downloads Maven 3.9.9 |

Check versions:

```bash
java -version
node -v
npm -v
mysql --version
```

---

## 4. Database setup

1. Start MySQL.
2. Open MySQL Workbench (or the `mysql` CLI).
3. Run `database/schema.sql` to create `logistics_db`, the five tables, constraints, foreign keys, and indexes.
4. Optionally run `database/seed.sql` for deterministic sample rows. The backend also seeds the same baseline automatically when the database is empty.

CLI equivalent:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

Verify:

```sql
USE logistics_db;
SHOW TABLES;
SELECT tracking_number, shipment_status FROM shipment;
```

Expected tables: `customer`, `driver`, `hub`, `shipment`, `tracking_event`.

See `evidence/mysql/MYSQL_WORKBENCH_GUIDE.md` for the full Workbench walkthrough, sample queries, relationship proof, and ER diagram.

---

## 5. Backend setup

The backend reads the database connection from `backend/src/main/resources/application.properties` and supports environment overrides (**DB_PASSWORD has no default; set it before starting**):

| Variable | Default |
|---|---|
| `DB_URL` | `jdbc:mysql://localhost:3306/logistics_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC` |
| `DB_USER` | `root` |
| `DB_PASSWORD` | *(none — must be set)* |

Run with the Maven wrapper (set `DB_PASSWORD` first):

```bash
cd backend
export DB_USER=root
export DB_PASSWORD=your-mysql-password
./mvnw spring-boot:run
```

Windows PowerShell:

```powershell
cd backend
$env:DB_USER="root"
$env:DB_PASSWORD="your-password"
.\mvnw.cmd spring-boot:run
```

If your MySQL password is not `root`, override it without editing source:

```powershell
$env:DB_USER="root"
$env:DB_PASSWORD="your-password"
.\mvnw.cmd spring-boot:run
```

Build a runnable JAR:

```bash
./mvnw -B -DskipTests package
java -jar target/tracking-1.0.0.jar
```

Health check: <http://localhost:8080/api/customers> returns a JSON array.

CORS is enabled for `http://localhost:4200` and `http://127.0.0.1:4200` in `backend/src/main/java/com/logistics/config/CorsConfig.java`.

---

## 6. Frontend setup

```bash
cd frontend
npm install
npm start
```

Open <http://localhost:4200>.

Production build:

```bash
npm run build
```

Output: `frontend/dist/logitrack-frontend/browser`.

### API configuration

`frontend/src/environments/environment.ts`:

```ts
export const environment = {
  production: false,
  useMockApi: false,
  apiBaseUrl: 'http://localhost:8080/api',
};
```

- `useMockApi: false` — **default**, all screens use the Spring Boot API.
- `useMockApi: true` — offline demo mode using the in-memory mock store. Useful for a UI-only demonstration when MySQL is unavailable.

The domain services normalize backend JSON field names (`customerId`, `customerCode`, `fullName`, `availabilityStatus`, `hubName`, `shipmentStatus`, `eventStatus`, etc.) into frontend view models, so no page component talks to raw backend DTOs.

### Run order

1. MySQL running with `logistics_db` created.
2. Backend on `http://localhost:8080`.
3. Frontend on `http://localhost:4200`.

---

## 7. REST API

Base URL: `http://localhost:8080/api`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/customers` | List customers |
| GET | `/customers/{id}` | Get one customer |
| POST | `/customers` | Create customer |
| PUT | `/customers/{id}` | Update customer |
| DELETE | `/customers/{id}` | Delete customer (blocked when shipments exist) |
| GET | `/drivers` | List drivers |
| GET | `/drivers/{id}` | Get one driver |
| POST | `/drivers` | Create driver |
| PUT | `/drivers/{id}` | Update driver |
| DELETE | `/drivers/{id}` | Delete driver (blocked when assigned to shipments) |
| GET | `/hubs` | List hubs |
| GET | `/hubs/{id}` | Get one hub |
| POST | `/hubs` | Create hub |
| PUT | `/hubs/{id}` | Update hub |
| DELETE | `/hubs/{id}` | Delete hub (blocked when linked to shipments/events/drivers) |
| GET | `/shipments` | List and filter shipments |
| GET | `/shipments/{id}` | Get one shipment |
| POST | `/shipments` | Register a shipment |
| PUT | `/shipments/{id}` | Update a shipment (tracking number and status are protected) |
| DELETE | `/shipments/{id}` | Delete shipment (blocked when tracking history exists) |
| GET | `/shipments/dashboard` | Dashboard counts and activity |
| GET | `/shipments/{trackingNumber}/timeline` | Shipment + ordered tracking events |
| GET | `/tracking-events` | List tracking events |
| GET | `/tracking-events/{id}` | Get one event |
| POST | `/tracking-events` | Record an event and sync shipment status |
| PUT | `/tracking-events/{id}` | Correct an event (remarks required) |
| DELETE | `/tracking-events/{id}` | Delete event |

Shipment list filters: `trackingNumber`, `status`, `from`, `to`.

Error responses use a consistent JSON shape:

```json
{
  "timestamp": "2026-12-04T19:00:00",
  "status": 409,
  "message": "Customer is linked to one or more shipments and cannot be deleted"
}
```

The frontend surfaces this message in a toast, including 409 delete-guard responses.

---

## 8. Business rules

### Shipment statuses (exactly five)

`REGISTERED` → `PICKED_UP` → `IN_TRANSIT` → `OUT_FOR_DELIVERY` → `DELIVERED`

`DELAYED` and `CANCELLED` are deliberately not part of this system.

### Driver availability (exactly three)

`AVAILABLE`, `ON_DUTY`, `OFF_DUTY`

### Validation and integrity

| Rule | Enforcement |
|---|---|
| Expected delivery date cannot precede created date | Frontend reactive validator + backend service + MySQL `CHECK` |
| Tracking number must be unique | Backend conflict check + `UNIQUE` constraint; frontend shows the 409 message |
| New shipments always start as `REGISTERED` | Backend forces the status on create |
| Status changes only through tracking events | Shipment update keeps the stored status; events sync it |
| Status transitions are forward-only | `TrackingEventService` rejects backward or repeated transitions |
| Event corrections require remarks | Backend validates the edit payload; frontend requires correction remarks |
| Corrected events are auditable | `edited = true` plus the correction text |
| Linked master data cannot be deleted | Customer, driver, hub, and shipment delete guards return HTTP 409 |
| Master data required for a shipment | Database foreign keys + backend existence checks |

### Deletion guards

| Record | Blocked when |
|---|---|
| Customer | Any shipment references the customer |
| Driver | Any shipment is assigned to the driver |
| Hub | Any shipment, driver, or tracking event references the hub |
| Shipment | Any tracking event exists for the shipment |

---

## 9. Seed data

When the database is empty, the backend inserts:

- 2 hubs: `HUB001` Bengaluru Central Hub, `HUB002` Chennai Hub
- 2 customers: `CUS001` Asha Traders, `CUS002` Ravi Kumar
- 2 drivers: `DRV001` Manoj Singh (`AVAILABLE`), `DRV002` Suresh Babu (`ON_DUTY`)
- 2 shipments: `TRK1001` (`IN_TRANSIT`), `TRK1002` (`REGISTERED`)
- 4 tracking events, including the full `TRK1001` timeline

Use `TRK1001` in the tracking search to see the three-step timeline immediately.

---

## 10. Evidence

- **ER diagram:** [docs/ER_DIAGRAM.md](docs/ER_DIAGRAM.md) (Mermaid) and [docs/er-diagram.png](docs/er-diagram.png) when exported.
- **Postman + smoke test:** [evidence/postman/LogiTrack.postman_collection.json](evidence/postman/LogiTrack.postman_collection.json), [evidence/postman/smoke-test.ps1](evidence/postman/smoke-test.ps1), [evidence/postman/smoke-test-output.txt](evidence/postman/smoke-test-output.txt).
- **MySQL proof:** [evidence/mysql/MYSQL_WORKBENCH_GUIDE.md](evidence/mysql/MYSQL_WORKBENCH_GUIDE.md), [evidence/mysql/query-results.txt](evidence/mysql/query-results.txt).
- **Screenshots:** [evidence/screenshots/](evidence/screenshots/) (see checklist).

| Evidence | Location | Result |
|---|---|---|
| Postman collection (all endpoints + negative cases) | `evidence/postman/LogiTrack.postman_collection.json` | Import into Postman and run folders in order |
| Automated API smoke test | `evidence/postman/smoke-test.ps1` | **29 / 29 PASS** |
| Smoke-test console output | `evidence/postman/smoke-test-output.txt` | Captured from the live API |
| MySQL query output | `evidence/mysql/query-results.txt` | Tables, counts, foreign keys, joins, timeline, dashboard counts |
| MySQL Workbench proof guide | `evidence/mysql/MYSQL_WORKBENCH_GUIDE.md` | Step-by-step screenshots checklist + ER diagram |
| Eight UI screenshots | `evidence/screenshots/` | Dashboard, shipments, customers, drivers, hubs, timeline, events, reports |
| Screenshot checklist | `evidence/screenshots/SCREENSHOT_CHECKLIST.md` | What each capture must prove |

### Re-run the API smoke test

With MySQL and the backend running:

```powershell
cd evidence/postman
powershell -ExecutionPolicy Bypass -File .\smoke-test.ps1
```

The script exercises list/get/create/update/delete, filters, the dashboard, the timeline, date-order validation, duplicate tracking numbers, 404s, status sync, backward-transition rejection, the retired `DELAYED` status, missing correction remarks, the `edited` flag, and all four delete guards.

---

## 11. Verification walkthrough

1. Start MySQL, run `database/schema.sql` and `database/seed.sql`.
2. Start the backend and confirm `http://localhost:8080/api/shipments` returns two shipments.
3. Start the frontend and open `http://localhost:4200`.
4. Dashboard shows live counts and `TRK1001` in recent activity.
5. Shipments page lists live shipments; create a shipment and confirm it starts as `REGISTERED`.
6. Customers/Drivers/Hubs pages list live master data; create, edit, and delete an unreferenced record.
7. Try deleting `Asha Traders` (`CUS001`); the UI shows the backend 409 message because one shipment is linked.
8. Tracking page: search `TRK1001` and confirm a three-event timeline.
9. Tracking Events: add a forward event and confirm the shipment status updates; edit an event with correction remarks and confirm the `Edited` flag.
10. Reports: change the date range and confirm KPIs and charts update from live data.
11. Settings → API & data shows the live API base URL.

---


## 13. Approved additions / design notes (pending faculty approval)

The assignment requires five entities (Customer, Driver, Hub, Shipment, TrackingEvent). The following **extra columns/fields** were retained for a realistic operations console; they do not add entities and do not introduce GPS, route optimisation, SMS, payment, or authentication. Each is **pending faculty approval**.

| Entity | Extra field | Purpose | Status |
|---|---|---|---|
| Customer | company | Business/consignor display name | Pending faculty approval |
| Customer | address | Contact/address context for delivery coordination | Pending faculty approval |
| Customer | city | City-level filtering/context | Pending faculty approval |
| Customer | createdAt | Audit/display timestamp | Pending faculty approval |
| Driver | hubId | Base-hub assignment (operational dispatch) | Pending faculty approval |
| Driver | createdAt | Audit/display timestamp | Pending faculty approval |
| Hub | manager | Facility contact person | Pending faculty approval |
| Hub | capacity | Operational capacity indicator | Pending faculty approval |
| Hub | createdAt | Audit/display timestamp | Pending faculty approval |
| Shipment | service | Service level (EXPRESS/STANDARD/FREIGHT) for UI/reporting | Pending faculty approval |
| Shipment | pieces | Package count | Pending faculty approval |
| Shipment | notes | Handling notes | Pending faculty approval |
| Shipment | updatedAt | Audit/display timestamp | Pending faculty approval |
| TrackingEvent | edited | Marks corrected events for audit trail | Pending faculty approval |

No other extra fields or entities were added.

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| Frontend shows “Cannot reach the API” | Start the backend and confirm port 8080; check `apiBaseUrl` |
| CORS error in the browser | Backend CORS allows `localhost:4200`; use that exact origin |
| `Access denied for user 'root'` | Set `DB_USER` / `DB_PASSWORD` before starting the backend |
| Backend starts but tables are empty | Run `database/seed.sql`, or restart the backend so `DataSeeder` runs on an empty database |
| Port already in use | Change `server.port` (backend) or run `ng serve --port 4300` and update CORS |
| `mvn` not recognised | Use `./mvnw` or `.\mvnw.cmd`; do not install Maven globally |
| Backend errors like `cannot find symbol: method getXxx/setXxx` | A JDK 23+ runtime was used. This project pins Lombok 1.18.48 and declares it in `annotationProcessorPaths`; run `.\mvnw.cmd clean package` (or use JDK 17) |
| `npm install` fails with `ERESOLVE` on `@angular/animations` | Angular packages are pinned to one version (21.2.27). Run `npm ci`; if it persists, delete `node_modules` and `package-lock.json`, then run `npm install` |

---

## 13. Scope notes

- Authentication and role-based access are out of scope for this assignment.
- No live GPS, maps, route optimisation, or SMS integration.
- Mock mode remains available intentionally for offline UI demonstrations.
- All destructive UI actions require confirmation; blocked deletes show the backend explanation.
