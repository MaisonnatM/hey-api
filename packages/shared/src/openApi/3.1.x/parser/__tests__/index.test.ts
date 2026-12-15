import { Logger } from '@hey-api/codegen-core';
import type { OpenAPIV3_1 } from '@hey-api/spec-types';

import { Context } from '../../../../ir/context';
import { parseV3_1_X } from '../index';

function createContext(spec: OpenAPIV3_1.Document) {
  return new Context({
    config: {
      input: [],
      logs: {},
      // @ts-expect-error
      output: {
        case: undefined,
        entryFile: false,
        path: '',
      },
      // @ts-expect-error - partial config for testing
      parser: {
        pagination: { keywords: [] },
        transforms: {
          enums: { case: 'PascalCase', enabled: false, mode: 'root', name: '{{name}}Enum' },
          propertiesRequiredByDefault: false,
          readWrite: {
            enabled: false,
            requests: { case: 'preserve', name: '{{name}}Writable' },
            responses: { case: 'preserve', name: '{{name}}' },
          },
        },
      },
      pluginOrder: [],
      plugins: {},
    },
    dependencies: {},
    logger: new Logger(),
    spec,
  });
}

describe('parseV3_1_X', () => {
  it('encodes $ref for schema name containing /', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        schemas: {
          'node/type': {
            properties: {
              id: { type: 'string' },
            },
            type: 'object',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    expect(context.ir.components?.schemas?.['node/type']).toBeDefined();
  });

  it('encodes $ref for schema name containing ~', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        schemas: {
          'type~special': {
            properties: {
              id: { type: 'string' },
            },
            type: 'object',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    expect(context.ir.components?.schemas?.['type~special']).toBeDefined();
  });

  it('encodes $ref for schema name containing / and ~', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        schemas: {
          'node/type~special': {
            properties: {
              id: { type: 'string' },
            },
            type: 'object',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    expect(context.ir.components?.schemas?.['node/type~special']).toBeDefined();
  });

  it('encodes $ref for parameter name containing special characters', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        parameters: {
          'param/special~name': {
            in: 'query' as const,
            name: 'special',
            schema: { type: 'string' },
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    expect(context.ir.components?.parameters?.['param/special~name']).toBeDefined();
  });

  it('encodes $ref for requestBody name containing special characters', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        requestBodies: {
          'body/special~name': {
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    expect(context.ir.components?.requestBodies?.['body/special~name']).toBeDefined();
  });

  it.each(['allOf', 'anyOf', 'oneOf'] as const)(
    'keeps the array when items mix $ref with %s',
    (composition) => {
      const spec: OpenAPIV3_1.Document = {
        components: {
          schemas: {
            Base: { properties: { op: { type: 'string' } }, type: 'object' },
            Composite: { properties: { kind: { type: 'string' } }, type: 'object' },
            Field: { properties: { op: { type: 'string' } }, type: 'object' },
            Holder: {
              properties: {
                filters: {
                  items: {
                    $ref: '#/components/schemas/Base',
                    [composition]: [
                      { $ref: '#/components/schemas/Field' },
                      { $ref: '#/components/schemas/Composite' },
                    ],
                  },
                  type: 'array',
                },
              },
              type: 'object',
            },
          },
        },
        info: { title: 'Test', version: '1' },
        openapi: '3.1.0',
      };
      const context = createContext(spec);
      parseV3_1_X(context);
      const filters = context.ir.components?.schemas?.Holder?.properties?.filters;
      expect(filters).not.toHaveProperty('$ref');
      expect(filters).toMatchObject({
        items: [{ $ref: '#/components/schemas/Base' }],
        type: 'array',
      });
    },
  );

  it('keeps enum nullability when `type` includes `null` and `enum` has no `null` value', () => {
    const spec: OpenAPIV3_1.Document = {
      components: {
        schemas: {
          Foo: {
            enum: ['foo', 'bar'],
            type: ['string', 'null'],
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.1.0',
    };
    const context = createContext(spec);
    parseV3_1_X(context);
    const items = context.ir.components?.schemas?.Foo?.items;
    expect(items).toContainEqual({ const: null, type: 'null' });
    expect(items?.filter((item) => item.type === 'null')).toHaveLength(1);
  });
});
