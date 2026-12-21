import type {
  DataTag,
  InfiniteData,
  QueryKey,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query';

import type {
  getFooInfiniteOptions,
  QueryKey as FooQueryKey,
} from '../__snapshots__/3.1.x/pagination-ref/@tanstack/react-query.gen';
import type { Options as SdkOptions } from '../__snapshots__/3.1.x/pagination-ref/sdk.gen';
import type { GetFooData, GetFooResponse } from '../__snapshots__/3.1.x/pagination-ref/types.gen';
import type { getFooInfiniteOptions as getFooPreactInfiniteOptions } from '../__snapshots__/3.1.x/pagination-ref-preact/@tanstack/preact-query.gen';

type PageParam =
  | number
  | null
  | Pick<FooQueryKey<SdkOptions<GetFooData>>[0], 'body' | 'headers' | 'path' | 'query'>;

declare function useInfiniteList<TPage, TError, TQueryKey extends QueryKey, TPageParam>(
  options: Omit<
    UseInfiniteQueryOptions<TPage, TError, InfiniteData<TPage>, TQueryKey, TPageParam>,
    'getNextPageParam' | 'initialData' | 'initialPageParam'
  >,
): InfiniteData<TPage, TPageParam>;

describe.each([
  // Never called: a generic hook that adds the page params itself infers from the options.
  {
    adapter: 'React Query',
    list: (options: ReturnType<typeof getFooInfiniteOptions>) => useInfiniteList(options),
  },
  {
    adapter: 'Preact Query',
    list: (options: ReturnType<typeof getFooPreactInfiniteOptions>) => useInfiniteList(options),
  },
])('$adapter infinite options types', ({ list }) => {
  type Options = Parameters<typeof list>[0];

  it('types select with the response pages', () => {
    expectTypeOf<ReturnType<NonNullable<Options['select']>>>().toEqualTypeOf<
      InfiniteData<GetFooResponse>
    >();
  });

  it('lets a generic infinite query helper infer the page type', () => {
    expectTypeOf<ReturnType<typeof list>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });

  it('tags the query key with the cached pages', () => {
    type TaggedData =
      Options['queryKey'] extends DataTag<unknown, infer TData, unknown> ? TData : never;
    expectTypeOf<TaggedData>().toEqualTypeOf<InfiniteData<GetFooResponse, PageParam>>();
  });
});
