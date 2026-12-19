import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { NgxNavigationalListService } from '@tmdjr/ngx-navigational-list';
import { filter, firstValueFrom, of } from 'rxjs';
import { App } from './app';

@Component({ template: '' })
class JourneyPage {}

describe('Structural navigation', () => {
  const navigation = {
    setRoleState: jasmine.createSpy('setRoleState'),
    getFilteredNavigationBySubtypeAndState: jasmine.createSpy('filter'),
  };
  beforeEach(async () => {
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
});
