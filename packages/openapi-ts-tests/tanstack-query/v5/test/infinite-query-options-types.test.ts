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

type ReactOptions = ReturnType<typeof getFooInfiniteOptions>;
type PreactOptions = ReturnType<typeof getFooPreactInfiniteOptions>;

type TaggedData<TOptions extends { queryKey: unknown }> =
  TOptions['queryKey'] extends DataTag<unknown, infer TData, unknown> ? TData : never;

// Never called: a generic hook that adds the page params itself infers from the options.
const listReact = (options: ReactOptions) => useInfiniteList(options);
const listPreact = (options: PreactOptions) => useInfiniteList(options);

describe('React Query infinite options types', () => {
  it('types select with the response pages', () => {
    expectTypeOf<ReturnType<NonNullable<ReactOptions['select']>>>().toEqualTypeOf<
      InfiniteData<GetFooResponse>
    >();
  });

  it('lets a generic infinite query helper infer the page type', () => {
    expectTypeOf<ReturnType<typeof listReact>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });

  it('tags the query key with the cached pages', () => {
    expectTypeOf<TaggedData<ReactOptions>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });
});

describe('Preact Query infinite options types', () => {
  it('types select with the response pages', () => {
    expectTypeOf<ReturnType<NonNullable<PreactOptions['select']>>>().toEqualTypeOf<
      InfiniteData<GetFooResponse>
    >();
  });

  it('lets a generic infinite query helper infer the page type', () => {
    expectTypeOf<ReturnType<typeof listPreact>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });

  it('tags the query key with the cached pages', () => {
    expectTypeOf<TaggedData<PreactOptions>>().toEqualTypeOf<
      InfiniteData<GetFooResponse, PageParam>
    >();
  });
});
