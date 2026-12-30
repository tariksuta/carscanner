import { Routes } from '@angular/router';

export const VEHICLE_IMPORT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/import-list-page.component').then((m) => m.ImportListPageComponent),
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/import-wizard-page.component').then((m) => m.ImportWizardPageComponent),
    data: { breadcrumb: 'Novi import' },
  },
  {
    path: ':jobId/review',
    loadComponent: () =>
      import('./pages/import-review-page.component').then((m) => m.ImportReviewPageComponent),
    data: { breadcrumb: 'Pregled' },
  },
];
