import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize, skip, switchMap, takeUntil } from 'rxjs';

import { CompanyService } from '../../core/company.service';
import { errorMessage } from '../../core/http-error';
import { CompanyPayload } from '../../core/models';

const LIMITS: Record<keyof CompanyPayload, number> = {
  name: 100,
  sector: 100,
  city: 100,
  website: 200,
  description: 2000,
};

@Component({
  selector: 'app-company-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './company-form.html',
  styleUrl: './companies.css',
})
export class CompanyForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly companyService = inject(CompanyService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly id = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly limits = LIMITS;
  protected readonly fields = [
    { name: 'name', label: 'Nom', required: true },
    { name: 'sector', label: 'Secteur', required: false },
    { name: 'city', label: 'Ville', required: false },
    { name: 'website', label: 'Site web', required: false },
    { name: 'description', label: 'Description', required: false },
  ] as const;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(LIMITS.name)]],
    sector: ['', Validators.maxLength(LIMITS.sector)],
    city: ['', Validators.maxLength(LIMITS.city)],
    website: ['', Validators.maxLength(LIMITS.website)],
    description: ['', Validators.maxLength(LIMITS.description)],
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(
      switchMap((params) => {
        this.form.reset();
        this.loadError.set(null);
        this.saveError.set(null);

        const rawId = params.get('id');
        const id = rawId === null ? null : Number(rawId);
        this.id.set(id);
        this.loading.set(id !== null);
        if (id === null) return EMPTY;

        if (!Number.isSafeInteger(id) || id < 1) {
          this.loadError.set('Référence d’entreprise invalide.');
          this.loading.set(false);
          return EMPTY;
        }

        return this.companyService.get(id).pipe(
          catchError((err: unknown) => {
            this.loadError.set(errorMessage(err, 'Impossible de charger l’entreprise.'));
            this.loading.set(false);
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((company) => {
      this.form.reset({
        name: company.name,
        sector: company.sector ?? '',
        city: company.city ?? '',
        website: company.website ?? '',
        description: company.description ?? '',
      });
      this.loading.set(false);
    });
  }

  protected fieldError(field: keyof CompanyPayload): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.invalid) return null;

    return control.hasError('maxlength')
      ? `Limitez ce champ à ${LIMITS[field]} caractères.`
      : 'Saisissez le nom de l’entreprise.';
  }

  protected submit(): void {
    if (this.loading() || this.saving() || this.loadError()) return;

    this.saveError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { name, sector, city, website, description } = this.form.getRawValue();
    const payload: CompanyPayload = {
      name: name.trim(),
      sector: sector.trim() || null,
      city: city.trim() || null,
      website: website.trim() || null,
      description: description.trim() || null,
    };
    const id = this.id();
    this.saving.set(true);
    const request = id === null ? this.companyService.create(payload) : this.companyService.update(id, payload);
    request.pipe(
      takeUntil(this.route.paramMap.pipe(skip(1))),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: () => void this.router.navigate(['/companies']),
      error: (err: unknown) => this.saveError.set(errorMessage(err, 'Impossible d’enregistrer l’entreprise.')),
    });
  }
}
