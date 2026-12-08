# COMPLIANCE_REPORT

## Student / Project Details

| Field | Value |
|---|---|
| Student name | <ENTER_STUDENT_NAME> |
| Roll / Register No. | <ENTER_ROLL_NO> |
| Course / Batch | <ENTER_COURSE_BATCH> |
| Submission date | <ENTER_SUBMISSION_DATE> |
| Project name | LogiTrack - Logistics Tracking System |
| GitHub URL | <PASTE_REPO_URL> |

## Problem Statement / Solution / Scope / Users / Modules

**Problem statement.** Logistics teams need a simple operations console to manage customers, drivers, hubs, shipments, and tracking events with reliable status updates and clear auditability.

**Solution.** LogiTrack is a full-stack web application: Angular 21 frontend + Spring Boot 3.3.5 REST API + MySQL 8 (`logistics_db`) with JPA/Hibernate. The frontend uses real backend APIs by default (`useMockApi: false`) and keeps a mock switch only for local fallback.

**Scope (in scope).** Exactly 5 entities: Customer, Driver, Hub, Shipment, TrackingEvent. CRUD operations, dashboard, tracking timeline, validation, deletion guards, Postman/smoke evidence, and MySQL proof.

**Out of scope (explicitly excluded).** GPS tracking, route optimisation, customer SMS, security/authentication, payment, maps, and any new entity.

**Users.** Operations/dispatch staff (manage master data, register shipments, assign drivers, record tracking events, review dashboard/reports).

**Modules.** Dashboard; Customers; Drivers; Hubs; Shipments (register/edit/list/detail); Tracking (timeline by tracking number); Tracking Events (record/correct/delete with remarks); Reports.

## Frontend Implementation

| Area | Implementation | Evidence (file) |
|---|---|---|
| Framework | Angular 21 standalone components, routing, reactive forms | `frontend/src/app/app.routes.ts`, `frontend/src/app/pages/*` |
| UI / styling | Existing app CSS system + Angular Material components (MatSnackBar notifications, MatDialog module wired, MatPaginator in shared data table) | `frontend/src/app/core/services/toast.service.ts`, `frontend/src/app/app.config.ts`, `frontend/src/app/shared/components/confirm-dialog.component.ts`, `frontend/src/app/shared/components/data-table.component.ts` |
| API integration | HttpClient services with real API default, mock switch retained | `frontend/src/app/core/services/api.service.ts`, `frontend/src/environments/environment.ts` |
| Validation (A1) | Phone/contact number: required, maxLength 15, pattern `^[0-9+ -]{7,15}$`, message "Phone must be 7-15 digits (numbers, +, space or -)." | `frontend/src/app/pages/customers/customers.page.ts`, `frontend/src/app/pages/drivers/drivers.page.ts`, `frontend/src/app/pages/hubs/hubs.page.ts` |
| Validation (A2) | Shipment form group validator blocks expected delivery before created date; inline error shown on expected delivery field | `frontend/src/app/pages/shipment-form/shipment-form.page.ts` |
| Tracking events (A3) | Per-row delete action with confirm dialog, toast, API/mock delete, and list refresh | `frontend/src/app/pages/tracking-events/tracking-events.page.ts`, `frontend/src/app/core/services/tracking-event.service.ts`, `frontend/src/app/core/services/mock-db.service.ts` |
| Error handling | Backend error messages surfaced via toast/dialog; delete guards shown in UI | `frontend/src/app/core/services/api.service.ts`, page handlers |

## Entities / Tables / CRUD / Deletion Rules / ER Diagram

### Entities (exactly 5)
1. Customer
2. Driver
3. Hub
4. Shipment
5. TrackingEvent

No extra entities were added.

### CRUD matrix

| Entity | Create | Read/List/Detail | Update | Delete | Key rules |
|---|---|---|---|---|---|
| Customer | Yes | Yes | Yes | Yes | Delete blocked (409) when shipments exist |
| Driver | Yes | Yes | Yes | Yes | Delete blocked (409) when assigned to shipments; availability `AVAILABLE/ON_DUTY/OFF_DUTY` |
| Hub | Yes | Yes | Yes | Yes | Delete blocked (409) when referenced by shipments/tracking events/drivers (service guard) |
| Shipment | Yes | Yes + dashboard + track by tracking number | Yes (tracking number/status protected by business rules) | Yes | Delete blocked (409) when tracking history exists; expected delivery cannot be before created date; status flow `REGISTERED -> PICKED_UP -> IN_TRANSIT -> OUT_FOR_DELIVERY -> DELIVERED` |
| TrackingEvent | Yes | Yes | Yes (correction with remarks) | Yes (A3) | Remarks required for correction; event status limited to 5 allowed statuses; deleting event resyncs shipment status from latest remaining event |

