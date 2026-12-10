import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { ApplicationService } from '../../../core/application.service';
import { AuthService } from '../../../core/auth.service';
import { errorMessage } from '../../../core/http-error';
import {
  APPLICATION_STATUS_LABELS,
  Application,
  OFFER_STATUS_LABELS,
  OFFER_TYPE_LABELS,
  Offer,
} from '../../../core/models';
import { OfferService, canManageOffer } from '../../../core/offer.service';

const MAX_CV_SIZE = 5 * 1024 * 1024;

@Component({
  selector: 'app-offer-detail',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './offer-detail.html',
  styleUrl: './offer-detail.css',
})
export class OfferDetail implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(NonNullableFormBuilder);
  private offers = inject(OfferService);
  private applications = inject(ApplicationService);
  private auth = inject(AuthService);

  readonly typeLabels = OFFER_TYPE_LABELS;
  readonly statusLabels = OFFER_STATUS_LABELS;
  readonly appLabels = APPLICATION_STATUS_LABELS;

  private readonly id = Number(this.route.snapshot.paramMap.get('id'));

  offer = signal<Offer | null>(null);
  loadError = signal<string | null>(null);
  myApplication = signal<Application | null>(null);

  isStudent = computed(() => this.auth.hasRole('STUDENT'));

  // Gestion réservée à l'admin et au recruteur de l'entreprise (le backend revérifie)
  canManage = computed(() => {
    const offer = this.offer();
    return offer !== null && canManageOffer(offer, this.auth.user());
  });

  isOpen = computed(() => {
    const o = this.offer();
    if (!o || o.status !== 'PUBLISHED') return false;
    return new Date(o.deadline + 'T23:59:59').getTime() >= Date.now();
  });

  skills = computed(() =>
    (this.offer()?.requiredSkills ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  // ----- Candidature -----
  form = this.fb.group({
    coverLetter: ['', Validators.maxLength(4000)],
  });
  file = signal<File | null>(null);
  fileError = signal<string | null>(null);
  submitting = signal(false);
  formError = signal<string | null>(null);
  success = signal<string | null>(null);

  // ----- Gestion de l'offre -----
  busy = signal(false);
  notice = signal<string | null>(null);
  actionError = signal<string | null>(null);
  confirmingDelete = signal(false);

  ngOnInit(): void {
    this.offers.get(this.id).subscribe({
      next: (o) => this.offer.set(o),
      error: () => this.loadError.set("Cette offre n'existe pas ou n'est plus accessible."),
    });

    if (this.auth.hasRole('STUDENT')) {
      this.applications.findForOffer(this.id).subscribe({
        next: (page) => this.myApplication.set(page.content[0] ?? null),
        error: () => {
          /* l'état sera découvert à l'envoi : le serveur refuse les doublons */
        },
      });
    }
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const f = input.files?.[0] ?? null;
    this.fileError.set(null);

    if (!f) {
      this.file.set(null);
      return;
    }
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      this.fileError.set('Le CV doit être un fichier PDF.');
      this.file.set(null);
      input.value = '';
      return;
    }
    if (f.size > MAX_CV_SIZE) {
      this.fileError.set('Le CV ne doit pas dépasser 5 Mo.');
      this.file.set(null);
      input.value = '';
      return;
    }
    this.file.set(f);
  }

  apply(): void {
    const cv = this.file();
    if (!cv) {
      this.fileError.set('Ajoutez votre CV au format PDF.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.formError.set(null);

    this.applications.apply(this.id, this.form.getRawValue().coverLetter, cv).subscribe({
      next: (app) => {
        this.myApplication.set(app);
        this.success.set('Candidature envoyée. Le recruteur a été notifié.');
        this.submitting.set(false);
      },
      error: (err) => {
        this.formError.set(errorMessage(err));
        this.submitting.set(false);
      },
    });
  }

  publish(): void {
    this.runAction(() => this.offers.publish(this.id), 'Offre publiée.');
  }

  close(): void {
    this.runAction(() => this.offers.close(this.id), 'Offre clôturée.');
  }

  remove(): void {
    this.busy.set(true);
    this.actionError.set(null);
    this.offers.delete(this.id).subscribe({
      next: () => this.router.navigate(['/offers']),
      error: (err) => {
        this.actionError.set(errorMessage(err));
        this.confirmingDelete.set(false);
        this.busy.set(false);
      },
    });
  }

  private runAction(call: () => ReturnType<OfferService['publish']>, message: string): void {
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (o) => {
        this.offer.set(o);
        this.notice.set(message);
        this.busy.set(false);
      },
      error: (err) => {
        this.actionError.set(errorMessage(err));
        this.busy.set(false);
      },
    });
  }
}
