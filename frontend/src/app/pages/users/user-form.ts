import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, filter, finalize, skip, switchMap, takeUntil } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { CompanyService } from '../../core/company.service';
import { errorMessage } from '../../core/http-error';
import { Company, ROLE_LABELS, Role, UserUpdatePayload } from '../../core/models';
import { UserService } from '../../core/user.service';

const NON_BLANK = [Validators.required, Validators.pattern(/\S/)];

@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-form.html',
  styleUrl: './users.css',
})
export class UserForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly companyService = inject(CompanyService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly id = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly companies = signal<Company[] | null>(null);
  protected readonly loadingCompanies = signal(false);
  protected readonly companyError = signal<string | null>(null);
  protected readonly roleOptions = Object.entries(ROLE_LABELS);

  protected readonly form = this.fb.group({
    firstName: ['', NON_BLANK],
    lastName: ['', NON_BLANK],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [...NON_BLANK, Validators.minLength(8), Validators.maxLength(100)]],
    role: this.fb.control<Role>('STUDENT'),
    companyId: new FormControl<number | null>(null),
    school: [''],
    fieldOfStudy: [''],
  });
  protected readonly role = toSignal(this.form.controls.role.valueChanges, { initialValue: 'STUDENT' as Role });

  ngOnInit(): void {
    this.form.controls.role.valueChanges.pipe(
      filter((role) => role === 'RECRUITER' && this.companies() === null && !this.companyError()),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => this.loadCompanies());

    this.route.paramMap.pipe(
      switchMap((params) => {
        this.loadError.set(null);
        this.saveError.set(null);
        this.form.reset();
        const rawId = params.get('id');
        const id = rawId === null ? null : Number(rawId);
        this.id.set(id);
        this.loading.set(id !== null);
        if (id === null) {
          this.form.enable();
          return EMPTY;
        }

        if (!Number.isSafeInteger(id) || id < 1) {
          this.loadError.set('Référence d’utilisateur invalide.');
          this.loading.set(false);
          return EMPTY;
        }

        return this.userService.get(id).pipe(
          catchError((err: unknown) => {
            this.loadError.set(errorMessage(err, 'Impossible de charger cet utilisateur.'));
            this.loading.set(false);
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((user) => {
      this.form.controls.email.disable();
      this.form.controls.password.disable();
      if (user.id === this.auth.user()?.id) {
        this.form.controls.role.disable();
      } else {
        this.form.controls.role.enable();
      }
      this.form.reset({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
        school: user.school ?? '',
        fieldOfStudy: user.fieldOfStudy ?? '',
      });
      this.loading.set(false);
    });
  }

  protected loadCompanies(): void {
    if (this.loadingCompanies()) return;

    this.loadingCompanies.set(true);
    this.companyError.set(null);
    this.companyService.list().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingCompanies.set(false)),
    ).subscribe({
      next: (companies) => this.companies.set([...companies].sort((a, b) => a.name.localeCompare(b.name, 'fr'))),
      error: (err: unknown) => this.companyError.set(errorMessage(err, 'Impossible de charger les entreprises.')),
    });
  }

  protected submit(): void {
    if (this.loading() || this.saving() || this.loadError()) return;

    this.saveError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { firstName, lastName, email, password, role, companyId, school, fieldOfStudy } = this.form.getRawValue();
    if (role === 'RECRUITER' && !this.companies()?.some((company) => company.id === companyId)) return;

    const payload: UserUpdatePayload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      role,
      companyId: role === 'RECRUITER' ? companyId : null,
      school: role === 'STUDENT' ? school.trim() || null : null,
      fieldOfStudy: role === 'STUDENT' ? fieldOfStudy.trim() || null : null,
    };

    const id = this.id();
    this.saving.set(true);
    const request = id === null
      ? this.userService.create({ ...payload, email: email.trim(), password })
      : this.userService.update(id, payload);
    request.pipe(
      takeUntil(this.route.paramMap.pipe(skip(1))),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (saved) => {
        if (saved.id === this.auth.user()?.id) this.auth.updateCurrentUser(saved);
        void this.router.navigate(['/users']);
      },
      error: (err: unknown) => this.saveError.set(errorMessage(err, 'Impossible d’enregistrer cet utilisateur.')),
    });
  }
}
