import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard · LogiTrack',
    loadComponent: () => import('./pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'shipments',
    title: 'Shipments · LogiTrack',
    loadComponent: () => import('./pages/shipments/shipments.page').then((m) => m.ShipmentsPage),
  },
  {
    path: 'shipments/new',
    title: 'Create shipment · LogiTrack',
    loadComponent: () => import('./pages/shipment-form/shipment-form.page').then((m) => m.ShipmentFormPage),
  },
  {
    path: 'shipments/:id/edit',
    title: 'Edit shipment · LogiTrack',
    loadComponent: () => import('./pages/shipment-form/shipment-form.page').then((m) => m.ShipmentFormPage),
  },
  {
    path: 'tracking',
    title: 'Tracking · LogiTrack',
    loadComponent: () => import('./pages/tracking/tracking.page').then((m) => m.TrackingPage),
  },
  {
    path: 'tracking/:trackingNumber',
    title: 'Tracking · LogiTrack',
    loadComponent: () => import('./pages/tracking/tracking.page').then((m) => m.TrackingPage),
  },
  {
    path: 'customers',
    title: 'Customers · LogiTrack',
    loadComponent: () => import('./pages/customers/customers.page').then((m) => m.CustomersPage),
  },
  {
    path: 'drivers',
    title: 'Drivers · LogiTrack',
    loadComponent: () => import('./pages/drivers/drivers.page').then((m) => m.DriversPage),
  },
  {
    path: 'hubs',
    title: 'Hubs · LogiTrack',
    loadComponent: () => import('./pages/hubs/hubs.page').then((m) => m.HubsPage),
  },
  {
    path: 'tracking-events',
    title: 'Tracking events · LogiTrack',
    loadComponent: () => import('./pages/tracking-events/tracking-events.page').then((m) => m.TrackingEventsPage),
  },
  {
    path: 'reports',
    title: 'Reports · LogiTrack',
    loadComponent: () => import('./pages/reports/reports.page').then((m) => m.ReportsPage),
  },
  {
    path: 'settings',
    title: 'Settings · LogiTrack',
    loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: 'dashboard' },
];
