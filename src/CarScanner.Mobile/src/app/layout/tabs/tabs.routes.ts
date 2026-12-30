import { Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

export const tabsRoutes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('../../features/dashboard/pages/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'vehicles',
        loadChildren: () =>
          import('../../features/vehicles/vehicles.routes').then((m) => m.VEHICLE_ROUTES),
      },
      {
        path: 'inspections',
        loadChildren: () =>
          import('../../features/inspections/inspections.routes').then((m) => m.INSPECTION_ROUTES),
      },
      {
        path: 'rentals',
        loadChildren: () =>
          import('../../features/rentals/rentals.routes').then((m) => m.RENTAL_ROUTES),
      },
      {
        path: 'damage-reports',
        loadChildren: () =>
          import('../../features/damage-reports/damage-reports.routes').then((m) => m.DAMAGE_REPORT_ROUTES),
      },
      {
        path: 'profile',
        loadChildren: () =>
          import('../../features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
    ],
  },
];
