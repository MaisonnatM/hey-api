import type { OpenAPIV3_1 } from '@hey-api/spec-types';

import { defaultPaginationKeywords } from '../../../../config/parser/config';
import type { Context } from '../../../../ir/context';
import { paginationField } from '../pagination';

describe('paginationField', () => {
  const schemas: Record<string, OpenAPIV3_1.SchemaObject> = {
    '#/components/schemas/A': {
      allOf: [
        { $ref: '#/components/schemas/A' },
        { properties: { offset: { type: 'integer' } }, type: 'object' },
      ],
    },
    '#/components/schemas/B': {
      allOf: [{ $ref: '#/components/schemas/B' }],
    },
  };
  const context = {
    config: { parser: { pagination: { keywords: defaultPaginationKeywords } } },
    resolveRef: (ref: string) => schemas[ref],
  } as unknown as Context;

  it('terminates on self-referencing allOf members', () => {
    expect(
      paginationField({
        context,
        name: 'body',
        schema: { $ref: '#/components/schemas/A' },
      }),
    ).toBe('offset');
    expect(
      paginationField({
        context,
        name: 'body',
        schema: { $ref: '#/components/schemas/B' },
      }),
    ).toBe(false);
  });
});
