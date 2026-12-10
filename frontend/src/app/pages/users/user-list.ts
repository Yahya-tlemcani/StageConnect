import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http-error';
import { ROLE_LABELS, UserInfo } from '../../core/models';
import { UserService } from '../../core/user.service';

@Component({
  selector: 'app-user-list',
  imports: [RouterLink],
  templateUrl: './user-list.html',
  styleUrl: './users.css',
})
export class UserList implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly currentUser = this.auth.user;
  protected readonly users = signal<UserInfo[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly pendingId = signal<number | null>(null);
  protected readonly confirmDisableId = signal<number | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.loadError.set(null);
    this.userService.list().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (users) => this.users.set([...users].sort((a, b) =>
        a.lastName.localeCompare(b.lastName, 'fr') || a.firstName.localeCompare(b.firstName, 'fr'),
      )),
      error: (err: unknown) => this.loadError.set(errorMessage(err, 'Impossible de charger les utilisateurs.')),
    });
  }

  protected setEnabled(user: UserInfo, enabled: boolean): void {
    if (this.pendingId() !== null || user.id === this.currentUser()?.id) return;
    if (!enabled && this.confirmDisableId() !== user.id) return;

    this.pendingId.set(user.id);
    this.confirmDisableId.set(null);
    this.actionError.set(null);
    this.notice.set(null);
    this.userService.setEnabled(user.id, enabled).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pendingId.set(null)),
    ).subscribe({
      next: (updated) => {
        this.users.update((users) => users.map((item) => item.id === updated.id ? updated : item));
        const state = updated.enabled ? 'activé' : 'désactivé';
        this.notice.set(`Le compte de ${updated.firstName} ${updated.lastName} est ${state}.`);
      },
      error: (err: unknown) => this.actionError.set(errorMessage(err, 'Impossible de modifier l’état du compte.')),
    });
  }
}
