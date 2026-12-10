import { formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize, forkJoin, of, skip, switchMap, takeUntil } from 'rxjs';

import { AuthService } from '../../../core/auth.service';
import { CompanyService } from '../../../core/company.service';
import { errorMessage } from '../../../core/http-error';
import { Company, OFFER_TYPE_LABELS, OfferPayload, OfferType } from '../../../core/models';
import { OfferService, canManageOffer } from '../../../core/offer.service';

const FIELD_MESSAGES: Record<keyof OfferPayload, string> = {
  title: 'Saisissez un titre de 150 caractères maximum.',
  description: 'Saisissez une description de 4 000 caractères maximum.',
  city: 'Saisissez une ville.',
  type: 'Choisissez un type de stage.',
  durationMonths: 'Saisissez un nombre entier de mois entre 1 et 24.',
  requiredSkills: 'Limitez les compétences à 1 000 caractères.',
  positions: 'Saisissez un nombre entier de places supérieur ou égal à 1.',
  deadline: 'Choisissez une date limite à partir d’aujourd’hui.',
  companyId: 'Choisissez une entreprise.',
};

@Component({
  selector: 'app-offer-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './offer-form.html',
  styleUrl: './offer-form.css',
})
export class OfferForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly offers = inject(OfferService);
  private readonly companyService = inject(CompanyService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAdmin = this.auth.hasRole('ADMIN');
  protected readonly companyName = this.auth.user()?.companyName;
  protected readonly companies = signal<Company[]>([]);
  protected readonly typeOptions = Object.entries(OFFER_TYPE_LABELS);
  protected readonly today = formatDate(Date.now(), 'yyyy-MM-dd', 'en-US');
  protected readonly offerId = signal<number | null>(null);
  protected readonly backLink = computed(() => {
    const id = this.offerId();
    return id === null ? ['/offers'] : ['/offers', id];
  });
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);
  private readonly serverFieldErrors = signal<Partial<Record<keyof OfferPayload, string>>>({});

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
    description: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(4000)]],
    city: ['', [Validators.required, Validators.pattern(/\S/)]],
    type: this.fb.control<OfferType | ''>('', Validators.required),
    durationMonths: new FormControl<number | null>(3, [
      Validators.required, Validators.min(1), Validators.max(24), Validators.pattern(/^\d+$/),
    ]),
    requiredSkills: ['', Validators.maxLength(1000)],
    positions: new FormControl<number | null>(1, [
      Validators.required, Validators.min(1), Validators.max(2147483647), Validators.pattern(/^\d+$/),
    ]),
    deadline: ['', [
      Validators.required,
      (control) => control.value < this.today ? { pastDate: true } : null,
    ]],
    companyId: new FormControl<number | null>(null, this.isAdmin ? Validators.required : null),
  });

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.serverFieldErrors.set({});
      this.submitError.set(null);
    });

    this.route.paramMap.pipe(
      switchMap((params) => {
        this.loading.set(true);
        this.loadError.set(null);
        this.form.reset({ durationMonths: 3, positions: 1 });
        const rawId = params.get('id');
        const id = rawId === null ? null : Number(rawId);
        this.offerId.set(null);

        if (id !== null && (!Number.isSafeInteger(id) || id < 1)) {
          this.loadError.set('Référence d’offre invalide.');
          this.loading.set(false);
          return EMPTY;
        }

        this.offerId.set(id);
        if (!this.isAdmin && this.auth.user()?.companyId == null) {
          this.loadError.set('Votre compte n’est rattaché à aucune entreprise.');
          this.loading.set(false);
          return EMPTY;
        }

        return forkJoin({
          offer: id === null ? of(null) : this.offers.get(id),
          companies: this.isAdmin ? this.companyService.list() : of([]),
        }).pipe(
          catchError((err: unknown) => {
            this.loadError.set(errorMessage(err, 'Impossible de charger le formulaire.'));
            this.loading.set(false);
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ offer, companies }) => {
      this.loading.set(false);
      if (offer && !canManageOffer(offer, this.auth.user())) {
        this.loadError.set('Vous ne pouvez modifier que les offres de votre entreprise.');
        return;
      }
      if (offer?.status === 'CLOSED') {
        this.loadError.set('Une offre clôturée ne peut plus être modifiée.');
        return;
      }

      this.companies.set(companies);
      if (offer) {
        this.form.reset({
          title: offer.title,
          description: offer.description,
          city: offer.city,
          type: offer.type,
          durationMonths: offer.durationMonths,
          requiredSkills: offer.requiredSkills ?? '',
          positions: offer.positions,
          deadline: offer.deadline,
          companyId: offer.companyId,
        });
      }
    });
  }

  protected fieldError(field: keyof OfferPayload): string | null {
    const control = this.form.controls[field];
    return this.serverFieldErrors()[field] ?? (control.touched && control.invalid ? FIELD_MESSAGES[field] : null);
  }

  protected submit(): void {
    if (this.loading() || this.saving() || this.loadError()) return;

    this.form.markAllAsTouched();
    const { type, durationMonths, positions, ...fields } = this.form.getRawValue();
    if (this.form.invalid || !type || durationMonths === null || positions === null) return;

    const payload: OfferPayload = {
      ...fields,
      title: fields.title.trim(),
      city: fields.city.trim(),
      description: fields.description.trim(),
      requiredSkills: fields.requiredSkills.trim() || null,
      type,
      durationMonths,
      positions,
      companyId: this.isAdmin ? fields.companyId : null,
    };
    this.submitError.set(null);
    this.serverFieldErrors.set({});
    this.saving.set(true);

    const id = this.offerId();
    const request = id === null ? this.offers.create(payload) : this.offers.update(id, payload);
    request.pipe(
      takeUntil(this.route.paramMap.pipe(skip(1))),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (saved) => void this.router.navigate(['/offers', saved.id]),
      error: (err: unknown) => {
        const fieldErrors = err instanceof HttpErrorResponse ? err.error?.fieldErrors : null;
        if (fieldErrors && Object.keys(fieldErrors).length) {
          this.serverFieldErrors.set(fieldErrors);
          this.submitError.set('Corrigez les champs indiqués puis réessayez.');
        } else {
          this.submitError.set(errorMessage(err, 'Impossible d’enregistrer l’offre.'));
        }
      },
    });
  }
}
