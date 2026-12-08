import path from 'node:path';

import { createClient } from '@hey-api/openapi-ts';

import { tmpDir } from './constants';
import { zodVersions } from './utils';

const spec = {
  components: {
    schemas: {
      Upload: {
        properties: {
          content: { contentMediaType: 'application/octet-stream', type: 'string' },
          file: { format: 'binary', maxLength: 1, pattern: '^a$', type: 'string' },
          files: { items: { format: 'binary', type: 'string' }, type: 'array' },
        },
        required: ['file'],
        type: 'object',
      },
    },
  },
  info: { title: 'binary strings', version: '1' },
  openapi: '3.1.1',
  paths: {
    '/upload': {
      post: {
        operationId: 'uploadFile',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/Upload' },
            },
          },
          required: true,
        },
        responses: {
          '200': {
            content: {
              'application/octet-stream': {
                schema: { format: 'binary', type: 'string' },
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
  describe(`Zod ${zodVersion.folder} binary strings`, () => {
    const output = path.join(tmpDir, '3.1.x', zodVersion.folder, 'binary-validation');

    it('accepts Blob and File and rejects strings', async () => {
      await createClient({
        input: spec,
        logs: { level: 'silent' },
        output,
        plugins: [{ compatibilityVersion: zodVersion.compatibilityVersion, name: 'zod' }],
      });

      const schemas = await import(path.join(output, 'zod.gen.ts'));
      const blob = new Blob(['x']);
      const file = new File(['longer than maxLength'], 'x.txt');

      expect(schemas.zUpload.safeParse({ content: blob, file, files: [blob, file] }).success).toBe(
        true,
      );
      expect(schemas.zUpload.safeParse({ file: 'x' }).success).toBe(false);
      expect(schemas.zUploadFileResponse.safeParse(blob).success).toBe(true);
    });
  });
}
