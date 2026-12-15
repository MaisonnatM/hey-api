import { fromRef } from '@hey-api/codegen-core';
import type { IR } from '@hey-api/shared';
import { pathToJsonPointer } from '@hey-api/shared';

import { $ } from '../../../ts-dsl';
import { identifiers } from '../constants';
import type { IntersectionResolverContext } from '../resolvers';
import type { ZodPlugin } from '../types';
import type { Chain } from './chain';
import type { ZodResult } from './types';

const discriminatedMemberRefsCache = new WeakMap<IR.Model, ReadonlySet<string>>();

/**
 * Collects the `$ref`s of every member of a union with a discriminator,
 * anywhere in the component schemas.
 */
function discriminatedMemberRefs(ir: IR.Model): ReadonlySet<string> {
  const cached = discriminatedMemberRefsCache.get(ir);
  if (cached) return cached;

  const refs = new Set<string>();
  const visited = new WeakSet<object>();
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }

    const schema = value as IR.SchemaObject;
    if (schema.discriminator && schema.logicalOperator !== 'and' && schema.items) {
      for (const item of schema.items) {
        if (item.$ref) refs.add(item.$ref);
      }
    }

    for (const key in schema) {
      visit(schema[key as keyof IR.SchemaObject]);
    }
  };
  visit(ir.components?.schemas);

  discriminatedMemberRefsCache.set(ir, refs);
  return refs;
}

function isPlainObject(schema: IR.SchemaObject | undefined): boolean {
  return Boolean(
    schema &&
    schema.type === 'object' &&
    !schema.logicalOperator &&
    schema.properties &&
    Object.keys(schema.properties).length,
  );
}

/**
 * Whether an `allOf` intersection should be emitted as a single object
 * extended with the shape of each member, instead of an intersection.
 *
 * Discriminated unions accept only object members, so this applies to members
 * of a union with a discriminator whose `allOf` items are all plain objects
 * (inline or referenced). Other intersections keep `.and()` semantics.
 */
export function shouldExtendObjectIntersection({
  items,
  path,
  plugin,
  schemas,
}: {
  items: ReadonlyArray<ZodResult>;
  path: IntersectionResolverContext['path'];
  plugin: ZodPlugin['Instance'];
  schemas: ReadonlyArray<IR.SchemaObject>;
}): boolean {
  if (items.length < 2 || items.length !== schemas.length) return false;

  if (!discriminatedMemberRefs(plugin.context.ir).has(pathToJsonPointer(fromRef(path)))) {
    return false;
  }

  return schemas.every((schema, index) => {
    const item = items[index]!;
    if (item.meta.hasLazy || item.meta.nullable) return false;

    if (!schema.$ref) return isPlainObject(schema);

    try {
      return isPlainObject(plugin.context.resolveIrRef<IR.SchemaObject>(schema.$ref));
    } catch {
      return false;
    }
  });
}

/**
 * Whether the intersection handler emits an extended object for these items,
 * i.e. {@link shouldExtendObjectIntersection} holds and no custom
 * intersection resolver replaces the default output.
 */
export function emitsExtendedObject(
  args: Parameters<typeof shouldExtendObjectIntersection>[0],
): boolean {
  const { plugin } = args;
  if (plugin.config.$resolvers?.intersection ?? plugin.config['~resolvers']?.intersection) {
    return false;
  }
  return shouldExtendObjectIntersection(args);
}

/**
 * Folds object members into the first one with `.extend(member.shape)`, or
 * `z.extend(chain, member.shape)` for Zod Mini.
 */
export function extendObjectChain({
  members,
  mini,
  plugin,
}: {
  /** Must contain at least one member. */
  members: ReadonlyArray<ZodResult>;
  mini?: boolean;
  plugin: ZodPlugin['Instance'];
}): Chain {
  const { z } = plugin.imports;

  let chain = members[0]!.chain;
  for (const member of members.slice(1)) {
    const shape = member.chain.attr(identifiers.shape);
    chain = mini
      ? $(z).attr(identifiers.extend).call(chain, shape)
      : chain.attr(identifiers.extend).call(shape);
  }
  return chain;
}
