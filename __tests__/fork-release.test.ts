import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { getReleasePlan } from '@changesets/get-release-plan';
import { describe, expect, it } from 'vitest';

import {
  floorBaseVersions,
  forkFloor,
  renameManifest,
  waitForRegistry,
} from '../scripts/fork-release';

describe('fork release', () => {
  describe('forkFloor', () => {
    it('opens the minor after upstream latest', () => {
      expect(forkFloor('0.99.0')).toBe('0.100.0');
      expect(forkFloor('0.0.24')).toBe('0.1.0');
      expect(forkFloor('1.4.4')).toBe('1.5.0');
    });

    it('rejects versions it cannot order', () => {
      expect(() => forkFloor('latest')).toThrow('Unsupported version "latest"');
      expect(() => forkFloor('0.0.0-next-20261208')).toThrow(
        'Unsupported version "0.0.0-next-20261208"',
      );
    });
  });

  describe('floorBaseVersions', () => {
    const floors = new Map([
      ['@hey-api/openapi-ts', '0.100.0'],
      ['@hey-api/shared', '0.6.0'],
      ['@hey-api/types', '0.2.0'],
    ]);

    it('starts releases planned below their floor from a prerelease of the floor', () => {
      const bases = floorBaseVersions(
        [
          { name: '@hey-api/openapi-ts', newVersion: '0.99.1' },
          { name: '@hey-api/shared', newVersion: '0.5.10' },
        ],
        floors,
      );

      expect(bases).toEqual(
        new Map([
          ['@hey-api/openapi-ts', '0.100.0-0'],
          ['@hey-api/shared', '0.6.0-0'],
        ]),
      );
    });

    it('leaves releases at or above their floor, and packages upstream never published', () => {
      const bases = floorBaseVersions(
        [
          { name: '@hey-api/openapi-ts', newVersion: '0.100.0' },
          { name: '@hey-api/shared', newVersion: '1.0.0' },
          { name: '@hey-api/types', newVersion: '0.2.1' },
          { name: '@hey-api/codegen-cli', newVersion: '0.0.2' },
        ],
        floors,
      );

      expect(bases).toEqual(new Map());
    });

    it('relies on changesets bumping a floor base to the floor, and a major past it', async () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-floor-'));
      const write = (file: string, content: string) => {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), content);
      };
      try {
        write('package.json', JSON.stringify({ name: 'root', private: true }));
        write('pnpm-workspace.yaml', "packages: ['packages/*']\n");
        write('.changeset/config.json', JSON.stringify({ baseBranch: 'main', changelog: false }));
        for (const type of ['major', 'minor', 'patch']) {
          write(
            `packages/${type}/package.json`,
            JSON.stringify({ name: type, version: '0.100.0-0' }),
          );
          write(`.changeset/${type}.md`, `---\n'${type}': ${type}\n---\n\n${type}\n`);
        }

        const { releases } = await getReleasePlan(root);

        expect(
          Object.fromEntries(releases.map(({ name, newVersion }) => [name, newVersion])),
        ).toEqual({ major: '1.0.0', minor: '0.100.0', patch: '0.100.0' });
      } finally {
        fs.rmSync(root, { force: true, recursive: true });
      }
    });
  });

  describe('renameManifest', () => {
    const versions = new Map([
      ['@hey-api/codegen-core', '0.10.0'],
      ['@hey-api/openapi-ts', '0.100.0'],
      ['@hey-api/shared', '0.6.0'],
    ]);

    it('aliases fork dependencies and keeps their @hey-api keys', () => {
      const renamed = renameManifest(
        {
          dependencies: {
            '@hey-api/codegen-core': 'workspace:*',
            '@hey-api/shared': 'workspace:*',
            ansis: '4.2.0',
          },
          devDependencies: { '@hey-api/openapi-ts': 'workspace:*', typescript: '6.0.3' },
          name: '@hey-api/vite-plugin',
          peerDependencies: { '@hey-api/openapi-ts': 'workspace:*', vite: '8.4.1' },
          repository: {
            directory: 'packages/vite-plugin',
            type: 'git',
            url: 'git+https://github.com/MaisonnatM/hey-api.git',
          },
          version: '0.4.0',
        },
        versions,
      );

      expect(renamed).toEqual({
        dependencies: {
          '@hey-api/codegen-core': 'npm:@maisonnatm/codegen-core@0.10.0',
          '@hey-api/shared': 'npm:@maisonnatm/shared@0.6.0',
          ansis: '4.2.0',
        },
        devDependencies: {
          '@hey-api/openapi-ts': 'npm:@maisonnatm/openapi-ts@0.100.0',
          typescript: '6.0.3',
        },
        name: '@maisonnatm/vite-plugin',
        peerDependencies: { '@hey-api/openapi-ts': '>=0.100.0', vite: '8.4.1' },
        repository: {
          directory: 'packages/vite-plugin',
          type: 'git',
          url: 'git+https://github.com/MaisonnatM/hey-api.git',
        },
        version: '0.4.0',
      });
    });

    it('rejects a fork dependency it cannot pin to the fork release', () => {
      expect(() =>
        renameManifest(
          {
            dependencies: { '@hey-api/shared': '^0.5.0' },
            name: '@hey-api/openapi-ts',
            version: '0.100.0',
          },
          versions,
        ),
      ).toThrow('@hey-api/openapi-ts depends on @hey-api/shared@^0.5.0; use workspace:*');
    });

    it('keeps a plain peer range on a fork package', () => {
      const renamed = renameManifest(
        {
          name: '@hey-api/nuxt',
          peerDependencies: { '@hey-api/openapi-ts': '<2', nuxt: '>=3.0.0' },
          version: '0.3.0',
        },
        versions,
      );

      expect(renamed.peerDependencies).toEqual({
        '@hey-api/openapi-ts': '<2',
        nuxt: '>=3.0.0',
      });
      expect(renamed.dependencies).toBeUndefined();
    });
  });

  describe('waitForRegistry', () => {
    const releases = [
      { name: '@maisonnatm/openapi-ts', version: '0.100.1' },
      { name: '@maisonnatm/spec-types', version: '0.3.1' },
    ];

    it('waits for a version npm lists on a later poll, through a failed lookup', async () => {
      const polls: Array<string> = [];
      await waitForRegistry(releases, {
        intervalMs: 0,
        lookup: async (name, version) => {
          polls.push(name);
          if (polls.length === 3) {
            throw new Error('npm registry answered 503 for @maisonnatm/spec-types');
          }
          return name.endsWith('spec-types') && polls.length < 4 ? undefined : version;
        },
      });
      expect(polls).toEqual([
        '@maisonnatm/openapi-ts',
        '@maisonnatm/spec-types',
        '@maisonnatm/spec-types',
        '@maisonnatm/spec-types',
      ]);
    });

    it('fails naming each version npm still lacks at the deadline', async () => {
      await expect(
        waitForRegistry(releases, {
          lookup: async (name, version) => (name.endsWith('openapi-ts') ? version : undefined),
          timeoutMs: 0,
        }),
      ).rejects.toThrow(
        'npm still does not list @maisonnatm/spec-types@0.3.1 after changeset publish',
      );
    });
  });
});
