import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { CompanyService } from '../../core/company.service';
import { errorMessage } from '../../core/http-error';
import { Company } from '../../core/models';

@Component({
  selector: 'app-company-list',
  imports: [RouterLink],
  styleUrl: './companies.css',
  template: `
    <header class="heading">
      <h2>Entreprises</h2>
      <a class="btn btn-primary" routerLink="/companies/new">Nouvelle entreprise</a>
    </header>

    @if (loading()) {
      <p role="status">Chargement des entreprises…</p>
    } @else if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
      <button class="btn btn-quiet" type="button" (click)="load()">Réessayer</button>
    } @else if (companies().length === 0) {
      <p>Aucune entreprise enregistrée.</p>
    } @else {
      <ul class="company-list surface">
        @for (company of companies(); track company.id) {
          <li class="company-row">
            <div>
              <h3>{{ company.name }}</h3>
              @if (company.sector || company.city) {
                <p class="meta">
                  {{ company.sector }}@if (company.sector && company.city) { · }{{ company.city }}
                </p>
              }
              @if (company.website) {
                <p class="meta">{{ company.website }}</p>
              }
              @if (company.description) {
                <p class="description">{{ company.description }}</p>
              }
            </div>
            <a class="btn btn-quiet" [routerLink]="['/companies', company.id, 'edit']"
               [attr.aria-label]="'Modifier ' + company.name">Modifier</a>
          </li>
        }
      </ul>
    }
  `,
})
export class CompanyList implements OnInit {
  private readonly companyService = inject(CompanyService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly companies = signal<Company[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.error.set(null);
    this.companyService.list().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (companies) => this.companies.set(
        [...companies].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
      ),
      error: (err: unknown) => this.error.set(errorMessage(err, 'Impossible de charger les entreprises.')),
    });
  }
}
