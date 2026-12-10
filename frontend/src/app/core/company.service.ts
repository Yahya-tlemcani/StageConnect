import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from './api.config';
import { Company, CompanyPayload } from './models';

@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/companies`;

  list(): Observable<Company[]> {
    return this.http.get<Company[]>(this.url);
  }

  get(id: number): Observable<Company> {
    return this.http.get<Company>(`${this.url}/${id}`);
  }

  create(payload: CompanyPayload): Observable<Company> {
    return this.http.post<Company>(this.url, payload);
  }

  update(id: number, payload: CompanyPayload): Observable<Company> {
    return this.http.put<Company>(`${this.url}/${id}`, payload);
  }
}
