import { Logger } from '@hey-api/codegen-core';
import type { OpenAPIV2 } from '@hey-api/spec-types';

import type { Filters } from '../../../../config/parser/filters';
import { Context } from '../../../../ir/context';
import { parseV2_0_X } from '../index';

function createContext(spec: OpenAPIV2.Document, filters?: Filters) {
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
        filters,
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

describe('parseV2_0_X', () => {
  it('encodes $ref for definition name containing /', () => {
    const spec: OpenAPIV2.Document = {
      definitions: {
        'node/type': {
          properties: {
            id: { type: 'string' },
          },
          type: 'object',
        },
      },
      info: { title: 'Test', version: '1' },
      paths: {},
      swagger: '2.0',
    };
    const context = createContext(spec);
    parseV2_0_X(context);
    expect(context.ir.components?.schemas?.['node/type']).toBeDefined();
  });

  it('encodes $ref for definition name containing ~', () => {
    const spec: OpenAPIV2.Document = {
      definitions: {
        'type~special': {
          properties: {
            id: { type: 'string' },
          },
          type: 'object',
        },
      },
      info: { title: 'Test', version: '1' },
      paths: {},
      swagger: '2.0',
    };
    const context = createContext(spec);
    parseV2_0_X(context);
    expect(context.ir.components?.schemas?.['type~special']).toBeDefined();
  });

  it('encodes $ref for definition name containing / and ~', () => {
    const spec: OpenAPIV2.Document = {
      definitions: {
        'node/type~special': {
          properties: {
            id: { type: 'string' },
          },
          type: 'object',
        },
      },
      info: { title: 'Test', version: '1' },
      paths: {},
      swagger: '2.0',
    };
    const context = createContext(spec);
    parseV2_0_X(context);
    expect(context.ir.components?.schemas?.['node/type~special']).toBeDefined();
  });
});

describe('parseV2_0_X filters', () => {
  function createSpec(): OpenAPIV2.Document {
    return {
      definitions: {
        Pet: { type: 'object' },
      },
      info: { title: 'Test', version: '1' },
      parameters: {
        LimitParam: { in: 'query', name: 'limit', type: 'integer' },
        PageParam: { in: 'query', name: 'page', type: 'integer' },
      },
      paths: {
        '/pets': {
          get: {
            parameters: [{ $ref: '#/parameters/PageParam' }],
            responses: {
              '200': { description: 'OK', schema: { $ref: '#/definitions/Pet' } },
              '404': { $ref: '#/responses/NotFound' },
            },
          },
        },
        '/plain': {
          get: {
            responses: { '200': { description: 'OK' } },
          },
        },
      },
      responses: {
        Gone: { description: 'Gone' },
        NotFound: { description: 'Not found' },
      },
      swagger: '2.0',
    };
  }

  function parsePaths(filters: Filters): Array<string> {
    const context = createContext(createSpec(), filters);
    parseV2_0_X(context);
    return Object.keys(context.ir.paths ?? {});
  }

  it('keeps an included operation that references top-level parameters and responses', () => {
    expect(parsePaths({ operations: { include: ['GET /pets'] } })).toEqual(['/pets']);
  });

  it.each<[string, Filters, Array<string>]>([
    ['parameters.exclude matching', { parameters: { exclude: ['/^Page/'] } }, ['/plain']],
    [
      'parameters.exclude not matching',
      { parameters: { exclude: ['/^Limit/'] } },
      ['/pets', '/plain'],
    ],
    ['parameters.include matching', { parameters: { include: ['/Param$/'] } }, ['/pets', '/plain']],
    ['parameters.include not matching', { parameters: { include: ['/^Limit/'] } }, ['/plain']],
    ['responses.exclude matching', { responses: { exclude: ['/^Not/'] } }, ['/plain']],
    [
      'responses.exclude not matching',
      { responses: { exclude: ['/^Gone/'] } },
      ['/pets', '/plain'],
    ],
    ['responses.include matching', { responses: { include: ['/Found$/'] } }, ['/pets', '/plain']],
    ['responses.include not matching', { responses: { include: ['/^Gone/'] } }, ['/plain']],
    ['exact parameters.exclude', { parameters: { exclude: ['PageParam'] } }, ['/plain']],
    ['exact responses.exclude', { responses: { exclude: ['NotFound'] } }, ['/plain']],
  ])('applies %s', (_, filters, paths) => {
    expect(parsePaths(filters)).toEqual(paths);
  });

  it('warns that request body filters do not apply to Swagger 2.0', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(parsePaths({ requestBodies: { exclude: ['/Body/'] } })).toEqual(['/pets', '/plain']);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('requestBodies'));
    } finally {
      warn.mockRestore();
    }
  });
});

describe('parseV2_0_X enums', () => {
  it('keeps enum nullability when `x-nullable` is true and `enum` has no `null` value', () => {
    const spec: OpenAPIV2.Document = {
      definitions: {
        Foo: {
          enum: ['confirmed', 'discarded'],
          type: 'string',
          'x-nullable': true,
        },
      },
      info: { title: 'Test', version: '1' },
      paths: {},
      swagger: '2.0',
    };
    const context = createContext(spec);
    parseV2_0_X(context);
    const items = context.ir.components?.schemas?.Foo?.items;
    expect(items).toContainEqual({ const: null, type: 'null' });
    expect(items?.filter((item) => item.type === 'null')).toHaveLength(1);
  });
});

describe('parseV2_0_X $ref', () => {
  it('makes a `$ref` with an `x-nullable` sibling nullable, like its allOf wrapper form', () => {
    const spec: OpenAPIV2.Document = {
      definitions: {
        Bar: {
          properties: {
            id: { type: 'string' },
          },
          type: 'object',
        },
        Foo: {
          properties: {
            plain: { $ref: '#/definitions/Bar' },
            sibling: {
              $ref: '#/definitions/Bar',
              'x-nullable': true,
            },
            wrapped: {
              allOf: [{ $ref: '#/definitions/Bar' }],
              'x-nullable': true,
            },
          },
          type: 'object',
        },
      },
      info: { title: 'Test', version: '1' },
      paths: {},
      swagger: '2.0',
    };
    const context = createContext(spec);
    parseV2_0_X(context);
    const properties = context.ir.components?.schemas?.Foo?.properties;
    expect(properties?.sibling).toEqual(properties?.wrapped);
    expect(properties?.sibling).toMatchObject({
      items: [{ $ref: '#/components/schemas/Bar' }, { type: 'null' }],
      logicalOperator: 'or',
    });
    expect(properties?.plain).toEqual({ $ref: '#/components/schemas/Bar' });
  });
});
