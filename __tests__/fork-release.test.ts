import { describe, expect, it } from 'vitest';

import { forkVersion, renameManifest } from '../scripts/fork-release';

describe('fork release', () => {
  describe('forkVersion', () => {
    it('bumps the patch and tags the fork build', () => {
      expect(forkVersion('0.99.0', 42)).toBe('0.99.1-mm.42');
      expect(forkVersion('1.4.4', 0)).toBe('1.4.5-mm.0');
    });

    it('rejects versions and builds it cannot order', () => {
      expect(() => forkVersion('latest', 1)).toThrow('Unsupported version "latest"');
      expect(() => forkVersion('0.99.0', -1)).toThrow('Invalid build number "-1"');
    });
  });

  describe('renameManifest', () => {
    const versions = new Map([
      ['@hey-api/codegen-core', '0.9.2-mm.7'],
      ['@hey-api/openapi-ts', '0.99.1-mm.7'],
      ['@hey-api/shared', '0.5.1-mm.7'],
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
            url: 'git+https://github.com/hey-api/hey-api.git',
          },
          version: '0.3.3-mm.7',
        },
        versions,
      );

      expect(renamed).toEqual({
        dependencies: {
          '@hey-api/codegen-core': 'npm:@maisonnatm/codegen-core@0.9.2-mm.7',
          '@hey-api/shared': 'npm:@maisonnatm/shared@0.5.1-mm.7',
          ansis: '4.2.0',
        },
        devDependencies: {
          '@hey-api/openapi-ts': 'npm:@maisonnatm/openapi-ts@0.99.1-mm.7',
          typescript: '6.0.3',
        },
        name: '@maisonnatm/vite-plugin',
        peerDependencies: { '@hey-api/openapi-ts': '0.99.1-mm.7', vite: '8.4.1' },
        repository: {
          directory: 'packages/vite-plugin',
          type: 'git',
          url: 'git+https://github.com/MaisonnatM/hey-api.git',
        },
        version: '0.3.3-mm.7',
      });
    });

    it('rejects a fork dependency it cannot pin to the fork build', () => {
      expect(() =>
        renameManifest(
          {
            dependencies: { '@hey-api/shared': '^0.5.0' },
            name: '@hey-api/openapi-ts',
            version: '0.99.1-mm.7',
          },
          versions,
        ),
      ).toThrow('@hey-api/openapi-ts depends on @hey-api/shared@^0.5.0; use workspace:*');
    });

    it('pins a plain peer range on a fork package to the fork build', () => {
      const renamed = renameManifest(
        {
          name: '@hey-api/nuxt',
          peerDependencies: { '@hey-api/openapi-ts': '<2', nuxt: '>=3.0.0' },
          version: '0.2.2-mm.7',
        },
        versions,
      );

      expect(renamed.peerDependencies).toEqual({
        '@hey-api/openapi-ts': '0.99.1-mm.7',
        nuxt: '>=3.0.0',
      });
      expect(renamed.dependencies).toBeUndefined();
    });
  });
});
