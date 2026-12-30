import { Routes } from '@angular/router';

export const INSPECTION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/inspection-list/inspection-list.page').then((m) => m.InspectionListPage),
  },
  {
    path: ':id/camera/:side',
    loadComponent: () =>
      import('./pages/camera-capture/camera-capture.page').then((m) => m.CameraCapturePage),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/inspection-detail/inspection-detail.page').then((m) => m.InspectionDetailPage),
  },
];
