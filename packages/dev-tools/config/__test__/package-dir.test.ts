import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { packageDir } from '../package-dir';

// An app folder with three installed packages: @demo/pkg, whose ./sub export
// sits in a subfolder with its own nameless package.json; unscoped plain; and
// @demo/nameless, whose package.json has no name.
// Real path: Node resolves symlinks, and macOS links the temp folder.
const root = realpathSync(mkdtempSync(join(tmpdir(), 'package-dir-')));
const pkgDir = join(root, 'node_modules/@demo/pkg');
mkdirSync(join(pkgDir, 'sub'), { recursive: true });
writeFileSync(
  join(pkgDir, 'package.json'),
  JSON.stringify({
    name: '@demo/pkg',
    exports: { '.': './index.js', './sub': './sub/index.js' },
  }),
);
writeFileSync(join(pkgDir, 'index.js'), '');
writeFileSync(join(pkgDir, 'sub/package.json'), JSON.stringify({}));
writeFileSync(join(pkgDir, 'sub/index.js'), '');
const plainDir = join(root, 'node_modules/plain');
mkdirSync(plainDir);
writeFileSync(
  join(plainDir, 'package.json'),
  JSON.stringify({ name: 'plain' }),
);
writeFileSync(join(plainDir, 'index.js'), '');
const namelessDir = join(root, 'node_modules/@demo/nameless');
mkdirSync(namelessDir);
writeFileSync(join(namelessDir, 'package.json'), JSON.stringify({}));
writeFileSync(join(namelessDir, 'index.js'), '');
const appPackage = join(root, 'package.json');
writeFileSync(appPackage, JSON.stringify({ name: 'app' }));

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('packageDir', () => {
  it('returns the folder of the package the specifier names', () => {
    expect(packageDir('@demo/pkg', appPackage)).toBe(pkgDir);
  });

  it('resolves from a file: URL, as a config passes import.meta.url', () => {
    expect(packageDir('@demo/pkg', pathToFileURL(appPackage).href)).toBe(
      pkgDir,
    );
  });

  it('returns the folder of an unscoped package', () => {
    expect(packageDir('plain', appPackage)).toBe(plainDir);
  });

  it('skips a nameless package.json in a subfolder of the package', () => {
    expect(packageDir('@demo/pkg/sub', appPackage)).toBe(pkgDir);
  });

  it('throws when the package is not installed where the importer is', () => {
    expect(() => packageDir('@demo/missing', appPackage)).toThrow(
      /Cannot find module '@demo\/missing'/,
    );
  });

  it('throws when no package.json above the module has its name', () => {
    expect(() => packageDir('@demo/nameless', appPackage)).toThrow(
      '@demo/nameless: no package.json named @demo/nameless above it',
    );
  });
});
