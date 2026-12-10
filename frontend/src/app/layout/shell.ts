import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { ROLE_LABELS, Role } from '../core/models';
import { NotificationService } from '../core/notification.service';

interface NavItem {
  label: string;
  path: string;
}

const DASHBOARD: NavItem = { label: 'Tableau de bord', path: '/dashboard' };

// Les menus sont adaptés au rôle (le backend reste l'autorité qui protège les données)
const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    DASHBOARD,
    { label: 'Offres', path: '/offers' },
    { label: 'Candidatures', path: '/applications' },
    { label: 'Entreprises', path: '/companies' },
    { label: 'Utilisateurs', path: '/users' },
  ],
  RECRUITER: [
    DASHBOARD,
    { label: 'Mes offres', path: '/offers' },
    { label: 'Candidatures reçues', path: '/applications' },
  ],
  STUDENT: [
    DASHBOARD,
    { label: 'Offres de stage', path: '/offers' },
    { label: 'Mes candidatures', path: '/applications' },
  ],
};

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  private auth = inject(AuthService);

  readonly unreadCount = toSignal(inject(NotificationService).unreadCount, { initialValue: 0 });

  user = this.auth.user;
  nav = computed(() => NAV[this.auth.role() ?? 'STUDENT']);
  roleLabel = computed(() => ROLE_LABELS[this.auth.role() ?? 'STUDENT']);
  initials = computed(() => {
    const u = this.user();
    return u ? (u.firstName.charAt(0) + u.lastName.charAt(0)).toUpperCase() : '';
  });

  logout(): void {
    this.auth.logout();
  }
}
