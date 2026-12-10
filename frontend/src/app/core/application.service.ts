import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api.config';
import { Application, ApplicationHistoryEntry, ApplicationStatus, Page } from './models';

@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private http = inject(HttpClient);
  private url = `${API_URL}/applications`;

  // Envoi multipart : le navigateur ajoute lui-même l'en-tête Content-Type avec sa frontière
  apply(offerId: number, coverLetter: string, cv: File): Observable<Application> {
    const form = new FormData();
    form.append('offerId', String(offerId));
    if (coverLetter.trim()) {
      form.append('coverLetter', coverLetter.trim());
    }
    form.append('cv', cv);
    return this.http.post<Application>(this.url, form);
  }

  // Pour un étudiant, le backend ne renvoie que ses propres candidatures
  findForOffer(offerId: number): Observable<Page<Application>> {
    const params = new HttpParams().set('offerId', offerId).set('size', 1);
    return this.http.get<Page<Application>>(this.url, { params });
  }

  list(page = 0, size = 10): Observable<Page<Application>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<Page<Application>>(this.url, { params });
  }

  get(id: number): Observable<Application> {
    return this.http.get<Application>(`${this.url}/${id}`);
  }

  history(id: number): Observable<ApplicationHistoryEntry[]> {
    return this.http.get<ApplicationHistoryEntry[]>(`${this.url}/${id}/history`);
  }

  downloadCv(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/cv`, { responseType: 'blob' });
  }

  changeStatus(id: number, status: ApplicationStatus, comment: string): Observable<Application> {
    return this.http.patch<Application>(`${this.url}/${id}/status`, { status, comment });
  }

  withdraw(id: number): Observable<Application> {
    return this.http.patch<Application>(`${this.url}/${id}/withdraw`, {});
  }
}
