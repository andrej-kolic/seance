import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deployToNetlify, hashFiles } from '../netlify-api.ts';

const SITE = 'site-1';
const DEPLOY = 'deploy-1';

let distDir: string;

function sha1(content: string) {
  return createHash('sha1').update(content).digest('hex');
}

function write(path: string, content: string) {
  mkdirSync(join(distDir, path, '..'), { recursive: true });
  writeFileSync(join(distDir, path), content);
}

interface Call {
  method: string;
  path: string;
  body: unknown;
}

function isDraftBody(body: unknown): body is { draft: boolean } {
  return typeof body === 'object' && body !== null && 'draft' in body;
}

// Fakes Netlify's API: creating a deploy answers `prepared` with the given
// `required` SHA-1s, every later status check answers `finalState`. Records
// each request as { method, path, body }.
function fakeNetlify({
  required,
  finalState = 'ready',
}: {
  required: string[];
  finalState?: string;
}) {
  const calls: Call[] = [];
  const response = {
    id: DEPLOY,
    site_id: SITE,
    name: 'demo',
    admin_url: 'https://app.netlify.com/projects/demo',
    deploy_ssl_url: `https://${DEPLOY}--demo.netlify.app`,
    ssl_url: 'https://demo.netlify.app',
  };
  let checks = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = input instanceof Request ? input.url : input.toString();
      const path = url.replace('https://api.netlify.com/api/v1', '');
      const method = init?.method ?? 'GET';
      const body: unknown =
        typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
      calls.push({ method, path, body });
      let state = 'uploaded';
      if (method === 'GET') {
        checks += 1;
        state = checks === 1 ? 'prepared' : finalState;
      }
      return Promise.resolve(
        Response.json({
          ...response,
          state,
          required,
          error_message: 'Build failed',
        }),
      );
    }),
  );
  return calls;
}

type Failure = Response | Error;

// Makes the next requests of each method fail in order, before the fake API
// answers them: { PUT: [new Response('', { status: 503 })] } fails the first
// upload with a 503.
function failFirst(failures: Partial<Record<string, Failure[]>>) {
  const answer = vi.mocked(fetch).getMockImplementation();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const failure = failures[init?.method ?? 'GET']?.shift();
      if (failure instanceof Error) {
        return Promise.reject(failure);
      }
      if (failure) {
        return Promise.resolve(failure);
      }
      if (!answer) {
        throw new Error('call fakeNetlify before failFirst');
      }
      return answer(input, init);
    }),
  );
}

function count(calls: Call[], method: string) {
  return calls.filter((call) => call.method === method).length;
}

function serverError() {
  return new Response('Bad Gateway', { status: 502 });
}

beforeEach(() => {
  distDir = mkdtempSync(join(tmpdir(), 'infra-netlify-'));
  write('index.html', 'page');
  write('assets/app.js', 'code');
  write('_redirects', '/*  /index.html  200');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  rmSync(distDir, { recursive: true, force: true });
});

describe('hashFiles', () => {
  it('keys each file by its URL path with its SHA-1', () => {
    expect(hashFiles(distDir)).toEqual({
      '/index.html': sha1('page'),
      '/assets/app.js': sha1('code'),
      '/_redirects': sha1('/*  /index.html  200'),
    });
  });

  it('skips dotfiles and dot folders but keeps .well-known', () => {
    write('.env', 'SECRET=1');
    write('.cache/data.json', '{}');
    write('.well-known/security.txt', 'contact');

    const paths = Object.keys(hashFiles(distDir));

    expect(paths).toContain('/.well-known/security.txt');
    expect(paths).not.toContain('/.env');
    expect(paths).not.toContain('/.cache/data.json');
  });

  it('rejects a file name with # or ?, which a URL path cannot carry', () => {
    write('assets/a#b.js', 'code');

    expect(() => hashFiles(distDir)).toThrow('cannot contain # or ?');
  });
});

function deploy(production = false) {
  return deployToNetlify({ distDir, siteId: SITE, token: 'token', production });
}

