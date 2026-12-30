import { Routes } from '@angular/router';

export const RENTAL_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/rental-list/rental-list.page').then((m) => m.RentalListPage),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/rental-detail/rental-detail.page').then((m) => m.RentalDetailPage),
  },
];
