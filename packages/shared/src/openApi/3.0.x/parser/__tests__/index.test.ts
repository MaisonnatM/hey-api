import { Logger } from '@hey-api/codegen-core';
import type { OpenAPIV3 } from '@hey-api/spec-types';

import { Context } from '../../../../ir/context';
import { parseV3_0_X } from '../index';

function createContext(spec: OpenAPIV3.Document) {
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

describe('parseV3_0_X', () => {
  it('encodes $ref for schema name containing /', () => {
    const spec: OpenAPIV3.Document = {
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
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.schemas?.['node/type']).toBeDefined();
  });

  it('encodes $ref for schema name containing ~', () => {
    const spec: OpenAPIV3.Document = {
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
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.schemas?.['type~special']).toBeDefined();
  });

  it('encodes $ref for schema name containing / and ~', () => {
    const spec: OpenAPIV3.Document = {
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
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.schemas?.['node/type~special']).toBeDefined();
  });

  it('encodes $ref for parameter name containing special characters', () => {
    const spec: OpenAPIV3.Document = {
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
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.parameters?.['param/special~name']).toBeDefined();
  });

  it('encodes $ref for requestBody name containing special characters', () => {
    const spec: OpenAPIV3.Document = {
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
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.requestBodies?.['body/special~name']).toBeDefined();
  });

  it('keeps enum nullability when `nullable` is true and `enum` has no `null` value', () => {
    const spec: OpenAPIV3.Document = {
      components: {
        schemas: {
          Foo: {
            enum: ['foo', 'bar'],
            nullable: true,
            type: 'string',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    const items = context.ir.components?.schemas?.Foo?.items;
    expect(items).toContainEqual({ const: null, type: 'null' });
    expect(items?.filter((item) => item.type === 'null')).toHaveLength(1);
  });

  it('adds a single null member when `nullable` is true and `enum` has a `null` value', () => {
    const spec: OpenAPIV3.Document = {
      components: {
        schemas: {
          Foo: {
            enum: ['foo', 'bar', null],
            nullable: true,
            type: 'string',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    const items = context.ir.components?.schemas?.Foo?.items;
    expect(items?.filter((item) => item.type === 'null')).toHaveLength(1);
  });

  it('makes a `$ref` with a `nullable` sibling nullable, like its allOf wrapper form', () => {
    const spec: OpenAPIV3.Document = {
      components: {
        schemas: {
          Bar: {
            properties: {
              id: { type: 'string' },
            },
            type: 'object',
          },
          Foo: {
            properties: {
              plain: { $ref: '#/components/schemas/Bar' },
              sibling: {
                $ref: '#/components/schemas/Bar',
                nullable: true,
              } as OpenAPIV3.ReferenceObject,
              wrapped: {
                allOf: [{ $ref: '#/components/schemas/Bar' }],
                nullable: true,
              },
            },
            type: 'object',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    const properties = context.ir.components?.schemas?.Foo?.properties;
    expect(properties?.sibling).toEqual(properties?.wrapped);
    expect(properties?.sibling).toEqual({
      items: [{ $ref: '#/components/schemas/Bar' }, { type: 'null' }],
      logicalOperator: 'or',
    });
    expect(properties?.plain).toEqual({ $ref: '#/components/schemas/Bar' });
  });

  it('keeps the discriminator of a `$ref` with a `nullable` sibling', () => {
    const spec: OpenAPIV3.Document = {
      components: {
        schemas: {
          Holder: {
            properties: {
              pet: {
                $ref: '#/components/schemas/Pet',
                nullable: true,
              } as OpenAPIV3.ReferenceObject,
            },
            type: 'object',
          },
          Pet: {
            discriminator: { propertyName: 'kind' },
            properties: {
              kind: { type: 'string' },
            },
            required: ['kind'],
            type: 'object',
          },
        },
      },
      info: { title: 'Test', version: '1' },
      openapi: '3.0.3',
      paths: {},
    };
    const context = createContext(spec);
    parseV3_0_X(context);
    expect(context.ir.components?.schemas?.Holder?.properties?.pet).toEqual({
      items: [{ $ref: '#/components/schemas/Pet' }, { type: 'null' }],
      logicalOperator: 'or',
    });
  });
});
