import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';

import { AuthService } from '../../../core/auth.service';
import {
  OFFER_STATUS_LABELS,
  OFFER_TYPE_LABELS,
  Offer,
  OfferStatus,
  OfferType,
  Page,
} from '../../../core/models';
import { OfferService } from '../../../core/offer.service';

@Component({
  selector: 'app-offer-list',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './offer-list.html',
  styleUrl: './offer-list.css',
})
export class OfferList {
  private fb = inject(NonNullableFormBuilder);
  private offers = inject(OfferService);
  private auth = inject(AuthService);

  readonly typeLabels = OFFER_TYPE_LABELS;
  readonly statusLabels = OFFER_STATUS_LABELS;
  readonly typeOptions = (Object.keys(OFFER_TYPE_LABELS) as OfferType[]).map((value) => ({
    value,
    label: OFFER_TYPE_LABELS[value],
  }));
  readonly statusOptions = (Object.keys(OFFER_STATUS_LABELS) as OfferStatus[]).map((value) => ({
    value,
    label: OFFER_STATUS_LABELS[value],
  }));

  readonly isStaff = computed(() => this.auth.hasRole('ADMIN', 'RECRUITER'));
  readonly isRecruiter = computed(() => this.auth.hasRole('RECRUITER'));
  readonly canCreate = computed(() =>
    this.auth.hasRole('ADMIN') || (this.isRecruiter() && this.auth.user()?.companyId != null),
  );

  readonly pageSize = 8;

  filters = this.fb.group({
    keyword: this.fb.control(''),
    type: this.fb.control<OfferType | ''>(''),
    status: this.fb.control<OfferStatus | ''>(''),
    city: this.fb.control(''),
    mine: this.fb.control(this.auth.hasRole('RECRUITER')),
    sort: this.fb.control('createdAt:desc'),
  });

  page = signal(0);
  result = signal<Page<Offer> | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  private reload$ = new Subject<void>();

  constructor() {
    // switchMap annule la requête précédente si l'utilisateur change de filtre rapidement
    this.reload$
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(() =>
          this.offers
            .search({ ...this.filters.getRawValue(), page: this.page(), size: this.pageSize })
            .pipe(
              catchError(() => {
                this.error.set('Impossible de charger les offres. Vérifiez que le backend est démarré.');
                return of(null);
              })
            )
        ),
        takeUntilDestroyed()
      )
      .subscribe((res) => {
        if (res) this.result.set(res);
        this.loading.set(false);
      });

    // Chaque changement de filtre revient à la première page (avec un léger délai pendant la frappe)
    this.filters.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => {
        this.page.set(0);
        this.reload$.next();
      });

    this.reload$.next();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.reload$.next();
  }

  resetFilters(): void {
    this.filters.reset(); // revient aux valeurs initiales
  }

  hasActiveFilters(): boolean {
    const f = this.filters.getRawValue();
    return !!(f.keyword.trim() || f.type || f.status || f.city.trim());
  }

  daysLeft(deadline: string): number {
    const end = new Date(deadline + 'T23:59:59');
    return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  }

  isUrgent(o: Offer): boolean {
    const d = this.daysLeft(o.deadline);
    return o.status === 'PUBLISHED' && d >= 0 && d <= 7;
  }

  urgentText(o: Offer): string {
    const d = this.daysLeft(o.deadline);
    if (d === 0) return 'Dernier jour pour postuler';
    return `Plus que ${d} jour${d > 1 ? 's' : ''}`;
  }
}
