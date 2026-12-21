import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { NgxNavigationalListService } from '@tmdjr/ngx-navigational-list';
import { ThemePickerService } from '@tmdjr/ngx-theme-picker';
import { NgxUserMetadataService } from '@tmdjr/ngx-user-metadata';
import type { UserMetadataDto } from '@tmdjr/user-metadata-contracts';
import { BehaviorSubject, filter, firstValueFrom, of } from 'rxjs';
import { App } from './app';

@Component({ template: '' })
class JourneyPage {}

describe('Structural navigation', () => {
  const profile = signal<UserMetadataDto | null>(null);
  const metadata$ = new BehaviorSubject<UserMetadataDto | null>(null);
  const metadata = {
    userMetadata: profile.asReadonly(),
    userMetadata$: metadata$.asObservable(),
    setAuthenticated: jasmine.createSpy('setAuthenticated'),
    invalidateUserMetadata: jasmine.createSpy('invalidateUserMetadata'),
  };
  const theme = signal('academy');
  const picker = { darkMode: signal(false), currentTheme: theme.asReadonly(), userSelectedTheme: theme };
  const sampleProfile: UserMetadataDto = {
    _id: 'example-id', uuid: 'example-uuid', role: 'admin', __v: 0,
    firstName: 'Taylor', lastName: 'Lee',
  };
  const avatarEndpoint = '/api/auth/sign-in-methods';

  function setProfile(value: UserMetadataDto | null) {
    profile.set(value);
    metadata$.next(value);
  }
  const navigation = {
    setRoleState: jasmine.createSpy('setRoleState'),
    getFilteredNavigationBySubtypeAndState: jasmine.createSpy('filter'),
  };
  beforeEach(async () => {
    setProfile(null);
    theme.set('academy');
    picker.darkMode.set(false);
    metadata.setAuthenticated.calls.reset();
    metadata.invalidateUserMetadata.calls.reset();
    navigation.setRoleState.calls.reset();
    navigation.getFilteredNavigationBySubtypeAndState.calls.reset();
    navigation.getFilteredNavigationBySubtypeAndState.and.callFake((_subtype: string, mode: string) =>
        of([
          {
            menuItemText: `${mode} home`,
            routeUrl: 'home',
            navSvgPath: '/assets/home.svg',
            headerSvgPath: '/assets/home.svg',
            children: [],
          },
          {
            menuItemText: `${mode} resources`,
            navSvgPath: 'devicon-angular-plain colored',
            headerSvgPath: 'devicon-angular-plain colored',
            children: [
              {
                menuItemText: `${mode} workshops`,
                routeUrl: 'workshops',
                navSvgPath: 'https://cdn.example.com/science.png',
                headerSvgPath: 'https://cdn.example.com/science.png',
                children: [],
              },
            ],
          },
        ])
      );
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'workshops', children: [{ path: 'overview', component: JourneyPage }] },
          { path: 'coding-labs', children: [{ path: 'results/:id', component: JourneyPage }] },
          { path: 'take-assessment-test', children: [{ path: 'results/:id', component: JourneyPage }] },
        ]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ThemePickerService, useValue: picker },
        { provide: NgxUserMetadataService, useValue: metadata },
        { provide: NgxNavigationalListService, useValue: navigation },
      ],
    }).compileComponents();
  });

  it('hides disabled chrome, including the mobile toggle and all menu items', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
    expect(navigation.getFilteredNavigationBySubtypeAndState).not.toHaveBeenCalled();
  });

  it('uses mode-specific data and resets disclosure on mode/role changes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.componentRef.setInput('role', 'admin');
    for (const mode of ['full', 'relaxed', 'compact']) {
      fixture.componentRef.setInput('mode', mode);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('nav').dataset.mode).toBe(mode);
      const brand = fixture.nativeElement.querySelector('a.brand') as HTMLAnchorElement;
      expect(brand.getAttribute('href')).toBe('/');
      expect(brand.getAttribute('aria-label')).toBe('Ngx Workshop home');
      expect(brand.textContent?.trim()).toBe('Ngx Workshop');
      expect(brand.querySelector<HTMLElement>('.brand-mark')?.style.maskImage).toContain('url(');
      expect(fixture.nativeElement.textContent).toContain(`${mode.toUpperCase()} home`);
      expect(fixture.nativeElement.textContent).not.toContain(
        `${mode === 'compact' ? 'FULL' : 'COMPACT'} home`
      );
      const toggle = fixture.nativeElement.querySelector('.mobile-toggle') as HTMLButtonElement;
      toggle.click();
      fixture.detectChanges();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      fixture.nativeElement
        .querySelector('nav')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      fixture.componentInstance.mobileOpen.set(true);
    }
    fixture.componentRef.setInput('role', 'publisher');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.mobileOpen()).toBeFalse();
    expect(navigation.setRoleState).toHaveBeenCalledWith('publisher');
    fixture.componentRef.setInput('mode', 'disabled');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('uses a native button and Material menu for children; mode changes close the overlay', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.componentRef.setInput('role', 'admin');
    fixture.componentRef.setInput('mode', 'full');
    fixture.detectChanges();
    await fixture.whenStable();
    const trigger = fixture.nativeElement.querySelector('button.nav-item') as HTMLButtonElement;
    expect(trigger).not.toBeNull();
    expect(trigger.hasAttribute('ngxButton')).toBeTrue();
    expect(trigger.getAttribute('aria-label')).toBe('FULL resources');
    expect(trigger.querySelector('i.devicon-angular-plain')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a.nav-item img')?.getAttribute('src')).toBe('/assets/home.svg');
    expect(fixture.nativeElement.querySelector('a.nav-item')?.hasAttribute('ngxButton')).toBeTrue();
    const link = fixture.nativeElement.querySelector('a.nav-item') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/home');
    expect(link.tabIndex).toBe(0);
    link.focus();
    expect(document.activeElement).toBe(link);
    trigger.focus();
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')?.textContent).toContain('FULL workshops');
    expect(document.querySelector('[role="menu"] a')?.getAttribute('href')).toBe('/workshops');
    expect(document.querySelector('[role="menu"] img')?.getAttribute('src')).toBe('https://cdn.example.com/science.png');
    const panel = document.querySelector('[role="menu"]')!;
    const detached = new Promise<void>((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (!panel.isConnected) {
          clearTimeout(timeout);
          observer.disconnect();
          resolve();
        }
      });
      const timeout = setTimeout(() => {
        observer.disconnect();
        reject(new Error('Menu did not detach after Escape'));
      }, 500);
      observer.observe(document.body, { childList: true, subtree: true });
    });
    panel.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })
    );
    await detached;
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    await fixture.whenStable();
    fixture.componentRef.setInput('mode', 'compact');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  for (const journey of ['coding-labs', 'take-assessment-test']) {
    it(`updates active links after returning from ${journey} and browser back/forward`, async () => {
      navigation.getFilteredNavigationBySubtypeAndState.and.returnValue(of(
        ['workshops', 'coding-labs', 'take-assessment-test'].map((routeUrl) => ({
          menuItemText: routeUrl,
          routeUrl,
          navSvgPath: '/assets/home.svg',
          headerSvgPath: '/assets/home.svg',
          children: [],
        }))
      ));
      const fixture = TestBed.createComponent(App);
      fixture.componentRef.setInput('role', 'regular');
      fixture.componentRef.setInput('mode', 'full');
      fixture.detectChanges();
      await fixture.whenStable();
      const router = TestBed.inject(Router);
      const location = TestBed.inject(Location);
      router.setUpLocationChangeListener();
      const workshopUrl = '/workshops/overview?workshop=workshop-1&page=lesson-2';
      const activityUrl = `/${journey}/results/attempt-1?returnTo=${encodeURIComponent(workshopUrl)}`;
      const expectActive = (path: string) => {
        const host = fixture.nativeElement as HTMLElement;
        expect(Array.from(host.querySelectorAll('a.nav-item.is-active')).map((link) => link.getAttribute('href')))
          .toEqual([`/${path}`]);
        expect(Array.from(host.querySelectorAll('a.nav-item[aria-current="page"]')).map((link) => link.getAttribute('href')))
          .toEqual([`/${path}`]);
      };
      await router.navigateByUrl(activityUrl);
      await fixture.whenStable();
      expectActive(journey);
      fixture.componentInstance.mobileOpen.set(true);
      await router.navigateByUrl(workshopUrl);
      await fixture.whenStable();
      expect(router.url).toBe(workshopUrl);
      expectActive('workshops');
      expect(fixture.componentInstance.mobileOpen()).toBeFalse();
      const back = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
      location.back();
      await back;
      await fixture.whenStable();
      expectActive(journey);
      const forward = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
      location.forward();
      await forward;
      await fixture.whenStable();
      expect(router.url).toBe(workshopUrl);
      expectActive('workshops');
    });
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('offers guests only the learner themes, mode and sign in', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.componentRef.setInput('mode', 'compact');
    const login = spyOn(fixture.componentInstance, 'redirectToLogin');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector<HTMLButtonElement>('.sign-in')!.click();
    expect(login).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('[aria-label="Choose theme"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const menu = document.querySelector('[role="menu"]')!;
    expect(menu.querySelectorAll('button, a').length).toBe(3);
    expect(menu.querySelector('[role="menuitemradio"]')?.getAttribute('aria-checked')).toBe('true');
    menu.querySelector<HTMLButtonElement>('[role="menuitemcheckbox"]')!.click();
    expect(picker.darkMode()).toBeTrue();
  });

  it('opens the five account commands and uses the registered Settings route', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'settings', redirectTo: 'home' }]);
    const fixture = TestBed.createComponent(App);
    fixture.componentRef.setInput('mode', 'full');
    fixture.componentRef.setInput('role', 'admin');
    fixture.detectChanges();
    await fixture.whenStable();

    const rail: HTMLElement = fixture.nativeElement;
    const trigger = rail.querySelector<HTMLButtonElement>('[aria-label="Account menu"]')!;
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const panel = document.querySelector('[role="menu"]')!;
    const items = Array.from(panel.querySelectorAll<HTMLElement>('button, a'));
    const labels = items.map(item =>
      item.textContent!.replace(item.querySelector('mat-icon')?.textContent ?? '', '').trim()
    );
    expect(labels).toEqual(['Dark Mode', 'Academy', 'Rewind', 'Settings', 'Sign Out']);
    expect(items[3].getAttribute('href')).toBe('/settings');

    items[2].click();
    fixture.detectChanges();
    expect(theme()).toBe('rewind');
  });

  it('uses the shared profile photo and falls back through the linked providers to initials', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.componentRef.setInput('mode', 'full');
    fixture.componentRef.setInput('role', 'admin');
    const custom = 'https://example.invalid/custom.png';
    const google = 'https://example.invalid/google.png';
    const github = 'https://example.invalid/github.png';
    setProfile({ ...sampleProfile, avatarUrl: custom });
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url: avatarEndpoint }).flush({
      providers: [
        { provider: 'github', avatarUrl: github },
        { provider: 'google', avatarUrl: google },
      ],
    });
    fixture.detectChanges();
    const rail: HTMLElement = fixture.nativeElement;
    const image = () => rail.querySelector<HTMLImageElement>('.account-avatar img');
    expect(image()?.getAttribute('src')).toBe(custom);
    image()?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image()?.getAttribute('src')).toBe(google);
    image()?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image()?.getAttribute('src')).toBe(github);
    image()?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(rail.querySelector('.account-avatar')?.textContent?.trim()).toBe('TL');
  });

  it('shows sign-out failure and clears cached authentication after a successful retry', async () => {
    const fixture = TestBed.createComponent(App);
    const redirect = spyOn(fixture.componentInstance, 'redirectToLogin');
    fixture.componentRef.setInput('mode', 'full');
    fixture.componentRef.setInput('role', 'publisher');
    fixture.detectChanges();
    await fixture.whenStable();
    const rail: HTMLElement = fixture.nativeElement;
    const trigger = rail.querySelector<HTMLButtonElement>('[aria-label="Account menu"]')!;
    const clickSignOut = async () => {
      trigger.click();
      fixture.detectChanges();
      await fixture.whenStable();
      const menu = document.querySelector('[role="menu"]')!;
      expect(menu.querySelector('a')?.href).toBe('https://admin.ngx-workshop.io/settings');
      Array.from(menu.querySelectorAll('button'))
        .find(button => button.textContent?.includes('Sign Out'))!.click();
    };

    const http = TestBed.inject(HttpTestingController);
    await clickSignOut();
    http.expectOne({ method: 'GET', url: '/api/auth/sign-out' }).flush(null, {
      status: 503, statusText: 'Unavailable',
    });
    fixture.detectChanges();
    expect(rail.querySelector('[role="alert"]')?.textContent).toContain('Try again');
    expect(redirect).not.toHaveBeenCalled();

    await clickSignOut();
    http.expectOne('/api/auth/sign-out').flush(null);
    expect(metadata.setAuthenticated).toHaveBeenCalledWith(false);
    expect(metadata.invalidateUserMetadata).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledTimes(1);
  });
});
