import fs from 'node:fs';
import path from 'node:path';

import { createClient } from '@hey-api/openapi-ts';

import { getFilePaths } from '../../../utils';
import { snapshotsDir, tmpDir } from './constants';
import { createConfigFactory, zodVersions } from './utils';

const version = '3.0.x';

for (const zodVersion of zodVersions) {
  const outputDir = path.join(tmpDir, version, zodVersion.folder);

  describe(`OpenAPI ${version}`, () => {
    const createConfig = createConfigFactory({
      openApiVersion: version,
      outputDir,
      zodVersion,
    });

    const scenarios = [
      {
        config: createConfig({
          input: 'all-of-one-of-chain.yaml',
          output: 'all-of-one-of-chain',
        }),
        description:
          'chains intersections when allOf has more than two members and the first is oneOf',
      },
      {
        config: createConfig({
          input: 'array-items-one-of-length-1.yaml',
          output: 'array-items-one-of-length-1',
        }),
        description: 'generates correct array when items are oneOf array with single item',
      },
      {
        config: createConfig({
          input: 'circular.yaml',
          output: 'circular',
        }),
        description: 'generates circular schemas',
      },
      {
        config: createConfig({
          input: 'discriminator-allof-member.yaml',
          output: 'discriminator-allof-member',
        }),
        description:
          'falls back to z.union() when discriminated union members have allOf (intersection)',
      },
      {
        config: createConfig({
          input: 'discriminator-empty-object-member.yaml',
          output: 'discriminator-empty-object-member',
        }),
        description:
          'falls back to z.union() when a discriminated union member is an empty object (z.record cannot be extended)',
      },
      {
        config: createConfig({
          input: 'enum-null.json',
          output: 'enum-null',
        }),
        description: 'handles null enums',
      },
      {
        config: createConfig({
          input: 'validators.json',
          output: 'validators',
        }),
        description: 'generates validator schemas',
      },
    ];

    it.each(scenarios)('$description', async ({ config }) => {
      await createClient(config);

      const filePaths = getFilePaths(config.output);

      await Promise.all(
        filePaths.map(async (filePath) => {
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          await expect(fileContent).toMatchFileSnapshot(
            path.join(
              snapshotsDir,
              version,
              zodVersion.folder,
              filePath.slice(outputDir.length + 1),
            ),
          );
        }),
      );
    });

    it('never passes more than two arguments to z.intersection()', async () => {
      const config = createConfig({
        input: 'all-of-one-of-chain.yaml',
        output: 'all-of-one-of-chain-args',
      });
      await createClient(config);

      for (const filePath of getFilePaths(config.output)) {
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        let index = fileContent.indexOf('intersection(');
        while (index !== -1) {
          let depth = 0;
          let args = 1;
          for (let i = index + 'intersection'.length; i < fileContent.length; i++) {
            const char = fileContent[i];
            if (char === '(' || char === '[' || char === '{') depth++;
            else if (char === ')' || char === ']' || char === '}') {
              depth--;
              if (!depth) break;
            } else if (char === ',' && depth === 1 && !/^\s*\)/.test(fileContent.slice(i + 1)))
              args++;
          }
          expect(args).toBeLessThanOrEqual(2);
          index = fileContent.indexOf('intersection(', index + 1);
        }
      }
    });
  });
}
