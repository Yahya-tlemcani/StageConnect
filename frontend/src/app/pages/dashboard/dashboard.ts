import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { API_URL } from '../../core/api.config';
import { errorMessage } from '../../core/http-error';
import { APPLICATION_STATUS_LABELS, DashboardData, DashboardPoint } from '../../core/models';

const STATUS_LABELS: Readonly<Partial<Record<string, string>>> = APPLICATION_STATUS_LABELS;

function scaleBars(points: DashboardPoint[]) {
  const max = Math.max(0, ...points.map((point) => point.value));
  return points.map((point) => ({
    ...point,
    percent: max > 0 ? point.value / max * 100 : 0,
  }));
}

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly data = signal<DashboardData | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly months = computed(() => scaleBars(this.data()?.applicationsPerMonth ?? []));
  protected readonly statusLabels = STATUS_LABELS;

  protected readonly breakdowns = computed(() => {
    const data = this.data();
    if (!data) return [];

    const byStatus = {
      id: 'status',
      title: 'Candidatures par statut',
      bars: scaleBars(data.applicationsByStatus),
      empty: 'Aucun statut à afficher.',
    };
    if (data.role === 'STUDENT') return [byStatus];

    return [byStatus, {
      id: 'offers',
      title: 'Offres les plus demandées',
      bars: scaleBars(data.topOffers),
      empty: 'Aucune offre n’a encore reçu de candidature.',
    }];
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    if (this.loading()) return;

    this.error.set(null);
    this.loading.set(true);
    this.http.get<DashboardData>(`${API_URL}/dashboard`).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (data) => this.data.set(data),
      error: (err: unknown) => this.error.set(errorMessage(err, 'Impossible de charger le tableau de bord.')),
    });
  }
}
