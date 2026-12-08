import type { Parser } from '../config/parser/types';
import type { Context } from './context';
import type { IR } from './types';

export function getPaginationKeywordsRegExp(pagination: Parser['pagination']): RegExp {
  const pattern = `^(${pagination.keywords.join('|')})$`;
  return new RegExp(pattern);
}

export interface Pagination {
  in: 'body' | 'cookie' | 'header' | 'path' | 'query';
  name: string;
  schema: IR.SchemaObject;
}

export function findProperty({
  context,
  name,
  schema,
  visited = new Set<string>(),
}: {
  context: Context;
  name: string;
  schema: IR.SchemaObject;
  visited?: Set<string>;
}): IR.SchemaObject | undefined {
  if (schema.$ref) {
    if (visited.has(schema.$ref)) {
      return;
    }
    visited.add(schema.$ref);
    return findProperty({
      context,
      name,
      schema: context.resolveIrRef<IR.SchemaObject>(schema.$ref),
      visited,
    });
  }

  const property = schema.properties?.[name];
  if (property) {
    return property;
  }

  if (schema.logicalOperator !== 'and') {
    return;
  }

  for (const item of schema.items ?? []) {
    const found = findProperty({ context, name, schema: item, visited });
    if (found) {
      return found;
    }
  }

  return;
}
