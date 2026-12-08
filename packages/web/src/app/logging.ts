import {
  configureLogging,
  consoleAppender,
  parseLevels,
  type Level,
} from '@repo/commons';

// Levels by logger name for dev builds, over the dev default `debug`; edit to
// quiet a noisy logger, such as { 'core:todos': 'info' }. The longest matching
// name wins.
const DEV_LEVELS: Readonly<Record<string, Level>> = {};

// Read in every build, production included, so a flow can be traced on the
// live site: run localStorage.logLevels = 'core:todos=debug' and reload.
function storedLevels(): string {
  try {
    return localStorage.getItem('logLevels') ?? '';
  } catch {
    // A sandboxed iframe or blocked storage throws; the app must still start.
    return '';
  }
}

// Read import.meta.env.PROD directly, not through getEnvironmentVariables():
// a production build turns `PROD ? {} : DEV_LEVELS` into `true ? {} : …`,
// and the minifier then drops DEV_LEVELS (see docs/template/env.md).
configureLogging({
  level: import.meta.env.PROD ? 'warn' : 'debug',
  levels: {
    ...(import.meta.env.PROD ? {} : DEV_LEVELS),
    ...parseLevels(storedLevels()),
  },
  appenders: [consoleAppender],
});
