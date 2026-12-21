import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  inject,
  Input,
  signal,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import type { StructuralOverrideMode } from '@tmdjr/ngx-mfe-orchestrator-contracts';
import {
  NgxNavigationalListService,
  StructuralSubtype,
} from '@tmdjr/ngx-navigational-list';
import { ThemePickerService } from '@tmdjr/ngx-theme-picker';
import { NgxButton } from '@tmdjr/ngx-workshop-design-system';
import {
  BehaviorSubject,
  combineLatest,
  filter,
  finalize,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { MenuDeviconComponent } from './devicon.component';
import { NavigationAccount } from './navigation-account';
import { workshopThemes } from './workshop-themes';

type UserRole = 'admin' | 'publisher' | 'regular' | 'none';

// Webpack sets this to the remote entry's directory. Standalone tests use the document base.
declare const __webpack_public_path__: string;
const assetBase = typeof __webpack_public_path__ === 'undefined' ? '' : __webpack_public_path__;

@Component({
  selector: 'ngx-navigation-mfe',
  imports: [
    AsyncPipe,
    MenuDeviconComponent,
    MatButtonModule,
    MatIcon,
    MatMenuModule,
    RouterLink,
    RouterLinkActive,
    NgxButton,
  ],
  providers: [NavigationAccount],
  host: { class: 'ngx-design-system', '[attr.data-mode]': 'mode$.value' },
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly launchMask = `url("${assetBase}launch.svg")`;

  private readonly subtype: StructuralSubtype = 'NAV';
  private readonly navigation = inject(NgxNavigationalListService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly triggers = viewChildren(MatMenuTrigger);
  readonly palette = inject(ThemePickerService);
  readonly themes = workshopThemes;
  protected readonly account = inject(NavigationAccount);
  protected readonly signingOut = signal(false);
  protected readonly signOutFailed = signal(false);

  protected get hasLocalSettings(): boolean {
    return this.router.config.some((route) => route.path === 'settings');
  }
  readonly mobileOpen = signal(false);
  readonly mode$ = new BehaviorSubject<StructuralOverrideMode>('disabled');
  readonly role$ = new BehaviorSubject<UserRole>('none');

  @Input() set mode(value: StructuralOverrideMode) {
    this.closeNavigation();
    this.mode$.next(value);
  }
  @Input() set role(value: UserRole) {
    this.closeNavigation();
    this.role$.next(value);
  }

  readonly viewModel$ = combineLatest([this.mode$, this.role$]).pipe(
    tap(([, role]) => this.navigation.setRoleState(role)),
    switchMap(([mode, role]) =>
      combineLatest({
        mode: of(mode),
        role: of(role),
        menuItems:
          mode === 'disabled'
            ? of([])
            : this.navigation.getFilteredNavigationBySubtypeAndState(
                this.subtype,
                mode.toUpperCase()
              ),
      })
    )
  );

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => this.closeNavigation());
  }

  closeNavigation(): void {
    this.mobileOpen.set(false);
    this.triggers().forEach((trigger) => trigger.closeMenu());
  }

  onEscape(event: Event): void {
    if (!this.mobileOpen()) return;
    this.closeNavigation();
    (event.currentTarget as HTMLElement)
      .querySelector<HTMLButtonElement>('.mobile-toggle')
      ?.focus();
  }

  protected signOut(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.signOutFailed.set(false);
    this.account
      .signOut()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.signingOut.set(false))
      )
      .subscribe({
        next: () => this.redirectToLogin(),
        error: () => this.signOutFailed.set(true),
      });
  }

  redirectToLogin(): void {
    const redirect = encodeURIComponent(
      this.doc.defaultView?.location.href ?? '/'
    );
    this.doc.defaultView?.location.assign(
      `https://auth.ngx-workshop.io?redirect=${redirect}`
    );
  }
}

export default App;
