import { Routes } from '@angular/router';

import { authGuard, guestGuard, roleGuard } from './core/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    data: { mode: 'login' },
    loadComponent: () => import('./pages/auth-page/auth-page').then((m) => m.AuthPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    data: { mode: 'register' },
    loadComponent: () => import('./pages/auth-page/auth-page').then((m) => m.AuthPage),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      { path: 'offres', pathMatch: 'full', redirectTo: 'offers' },
      {
        path: 'offers',
        loadComponent: () =>
          import('./pages/offers/offer-list/offer-list').then((m) => m.OfferList),
      },
      {
        path: 'offers/new',
        canActivate: [roleGuard('ADMIN', 'RECRUITER')],
        loadComponent: () => import('./pages/offers/offer-form/offer-form').then((m) => m.OfferForm),
      },
      {
        path: 'offers/:id/edit',
        canActivate: [roleGuard('ADMIN', 'RECRUITER')],
        loadComponent: () => import('./pages/offers/offer-form/offer-form').then((m) => m.OfferForm),
      },
      {
        path: 'offers/:id',
        loadComponent: () =>
          import('./pages/offers/offer-detail/offer-detail').then((m) => m.OfferDetail),
      },
      {
        path: 'applications',
        loadComponent: () =>
          import('./pages/applications/application-list').then((m) => m.ApplicationList),
      },
      {
        path: 'applications/:id',
        loadComponent: () =>
          import('./pages/applications/application-detail').then((m) => m.ApplicationDetail),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/notifications/notification-list').then((m) => m.NotificationList),
      },
      {
        path: 'companies',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/companies/company-list').then((m) => m.CompanyList),
      },
      {
        path: 'companies/new',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/companies/company-form').then((m) => m.CompanyForm),
      },
      {
        path: 'companies/:id/edit',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/companies/company-form').then((m) => m.CompanyForm),
      },
      {
        path: 'users',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/users/user-list').then((m) => m.UserList),
      },
      {
        path: 'users/new',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/users/user-form').then((m) => m.UserForm),
      },
      {
        path: 'users/:id/edit',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/users/user-form').then((m) => m.UserForm),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
