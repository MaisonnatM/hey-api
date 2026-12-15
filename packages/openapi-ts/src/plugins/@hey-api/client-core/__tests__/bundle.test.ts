import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const pluginsDir = path.join(import.meta.dirname, '..', '..');
const tsc = path.join(
  path.dirname(createRequire(import.meta.url).resolve('typescript/package.json')),
  'bin',
  'tsc',
);

const bundleFiles = fs
  .readdirSync(pluginsDir)
  .filter((dir) => dir.startsWith('client-'))
  .flatMap((dir) => {
    const bundleDir = path.join(pluginsDir, dir, 'bundle');
    return fs.existsSync(bundleDir)
      ? fs
          .readdirSync(bundleDir)
          .filter((file) => file.endsWith('.ts'))
          .map((file) => path.join(bundleDir, file))
      : [];
  });

describe('client bundles', () => {
  // type-checks every bundle along with its dependencies' types, which takes several seconds on a busy CI runner
  it('pass noImplicitReturns without strict mode', { timeout: 60_000 }, () => {
    const result = spawnSync(
      process.execPath,
      [
        tsc,
        '--ignoreConfig',
        '--noEmit',
        '--noImplicitReturns',
        '--strict',
        'false',
        '--skipLibCheck',
        '--target',
        'es2022',
        '--module',
        'esnext',
        '--moduleResolution',
        'bundler',
        '--lib',
        'es2022,dom,dom.iterable',
        '--pretty',
        'false',
        ...bundleFiles,
      ],
      { cwd: pluginsDir, encoding: 'utf8' },
    );

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBeNull();
    expect(bundleFiles.length).toBeGreaterThan(0);
    // a rejected option (TS5xxx/TS6xxx) stops tsc before type-checking
    expect(result.stdout).not.toMatch(/error TS[56]\d{3}/);
    const errors = result.stdout.split(/\r?\n/).filter((line) => line.includes('error TS7030'));
    expect(errors).toEqual([]);
  });
});
