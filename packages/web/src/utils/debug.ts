import { getLogger } from '@repo/commons';
import { getEnvironmentVariables } from '../config/environment';

const log = getLogger('web:utils:debug');

export function debugLog() {
  // log.debug("process.env:", process.env);
  // log.debug("process.env.APP_REACT_TITLE:", process.env.APP_REACT_TITLE);
  // log.debug("process.env.HOME:", process.env.HOME);

  // log.debug("import.meta:", import.meta);

  // will log every shell variable in tests!!! do not uncomment
  // log.debug('import.meta.env', import.meta.env);

  log.debug('getEnvironmentVariables()', getEnvironmentVariables());

  // log.debug(
  //   'import.meta.env.BUILD_ENVIRONMENT',
  //   import.meta.env.BUILD_ENVIRONMENT,
  // );
  // log.debug('import.meta.env.BUNDLER', import.meta.env.BUNDLER);
  // log.debug('import.meta.env.PROD', import.meta.env.PROD);
  // log.debug('import.meta.env.MODE', import.meta.env.MODE);

  // log.debug(
  //   'import.meta.env.APP_REACT_TITLE', import.meta.env.APP_REACT_TITLE
  // );
  // log.debug(
  //   'import.meta.env.APP_REACT_ENV_FILE',
  //   import.meta.env.APP_REACT_ENV_FILE,
  // );

  // log.debug(
  //   'import.meta.env.APP_REACT_RPC_URL_DEVNET',
  //   import.meta.env.APP_REACT_RPC_URL_DEVNET,
  // );
}
