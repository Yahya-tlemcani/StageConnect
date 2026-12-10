import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, Observable, Subject, catchError, finalize, switchMap, takeUntil } from 'rxjs';

import { ApplicationService } from '../../core/application.service';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http-error';
import {
  APPLICATION_STATUS_LABELS,
  Application,
  ApplicationHistoryEntry,
  ApplicationStatus,
} from '../../core/models';

// Reprend les transitions définies par ApplicationStatus côté Spring.
const NEXT_STATUSES: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  SUBMITTED: ['IN_REVIEW', 'REJECTED'],
  IN_REVIEW: ['INTERVIEW', 'REJECTED'],
  INTERVIEW: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

@Component({
  selector: 'app-application-detail',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './application-detail.html',
  styleUrl: './applications.css',
})
export class ApplicationDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly applications = inject(ApplicationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly routeChanged = new Subject<void>();
  private readonly reloadHistory = new Subject<number>();

  protected readonly statusLabels = APPLICATION_STATUS_LABELS;
  protected readonly isStudent = this.auth.hasRole('STUDENT');
  protected readonly canManage = this.auth.hasRole('RECRUITER', 'ADMIN');
  protected readonly application = signal<Application | null>(null);
  protected readonly history = signal<ApplicationHistoryEntry[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly historyError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly downloading = signal(false);
  protected readonly cvError = signal<string | null>(null);
  protected readonly confirmingWithdrawal = signal(false);

  protected readonly nextStatuses = computed(() => {
    const application = this.application();
    return application ? NEXT_STATUSES[application.status] : [];
  });

  protected selectedStatus: ApplicationStatus | '' = '';
  protected comment = '';

  ngOnInit(): void {
    this.reloadHistory.pipe(
      switchMap((id) => {
        this.history.set(null);
        this.historyError.set(null);
        return this.applications.history(id).pipe(
          takeUntil(this.routeChanged),
          catchError((err: unknown) => {
            this.historyError.set(errorMessage(err, 'Impossible de charger l’historique.'));
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((history) => this.history.set(history));

    this.route.paramMap.pipe(
      switchMap((params) => {
        this.routeChanged.next();
        this.application.set(null);
        this.loadError.set(null);
        this.actionError.set(null);
        this.cvError.set(null);
        this.notice.set(null);
        this.resetForm();

        const id = Number(params.get('id'));
        if (!Number.isSafeInteger(id) || id < 1) {
          this.loadError.set('Référence de candidature invalide.');
          return EMPTY;
        }

        return this.applications.get(id).pipe(
          catchError((err: unknown) => {
            this.loadError.set(errorMessage(err, 'Impossible de charger cette candidature.'));
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((application) => {
      this.application.set(application);
      this.loadHistory(application.id);
    });
  }

  protected loadHistory(id: number): void {
    this.reloadHistory.next(id);
  }

  protected saveStatus(application: Application): void {
    const status = this.selectedStatus;
    const comment = this.comment.trim();
    if (!this.canManage || this.saving() || !status || !this.nextStatuses().includes(status)) return;

    if (status === 'REJECTED' && !comment) {
      this.actionError.set('Indiquez le motif du refus.');
      return;
    }

    this.save(this.applications.changeStatus(application.id, status, comment), 'Statut mis à jour.');
  }

  protected withdraw(application: Application): void {
    if (!this.isStudent || this.saving() || !this.confirmingWithdrawal() || !this.nextStatuses().length) return;

    this.save(this.applications.withdraw(application.id), 'Candidature retirée.');
  }

  protected downloadCv(id: number): void {
    if (this.downloading()) return;

    this.downloading.set(true);
    this.cvError.set(null);
    this.applications.downloadCv(id).pipe(
      takeUntil(this.routeChanged),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloading.set(false)),
    ).subscribe({
      next: (pdf) => {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cv-${id}.pdf`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err: unknown) => this.cvError.set(errorMessage(err, 'Impossible de télécharger le CV.')),
    });
  }

  private save(request: Observable<Application>, message: string): void {
    this.saving.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    request.pipe(
      takeUntil(this.routeChanged),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (application) => {
        this.application.set(application);
        this.notice.set(message);
        this.resetForm();
        this.loadHistory(application.id);
      },
      error: (err: unknown) => this.actionError.set(errorMessage(err, 'Impossible de mettre à jour la candidature.')),
    });
  }

  private resetForm(): void {
    this.selectedStatus = '';
    this.comment = '';
    this.confirmingWithdrawal.set(false);
  }
}
