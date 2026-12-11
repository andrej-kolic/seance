import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const webDir = fileURLToPath(new URL('..', import.meta.url));

// A copy of the config in a temporary folder checks imports between made-up
// pages ('alpha', 'beta') and features ('one', 'two'), whatever this repo's own
// pages are. Every imported file exists: the plugin skips an import it can't
// resolve.
const targets = [
  'src/pages/alpha/parts/index.tsx',
  'src/pages/alpha/beta/index.tsx',
  'src/pages/beta/index.tsx',
  'src/features/one/index.tsx',
  'src/features/two/index.tsx',
  'src/stores/beta.ts',
];

interface Case {
  file: string;
  from: string;
}

const banned: Case[] = [
  { file: 'src/pages/alpha/page.tsx', from: '../beta' },
  { file: 'src/pages/alpha/page.tsx', from: '../../pages/beta' },
  { file: 'src/pages/alpha/parts/part.tsx', from: '../../beta' },
  { file: 'src/routes/alpha.lazy.tsx', from: '../features/one' },
  { file: 'src/features/one/part.tsx', from: '../two' },
  { file: 'src/features/one/part.tsx', from: '../../pages/alpha/parts' },
  { file: 'src/stores/settings.ts', from: '../features/one' },
  { file: 'src/stores/settings.ts', from: '../pages/alpha/parts' },
];

const allowed: Case[] = [
  { file: 'src/pages/alpha/page.tsx', from: '../../features/one' },
  { file: 'src/pages/alpha/page.tsx', from: '../../stores/beta' },
  { file: 'src/pages/alpha/page.tsx', from: './beta' },
  { file: 'src/pages/alpha/parts/part.tsx', from: '../beta' },
  { file: 'src/routes/alpha.lazy.tsx', from: '../pages/beta' },
  { file: 'src/features/one/part.tsx', from: '.' },
];

let dir: string;

function write(file: string, text: string): void {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
}

/** How many imports in `file` the boundaries rule reports. */
function lintImport({ file, from }: Case): number {
  write(file, `import { x } from '${from}';\nexport const y = x;\n`);
  const { stdout } = spawnSync(
    join(webDir, 'node_modules/.bin/oxlint'),
    [file],
    { cwd: dir, encoding: 'utf8' },
  );
  return stdout.split('boundaries(dependencies)').length - 1;
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'web-oxlint-'));
  copyFileSync(join(webDir, 'oxlint.config.ts'), join(dir, 'oxlint.config.ts'));
  symlinkSync(join(webDir, 'node_modules'), join(dir, 'node_modules'));
  for (const target of targets) {
    write(target, 'export const x = 1;\n');
  }
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('oxlint.config.ts import bans', () => {
  it.each(banned)('fails on $from in $file', (testCase) => {
    expect(lintImport(testCase)).toBe(1);
  });

  it.each(allowed)('passes $from in $file', (testCase) => {
    expect(lintImport(testCase)).toBe(0);
  });
});