### ER diagram
- Mermaid source: `docs/ER_DIAGRAM.md`
- Exported image: `docs/er-diagram.png` (generated when mermaid-cli available)

## Frontend-Backend-Database Connectivity

| Item | Value | Evidence |
|---|---|---|
| Frontend API base URL | `http://localhost:8080/api` (`useMockApi: false`) | `frontend/src/environments/environment.ts` |
| Backend port | 8080 | `backend/src/main/resources/application.properties` |
| CORS | `http://localhost:4200` (+ 127.0.0.1) | `backend/src/main/java/com/logistics/config/CorsConfig.java` |
| DB | MySQL `logistics_db` (JPA/Hibernate) | `backend/src/main/resources/application.properties`, `database/schema.sql` |
| DB credentials | Env vars: `DB_URL`, `DB_USER`, `DB_PASSWORD` (**no default password**) | `backend/src/main/resources/application.properties`, `README.md` |

## REST API List (core)

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST/PUT/DELETE | `/api/customers` (/`{id}`) | Customer CRUD |
| GET/POST/PUT/DELETE | `/api/drivers` (/`{id}`) | Driver CRUD |
| GET/POST/PUT/DELETE | `/api/hubs` (/`{id}`) | Hub CRUD |
| GET/POST/PUT/DELETE | `/api/shipments` (/`{id}`) | Shipment CRUD + guards |
| GET | `/api/shipments/dashboard` | Dashboard stats (includes overdueCount) |
| GET | `/api/shipments/track/{trackingNumber}` | Tracking timeline/detail |
| GET/POST/PUT/DELETE | `/api/tracking-events` (/`{id}`) | Tracking event CRUD/correction/delete |

## Backend Note

- Spring Boot 3.3.5, Java 17+ (tested with JDK 17/23). Lombok pinned and annotation processing configured in `backend/pom.xml` for JDK 23 compatibility.
- Global exception handler returns clear JSON errors; validation and business-rule guards return appropriate 4xx responses.
- Tracking event delete is supported via base CRUD controller and service; deleting an event resyncs shipment status from latest remaining event (`TrackingEventService`).
- Data seeder/schema/seed SQL include an overdue non-delivered sample shipment for dashboard evidence (`TRK1003`, `OUT_FOR_DELIVERY`, past expected date).

## Screenshots

Place screenshots in `evidence/screenshots/` using the names below.

### 1. Project setup
Caption: 1. Project setup  
File: `evidence/screenshots/01-project-setup.png`

### 2. Home/dashboard
Caption: 2. Home/dashboard  
File: `evidence/screenshots/02-home-dashboard.png`

### 3. Create
Caption: 3. Create  
File: `evidence/screenshots/03-create.png`

### 4. Read/list and detail
Caption: 4. Read/list and detail  
File: `evidence/screenshots/04-read-list-detail.png`

### 5. Update
Caption: 5. Update  
File: `evidence/screenshots/05-update.png`

### 6. Delete/status
Caption: 6. Delete/status  
File: `evidence/screenshots/06-delete-status.png`

### 7. API/backend (Postman GET/POST/PUT/DELETE)
Caption: 7. API/backend (Postman GET/POST/PUT/DELETE)  
File: `evidence/screenshots/07-api-backend.png`

### 8. Database (tables, sample rows, FK evidence)
Caption: 8. Database (tables, sample rows, FK evidence)  
File: `evidence/screenshots/08-database.png`

## Test Cases

| ID | Scenario | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| TC-01 | Create customer (valid) | POST `/api/customers` valid payload | 201 + created record | PASS (see `evidence/postman/smoke-test-output.txt`, "Create customer") | PASS |
| TC-02 | Duplicate customer rejected | POST `/api/customers` duplicate code/identity | 4xx validation/conflict error | PASS ("Reject duplicate customer code") | PASS |
| TC-03 | Create/update/delete hub | POST/PUT/DELETE `/api/hubs` | CRUD succeeds | PASS ("Create hub", "Update hub", "Delete hub") | PASS |
| TC-04 | Create shipment valid | POST `/api/shipments` with valid dates/refs | 201 + REGISTERED | PASS ("Create shipment (REGISTERED)") | PASS |
| TC-05 | Reject invalid tracking transition | Add tracking event skipping flow | 400/validation error | PASS ("Reject invalid tracking transition") | PASS |
| TC-06 | Delete guard (shipment has history) | DELETE shipment with tracking events | 409 with clear message | PASS ("Block deleting shipment that has tracking history") | PASS |
| TC-07 | Dashboard overdue count | GET `/api/shipments/dashboard` | 200 and `overdueCount >= 1` | **New check added** to smoke test/Postman; not rerun in this session (requires running MySQL+backend). Previous smoke run was 28/28 PASS before this addition. | PENDING RERUN |
| TC-08 | Tracking event delete resync | DELETE tracking event then GET shipment | Event removed; shipment status resynced | API/UI code path implemented (A3 + service resync); requires live run to capture evidence | PENDING RERUN |

