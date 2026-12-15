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
 * anywhere in the model (component schemas, operations and webhooks).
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
  visit(ir.paths);
  visit(ir.webhooks);

  discriminatedMemberRefsCache.set(ir, refs);
  return refs;
}

/**
 * Whether the validator emitted for this schema is a bare object, which
 * exposes `.shape` and accepts `.extend()`. Object-level modifiers (e.g.
 * `.default()` or `.readonly()`) wrap the object and remove both. Every
 * required property must be declared by the object itself, since extending
 * keeps only the requiredness of each member's own properties.
 */
function isExtendableObject(schema: IR.SchemaObject | undefined): schema is IR.SchemaObject {
  if (
    !schema ||
    schema.type !== 'object' ||
    schema.logicalOperator ||
    schema.default !== undefined ||
    schema.accessScope === 'read' ||
    !schema.properties ||
    !Object.keys(schema.properties).length
  ) {
    return false;
  }
  return (schema.required ?? []).every((name) => name in schema.properties!);
}

/** Keys that don't constrain the values a property accepts. */
const unconstrainedPropertyKeys: Record<string, true> = {
  deprecated: true,
  description: true,
  example: true,
  title: true,
  type: true,
};

/**
 * Whether a property declared again by a later member can replace the
 * earlier declaration without loosening it, as `.extend()` does. This holds
 * when the earlier declaration only sets a type and the later one accepts a
 * subset of that type (e.g. a discriminator `string` narrowed to an `enum`),
 * without dropping its requiredness.
 */
function narrowsProperty({
  earlier,
  later,
}: {
  earlier: { required: boolean; schema: IR.SchemaObject };
  later: { required: boolean; schema: IR.SchemaObject };
}): boolean {
  if (earlier.required && !later.required) return false;
  if (later.schema.default !== undefined) return false;

  const { type } = earlier.schema;
  if (!type || Object.keys(earlier.schema).some((key) => !unconstrainedPropertyKeys[key])) {
    return false;
  }

  // a format can change the runtime type the validator accepts (`binary` is a Blob)
  if (later.schema.format && (type !== 'string' || later.schema.format === 'binary')) {
    return false;
  }

  if (later.schema.type === type) return true;

  return (
    later.schema.type === 'enum' &&
    Boolean(later.schema.items?.length) &&
    later.schema.items!.every((item) => item.type === type)
  );
}

/**
 * Whether folding the objects with `.extend()` validates the same values as
 * their intersection: they share an additional properties policy (and, when
 * strict, the same property names), and each property declared again narrows
 * its earlier declaration.
 */
function extendsLikeIntersection(objects: ReadonlyArray<IR.SchemaObject>): boolean {
  const policies = new Set(
    objects.map(
      (object) =>
        object.additionalProperties === false || object.additionalProperties?.type === 'never',
    ),
  );
  if (policies.size > 1) return false;

  // each strict object rejects the properties only the others declare
  if (policies.has(true)) {
    const names = Object.keys(objects[0]!.properties ?? {})
      .sort()
      .join();
    if (
      objects.some(
        (object) =>
          Object.keys(object.properties ?? {})
            .sort()
            .join() !== names,
      )
    ) {
      return false;
    }
  }

  const declared = new Map<string, { required: boolean; schema: IR.SchemaObject }>();
  for (const object of objects) {
    for (const name in object.properties) {
      const later = {
        required: Boolean(object.required?.includes(name)),
        schema: object.properties[name]!,
      };
      const earlier = declared.get(name);
      if (earlier && !narrowsProperty({ earlier, later })) return false;
      declared.set(name, later);
    }
  }

  return true;
}

/**
 * Whether an `allOf` intersection should be emitted as a single object
 * extended with the shape of each member, instead of an intersection.
 *
 * Discriminated unions accept only object members, so this applies to members
 * of a union with a discriminator whose `allOf` items are all bare objects
 * (inline or referenced) that `.extend()` merges without changing what they
 * validate. Other intersections keep `.and()` semantics.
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

  // a custom object resolver may emit something other than a bare object
  if (plugin.config.$resolvers?.object ?? plugin.config['~resolvers']?.object) return false;

  if (!discriminatedMemberRefs(plugin.context.ir).has(pathToJsonPointer(fromRef(path)))) {
    return false;
  }

  const objects: Array<IR.SchemaObject> = [];
  for (let index = 0; index < schemas.length; index++) {
    const item = items[index]!;
    if (item.meta.hasLazy || item.meta.nullable) return false;

    let object: IR.SchemaObject | undefined = schemas[index];
    if (object?.$ref) {
      try {
        object = plugin.context.resolveIrRef<IR.SchemaObject>(object.$ref);
      } catch {
        return false;
      }
    }
    if (!isExtendableObject(object)) return false;
    objects.push(object);
  }

  return extendsLikeIntersection(objects);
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
