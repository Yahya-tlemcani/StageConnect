import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from './api.config';
import { UserCreatePayload, UserInfo, UserUpdatePayload } from './models';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/users`;

  list(): Observable<UserInfo[]> {
    return this.http.get<UserInfo[]>(this.url);
  }

  get(id: number): Observable<UserInfo> {
    return this.http.get<UserInfo>(`${this.url}/${id}`);
  }

  create(payload: UserCreatePayload): Observable<UserInfo> {
    return this.http.post<UserInfo>(this.url, payload);
  }

  update(id: number, payload: UserUpdatePayload): Observable<UserInfo> {
    return this.http.put<UserInfo>(`${this.url}/${id}`, payload);
  }

  setEnabled(id: number, enabled: boolean): Observable<UserInfo> {
    return this.http.patch<UserInfo>(`${this.url}/${id}/${enabled ? 'enable' : 'disable'}`, {});
  }
}
