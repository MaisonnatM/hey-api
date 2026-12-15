// Mock $fetch global (Nuxt auto-import)
const $fetchMock = vi.fn();
vi.stubGlobal('$fetch', $fetchMock);

// Mock Nuxt composables with realistic return values
vi.mock('nuxt/app', () => ({
  useAsyncData: vi.fn(() => ({
    data: { value: null },
    error: { value: null },
    pending: { value: false },
    refresh: vi.fn(),
  })),
  useFetch: vi.fn(() => ({
    data: { value: null },
    error: { value: null },
    pending: { value: false },
    refresh: vi.fn(),
  })),
  useLazyAsyncData: vi.fn(() => ({
    data: { value: null },
    error: { value: null },
    pending: { value: false },
    refresh: vi.fn(),
  })),
  useLazyFetch: vi.fn(() => ({
    data: { value: null },
    error: { value: null },
    pending: { value: false },
    refresh: vi.fn(),
  })),
}));

import { useFetch } from 'nuxt/app';
import { computed, ref } from 'vue';

import { createClient } from '../bundle/client';

describe('useFetch with computed body', () => {
  it('does not throw when body is a ComputedRef', () => {
    const client = createClient();
    const page = ref(1);
    const body = computed(() => ({ page: page.value, pageSize: 10 }));

    expect(() => {
      client.post({
        body,
        composable: 'useFetch',
        url: '/test',
      });
    }).not.toThrow();
  });

  it('serializes ComputedRef body correctly on initial call', () => {
    const client = createClient();
    const body = computed(() => ({ page: 1, search: 'hello' }));

    client.post({
      body,
      composable: 'useFetch',
      url: '/test',
    });

    // useFetch should be called with the serialized body as a ref
    expect(useFetch).toHaveBeenCalled();
    const callArgs = vi.mocked(useFetch).mock.calls.at(-1)!;
    const opts = callArgs[1] as Record<string, unknown>;
    // body should be a ref containing the JSON-serialized value
    expect((opts.body as { value: unknown }).value).toBe('{"page":1,"search":"hello"}');
  });

  it('does not throw when body is a plain Ref', () => {
    const client = createClient();
    const body = ref({ page: 1, pageSize: 10 });

    expect(() => {
      client.post({
        body,
        composable: 'useFetch',
        url: '/test',
      });
    }).not.toThrow();
  });
});

describe('Date in request body', () => {
  const createdAt = new Date('2025-01-02T03:04:05.000Z');

  it('serializes a Date in a JSON body as an ISO string with $fetch', async () => {
    $fetchMock.mockResolvedValueOnce({});
    const client = createClient();

    await client.post({
      body: { createdAt, history: [createdAt] },
      composable: '$fetch',
      url: '/test',
    });

    const opts = $fetchMock.mock.calls.at(-1)![1] as Record<string, unknown>;
    expect(opts.body).toBe(
      '{"createdAt":"2025-01-02T03:04:05.000Z","history":["2025-01-02T03:04:05.000Z"]}',
    );
  });

  it('serializes a Date in a computed JSON body as an ISO string with useFetch', () => {
    const client = createClient();
    const body = computed(() => ({ createdAt }));

    client.post({
      body,
      composable: 'useFetch',
      url: '/test',
    });

    const opts = vi.mocked(useFetch).mock.calls.at(-1)![1] as Record<string, unknown>;
    expect((opts.body as { value: unknown }).value).toBe(
      '{"createdAt":"2025-01-02T03:04:05.000Z"}',
    );
  });
});

describe('buildUrl', () => {
  const client = createClient();

  const scenarios: {
    options: Parameters<typeof client.buildUrl>[0];
    url: string;
  }[] = [
    {
      options: {
        url: '',
      },
      url: '/',
    },
    {
      options: {
        url: '/foo',
      },
      url: '/foo',
    },
    {
      options: {
        path: {
          fooId: 1,
        },
        url: '/foo/{fooId}',
      },
      url: '/foo/1',
    },
    {
      options: {
        path: {
          fooId: 1,
        },
        query: {
          bar: 'baz',
        },
        url: '/foo/{fooId}',
      },
      url: '/foo/1?bar=baz',
    },
  ];

  it.each(scenarios)('returns $url', ({ options, url }) => {
    expect(client.buildUrl(options)).toBe(url);
  });

  it('uses baseURL from client config by default', () => {
    const clientWithBase = createClient({ baseURL: 'https://example.com' });
    expect(clientWithBase.buildUrl({ url: '/foo' })).toBe('https://example.com/foo');
  });

  it('allows overriding baseURL from client config', () => {
    const clientWithBase = createClient({ baseURL: 'https://example.com' });
    expect(clientWithBase.buildUrl({ baseURL: 'https://other.com', url: '/foo' })).toBe(
      'https://other.com/foo',
    );
  });
});

describe('request validator', () => {
  const runOnRequest = vi.fn(async (_url: string, options: Record<string, any>) => {
    for (const hook of options.onRequest) {
      await hook({ options: { ...options, headers: new Headers(options.headers) } });
    }
    return {};
  });

  it('receives headers as a plain object with their values as given', async () => {
    const client = createClient({
      baseURL: 'https://example.com',
      headers: { 'X-Config': 'config' },
    });
    const requestValidator = vi.fn();

    await client.get({
      $fetch: runOnRequest as any,
      composable: '$fetch',
      headers: { 'X-Count': 2, 'X-List': ['a', 'b'] },
      requestValidator,
      url: '/test',
    });

    expect(requestValidator).toHaveBeenCalledOnce();
    const { headers } = requestValidator.mock.calls[0]![0];
    expect(headers).not.toBeInstanceOf(Headers);
    expect(headers).toEqual({ 'X-Count': 2, 'X-List': ['a', 'b'], 'x-config': 'config' });
  });
});
