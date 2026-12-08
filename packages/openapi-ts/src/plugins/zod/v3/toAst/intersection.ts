import { $ } from '../../../../ts-dsl';
import { identifiers } from '../../constants';
import type { IntersectionResolverContext } from '../../resolvers';
import type { Chain } from '../../shared/chain';
import type { ZodResult } from '../../shared/types';

function baseNode(ctx: IntersectionResolverContext): Chain {
  const { childResults, schemas } = ctx;
  const { z } = ctx.plugin.imports;

  if (!childResults.length) {
    return $(z).attr(identifiers.never).call();
  }

  const firstSchema = schemas[0];

  let chain = childResults[0]!.chain;
  let rest = childResults.slice(1);

  if (
    rest.length &&
    (firstSchema?.logicalOperator === 'or' || (firstSchema?.type && firstSchema.type !== 'object'))
  ) {
    // `.and()` is not available on every schema, so start with `z.intersection()`,
    // which accepts exactly two arguments, and chain the remaining members
    chain = $(z).attr(identifiers.intersection).call(chain, rest[0]!.chain);
    rest = rest.slice(1);
  }

  rest.forEach((item) => {
    chain = chain
      .attr(identifiers.and)
      .call(
        item.meta.hasLazy && !item.meta.isLazy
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
  };
}
