import fs from 'node:fs';
import path from 'node:path';

import { createClient } from '@hey-api/openapi-ts';

import { tmpDir } from './constants';
import { zodVersions } from './utils';

const spec = {
  components: {
    schemas: {
      things: {
        properties: {
          totalCount: { format: 'int64', type: 'integer' },
        },
        type: 'object',
      },
    },
  },
  info: { title: 'allOf annotation member', version: '1' },
  openapi: '3.1.0',
  paths: {
    '/things': {
      get: {
        operationId: 'getThings',
        responses: {
          '200': {
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/things' },
                    { description: 'A collection of things.' },
                  ],
                },
              },
            },
            description: 'OK',
          },
        },
      },
    },
  },
};

for (const zodVersion of zodVersions) {
  describe(`Zod ${zodVersion.folder} allOf annotation member`, () => {
    const output = path.join(tmpDir, '3.1.x', zodVersion.folder, 'allof-annotation');

    it('drops an allOf member that only carries annotations', async () => {
      await createClient({
        input: spec,
        logs: { level: 'silent' },
        output,
        plugins: [{ compatibilityVersion: zodVersion.compatibilityVersion, name: 'zod' }],
      });

      const source = fs.readFileSync(path.join(output, 'zod.gen.ts'), 'utf8');
      expect(source).toMatch(/^export const zGetThingsResponse = zThings;$/m);

      const schemas = await import(path.join(output, 'zod.gen.ts'));
      expect(schemas.zGetThingsResponse.safeParse({ totalCount: 1 }).success).toBe(true);
    });
  });
}