## Project-Specific Scenarios (Actual results)

| # | Scenario | Expected | Actual result (from evidence/code) |
|---|---|---|---|
| 1 | Register shipment with expected date before created date | Block submit / show validation | Frontend blocks with group validator message on expected delivery field (`shipment-form.page.ts`); backend also validates dates. |
| 2 | Delete customer/driver/hub referenced by shipments/events | 409 with clear message shown in UI | PASS in prior smoke evidence: "Block deleting hub referenced by shipment/event", "Delete customer blocked by shipment guard" (see `smoke-test-output.txt`). |
| 3 | Edit tracking event without correction remark | Reject | PASS in prior smoke evidence: "Reject tracking-event update without correction remark". |
| 4 | Tracking timeline reflects latest event status | Shipment status follows latest tracking event | PASS in prior smoke evidence: "Timeline status follows latest tracking event"; delete resync implemented in `TrackingEventService`. |
| 5 | Dashboard shows overdue shipment | `overdueCount >= 1` for non-delivered past-due shipment | Seed/data seeder now include overdue `TRK1003` (OUT_FOR_DELIVERY, past expected date). Smoke test/Postman overdue assertion added (A6) but not rerun in this session. |

## Final Checklist

| Item | Status | Reference |
|---|---|---|
| Exactly 5 entities only | [x] | `backend/src/main/java/com/logistics/model/*`, `docs/ER_DIAGRAM.md` |
| Angular + Spring Boot + MySQL | [x] | `frontend/`, `backend/`, `database/` |
| No GPS/route optimisation/SMS/security/payment/maps/auth/new entity | [x] | codebase scope; report/README notes |
| A1 phone validation (7-15, pattern, maxLength, message) | [x] | `frontend/src/app/pages/customers/customers.page.ts`, `drivers.page.ts`, `hubs.page.ts` |
| A2 shipment expected>=created validation | [x] | `frontend/src/app/pages/shipment-form/shipment-form.page.ts` |
| A3 tracking event delete + refresh | [x] | `frontend/src/app/pages/tracking-events/tracking-events.page.ts`, `tracking-event.service.ts`, `mock-db.service.ts` |
| A4 secrets removed from properties + .gitignore + generated dirs removed | [x] | `backend/src/main/resources/application.properties`, `.gitignore` |
| A5 real Angular Material usage (light touch) | [x] | `app.config.ts` (MatDialog/MatSnackBar modules), `toast.service.ts` (MatSnackBar), `data-table.component.ts` (MatPaginator) |
| A6 overdue scenario + dashboard check in smoke/Postman | [x] | `database/seed.sql`, `DataSeeder.java`, `evidence/postman/smoke-test.ps1`, `evidence/postman/LogiTrack.postman_collection.json` |
| B extra fields documented as pending faculty approval | [x] | `README.md` (Approved additions / design notes), this report |
| C1 ER diagram | [x] | `docs/ER_DIAGRAM.md`, `docs/er-diagram.png` |
| C2 compliance report structure | [x] | `COMPLIANCE_REPORT.md` |
| C3 screenshot checklist 8 items | [x] | `evidence/screenshots/SCREENSHOT_CHECKLIST.md` |
| C4 README updates | [x] | `README.md` |
| Backend build passes | [x] | `cd backend && .\mvnw.cmd -q clean package` (PASS this session) |
| Frontend build passes | [x] | `cd frontend && npm install && ng build` (PASS this session; build finished after install) |
| Smoke test rerun | [ ] pending | Requires running MySQL + backend with valid `DB_PASSWORD`; previous recorded run: 28/28 PASS (`evidence/postman/smoke-test-output.txt`) |

## Notes / What Remains

- Replace placeholders (`<ENTER_...>`, `<PASTE_REPO_URL>`) in `README.md` and `COMPLIANCE_REPORT.md`.
- Set `DB_PASSWORD` (and optionally `DB_USER`/`DB_URL`) before starting backend; no default password is stored in properties (A4).
- Run `evidence/postman/smoke-test.ps1` after starting MySQL+backend to capture post-A6 PASS count including the overdue dashboard assertion.
- Capture/rename the 8 required screenshots per `evidence/screenshots/SCREENSHOT_CHECKLIST.md`.
