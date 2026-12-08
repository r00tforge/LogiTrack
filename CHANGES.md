# Fixes before submission (07-12-2026)

Backend
- CrudService.update no longer overwrites `createdAt` with null on PUT; `created_at` columns are `updatable = false` (Customer, Driver, Hub).
- Shipment weight validation aligned with the form: 0.1 - 5000 kg (DB CHECK >= 0.01 remains as a backstop).
- DataSeeder adds TRK1004, a DELIVERED shipment with the full milestone history.

Frontend
- Dashboard: removed hard-coded trend percentages (12.4%, 8.1%, 18.6%) and the "six regional hubs" text.
- Insights card relabelled "Rule-based" (it is computed from live data); message no longer claims "healthy" at low completion.
- Default profile name kept as "Mohammed" (reverted the "Prajwal" change per project owner request).

Database / docs
- seed.sql adds TRK1004 (delivered) with 5 tracking events; safe to re-run.
- docs/er-diagram.png regenerated from schema.sql (readable, optional relationships dashed).
- docs/ER_DIAGRAM.md column sizes now match schema.sql; "approved addition" wording removed.

Additional features (external APIs)
- PIN code auto-fill: GET /api/pincode/{pin} (PincodeController) calls the India Post API from Spring Boot; the shipment form fills the destination city.
- Shipment QR code on the tracking page (QR Server API), with a printable version.
