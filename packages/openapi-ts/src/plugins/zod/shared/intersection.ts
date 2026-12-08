import type { IR } from '@hey-api/shared';

import { $ } from '../../../ts-dsl';
import { identifiers } from '../constants';
import type { ZodPlugin } from '../types';
import type { Chain } from './chain';
import type { ZodResult } from './types';

/**
 * Folds intersection members left into a single chain.
 *
 * `.and()` is not available on every schema (e.g. unions), so when the first
 * member is a union or a non-object, the first pair is combined with
 * `z.intersection()`, which accepts exactly two arguments. The remaining
 * members are chained with `.and()`.
 */
export function intersectionChain({
  firstSchema,
  members,
  plugin,
  shouldWrapLazy,
}: {
  firstSchema: IR.SchemaObject | undefined;
  /** Must contain at least one member. */
  members: ReadonlyArray<ZodResult>;
  plugin: ZodPlugin['Instance'];
  /** Whether a non-first member must be wrapped in `z.lazy()`. */
  shouldWrapLazy: (member: ZodResult) => boolean;
}): Chain {
  const { z } = plugin.imports;

  const toExpression = (member: ZodResult): Chain =>
    shouldWrapLazy(member)
      ? $(z).attr(identifiers.lazy).call($.func().do(member.chain.return()))
      : member.chain;

  let chain = members[0]!.chain;
  let rest = members.slice(1);

  if (
    rest.length &&
    (firstSchema?.logicalOperator === 'or' || (firstSchema?.type && firstSchema.type !== 'object'))
  ) {
    chain = $(z).attr(identifiers.intersection).call(chain, toExpression(rest[0]!));
    rest = rest.slice(1);
  }

  for (const member of rest) {
    chain = chain.attr(identifiers.and).call(toExpression(member));
  }

  return chain;
}
