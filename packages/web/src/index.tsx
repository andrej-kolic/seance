// First, so modules that log while loading already use the configured levels.
import './app/logging';
import React from 'react';
import { add } from '@repo/ui/utils';
import { getLogger, type CustomType } from '@repo/commons';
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

// demo: keeps a type import from @repo/commons
const ct: CustomType = { _type: 'test' };
log.debug('custom type', ct);

// demo: keeps a runtime import from @repo/ui
log.debug('1 + 2 =', add(1, 2));

// demo: triggers the no-underscore-dangle lint warning
const _orphan = 1;

type WebAppProps = {
  className?: string;
  title: string;
  children: React.ReactNode;
  href: string;
};

export function WebApp(props: WebAppProps): React.JSX.Element {
  return (
    <AppErrorBoundary>
      <RouterProvider router={router} context={{ title: props.title }} />
    </AppErrorBoundary>
  );
}

// demo: triggers the react/only-export-components lint warning
export const foo = () => {
  //
};
