import type { Graph, NodeInfo } from '../../../../graph';
import { pruneSchemaByScope } from '../readWrite';

const graphWithNode = (pointer: string, scopes: NodeInfo['scopes']): Graph => ({
  nodeDependencies: new Map(),
  nodes: new Map([[pointer, { key: null, node: {}, parentPointer: null, scopes }]]),
  subtreeDependencies: new Map(),
  transitiveDependencies: new Map(),
});

describe('pruneSchemaByScope', () => {
  it('keeps a `$ref` with a `type` sibling when the referenced schema is not only in the excluded scope', () => {
    const graph = graphWithNode('#/components/schemas/Foo', new Set(['read', 'write']));
    const schema = { $ref: '#/components/schemas/Foo', type: 'object' };

    const shouldRemove = pruneSchemaByScope(graph, schema, 'writeOnly');

    expect(shouldRemove).toBe(false);
    expect(schema).toEqual({ $ref: '#/components/schemas/Foo', type: 'object' });
  });

  it('removes a `$ref` whose referenced schema is only in the excluded scope', () => {
    const graph = graphWithNode('#/components/schemas/Bar', new Set(['write']));
    const schema = { $ref: '#/components/schemas/Bar', type: 'object' };

    const shouldRemove = pruneSchemaByScope(graph, schema, 'writeOnly');

    expect(shouldRemove).toBe(true);
  });

  it('removes an empty object schema without `$ref`', () => {
    const graph: Graph = {
      nodeDependencies: new Map(),
      nodes: new Map(),
      subtreeDependencies: new Map(),
      transitiveDependencies: new Map(),
    };
    const schema = { type: 'object' };

    const shouldRemove = pruneSchemaByScope(graph, schema, 'writeOnly');

    expect(shouldRemove).toBe(true);
  });
});
