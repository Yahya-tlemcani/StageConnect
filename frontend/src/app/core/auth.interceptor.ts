import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { API_URL } from './api.config';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const isApi = req.url.startsWith(API_URL);
  const isPublic = req.url.includes('/auth/login') || req.url.includes('/auth/register');

  const request =
    isApi && !isPublic && auth.token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${auth.token}` } })
      : req;

  return next(request).pipe(
    catchError((err) => {
      // Jeton expiré ou invalide : on ferme la session et on renvoie vers la connexion
      if (err.status === 401 && isApi && !isPublic) {
        auth.logout();
      }
      return throwError(() => err);
    })
  );
};