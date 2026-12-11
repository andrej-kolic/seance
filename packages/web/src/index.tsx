// First, so modules that log while loading already use the configured levels.
import './app/logging';
import React from 'react';
import { getLogger } from '@repo/commons';
import { RouterProvider } from '@tanstack/react-router';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { router } from './app/router';
import { getEnvironmentVariables } from './config/environment';

import '@repo/ui/theme.css';
import './styles.css';
import './app/env-guards';

const { BUILD_ENVIRONMENT, BUNDLER, APP_REACT_VERSION } =
  getEnvironmentVariables();

const log = getLogger('web:app');

log.info('starting', {
  version: APP_REACT_VERSION,
  environment: BUILD_ENVIRONMENT,
  bundler: BUNDLER,
});

interface WebAppProps {
  className?: string;
  title: string;
  children: React.ReactNode;
  href: string;
}

export function WebApp(props: WebAppProps): React.JSX.Element {
  return (
    <AppErrorBoundary>
      <RouterProvider router={router} context={{ title: props.title }} />
    </AppErrorBoundary>
  );
}
