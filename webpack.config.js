const {
  share,
  withModuleFederationPlugin,
} = require('@angular-architects/module-federation/webpack');

module.exports = withModuleFederationPlugin({
  name: 'ngx-navigation-mfe',
  filename: 'remoteEntry.js',

  exposes: {
    './Component': './src/app/app.ts',
  },

  shared: {
    '@angular/core': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },
    '@angular/core/rxjs-interop': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },
    '@angular/common': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },
    '@angular/router': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },
    '@angular/forms': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },

    '@angular/common/http': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.1.0',
    },

    ...share({
      '@angular/cdk': {
        singleton: true,
        strictVersion: true,
        requiredVersion: '21.1.0',
        includeSecondaries: true,
      },
      '@angular/material': {
        singleton: true,
        strictVersion: true,
        requiredVersion: '21.1.0',
        includeSecondaries: true,
      },
    }),

    // RxJS + tslib
    rxjs: {
      singleton: true,
      strictVersion: true,
      requiredVersion: '7.8.2',
    },
    tslib: {
      singleton: true,
      strictVersion: true,
      requiredVersion: '2.8.1',
    },

    // Theming
    '@tmdjr/ngx-workshop-design-system': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.0.13',
    },

    '@tmdjr/ngx-theme-picker': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.0.6',
    },

    '@tmdjr/ngx-user-metadata': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.0.7',
    },

    '@tmdjr/ngx-workshop-logger': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '0.4.0',
    },

    '@tmdjr/ngx-navigational-list': {
      singleton: true,
      strictVersion: true,
      requiredVersion: '21.0.8',
    },
  },
});
