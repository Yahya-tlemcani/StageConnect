import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_URL } from './api.config';
import { AuthResponse, RegisterPayload, Role, UserInfo } from './models';

const TOKEN_KEY = 'sc_token';
const USER_KEY = 'sc_user';

interface Session {
  token: string;
  user: UserInfo;
}

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : la session ne survivra pas au rechargement */
  }
}

function safeRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* rien à faire */
  }
}

// Lit la date d'expiration dans le jeton, sans le vérifier (la vérification reste côté serveur)
function isExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function loadSession(): Session | null {
  const token = safeGet(TOKEN_KEY);
  const rawUser = safeGet(USER_KEY);
  if (!token || !rawUser || isExpired(token)) {
    safeRemove(TOKEN_KEY);
    safeRemove(USER_KEY);
    return null;
  }
  try {
    return { token, user: JSON.parse(rawUser) as UserInfo };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private session = signal<Session | null>(loadSession());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly role = computed<Role | null>(() => this.session()?.user.role ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, { email, password }).pipe(
      tap((res) => {
        safeSet(TOKEN_KEY, res.token);
        safeSet(USER_KEY, JSON.stringify(res.user));
        this.session.set({ token: res.token, user: res.user });
      })
    );
  }

  register(payload: RegisterPayload): Observable<UserInfo> {
    return this.http.post<UserInfo>(`${API_URL}/auth/register`, payload);
  }

  updateCurrentUser(user: UserInfo): void {
    const current = this.session();
    if (!current || current.user.id !== user.id) return;

    this.session.set({ ...current, user });
    safeSet(USER_KEY, JSON.stringify(user));
  }

  logout(): void {
    safeRemove(TOKEN_KEY);
    safeRemove(USER_KEY);
    this.session.set(null);
    this.router.navigate(['/login']);
  }

  hasRole(...roles: Role[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }
}
