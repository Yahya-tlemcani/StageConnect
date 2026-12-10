import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, Subject, catchError, fromEvent, interval, map, merge, of, switchMap, tap } from 'rxjs';

import { API_URL } from './api.config';
import { UserNotification } from './models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/notifications`;
  private readonly reads = new Subject<void>();

  readonly unreadCount = merge(of(null), interval(30_000), fromEvent(window, 'focus'), this.reads).pipe(
    switchMap(() => this.http.get<{ count: number }>(`${this.url}/unread-count`).pipe(
      map(({ count }) => count),
      catchError(() => EMPTY),
    )),
  );

  list(): Observable<UserNotification[]> {
    return this.http.get<UserNotification[]>(this.url);
  }

  markRead(id: number): Observable<UserNotification> {
    return this.http.patch<UserNotification>(`${this.url}/${id}/read`, {}).pipe(
      tap(() => this.reads.next()),
    );
  }

  markAllRead(): Observable<void> {
    return this.http.patch<void>(`${this.url}/read-all`, {}).pipe(
      tap(() => this.reads.next()),
    );
  }
}
