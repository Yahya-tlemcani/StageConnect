import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api.config';
import { Offer, OfferPayload, OfferStatus, OfferType, Page, UserInfo } from './models';

export function canManageOffer(offer: Offer, user: UserInfo | null): boolean {
  return user?.role === 'ADMIN' || (user?.role === 'RECRUITER' && user.companyId === offer.companyId);
}

export interface OfferSearch {
  keyword: string;
  type: OfferType | '';
  status: OfferStatus | '';
  city: string;
  mine: boolean;
  sort: string; // format "champ:direction", ex. "deadline:asc"
  page: number;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class OfferService {
  private http = inject(HttpClient);
  private url = `${API_URL}/offers`;

  search(q: OfferSearch): Observable<Page<Offer>> {
    const [sortBy, direction] = q.sort.split(':');
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', sortBy)
      .set('direction', direction);

    if (q.keyword.trim()) params = params.set('keyword', q.keyword.trim());
    if (q.type) params = params.set('type', q.type);
    if (q.status) params = params.set('status', q.status);
    if (q.city.trim()) params = params.set('city', q.city.trim());
    if (q.mine) params = params.set('mine', true);

    return this.http.get<Page<Offer>>(this.url, { params });
  }

  get(id: number): Observable<Offer> {
    return this.http.get<Offer>(`${this.url}/${id}`);
  }

  create(payload: OfferPayload): Observable<Offer> {
    return this.http.post<Offer>(this.url, payload);
  }

  update(id: number, payload: OfferPayload): Observable<Offer> {
    return this.http.put<Offer>(`${this.url}/${id}`, payload);
  }

  publish(id: number): Observable<Offer> {
    return this.http.patch<Offer>(`${this.url}/${id}/publish`, {});
  }

  close(id: number): Observable<Offer> {
    return this.http.patch<Offer>(`${this.url}/${id}/close`, {});
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
