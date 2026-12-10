import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { ApplicationService } from '../../core/application.service';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http-error';
import { APPLICATION_STATUS_LABELS, Application, Page } from '../../core/models';

@Component({
  selector: 'app-application-list',
  imports: [DatePipe, RouterLink],
  styleUrl: './applications.css',
  template: `
    <h2>{{ title }}</h2>

    @if (loading()) {
      <p role="status">Chargement des candidatures…</p>
    } @else if (error(); as message) {
      <p class="alert alert-error" role="alert">{{ message }}</p>
      <button class="btn btn-quiet" type="button" (click)="load(requestedPage)">
        Réessayer
      </button>
    } @else if (result(); as page) {
      @if (page.content.length === 0) {
        <p>Aucune candidature à afficher.</p>
      } @else {
        <ul class="application-list surface">
          @for (application of page.content; track application.id) {
            <li class="application-row">
              <div>
                <a [routerLink]="['/applications', application.id]">{{ application.offerTitle }}</a>
                <p class="meta">
                  {{ application.companyName }}
                  @if (!isStudent) {
                    · {{ application.studentName }}
                  }
                  · {{ application.createdAt | date: 'dd/MM/yyyy' }}
                </p>
              </div>
              <span class="badge">{{ statusLabels[application.status] }}</span>
            </li>
          }
        </ul>

        @if (page.totalPages > 1) {
          <nav class="actions" aria-label="Pagination des candidatures">
            <button class="btn btn-quiet" type="button"
                    [disabled]="page.first" (click)="load(page.page - 1)">
              Précédente
            </button>
            <span>Page {{ page.page + 1 }} sur {{ page.totalPages }}</span>
            <button class="btn btn-quiet" type="button"
                    [disabled]="page.last" (click)="load(page.page + 1)">
              Suivante
            </button>
          </nav>
        }
      }
    }
  `,
})
export class ApplicationList implements OnInit {
  private readonly applications = inject(ApplicationService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isStudent = this.auth.hasRole('STUDENT');
  protected readonly title = this.isStudent
    ? 'Mes candidatures'
    : this.auth.hasRole('RECRUITER')
      ? 'Candidatures reçues'
      : 'Candidatures';

  protected readonly statusLabels = APPLICATION_STATUS_LABELS;
  protected readonly result = signal<Page<Application> | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected requestedPage = 0;

  ngOnInit(): void {
    this.load(0);
  }

  protected load(page: number): void {
    if (this.loading()) return;

    this.requestedPage = page;
    this.loading.set(true);
    this.error.set(null);

    this.applications.list(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.result.set(result);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(errorMessage(err, 'Impossible de charger les candidatures.'));
          this.loading.set(false);
        },
      });
  }
}
