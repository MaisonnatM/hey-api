import { $ } from '../../../../ts-dsl';
import { identifiers } from '../../constants';
import type { IntersectionResolverContext } from '../../resolvers';
import type { Chain } from '../../shared/chain';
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
    return extendObjectChain({ members: childResults, mini: true, plugin: ctx.plugin });
  }

  let chain = childResults[0]!.chain;
  childResults.slice(1).forEach((item) => {
    chain = $(z)
      .attr(identifiers.intersection)
      .call(
        chain,
        item.meta.hasLazy
          ? $(z).attr(identifiers.lazy).call($.func().do(item.chain.return()))
          : item.chain,
      );
  });

  return chain;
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
