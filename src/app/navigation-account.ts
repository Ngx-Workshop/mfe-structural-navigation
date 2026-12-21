import { HttpBackend, HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgxUserMetadataService } from '@tmdjr/ngx-user-metadata';
import {
  catchError,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

interface ConnectedAccounts {
  providers: Array<{
    provider: 'google' | 'github' | 'apple';
    avatarUrl?: string;
  }>;
}

@Injectable()
export class NavigationAccount {
  private readonly metadata = inject(NgxUserMetadataService);
  private readonly http = inject(HttpClient);
  // A failed optional photo lookup should not trigger the shell's sign-in redirect.
  private readonly photoHttp = new HttpClient(inject(HttpBackend));
  private readonly unavailablePhotos = signal<ReadonlySet<string>>(
    new Set()
  );
  private readonly providerPhotos = toSignal(
    this.metadata.userMetadata$.pipe(
      map((profile) => profile?.uuid),
      distinctUntilChanged(),
      switchMap((uuid) =>
        uuid
          ? this.photoHttp
              .get<ConnectedAccounts>('/api/auth/sign-in-methods')
              .pipe(
                map((account) =>
                  ['google', 'github'].map(
                    (provider) =>
                      account.providers.find(
                        (entry) => entry.provider === provider
                      )?.avatarUrl
                  )
                ),
                catchError(() => of([])),
                startWith([])
              )
          : of([])
      )
    ),
    { initialValue: [] }
  );

  readonly avatar = computed(() => {
    const unavailable = this.unavailablePhotos();
    return [
      this.metadata.userMetadata()?.avatarUrl,
      ...this.providerPhotos(),
    ]
      .map((value) => this.toHttpsPhoto(value))
      .find((source) => source && !unavailable.has(source));
  });

  readonly initials = computed(() => {
    const profile = this.metadata.userMetadata();
    return [profile?.firstName, profile?.lastName]
      .map((name) => Array.from(name?.trim() ?? '')[0] ?? '')
      .join('')
      .toLocaleUpperCase();
  });

  markPhotoUnavailable(source: string): void {
    this.unavailablePhotos.update(
      (previous) => new Set([...previous, source])
    );
  }

  signOut() {
    return this.http.get<void>('/api/auth/sign-out').pipe(
      tap(() => {
        this.metadata.setAuthenticated(false);
        this.metadata.invalidateUserMetadata();
      })
    );
  }

  private toHttpsPhoto(value?: string): string | undefined {
    if (!value) return undefined;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' &&
        !url.username &&
        !url.password
        ? url.href
        : undefined;
    } catch {
      return undefined;
    }
  }
}
