import {
  configureLogging,
  consoleAppender,
  getLogger,
  parseLevels,
  type LogRecord,
} from '..';

function captureRecords() {
  const records: LogRecord[] = [];
  return { records, appender: (record: LogRecord) => records.push(record) };
}

describe('getLogger', () => {
  afterEach(() => {
    configureLogging({});
    vi.restoreAllMocks();
  });

  it('should log warn and error to the console before configureLogging', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const log = getLogger('core:todos');

    log.info('hidden');
    log.warn('slow response', 1200);

    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      '[warn] [core:todos]',
      'slow response',
      1200,
    );
  });

  it('should keep the defaults for options passed as undefined', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    configureLogging({ level: undefined, appenders: undefined });
    const log = getLogger('core:todos');

    log.info('hidden');
    log.warn('slow response');

    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('[warn] [core:todos]', 'slow response');
  });

  it('should pass a record with level, name and arguments to each appender', () => {
    const first = captureRecords();
    const second = captureRecords();
    configureLogging({
      level: 'debug',
      appenders: [first.appender, second.appender],
    });

    getLogger('core:todos:api').debug('saving todo', '42');

    const record = {
      level: 'debug',
      name: 'core:todos:api',
      args: ['saving todo', '42'],
    };
    expect(first.records).toEqual([record]);
    expect(second.records).toEqual([record]);
  });

  it('should drop calls below the level', () => {
    const { records, appender } = captureRecords();
    configureLogging({ level: 'warn', appenders: [appender] });
    const log = getLogger('core');

    log.debug('a');
    log.info('b');
    log.warn('c');
    log.error('d');

    expect(records.map((record) => record.level)).toEqual(['warn', 'error']);
  });

  it('should drop every call when the level is silent', () => {
    const { records, appender } = captureRecords();
    configureLogging({ level: 'silent', appenders: [appender] });

    getLogger('core').error('boom');

    expect(records).toEqual([]);
  });

  it('should take the level of the longest matching name prefix', () => {
    const { records, appender } = captureRecords();
    configureLogging({
      level: 'error',
      levels: { core: 'info', 'core:todos': 'debug' },
      appenders: [appender],
    });

    getLogger('core:todos:api').debug('todos');
    getLogger('core:settings').debug('settings, hidden');
    getLogger('core:settings').info('settings');
    getLogger('core:todosX').debug('todosX, hidden');
    getLogger('web').info('web, hidden');

    expect(records.map((record) => record.args[0])).toEqual([
      'todos',
      'settings',
    ]);
  });

  it('should apply configureLogging to loggers created before it', () => {
    const log = getLogger('core');
    const { records, appender } = captureRecords();

    configureLogging({ level: 'debug', appenders: [appender] });
    log.debug('after');

    expect(records).toHaveLength(1);
  });
});

describe('consoleAppender', () => {
  afterEach(() => vi.restoreAllMocks());

  it('should call the console method of the level, prefixed with level and name', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    consoleAppender({ level: 'error', name: 'core', args: ['failed', 42] });

    expect(error).toHaveBeenCalledWith('[error] [core]', 'failed', 42);
  });

  it('should write debug with console.debug, so the console can filter it', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});

    consoleAppender({ level: 'debug', name: 'core', args: ['saving', 42] });

    expect(debug).toHaveBeenCalledWith('[debug] [core]', 'saving', 42);
  });

  it('should call a console method replaced after it loads, as Sentry does', () => {
    const replaced = vi.fn<(...args: unknown[]) => void>();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    consoleAppender({ level: 'warn', name: 'core', args: ['first'] });
    vi.spyOn(console, 'warn').mockImplementation(replaced);

    consoleAppender({ level: 'warn', name: 'core', args: ['second'] });

    expect(replaced).toHaveBeenCalledWith('[warn] [core]', 'second');
  });
});

describe('parseLevels', () => {
  it('should map each name to its level', () => {
    expect(parseLevels('core:todos=debug,core=info')).toEqual({
      'core:todos': 'debug',
      core: 'info',
    });
  });

  it('should ignore spaces around names and levels', () => {
    expect(parseLevels(' core = info , web=silent ')).toEqual({
      core: 'info',
      web: 'silent',
    });
  });

  it('should skip entries without a name or a known level', () => {
    expect(parseLevels('core=verbose,=debug,web,ui=warn,,')).toEqual({
      ui: 'warn',
    });
  });

  it('should return no levels for an empty string', () => {
    expect(parseLevels('')).toEqual({});
  });
});
