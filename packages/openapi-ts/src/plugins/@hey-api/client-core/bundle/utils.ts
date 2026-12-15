import type { BodySerializer, QuerySerializer } from './bodySerializer';
import {
  type ArraySeparatorStyle,
  serializeArrayParam,
  serializeObjectParam,
  serializePrimitiveParam,
} from './pathSerializer';

export interface PathSerializer {
  path: Record<string, unknown>;
  url: string;
}

export const PATH_PARAM_RE: RegExp = /\{[^{}]+\}/g;

export const defaultPathSerializer = ({ path, url: _url }: PathSerializer): string => {
  let url = _url;
  const matches = _url.match(PATH_PARAM_RE);
  if (matches) {
    for (const match of matches) {
      let explode = false;
      let name = match.substring(1, match.length - 1);
      let style: ArraySeparatorStyle = 'simple';

      if (name.endsWith('*')) {
        explode = true;
        name = name.substring(0, name.length - 1);
      }

      if (name.startsWith('.')) {
        name = name.substring(1);
        style = 'label';
      } else if (name.startsWith(';')) {
        name = name.substring(1);
        style = 'matrix';
      }

      const value = path[name];

      if (value === undefined || value === null) {
        continue;
      }

      if (Array.isArray(value)) {
        url = url.replace(match, serializeArrayParam({ explode, name, style, value }));
        continue;
      }

      if (typeof value === 'object') {
        url = url.replace(
          match,
          serializeObjectParam({
            explode,
            name,
            style,
            value: value as Record<string, unknown>,
            valueOnly: true,
          }),
        );
        continue;
      }

      if (style === 'matrix') {
        url = url.replace(
          match,
          `;${serializePrimitiveParam({
            name,
            value: value as string,
          })}`,
        );
        continue;
      }

      const replaceValue = encodeURIComponent(
        style === 'label' ? `.${value as string}` : (value as string),
      );
      url = url.replace(match, replaceValue);
    }
  }
  return url;
};

export const getUrl = ({
  baseUrl,
  path,
  query,
  querySerializer,
  url: _url,
}: {
  baseUrl?: string;
  path?: Record<string, unknown>;
  query?: Record<string, unknown>;
  querySerializer: QuerySerializer;
  url: string;
}): string => {
  const pathUrl = _url.startsWith('/') ? _url : `/${_url}`;
  let url = (baseUrl ?? '') + pathUrl;
  if (path) {
    url = defaultPathSerializer({ path, url });
  }
  let search = query ? querySerializer(query) : '';
  if (search.startsWith('?')) {
    search = search.substring(1);
  }
  if (search) {
    url += `?${search}`;
  }
  return url;
};

/**
 * Converts a `Headers` instance or `[name, value]` tuples into a plain object
 * that can be spread into other headers. Plain objects are returned unchanged
 * to keep their `null` and `undefined` values.
 */
export const headersToRecord = <T>(
  headers: T,
): Exclude<T, Headers | ReadonlyArray<unknown>> | Record<string, string> => {
  const isHeaders = typeof Headers !== 'undefined' && headers instanceof Headers;
  if (!isHeaders && !Array.isArray(headers)) {
    return headers as Exclude<T, Headers | ReadonlyArray<unknown>>;
  }
  // null prototype so a `__proto__` header stays an own key
  const record: Record<string, string> = Object.create(null);
  const append = (value: string, key: string) => {
    const name = key.toLowerCase();
    record[name] = name in record ? `${record[name]}, ${value}` : value;
  };
  if (isHeaders) {
    (headers as Headers).forEach(append);
  } else {
    for (const [key, value] of headers as ReadonlyArray<[string, string]>) {
      append(value, key);
    }
  }
  return record;
};

/**
 * Merges headers into a plain object for request validators. Unlike
 * `mergeHeaders`, values of plain objects keep the shape they were given in
 * and names keep their casing. A later header replaces an earlier one whose
 * name matches in any casing, `null` removes it and `undefined` is skipped.
 */
export const mergeHeadersToObject = (
  ...headers: ReadonlyArray<unknown>
): Record<string, unknown> => {
  // null prototype so a `__proto__` header stays an own key
  const merged: Record<string, unknown> = Object.create(null);
  // lowercased name -> key as stored in `merged`
  const names = new Map<string, string>();
  for (const header of headers) {
    if (!header || typeof header !== 'object') {
      continue;
    }
    for (const [key, value] of Object.entries(headersToRecord(header))) {
      if (value === undefined) {
        continue;
      }
      const name = key.toLowerCase();
      const existing = names.get(name);
      if (existing !== undefined) {
        delete merged[existing];
        names.delete(name);
      }
      if (value !== null) {
        merged[key] = value;
        names.set(name, key);
      }
    }
  }
  return merged;
};

export function getValidRequestBody(options: {
  body?: unknown;
  bodySerializer?: BodySerializer | null;
  serializedBody?: unknown;
}): unknown {
  const hasBody = options.body !== undefined;
  const isSerializedBody = hasBody && options.bodySerializer;

  if (isSerializedBody) {
    if ('serializedBody' in options) {
      const hasSerializedBody =
        options.serializedBody !== undefined && options.serializedBody !== '';

      return hasSerializedBody ? options.serializedBody : null;
    }

    // not all clients implement a serializedBody property (i.e., client-axios)
    return options.body !== '' ? options.body : null;
  }

  // plain/text body
  if (hasBody) {
    return options.body;
  }

  // no body was provided
  return undefined;
}
