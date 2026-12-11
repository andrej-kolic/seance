/**
 * Named loggers with levels, for code that runs in every client: web, mobile,
 * CLI or MCP server. Each client calls `configureLogging` once at its entry
 * point; until then every logger logs `warn` and `error` to the console.
 *
 * ```ts
 * const log = getLogger('core:todos:api');
 * // → [debug] [core:todos:api] saving todo 42
 * log.debug('saving todo', todo.id);
 * ```
 */

// A logger logs a record when the record's rank is at least the logger's.
const RANKS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  silent: 4,
} as const;

/** How much a logger logs: `debug` logs everything, `silent` nothing. */
export type Level = keyof typeof RANKS;

/**
 * One log call, such as
 * `{ level: 'debug', name: 'core:todos:api', args: ['saving todo', '42'] }`.
 */
export interface LogRecord {
  level: Exclude<Level, 'silent'>;
  name: string;
  args: readonly unknown[];
}

/** Writes a log record somewhere, such as the console. */
export type Appender = (record: LogRecord) => void;

interface LoggingOptions {
  /** The level of a logger that `levels` doesn't name. */
  level: Level;
  /**
   * Levels by logger name prefix, such as
   * `{ 'core:todos': 'debug', core: 'info' }`. The longest matching prefix
   * wins: `core:todos` sets `core:todos:api` too, but not `core:todosX`.
   */
  levels: Readonly<Record<string, Level>>;
  appenders: readonly Appender[];
}

type Logger = Record<LogRecord['level'], (...args: unknown[]) => void>;

/**
 * Writes a record to the console, prefixed with its level and logger name:
 * `[debug] [core:todos:api] saving todo 42`, with the console method of its
 * level. Chrome shows `debug` only with "Verbose" ticked in the console's
 * level filter. In Node, `warn` and `error` go to stderr and `debug` and
 * `info` to stdout.
 */
export const consoleAppender: Appender = ({ level, name, args }) => {
  // Looked up on every call, not bound once: Sentry replaces the console
  // methods when it loads, and a bound method would bypass it.
  // oxlint-disable-next-line no-console -- the one place that writes to it
  console[level](`[${level}] [${name}]`, ...args);
};

const DEFAULT_OPTIONS: LoggingOptions = {
  level: 'warn',
  levels: {},
  appenders: [consoleAppender],
};

let options = DEFAULT_OPTIONS;

/**
 * Sets the levels and appenders of every logger, including those already
 * created. Each option left out or `undefined` takes its default: `level`
 * `'warn'`, no `levels`, and `appenders` `[consoleAppender]`.
 */
export function configureLogging(next: Partial<LoggingOptions>): void {
  // Not a spread: `{ level: undefined }`, such as from an unset env variable,
  // would replace the default and make every logger log everything.
  options = {
    level: next.level ?? DEFAULT_OPTIONS.level,
    levels: next.levels ?? DEFAULT_OPTIONS.levels,
    appenders: next.appenders ?? DEFAULT_OPTIONS.appenders,
  };
}

function levelOf(name: string): Level {
  let match = '';
  for (const prefix of Object.keys(options.levels)) {
    const matches = name === prefix || name.startsWith(`${prefix}:`);
    if (matches && prefix.length > match.length) match = prefix;
  }
  return options.levels[match] ?? options.level;
}

/**
 * A logger whose name, such as `core:todos:api`, says where it logs from.
 * Its level is looked up on every call, so it may be created at module load,
 * before the client calls `configureLogging`.
 */
export function getLogger(name: string): Logger {
  const at =
    (level: LogRecord['level']) =>
    (...args: unknown[]) => {
      if (RANKS[level] < RANKS[levelOf(name)]) return;
      for (const append of options.appenders) append({ level, name, args });
    };
  return {
    debug: at('debug'),
    info: at('info'),
    warn: at('warn'),
    error: at('error'),
  };
}

function isLevel(value: string): value is Level {
  return Object.hasOwn(RANKS, value);
}

/**
 * Reads the `levels` option from the one string format every client uses, such
 * as a `localStorage` entry or an env variable:
 * `'core:todos=debug,core=info'` → `{ 'core:todos': 'debug', core: 'info' }`.
 * Skips an entry without a name or a known level, such as `core=verbose`,
 * since the string is typed by hand and must not stop the client from
 * starting.
 */
export function parseLevels(text: string): Record<string, Level> {
  const levels: Record<string, Level> = {};
  for (const entry of text.split(',')) {
    const [name = '', level = ''] = entry.split('=').map((part) => part.trim());
    if (name && isLevel(level)) levels[name] = level;
  }
  return levels;
}
