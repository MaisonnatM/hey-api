import { $ } from '../../../../ts-dsl';
import { identifiers } from '../../constants';
import type { IntersectionResolverContext } from '../../resolvers';
import type { Chain } from '../../shared/chain';
import { intersectionChain } from '../../shared/intersection';
import {
  extendObjectChain,
  isExtendedObjectChain,
  shouldExtendObjectIntersection,
} from '../../shared/object-intersection';
import type { ZodResult } from '../../shared/types';

function baseNode(ctx: IntersectionResolverContext): Chain {
  const { childResults, schemas } = ctx;
  const { z } = ctx.plugin.imports;

  if (!childResults.length) {
    return $(z).attr(identifiers.never).call();
  }

  if (
    shouldExtendObjectIntersection({
      items: childResults,
      path: ctx.path,
      plugin: ctx.plugin,
      schemas,
    })
  ) {
    return extendObjectChain({ members: childResults, plugin: ctx.plugin });
  }

  return intersectionChain({
    firstSchema: schemas[0],
    members: childResults,
    plugin: ctx.plugin,
    shouldWrapLazy: (member) => member.meta.hasLazy && !member.meta.isLazy,
  });
}

function intersectionResolver(ctx: IntersectionResolverContext): Chain {
  const baseResult = ctx.nodes.base(ctx);
  ctx.chain.current = baseResult;
  return ctx.chain.current;
}

export function intersectionToAst({
  childResults,
  parentSchema,
  path,
  plugin,
  schemas,
}: Pick<
  IntersectionResolverContext,
  'childResults' | 'parentSchema' | 'path' | 'plugin' | 'schemas'
>): {
  chain: Chain;
  childResults: Array<ZodResult>;
  /** Whether the chain is the extended object of the default base node, unwrapped. */
  isObject: boolean;
} {
  const z = plugin.imports.z;

  const ctx: IntersectionResolverContext = {
    $,
    chain: {
      current: $(z),
    },
    childResults,
    nodes: {
      base: baseNode,
    },
    parentSchema,
    path,
    plugin,
    schema: parentSchema,
    schemas,
    symbols: {
      z,
    },
  };

  const resolver =
    plugin.config.$resolvers?.intersection ?? plugin.config['~resolvers']?.intersection;
  const chain = resolver?.(ctx) ?? intersectionResolver(ctx);

  return {
    chain,
    childResults,
    isObject: isExtendedObjectChain(chain),
  };
}
