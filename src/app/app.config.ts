import { provideHttpClient } from '@angular/common/http';
import {
  type ApplicationConfig,
  provideEnvironmentInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { ThemePickerService } from '@tmdjr/ngx-theme-picker';

import { workshopThemes } from './workshop-themes';

// Only the standalone preview bootstraps this config. In federation the
// Workshop Shell configures the shared picker before loading the remote.
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter([]),
    provideHttpClient(),
    provideEnvironmentInitializer(() => {
      ThemePickerService.DEFAULT_THEME = 'academy';
      ThemePickerService.THEMES = workshopThemes;
    }),
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideAnimationsAsync(),
  ],
};
