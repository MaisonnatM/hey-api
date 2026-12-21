import type {
  DataTag,
  InfiniteData,
  QueryKey,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query';

import type { getFooInfiniteOptions } from '../__snapshots__/3.1.x/pagination-ref/@tanstack/react-query.gen';
import type { GetFooResponse } from '../__snapshots__/3.1.x/pagination-ref/types.gen';

type Options = ReturnType<typeof getFooInfiniteOptions>;
type PageParam = Options['initialPageParam'];

declare function useInfiniteList<TPage, TError, TQueryKey extends QueryKey, TPageParam>(
  options: Omit<
    UseInfiniteQueryOptions<TPage, TError, InfiniteData<TPage>, TQueryKey, TPageParam>,
    'getNextPageParam' | 'initialData' | 'initialPageParam'
  >,
): InfiniteData<TPage, TPageParam>;

// Never called: a generic hook that adds the page params itself infers from the options.
const listFoo = (options: Options) => useInfiniteList(options);

describe('React Query infinite options types', () => {
  it('types select with the response pages', () => {
    expectTypeOf<ReturnType<NonNullable<Options['select']>>>().toEqualTypeOf<
      InfiniteData<GetFooResponse>
    >();
  });

  it('lets a generic infinite query helper infer the page type', () => {
    expectTypeOf<ReturnType<typeof listFoo>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });

  it('tags the query key with the cached pages', () => {
    type TaggedData =
      Options['queryKey'] extends DataTag<unknown, infer TData, unknown> ? TData : never;
    expectTypeOf<TaggedData>().toEqualTypeOf<InfiniteData<GetFooResponse, PageParam>>();
  });
});
