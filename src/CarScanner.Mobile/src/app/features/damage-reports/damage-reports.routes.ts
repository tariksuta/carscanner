import { Routes } from '@angular/router';

export const DAMAGE_REPORT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/damage-report-list/damage-report-list.page').then((m) => m.DamageReportListPage),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/damage-report-detail/damage-report-detail.page').then((m) => m.DamageReportDetailPage),
  },
];
