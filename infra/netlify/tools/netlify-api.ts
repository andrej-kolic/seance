import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const API = 'https://api.netlify.com/api/v1';

// States in which Netlify has compared the digest with its storage and filled
// `required`; the same sets netlify-cli 27 waits for.
const DIFFED_STATES = ['prepared', 'uploading', 'uploaded', 'ready'];
const READY_STATES = ['ready'];
const POLL_INTERVAL_MS = 1000;
// netlify-cli's default deploy timeout.
const DEPLOY_TIMEOUT_MS = 20 * 60_000;
// netlify-cli's default number of uploads at once.
const UPLOAD_CONCURRENCY = 5;

interface Deploy {
  id: string;
  site_id?: string;
  name?: string;
  state?: string;
  error_message?: string;
  required?: string[];
  admin_url?: string;
  deploy_url?: string;
  deploy_ssl_url?: string;
  url?: string;
  ssl_url?: string;
}

/**
 * The fields `deploy_output.json` has always had from `netlify deploy --json`.
 * `url`, the site's main address, is there only for a production deploy, as
 * netlify-cli did: a draft doesn't change that address.
 */
export interface DeployOutput {
  site_id: string;
  site_name: string;
  deploy_id: string;
  deploy_url: string;
  logs: string;
  function_logs: string;
  edge_function_logs: string;
  url?: string;
}

/**
 * Every file Netlify should serve, keyed by its URL path, with its SHA-1:
 * `{ '/index.html': '5452…', '/assets/index-3f9c.js': '4f34…' }`.
 * Skips dotfiles and dot folders except `.well-known/`, as netlify-cli does.
 *
 * @throws when a path contains `#` or `?`, which a URL can't carry as part of
 * the path; netlify-cli rejects these too
 */
export function hashFiles(distDir: string) {
  const files: Record<string, string> = {};
  for (const file of readdirSync(distDir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!file.isFile()) {
      continue;
    }
    const relPath = relative(distDir, join(file.parentPath, file.name));
    const parts = relPath.split(sep);
    if (parts.some((part) => part.startsWith('.') && part !== '.well-known')) {
      continue;
    }
    if (/[#?]/.test(relPath)) {
      throw new Error(
        `Invalid file name ${relPath}: deployed file names cannot contain # or ?`,
      );
    }
    files[`/${parts.join('/')}`] = createHash('sha1')
      .update(readFileSync(join(distDir, relPath)))
      .digest('hex');
  }
  return files;
}

// Retry limits and delays as in @netlify/api 15 (lib/methods/retry.js).
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5000;
const MIN_RETRY_DELAY_MS = 1000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// How long to wait before retrying a 429: until the time in
// X-RateLimit-Reset (Unix seconds, e.g. `1765045260`), at least a second.
function rateLimitDelay(response: Response) {
  const reset = Number(response.headers.get('X-RateLimit-Reset'));
  return reset
    ? Math.max(reset * 1000 - Date.now(), MIN_RETRY_DELAY_MS)
    : RETRY_DELAY_MS;
}

// A 429 is retried for every method: Netlify rejected it unprocessed. A
// dropped connection or a 5xx is retried only for GET and PUT, which repeat
// safely; a repeated POST could create a second deploy.
async function send(
  url: string,
  init: RequestInit & { method: string },
): Promise<Response> {
  const idempotent = init.method === 'GET' || init.method === 'PUT';
  for (let attempt = 0; ; attempt++) {
    const canRetry = attempt < MAX_RETRIES;
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      if (!canRetry || !idempotent) {
        throw error;
      }
      await sleep(RETRY_DELAY_MS);
      continue;
    }
    const rateLimited = response.status === 429;
    if (!canRetry || !(rateLimited || (idempotent && response.status >= 500))) {
      return response;
    }
    // An unread body keeps its connection busy until garbage collection.
    await response.body?.cancel();
    await sleep(rateLimited ? rateLimitDelay(response) : RETRY_DELAY_MS);
  }
}

