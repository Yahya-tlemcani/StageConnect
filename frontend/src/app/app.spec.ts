import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { App } from './app';
import { routes } from './app.routes';
import { API_URL } from './core/api.config';
import { AuthService } from './core/auth.service';
import { Application, Company, DashboardData, Offer, Role, UserInfo, UserNotification } from './core/models';

const application: Application = {
  id: 7,
  offerId: 42,
  offerTitle: 'Stage Angular',
  companyName: 'Technova',
  studentId: 12,
  studentName: 'Sara Test',
  studentEmail: 'sara@example.test',
  status: 'SUBMITTED',
  coverLetter: null,
  hasCv: true,
  aiScore: null,
  aiSummary: null,
  createdAt: '2026-12-09T10:00:00',
  updatedAt: '2026-12-09T10:00:00',
};

const offer: Offer = {
  id: 42,
  title: 'Stage Angular',
  description: 'Développer le portail interne.',
  city: 'Fès',
  type: 'PFE',
  durationMonths: 3,
  requiredSkills: null,
  positions: 1,
  deadline: '2099-06-30',
  status: 'DRAFT',
  companyId: 9,
  companyName: 'Technova',
  createdAt: '2026-12-09T10:00:00',
};

const company: Company = {
  id: 9,
  name: 'Technova',
  sector: null,
  city: 'Fès',
  website: null,
  description: null,
};

const recruiter: UserInfo = {
  id: 10,
  email: 'recruiter@example.test',
  firstName: 'Sam',
  lastName: 'Test',
  role: 'RECRUITER',
  enabled: true,
  companyId: company.id,
  companyName: company.name,
  school: null,
  fieldOfStudy: null,
  createdAt: offer.createdAt,
};

const notificationsUrl = `${API_URL}/notifications`;
const unreadUrl = `${notificationsUrl}/unread-count`;
const notification: UserNotification = {
  id: 4,
  message: 'Nouvelle candidature pour Stage Angular.',
  read: false,
  link: '/applications/7',
  createdAt: application.createdAt,
};

