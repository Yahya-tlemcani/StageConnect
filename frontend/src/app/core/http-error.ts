import { HttpErrorResponse } from '@angular/common/http';

export function errorMessage(err: unknown, fallback = 'Une erreur est survenue. Réessayez.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Le serveur est injoignable. Vérifiez que le backend est démarré.';
    }
    const body = err.error;
    if (body?.fieldErrors) {
      return (Object.values(body.fieldErrors) as string[]).join(' ');
    }
    if (typeof body?.message === 'string') {
      return body.message;
    }
  }
  return fallback;
}