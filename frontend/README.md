# LogiTrack Frontend (Angular 21)

This folder contains the Angular single-page application for the LogiTrack full-stack assignment. It talks to the Spring Boot API in `../backend` and the MySQL database in `../database`.

For the complete setup, API reference, business rules, and evidence guide, read the root [`README.md`](../README.md).

## Run

```bash
npm install
npm start
```

Open <http://localhost:4200>. The default environment uses the live API at `http://localhost:8080/api`.

Production build:

```bash
npm run build
```

Output: `dist/logitrack-frontend/browser`.

## Configuration

`src/environments/environment.ts`:

```ts
export const environment = {
  production: false,
  useMockApi: false,
  apiBaseUrl: 'http://localhost:8080/api',
};
```

- `useMockApi: false` — live Spring Boot API (default, required for submission).
- `useMockApi: true` — in-memory demo mode for offline UI walkthroughs.

## Structure

```
src/app/
  core/
    data/mock-data.ts        offline demo dataset
    models/                  entities, payloads, statuses, view models
    services/                API services, mock DB, toasts, layout, settings
    utils/                   formatting, CSV, view/payload mappers
  layout/                    sidebar and topbar
  pages/                     dashboard, shipments, shipment form, tracking,
                             customers, drivers, hubs, tracking events, reports, settings
  shared/components/         icons, badges, cards, tables, drawers, dialogs, charts
  app.routes.ts              lazy-loaded routes
  app.config.ts              router, HttpClient, animations, chart providers
src/environments/            API URL and mock switch
src/styles.css               design system
```

All HTTP responses are normalized in `core/utils/view-mappers.ts` so backend field names (`customerId`, `fullName`, `hubName`, `shipmentStatus`, `eventStatus`, etc.) do not leak into page components.

## Required pages

| Route | Page |
|---|---|
| `/dashboard` | Dashboard with live KPIs, charts, and recent activity |
| `/shipments` | Shipment register with search, filters, CSV, detail drawer |
| `/shipments/new` | Shipment registration form |
| `/shipments/:id/edit` | Shipment edit form |
| `/tracking` | Tracking search |
| `/tracking/:trackingNumber` | Shipment detail and five-milestone timeline |
| `/customers` | Customer master data |
| `/drivers` | Driver master data |
| `/hubs` | Hub master data |
| `/tracking-events` | Event register, add event, correction workflow |
| `/reports` | Date-range reports, charts, CSV, print |
| `/settings` | Profile, preferences, API/data status |
