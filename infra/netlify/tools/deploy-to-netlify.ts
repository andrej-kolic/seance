/**
 * Deploy a build folder to the Netlify site in `NETLIFY_SITE_ID`, signed in
 * with `NETLIFY_AUTH_TOKEN`, and print the result as JSON.
 *
 * Usage:
 *   node tools/deploy-to-netlify.ts <dist-dir> [--prod]
 *
 * Without --prod it makes a draft deploy at its own address. Prints the
 * fields `netlify deploy --json` wrote (`deploy_url`, `logs`, …; `url` only
 * with --prod) on stdout, and progress on stderr.
 * Node runs the TypeScript itself by stripping the types.
 */

import path from 'node:path';
import { deployToNetlify } from './netlify-api.ts';

const args = process.argv.slice(2);
const production = args.includes('--prod');
const [distDir] = args.filter((arg) => arg !== '--prod');
const { NETLIFY_SITE_ID: siteId, NETLIFY_AUTH_TOKEN: token } = process.env;

if (!distDir || !siteId || !token) {
  console.error(
    'Usage: NETLIFY_SITE_ID=… NETLIFY_AUTH_TOKEN=… node tools/deploy-to-netlify.ts <dist-dir> [--prod]',
  );
  process.exit(1);
}

try {
  const output = await deployToNetlify({
    distDir: path.resolve(distDir),
    siteId,
    token,
    production,
  });
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
