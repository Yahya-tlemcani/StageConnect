import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.css',
})
export class AuthPage {
  private fb = inject(NonNullableFormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly mode = this.route.snapshot.data['mode'] as 'login' | 'register';

  loading = signal(false);
  error = signal<string | null>(null);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  registerForm = this.fb.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    school: [''],
    fieldOfStudy: [''],
  });

  // Comptes de la démonstration (pratique pour la soutenance)
  readonly demos = [
    { label: 'Administrateur', email: 'admin@stageconnect.ma', password: 'Admin@123' },
    { label: 'Recruteur', email: 'recruteur@technova.ma', password: 'Recruiter@123' },
    { label: 'Étudiant', email: 'sara@student.ma', password: 'Student@123' },
  ];

  fillDemo(email: string, password: string): void {
    this.loginForm.setValue({ email, password });
    this.error.set(null);
  }

  submitLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const { email, password } = this.loginForm.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(email, password).subscribe({
      next: () => this.goAfterLogin(),
      error: (err: HttpErrorResponse) => this.fail(err),
    });
  }

  submitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    const payload = this.registerForm.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    // Inscription puis connexion automatique
    this.auth
      .register(payload)
      .pipe(switchMap(() => this.auth.login(payload.email, payload.password)))
      .subscribe({
        next: () => this.goAfterLogin(),
        error: (err: HttpErrorResponse) => this.fail(err),
      });
  }

  private goAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    // On n'accepte qu'un chemin interne, jamais une adresse externe
    const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//');
    this.router.navigateByUrl(safe ? returnUrl : '/dashboard');
  }

  private fail(err: HttpErrorResponse): void {
    this.loading.set(false);
    if (err.status === 0) {
      this.error.set('Le serveur est injoignable. Vérifiez que le backend est démarré.');
      return;
    }
    const body = err.error;
    if (body?.fieldErrors) {
      this.error.set((Object.values(body.fieldErrors) as string[]).join(' '));
      return;
    }
    this.error.set(body?.message ?? 'Une erreur est survenue. Réessayez.');
  }
}