import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { errorMessage } from '../../core/http-error';
import { UserNotification } from '../../core/models';
import { NotificationService } from '../../core/notification.service';

@Component({
  selector: 'app-notification-list',
  imports: [DatePipe, RouterLink],
  templateUrl: './notification-list.html',
  styleUrl: './notification-list.css',
})
export class NotificationList implements OnInit {
  private readonly service = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly notifications = signal<UserNotification[] | null>(null);
  protected readonly hasUnread = computed(() => this.notifications()?.some((item) => !item.read) ?? false);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    if (this.loading() || this.saving()) return;

    this.error.set(null);
    this.loading.set(true);
    this.service.list().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (items) => this.notifications.set(items),
      error: (err: unknown) => this.error.set(errorMessage(err, 'Impossible de charger les notifications.')),
    });
  }

  protected destination(item: UserNotification): string | null {
    const link = item.link;
    return link && /^\/(applications|offers)\/[1-9]\d*$/.test(link) ? link : null;
  }

  protected read(item: UserNotification): void {
    if (this.loading() || this.saving() || item.read) return;

    this.error.set(null);
    this.saving.set(true);
    this.service.markRead(item.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (updated) => {
        this.notifications.update((items) => items?.map((entry) => entry.id === updated.id ? updated : entry) ?? null);
        const link = this.destination(updated);
        if (link) void this.router.navigateByUrl(link);
      },
      error: (err: unknown) => this.error.set(errorMessage(err, 'Impossible de marquer la notification comme lue.')),
    });
  }

  protected readAll(): void {
    if (this.loading() || this.saving() || !this.hasUnread()) return;

    this.error.set(null);
    this.saving.set(true);
    this.service.markAllRead().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: () => this.notifications.update((items) => items?.map((item) => ({ ...item, read: true })) ?? null),
      error: (err: unknown) => this.error.set(errorMessage(err, 'Impossible de marquer les notifications comme lues.')),
    });
  }
}