describe('deployToNetlify', () => {
  it('creates a draft deploy unless production is set', async () => {
    const calls = fakeNetlify({ required: [] });

    await deploy();
    await deploy(true);

    const drafts = calls
      .map((call) => call.body)
      .filter(isDraftBody)
      .map((body) => body.draft);
    expect(drafts).toEqual([true, false]);
  });

  it('uploads only the files Netlify asks for, as raw bytes', async () => {
    const calls = fakeNetlify({ required: [sha1('code')] });

    await deploy();

    const uploads = calls.filter((call) => call.method === 'PUT');
    expect(uploads).toHaveLength(1);
    expect(uploads[0]?.path).toBe(`/deploys/${DEPLOY}/files/assets/app.js`);
    const body = uploads[0]?.body;
    if (!(body instanceof Uint8Array)) {
      throw new TypeError('upload body is not raw bytes');
    }
    expect(new TextDecoder().decode(body)).toBe('code');
  });

  it('returns the fields deploy_output.json has from netlify-cli', async () => {
    fakeNetlify({ required: [] });

    await expect(deploy(true)).resolves.toEqual({
      site_id: SITE,
      site_name: 'demo',
      deploy_id: DEPLOY,
      deploy_url: `https://${DEPLOY}--demo.netlify.app`,
      logs: `https://app.netlify.com/projects/demo/deploys/${DEPLOY}`,
      function_logs: 'https://app.netlify.com/projects/demo/logs/functions',
      edge_function_logs:
        'https://app.netlify.com/projects/demo/logs/edge-functions',
      url: 'https://demo.netlify.app',
    });
  });

  it('scopes a draft’s function logs to the deploy and leaves out the site address', async () => {
    fakeNetlify({ required: [] });

    const output = await deploy();

    expect(output).not.toHaveProperty('url');
    expect(output).toMatchObject({
      function_logs: `https://app.netlify.com/projects/demo/logs/functions?scope=deploy:${DEPLOY}`,
      edge_function_logs: `https://app.netlify.com/projects/demo/logs/edge-functions?scope=deployid:${DEPLOY}`,
    });
  });

  it('uploads at most 5 files at once', async () => {
    const names = Array.from({ length: 12 }, (_, index) => `file-${index}`);
    for (const name of names) {
      write(`assets/${name}.js`, name);
    }
    const calls = fakeNetlify({ required: names.map(sha1) });
    const answer = vi.mocked(fetch).getMockImplementation();
    if (!answer) {
      throw new Error('fakeNetlify did not stub fetch');
    }
    let running = 0;
    let mostAtOnce = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (input, init) => {
        if (init?.method !== 'PUT') {
          return answer(input, init);
        }
        running += 1;
        mostAtOnce = Math.max(mostAtOnce, running);
        await new Promise((resolve) => setTimeout(resolve, 5));
        running -= 1;
        return answer(input, init);
      }),
    );

    await deploy();

    expect(count(calls, 'PUT')).toBe(12);
    expect(mostAtOnce).toBe(5);
  });

  it('fails with Netlify’s message when the deploy errors', async () => {
    fakeNetlify({ required: [], finalState: 'error' });

    await expect(deploy()).rejects.toThrow('Build failed');
  });

  it('fails when the API rejects the token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response('Access Denied', { status: 401 })),
      ),
    );

    await expect(deploy()).rejects.toThrow('401 Access Denied');
  });

  describe('retries', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: 0 });
    });

    it('waits until X-RateLimit-Reset, then retries a rate-limited request', async () => {
      const calls = fakeNetlify({ required: [] });
      const rateLimited = new Response('', {
        status: 429,
        headers: { 'X-RateLimit-Reset': '30' },
      });
      failFirst({ POST: [rateLimited] });

      const result = deploy();
      await vi.advanceTimersByTimeAsync(29_999);
      expect(count(calls, 'POST')).toBe(0);
      await vi.advanceTimersByTimeAsync(1);

      await expect(result).resolves.toMatchObject({ deploy_id: DEPLOY });
      expect(count(calls, 'POST')).toBe(1);
    });

    it('retries an upload that got a server error', async () => {
      const calls = fakeNetlify({ required: [sha1('code')] });
      failFirst({ PUT: [serverError()] });

      const result = deploy();
      await vi.runAllTimersAsync();

      await expect(result).resolves.toMatchObject({ deploy_id: DEPLOY });
      expect(count(calls, 'PUT')).toBe(1);
    });

    it('releases a failed response before retrying', async () => {
      fakeNetlify({ required: [sha1('code')] });
      const failed = serverError();
      failFirst({ PUT: [failed] });

      const result = deploy();
      await vi.runAllTimersAsync();

      await expect(result).resolves.toMatchObject({ deploy_id: DEPLOY });
      expect(failed.bodyUsed).toBe(true);
    });

    it('retries a status check after a dropped connection', async () => {
      fakeNetlify({ required: [] });
      failFirst({ GET: [new TypeError('fetch failed')] });

      const result = deploy();
      await vi.runAllTimersAsync();

      await expect(result).resolves.toMatchObject({ deploy_id: DEPLOY });
    });

    it('does not repeat a deploy creation that got a server error', async () => {
      const calls = fakeNetlify({ required: [] });
      failFirst({ POST: [serverError()] });

      await expect(deploy()).rejects.toThrow('502 Bad Gateway');
      expect(count(calls, 'POST')).toBe(0);
    });

    it('fails after 5 retries', async () => {
      fakeNetlify({ required: [sha1('code')] });
      failFirst({ PUT: Array.from({ length: 6 }, serverError) });

      // Caught before the timers run, so the rejection is never unhandled.
      const failure = deploy().catch((error: unknown) => error);
      await vi.runAllTimersAsync();

      expect(await failure).toHaveProperty(
        'message',
        expect.stringContaining('502 Bad Gateway'),
      );
      const attempts = vi
        .mocked(fetch)
        .mock.calls.filter(([, init]) => init?.method === 'PUT');
      expect(attempts).toHaveLength(6);
    });
  });
});