// The response is trusted to match Netlify's OpenAPI spec for the endpoint.
async function request<T>(
  token: string,
  path: string,
  {
    method = 'GET',
    contentType,
    body,
  }: {
    method?: string;
    contentType?: string;
    body?: string | Uint8Array<ArrayBuffer>;
  } = {},
): Promise<T> {
  const response = await send(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(contentType && { 'Content-Type': contentType }),
    },
    body,
  });
  if (!response.ok) {
    throw new Error(
      `Netlify API ${method} ${path} failed: ${response.status} ${await response.text()}`,
    );
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- shape is Netlify's API contract, see the comment above
  return (await response.json()) as T;
}

async function waitFor(
  token: string,
  siteId: string,
  deployId: string,
  states: string[],
) {
  const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
  for (;;) {
    const deploy = await request<Deploy>(
      token,
      `/sites/${siteId}/deploys/${deployId}`,
    );
    if (deploy.state === 'error') {
      throw new Error(
        `Netlify deploy ${deployId} failed: ${deploy.error_message ?? 'no message'}`,
      );
    }
    if (deploy.state && states.includes(deploy.state)) {
      return deploy;
    }
    if (Date.now() > deadline) {
      throw new Error(
        `Netlify deploy ${deployId} still ${deploy.state} after ${DEPLOY_TIMEOUT_MS / 60_000} minutes`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

/**
 * Deploys `distDir` to a Netlify site through Netlify's API, uploading only
 * the files Netlify doesn't already have, and waits until the deploy is ready.
 * Retries a request up to 5 times on a rate limit, and a GET or PUT also on a
 * dropped connection or a server error.
 * Netlify applies the `_headers` and `_redirects` files in `distDir` itself.
 * Why not netlify-cli:
 * docs/template/decisions/T0036-deploy-netlify-through-api.md
 *
 * @param production true updates the live site; false makes a draft deploy at
 * its own address
 * @returns the fields `netlify deploy --json` wrote: see DeployOutput
 */
export async function deployToNetlify({
  distDir,
  siteId,
  token,
  production,
}: {
  distDir: string;
  siteId: string;
  token: string;
  production: boolean;
}): Promise<DeployOutput> {
  const files = hashFiles(distDir);
  const pathsBySha = new Map<string, string>();
  for (const [path, sha] of Object.entries(files)) {
    pathsBySha.set(sha, path);
  }

  // async: Netlify ends API requests after 30 seconds, and a large digest
  // can take longer to compare.
  const created = await request<Deploy>(token, `/sites/${siteId}/deploys`, {
    method: 'POST',
    contentType: 'application/json',
    body: JSON.stringify({ files, draft: !production, async: true }),
  });
  const diffed = await waitFor(token, siteId, created.id, DIFFED_STATES);

  const required = diffed.required ?? [];
  console.error(
    `Uploading ${required.length} of ${Object.keys(files).length} files to Netlify…`,
  );
  const queue = [...required];
  // Each worker takes the next file until none are left, so at most
  // UPLOAD_CONCURRENCY uploads run at once.
  async function uploadWorker() {
    for (let sha = queue.pop(); sha; sha = queue.pop()) {
      const path = pathsBySha.get(sha);
      if (!path) {
        throw new Error(`Netlify asked for a file this deploy lacks: ${sha}`);
      }
      // Raw bytes, not a form: Netlify rejects anything else with
      // "did not match deploy".
      await request(token, `/deploys/${created.id}/files${encodeURI(path)}`, {
        method: 'PUT',
        contentType: 'application/octet-stream',
        body: new Uint8Array(readFileSync(join(distDir, path))),
      });
    }
  }
  await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, uploadWorker));

  const ready = await waitFor(token, siteId, created.id, READY_STATES);
  const adminUrl = ready.admin_url ?? '';
  // A draft's function logs are scoped to the deploy, as in netlify-cli.
  return {
    site_id: ready.site_id ?? siteId,
    site_name: ready.name ?? '',
    deploy_id: ready.id,
    deploy_url: ready.deploy_ssl_url ?? ready.deploy_url ?? '',
    logs: `${adminUrl}/deploys/${ready.id}`,
    function_logs: `${adminUrl}/logs/functions${production ? '' : `?scope=deploy:${ready.id}`}`,
    edge_function_logs: `${adminUrl}/logs/edge-functions${production ? '' : `?scope=deployid:${ready.id}`}`,
    ...(production && { url: ready.ssl_url ?? ready.url ?? '' }),
  };
}
