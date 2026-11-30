import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { importFromApp } from '../import-from-app';

// An app folder with one installed package, @demo/facts, whose ./facts export
// is an ES module in a subfolder.
// Real path: Node resolves symlinks, and macOS links the temp folder.
const appDir = realpathSync(mkdtempSync(join(tmpdir(), 'import-from-app-')));
const pkgDir = join(appDir, 'node_modules/@demo/facts');
const factsFile = join(pkgDir, 'src/facts.js');
mkdirSync(join(pkgDir, 'src'), { recursive: true });
writeFileSync(
  join(pkgDir, 'package.json'),
  JSON.stringify({
    name: '@demo/facts',
    type: 'module',
    exports: { './facts': './src/facts.js' },
  }),
);
writeFileSync(factsFile, "export const source = 'src/page.tsx';");
writeFileSync(join(appDir, 'package.json'), JSON.stringify({ name: 'app' }));

const schema = z.object({ source: z.string() });

afterAll(() => rmSync(appDir, { recursive: true, force: true }));

describe('importFromApp', () => {
  it('returns the checked exports, their file and their package folder', async () => {
    const loaded = await importFromApp({
      appDir,
      specifier: '@demo/facts/facts',
      schema,
    });

    expect(loaded).toEqual({
      dir: pkgDir,
      file: factsFile,
      exports: { source: 'src/page.tsx' },
    });
  });

  it('resolves an app folder given relative to the current folder', async () => {
    const loaded = await importFromApp({
      appDir: relative(process.cwd(), appDir),
      specifier: '@demo/facts/facts',
      schema,
    });

    expect(loaded.file).toBe(factsFile);
  });

  it('throws naming the module when its exports do not match the schema', async () => {
    await expect(
      importFromApp({
        appDir,
        specifier: '@demo/facts/facts',
        schema: z.object({ pages: z.array(z.string()) }),
      }),
    ).rejects.toThrow(`@demo/facts/facts (${factsFile})`);
  });

  it('throws when the app cannot resolve the module', async () => {
    await expect(
      importFromApp({ appDir, specifier: '@demo/missing', schema }),
    ).rejects.toThrow(/Cannot find module '@demo\/missing'/);
  });
});
