import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  envDir,
  envGuardsFile,
  mockModule,
  pages,
  publicDir,
} from '../src/tooling';

const webDir = fileURLToPath(new URL('..', import.meta.url));

describe('@repo/web/tooling', () => {
  it('points at folders and files that exist in web', () => {
    expect(existsSync(join(webDir, envDir, '.env'))).toBe(true);
    expect(existsSync(join(webDir, publicDir))).toBe(true);
    expect(existsSync(join(webDir, envGuardsFile))).toBe(true);
  });

  it('names a mock module that web can import', () => {
    expect(existsSync(createRequire(import.meta.url).resolve(mockModule))).toBe(
      true,
    );
  });

  it.each(pages)(
    'finds $testId in $source, the file that renders $path',
    ({ source, testId }) => {
      expect(readFileSync(join(webDir, source), 'utf8')).toContain(
        `data-testid="${testId}"`,
      );
    },
  );
});
