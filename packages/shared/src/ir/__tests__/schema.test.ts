import { deduplicateSchema } from '../schema';
import type { IR } from '../types';

describe('deduplicateSchema', () => {
  const scenarios: ReadonlyArray<{
    description: string;
    detectFormat?: boolean;
    result: IR.SchemaObject;
    schema: IR.SchemaObject;
  }> = [
    {
      description: 'keeps multiple strings if they have different formats',
      result: {
        items: [
          {
            format: 'uuid',
            type: 'string',
          },
          {
            type: 'string',
          },
        ],
        logicalOperator: 'or',
      },
      schema: {
        items: [
          {
            format: 'uuid',
            type: 'string',
          },
          {
            type: 'string',
          },
        ],
        logicalOperator: 'or',
      },
    },
    {
      description:
        'discards duplicate strings if they have different formats and `detectFormat` is `false`',
      detectFormat: false,
      result: {
        format: 'uuid',
        type: 'string',
      },
      schema: {
        items: [
          {
            format: 'uuid',
            type: 'string',
          },
          {
            type: 'string',
          },
        ],
        logicalOperator: 'or',
      },
    },
    {
      description: 'drops annotation-only `unknown` members from intersections',
      result: {
        $ref: '#/components/schemas/things',
      },
      schema: {
        items: [
          {
            $ref: '#/components/schemas/things',
          },
          {
            description: 'A collection of things.',
            type: 'unknown',
          },
        ],
        logicalOperator: 'and',
      },
    },
    {
      description: 'keeps the other members of an intersection when dropping `unknown` members',
      result: {
        items: [
          {
            $ref: '#/components/schemas/a',
          },
          {
            $ref: '#/components/schemas/b',
          },
        ],
        logicalOperator: 'and',
      },
      schema: {
        items: [
          {
            $ref: '#/components/schemas/a',
          },
          {
            type: 'unknown',
          },
          {
            $ref: '#/components/schemas/b',
          },
        ],
        logicalOperator: 'and',
      },
    },
    {
      description: 'keeps `unknown` members in unions',
      result: {
        items: [
          {
            $ref: '#/components/schemas/things',
          },
          {
            type: 'unknown',
          },
        ],
        logicalOperator: 'or',
      },
      schema: {
        items: [
          {
            $ref: '#/components/schemas/things',
          },
          {
            type: 'unknown',
          },
        ],
        logicalOperator: 'or',
      },
    },
  ];

  it.each(scenarios)('$description', ({ detectFormat, result, schema }) => {
    expect(deduplicateSchema({ detectFormat, schema })).toEqual(result);
  });
});