describe('App', () => {
  const loggedIn = signal(false);
  const role = signal<Role>('STUDENT');
  const user = signal<UserInfo | null>(null);
  let verifyUnreadRequests: boolean;

  beforeEach(async () => {
    loggedIn.set(false);
    role.set('STUDENT');
    user.set(null);
    verifyUnreadRequests = false;
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([(request, next) =>
          request.url === unreadUrl && !verifyUnreadRequests
            ? of(new HttpResponse({ body: { count: 0 } }))
            : next(request),
        ])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: loggedIn,
            user,
            role,
            hasRole: (...roles: Role[]) => roles.includes(role()),
          },
        },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it.each(['/offers', '/offres'])('opens the offer list inside the shell from %s', async (url) => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create('/dashboard');

    await harness.navigateByUrl(url);

    expect(TestBed.inject(Router).url).toBe('/offers');
    expect(harness.routeNativeElement?.querySelector('app-offer-list')).not.toBeNull();
  });

  it('opens the offer detail inside the shell', async () => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create('/offers/42');

    expect(TestBed.inject(Router).url).toBe('/offers/42');
    expect(harness.routeNativeElement?.querySelector('app-offer-detail')).not.toBeNull();
  });

  it('redirects visitors to login with the offer list as their return URL', async () => {
    await RouterTestingHarness.create('/offres');

    const router = TestBed.inject(Router);
    const login = router.parseUrl(router.url);
    expect(login.root.children['primary'].segments.map((segment) => segment.path)).toEqual(['login']);
    expect(login.queryParams['returnUrl']).toBe('/offers');
  });

  it('loads a page of applications and links to the application detail', async () => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create('/applications');
    const http = TestBed.inject(HttpTestingController);

    http.expectOne(`${API_URL}/applications?page=0&size=10`).flush({
      content: [application], page: 0, size: 10, totalElements: 11, totalPages: 2, first: true, last: false,
    });
    harness.detectChanges();

    const list = harness.routeNativeElement?.querySelector('app-application-list');
    expect(list?.querySelector('a')?.getAttribute('href')).toBe('/applications/7');
    expect(list?.textContent).toContain('Mes candidatures');
    list?.querySelectorAll('button')[1].click();
    http.expectOne(`${API_URL}/applications?page=1&size=10`).flush({
      content: [{ ...application, id: 8 }], page: 1, size: 10, totalElements: 11, totalPages: 2,
      first: false, last: true,
    });
    harness.detectChanges();
    expect(list?.querySelector('a')?.getAttribute('href')).toBe('/applications/8');
    http.verify();
  });

  it('updates a recruiter status and refreshes its history', async () => {
    loggedIn.set(true);
    role.set('RECRUITER');
    const harness = await RouterTestingHarness.create('/applications/7');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/applications/7`;
    http.expectOne(url).flush(application);
    http.expectOne(`${url}/history`).flush([]);
    harness.detectChanges();
    await harness.fixture.whenStable();

    const detail = harness.routeNativeElement?.querySelector('app-application-detail');
    const select = detail!.querySelector('select')!;
    expect(Array.from(select.options, (option) => option.value)).toEqual(['', 'IN_REVIEW', 'REJECTED']);
    select.value = 'REJECTED';
    select.dispatchEvent(new Event('change'));
    const form = detail!.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectNone(`${url}/status`);

    const comment = detail!.querySelector('textarea')!;
    comment.value = 'Profil retenu pour une autre offre';
    comment.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    const update = http.expectOne({ method: 'PATCH', url: `${url}/status` });
    expect(update.request.body).toEqual({ status: 'REJECTED', comment: comment.value });
    update.flush({ ...application, status: 'REJECTED' });
    http.expectOne(`${url}/history`).flush([{
      id: 1, fromStatus: 'SUBMITTED', toStatus: 'REJECTED', actorName: 'Recruteur',
      date: application.createdAt, comment: 'Profil retenu pour une autre offre',
    }]);
    harness.detectChanges();

    expect(detail?.querySelector('.history-entry')?.textContent).toContain('Refusée');
    expect(detail?.querySelector('form')).toBeNull();
    http.verify();
  });

  it('waits for student confirmation before withdrawing an application', async () => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create('/applications/7');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/applications/7`;
    http.expectOne(url).flush(application);
    http.expectOne(`${url}/history`).flush([]);
    harness.detectChanges();

    const detail = harness.routeNativeElement?.querySelector('app-application-detail');
    detail?.querySelector<HTMLButtonElement>('button.danger')?.click();
    harness.detectChanges();
    http.expectNone(`${url}/withdraw`);

    detail?.querySelector<HTMLButtonElement>('button.btn-danger')?.click();
    http.expectOne({ method: 'PATCH', url: `${url}/withdraw` }).flush({ ...application, status: 'WITHDRAWN' });
    http.expectOne(`${url}/history`).flush([]);
    harness.detectChanges();

    expect(detail?.textContent).toContain('Candidature retirée.');
    expect(detail?.querySelector('button.danger')).toBeNull();
    http.verify();
  });

  it('creates an offer draft with the company selected by the administrator', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/offers/new');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/companies`).flush([{ id: offer.companyId, name: offer.companyName }]);
    harness.detectChanges();

    const form = harness.routeNativeElement!.querySelector('form')!;
    for (const [field, value] of Object.entries({
      title: offer.title, city: offer.city, description: offer.description, deadline: offer.deadline,
    })) {
      const input = form.querySelector<HTMLInputElement>(`[formControlName="${field}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const type = form.querySelector<HTMLSelectElement>('#offer-type')!;
    type.value = 'PFE';
    type.dispatchEvent(new Event('change'));
    const company = form.querySelector<HTMLSelectElement>('#offer-company')!;
    company.selectedIndex = 1;
    company.dispatchEvent(new Event('change'));

    form.dispatchEvent(new Event('submit', { cancelable: true }));
    const create = http.expectOne({ method: 'POST', url: `${API_URL}/offers` });
    expect(create.request.body).toEqual({
      title: offer.title, description: offer.description, city: offer.city, type: 'PFE',
      durationMonths: 3, positions: 1, requiredSkills: null, deadline: offer.deadline, companyId: 9,
    });
    create.flush(offer);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/offers/42');
    http.expectOne(`${API_URL}/offers/42`).flush(offer);
    http.verify();
  });

  it('prefills a recruiter’s offer and displays a field error from Spring', async () => {
    loggedIn.set(true);
    role.set('RECRUITER');
    user.set({
      id: 10, email: 'recruiter@example.test', firstName: 'Sam', lastName: 'Test', role: 'RECRUITER',
      enabled: true, companyId: 9, companyName: 'Technova', school: null, fieldOfStudy: null,
      createdAt: offer.createdAt,
    });
    const harness = await RouterTestingHarness.create('/offers/42/edit');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_URL}/offers/42`).flush(offer);
    harness.detectChanges();

    const form = harness.routeNativeElement!.querySelector('form')!;
    const title = form.querySelector<HTMLInputElement>('#offer-title')!;
    expect(title.value).toBe(offer.title);
    expect(form.querySelector('#offer-company')).toBeNull();
    title.value = 'Stage Angular et Spring';
    title.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    const update = http.expectOne({ method: 'PUT', url: `${API_URL}/offers/42` });
    expect(update.request.body).toMatchObject({ title: title.value, companyId: null });
    update.flush({ fieldErrors: { title: 'Titre refusé par le serveur.' } }, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(form.querySelector('#offer-title-error')?.textContent).toContain('Titre refusé par le serveur.');
    expect(title.value).toBe('Stage Angular et Spring');
    http.verify();
  });

  it.each(['/offers/new', '/offers/42/edit'])('guards %s against student access', async (url) => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create(url);

    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(harness.routeNativeElement?.querySelector('app-offer-form')).toBeNull();
  });

  it('creates a company and displays it in the administrator list', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/companies/new');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/companies`;
    const form = harness.routeNativeElement!.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectNone(url);

    const name = form.querySelector<HTMLInputElement>('#company-name')!;
    name.value = '  Technova  ';
    name.dispatchEvent(new Event('input'));
    const city = form.querySelector<HTMLInputElement>('#company-city')!;
    city.value = 'Fès';
    city.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    const create = http.expectOne({ method: 'POST', url });
    expect(create.request.body).toEqual({ name: 'Technova', sector: null, city: 'Fès', website: null, description: null });
    create.flush(company);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/companies');
    http.expectOne({ method: 'GET', url }).flush([company]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.company-row h3')?.textContent).toBe(company.name);
    expect(harness.routeNativeElement?.querySelector('.company-row a')?.getAttribute('href')).toBe('/companies/9/edit');
    http.verify();
  });

  it('prefills company data and keeps edits when Spring rejects a duplicate name', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/companies/9/edit');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/companies/9`;
    http.expectOne({ method: 'GET', url }).flush(company);
    harness.detectChanges();

    const form = harness.routeNativeElement!.querySelector('form')!;
    const name = form.querySelector<HTMLInputElement>('#company-name')!;
    expect(name.value).toBe(company.name);
    name.value = 'Entreprise existante';
    name.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    const update = http.expectOne({ method: 'PUT', url });
    expect(update.request.body).toMatchObject({ name: name.value, city: 'Fès' });
    update.flush({ message: 'Ce nom existe déjà.' }, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    expect(form.querySelector('[role="alert"]')?.textContent).toContain('Ce nom existe déjà.');
    expect(name.value).toBe('Entreprise existante');
    http.verify();
  });

  it.each(['/companies', '/companies/new', '/companies/9/edit'])('restricts %s to administrators', async (url) => {
    loggedIn.set(true);
    role.set('RECRUITER');
    await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });

  it('creates a recruiter only after selecting an existing company', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/users/new');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/users`;
    const form = harness.routeNativeElement!.querySelector('form')!;
    const password = 'Exemple-test-123';
    for (const [id, value] of Object.entries({
      'first-name': recruiter.firstName, 'last-name': recruiter.lastName, email: recruiter.email, password,
    })) {
      const input = form.querySelector<HTMLInputElement>(`#user-${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const roleSelect = form.querySelector<HTMLSelectElement>('#user-role')!;
    roleSelect.value = 'RECRUITER';
    roleSelect.dispatchEvent(new Event('change'));
    http.expectOne(`${API_URL}/companies`).flush([company]);
    harness.detectChanges();

    form.dispatchEvent(new Event('submit', { cancelable: true }));
    http.expectNone(url);
    const companySelect = form.querySelector<HTMLSelectElement>('#user-company')!;
    companySelect.selectedIndex = 1;
    companySelect.dispatchEvent(new Event('change'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    const create = http.expectOne({ method: 'POST', url });
    expect(create.request.body).toEqual({
      firstName: recruiter.firstName, lastName: recruiter.lastName, email: recruiter.email,
      password, role: 'RECRUITER', companyId: company.id, school: null, fieldOfStudy: null,
    });
    create.flush(recruiter);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/users');
    http.expectOne({ method: 'GET', url }).flush([recruiter]);
    http.verify();
  });

  it('confirms deactivation, allows reactivation and leaves the current administrator active', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const admin: UserInfo = { ...recruiter, id: 1, lastName: 'Admin', role: 'ADMIN', companyId: null, companyName: null };
    user.set(admin);
    const harness = await RouterTestingHarness.create('/users');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/users`;
    http.expectOne(url).flush([recruiter, admin]);
    harness.detectChanges();

    const [adminRow, recruiterRow] = harness.routeNativeElement!.querySelectorAll('.account');
    expect(adminRow.querySelector('button')).toBeNull();
    recruiterRow.querySelector<HTMLButtonElement>('button.danger')!.click();
    harness.detectChanges();
    http.expectNone(`${url}/10/disable`);

    recruiterRow.querySelector<HTMLButtonElement>('button.btn-danger')!.click();
    http.expectOne({ method: 'PATCH', url: `${url}/10/disable` }).flush({ ...recruiter, enabled: false });
    harness.detectChanges();
    expect(recruiterRow.querySelector('.badge')?.textContent).toContain('Désactivé');
    recruiterRow.querySelector('button')!.click();
    http.expectOne({ method: 'PATCH', url: `${url}/10/enable` }).flush(recruiter);
    harness.detectChanges();
    expect(recruiterRow.querySelector('.badge')?.textContent).toContain('Actif');
    http.verify();
  });

  it('updates a user role without sending credentials or the old company', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/users/10/edit');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/users/10`;
    http.expectOne({ method: 'GET', url }).flush(recruiter);
    http.expectOne(`${API_URL}/companies`).flush([company]);
    harness.detectChanges();

    const form = harness.routeNativeElement!.querySelector('form')!;
    expect(form.querySelector<HTMLInputElement>('#user-email')?.disabled).toBe(true);
    expect(form.querySelector('#user-password')).toBeNull();
    const roleSelect = form.querySelector<HTMLSelectElement>('#user-role')!;
    expect(roleSelect.value).toBe('RECRUITER');
    roleSelect.value = 'STUDENT';
    roleSelect.dispatchEvent(new Event('change'));
    harness.detectChanges();
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    const update = http.expectOne({ method: 'PUT', url });
    expect(update.request.body).toEqual({
      firstName: recruiter.firstName, lastName: recruiter.lastName, role: 'STUDENT',
      companyId: null, school: null, fieldOfStudy: null,
    });
    update.flush({ ...recruiter, ...update.request.body, companyName: null });
    await harness.fixture.whenStable();
    http.expectOne(`${API_URL}/users`).flush([]);
    http.verify();
  });

  it.each(['/users', '/users/new', '/users/10/edit'])('restricts %s to administrators', async (url) => {
    loggedIn.set(true);
    await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });

  it('marks a notification as read, updates the bell and opens the application', async () => {
    loggedIn.set(true);
    role.set('RECRUITER');
    verifyUnreadRequests = true;
    const harness = await RouterTestingHarness.create('/notifications');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(unreadUrl).flush({ count: 1 });
    http.expectOne(notificationsUrl).flush([notification]);
    harness.detectChanges();

    const shell = harness.routeNativeElement!;
    expect(shell.querySelector('.unread-count')?.textContent).toBe('1');
    shell.querySelector<HTMLButtonElement>('.notification button')!.click();
    http.expectOne({ method: 'PATCH', url: `${notificationsUrl}/4/read` }).flush({ ...notification, read: true });
    http.expectOne(unreadUrl).flush({ count: 0 });
    await harness.fixture.whenStable();
    http.expectOne(`${API_URL}/applications/7`).flush(application);
    http.expectOne(`${API_URL}/applications/7/history`).flush([]);
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/applications/7');
    expect(shell.querySelector('.unread-count')).toBeNull();
    http.verify();
  });

  it('marks all notifications as read without leaving the inbox', async () => {
    loggedIn.set(true);
    verifyUnreadRequests = true;
    const harness = await RouterTestingHarness.create('/notifications');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(unreadUrl).flush({ count: 2 });
    http.expectOne(notificationsUrl).flush([notification, { ...notification, id: 5, link: null }]);
    harness.detectChanges();

    const shell = harness.routeNativeElement!;
    expect(shell.querySelectorAll('.notification.unread').length).toBe(2);
    const readAll = shell.querySelector<HTMLButtonElement>('app-notification-list .btn-primary')!;
    readAll.click();
    http.expectOne({ method: 'PATCH', url: `${notificationsUrl}/read-all` }).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(unreadUrl).flush({ count: 0 });
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/notifications');
    expect(shell.querySelectorAll('.notification.unread').length).toBe(0);
    expect(readAll.disabled).toBe(true);
    expect(shell.querySelector('.unread-count')).toBeNull();
    http.verify();
  });

  it('recovers the unread count on window focus after a failed request', async () => {
    loggedIn.set(true);
    verifyUnreadRequests = true;
    const harness = await RouterTestingHarness.create('/notifications');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(notificationsUrl).flush([]);
    http.expectOne(unreadUrl).flush(null, { status: 503, statusText: 'Unavailable' });

    window.dispatchEvent(new Event('focus'));
    http.expectOne(unreadUrl).flush({ count: 3 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.unread-count')?.textContent).toBe('3');
    http.verify();
  });

  it.each(['ADMIN', 'RECRUITER'] as const)('shows the offer ranking and application charts for %s', async (currentRole) => {
    loggedIn.set(true);
    role.set(currentRole);
    const harness = await RouterTestingHarness.create('/dashboard');
    const http = TestBed.inject(HttpTestingController);
    const data: DashboardData = {
      role: currentRole,
      indicators: [{ key: 'applications', label: 'Candidatures', value: 6 }],
      applicationsByStatus: [{ label: 'IN_REVIEW', value: 4 }, { label: 'ACCEPTED', value: 2 }],
      applicationsPerMonth: [{ label: '2026-11', value: 2 }, { label: '2026-12', value: 4 }],
      topOffers: [{ label: offer.title, value: 5 }],
    };
    http.expectOne(`${API_URL}/dashboard`).flush(data);
    harness.detectChanges();

    const page = harness.routeNativeElement!.querySelector('app-dashboard')!;
    expect(page.querySelector('dd')?.textContent).toBe('6');
    expect(page.querySelector('[aria-labelledby="dashboard-status-title"]')?.textContent).toContain("En cours d'étude");
    expect(page.querySelector('.ranking')?.textContent).toContain(offer.title);
    expect([...page.querySelectorAll<HTMLElement>('.month-bar')].map((bar) => bar.style.height)).toEqual(['50%', '100%']);
    http.verify();
  });

  it('shows zero counts without an offer ranking for a student', async () => {
    loggedIn.set(true);
    const harness = await RouterTestingHarness.create('/dashboard');
    const http = TestBed.inject(HttpTestingController);
    const data: DashboardData = {
      role: 'STUDENT',
      indicators: [{ key: 'applications', label: 'Mes candidatures', value: 0 }],
      applicationsByStatus: [{ label: 'ACCEPTED', value: 0 }],
      applicationsPerMonth: [{ label: '2026-12', value: 0 }],
      topOffers: [],
    };
    http.expectOne(`${API_URL}/dashboard`).flush(data);
    harness.detectChanges();

    const page = harness.routeNativeElement!.querySelector('app-dashboard')!;
    expect(page.querySelector('dd')?.textContent).toBe('0');
    expect(page.querySelector<HTMLElement>('.month-bar')?.style.height).toBe('0%');
    expect(page.querySelector<HTMLElement>('.bar-fill')?.style.width).toBe('0%');
    expect(page.querySelector('.ranking')).toBeNull();
    http.verify();
  });

  it('retries the dashboard after a failed request and shows an empty ranking', async () => {
    loggedIn.set(true);
    role.set('ADMIN');
    const harness = await RouterTestingHarness.create('/dashboard');
    const http = TestBed.inject(HttpTestingController);
    const url = `${API_URL}/dashboard`;
    http.expectOne(url).flush(null, { status: 503, statusText: 'Unavailable' });
    harness.detectChanges();

    const page = harness.routeNativeElement!.querySelector('app-dashboard')!;
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger le tableau de bord.');
    page.querySelector('button')!.click();
    http.expectOne(url).flush({ role: 'ADMIN', indicators: [], applicationsByStatus: [], applicationsPerMonth: [], topOffers: [] });
    harness.detectChanges();
    expect(page.querySelector('.ranking .empty')?.textContent).toContain('Aucune offre');
    http.verify();
  });
});
