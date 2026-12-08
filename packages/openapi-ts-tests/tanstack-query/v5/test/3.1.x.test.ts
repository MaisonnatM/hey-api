import fs from 'node:fs';
import path from 'node:path';

import { createClient } from '@hey-api/openapi-ts';

import { getFilePaths } from '../../../utils';
import { snapshotsDir, tmpDir } from './constants';
import { createConfigFactory } from './utils';

const version = '3.1.x';

const outputDir = path.join(tmpDir, version);

describe(`OpenAPI ${version}`, () => {
  const createConfig = createConfigFactory({
    openApiVersion: version,
    outputDir,
  });

  const scenarios = [
    {
      config: createConfig({
        input: 'internal-name-conflict.json',
        output: 'internal-name-conflict',
        plugins: ['@hey-api/client-fetch', '@tanstack/react-query'],
      }),
      description: 'handles conflict between generated code and internal artifacts',
    },
    {
      config: createConfig({
        input: 'query-options-name-conflict.yaml',
        output: 'query-options-name-conflict',
        plugins: ['@hey-api/client-fetch', '@tanstack/react-query'],
      }),
      description:
        'queryFn calls the SDK alias when operationId collides with a generated queryOptions name',
    },
    {
      config: createConfig({
        input: 'pagination-ref.yaml',
        output: 'pagination-ref',
        plugins: ['@hey-api/client-fetch', '@tanstack/react-query'],
      }),
      description: 'detects pagination fields',
    },
    {
      config: createConfig({
        input: 'pagination-allof.yaml',
        output: 'pagination-allof',
        parser: {
          hooks: {
            operations: {
              isQuery: (operation) => (operation.id === 'postAllOf' ? true : undefined),
            },
          },
        },
        plugins: [
          '@hey-api/client-fetch',
          { infiniteQueryOptions: true, name: '@tanstack/react-query' },
        ],
      }),
      description: 'detects pagination fields inside allOf request bodies',
    },
    {
      config: createConfig({
        input: 'sse-post.yaml',
        output: 'sse-react-query',
        plugins: ['@hey-api/client-fetch', '@tanstack/react-query'],
      }),
      description: 'SSE POST endpoint is excluded from TanStack React Query mutations',
    },
  ];

  it.each(scenarios)('$description', async ({ config }) => {
    await createClient(config);

    const filePaths = getFilePaths(config.output);

    await Promise.all(
      filePaths.map(async (filePath) => {
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        await expect(fileContent).toMatchFileSnapshot(
          path.join(snapshotsDir, version, filePath.slice(outputDir.length + 1)),
        );
      }),
    );
  });

  it('writes the page param into body.offset for allOf request bodies', async () => {
    const { config } = scenarios.find(({ config }) => config.output.endsWith('pagination-allof'))!;
    await createClient(config);

    const file = getFilePaths(config.output).find((filePath) =>
      filePath.endsWith('react-query.gen.ts'),
    )!;
    const content = fs.readFileSync(file, 'utf-8');
    expect(content).toContain('postAllOfInfiniteOptions');
    expect(content).toContain('postAllOfInfiniteQueryKey');
    expect(content).toMatch(/body:\s*\{[^}]*offset: pageParam/);
  });
});
