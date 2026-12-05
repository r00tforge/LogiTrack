# LogiTrack — Screenshot Checklist (Assignment Evidence)

These 8 screenshots are the required UI/backend/database evidence for the assignment submission. Capture them after starting MySQL, the Spring Boot API, and the Angular app.

## Naming (required)

| # | File name | Exact caption (for report) | What to capture |
|---|---|---|---|
| 1 | `01-project-setup.png` | 1. Project setup | VS Code/terminal showing project structure or successful startup commands (`mvnw spring-boot:run` / `ng serve`) and ports 8080/4200 |
| 2 | `02-home-dashboard.png` | 2. Home/dashboard | Dashboard/home page with KPIs, status distribution, recent shipments (live API data) |
| 3 | `03-create.png` | 3. Create | A create form with valid data entered (e.g., New Shipment or Add Customer) before/after save confirmation |
| 4 | `04-read-list-detail.png` | 4. Read/list and detail | List page and a detail/timeline view (e.g., Shipments list + Tracking timeline for TRK1001, or drawer/detail) |
| 5 | `05-update.png` | 5. Update | Edit form showing an existing record being updated (e.g., Edit Shipment/Customer) with saved result |
| 6 | `06-delete-status.png` | 6. Delete/status | Delete confirmation or status update evidence (tracking event added / status changed) and resulting UI state |
| 7 | `07-api-backend.png` | 7. API/backend (Postman GET/POST/PUT/DELETE) | Postman (or equivalent) showing GET/POST/PUT/DELETE requests/responses against the Spring Boot API |
| 8 | `08-database.png` | 8. Database (tables, sample rows, FK evidence) | MySQL Workbench/CLI showing tables, sample rows, and FK/relationship evidence |

## Existing images that can be reused/adapted

The `evidence/screenshots/` folder already contains captures from the live app (same seeded dataset). You can rename/copy the closest matches:

| Required file | Existing image to reuse | Notes |
|---|---|---|
| `02-home-dashboard.png` | `01-dashboard.png` | Direct reuse (dashboard). |
| `04-read-list-detail.png` | `02-shipments.png` and/or `06-tracking-timeline.png` | Combine into one screenshot or keep the best single capture; timeline shows detail. |
| `06-delete-status.png` | `07-tracking-events.png` | Shows event/status management; optionally recapture after demonstrating delete/status action. |
| `03-create.png` | *(capture new)* | Use shipment/customer create form. |
| `05-update.png` | *(capture new)* | Use edit form. |
| `07-api-backend.png` | *(capture new)* | Postman collection run showing GET/POST/PUT/DELETE. |
| `08-database.png` | *(capture new)* | MySQL Workbench tables + rows + FK. |
| `01-project-setup.png` | *(capture new)* | Terminal/VS Code setup view. |

Existing supporting screenshots (may remain as extra evidence): `01-dashboard.png`, `02-shipments.png`, `03-customers.png`, `04-drivers.png`, `05-hubs.png`, `06-tracking-timeline.png`, `07-tracking-events.png`, `08-reports.png`.

## Capture notes

- Use the clean seeded dataset (`database/seed.sql`) so evidence matches DB records.
- Show the real API mode (`useMockApi: false`) and backend on port 8080.
- For Screenshot 6, include a visible status change (tracking event) or delete confirmation + refreshed list.
- For Screenshot 7, include at least one GET, POST, PUT, and DELETE response.
- For Screenshot 8, include `SHOW TABLES;`, sample `SELECT *` rows, and FK evidence (e.g., `SHOW CREATE TABLE shipment;` or ER diagram).
