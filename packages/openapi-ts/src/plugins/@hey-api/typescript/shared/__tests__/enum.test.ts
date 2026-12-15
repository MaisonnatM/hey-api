import type { IR } from '@hey-api/shared';

import type { HeyApiTypeScriptPlugin } from '../../types';
import { resolveItemsWithKeys } from '../enum';

const makePlugin = (
  nameConflictResolver?: NonNullable<
    HeyApiTypeScriptPlugin['Instance']['context']['config']['output']
  >['nameConflictResolver'],
  enumsCase = 'SCREAMING_SNAKE_CASE',
): HeyApiTypeScriptPlugin['Instance'] =>
  ({
    config: {
      enums: {
        case: enumsCase,
        enabled: true,
        mode: 'typescript',
      },
    },
    context: {
      config: {
        output: {
          nameConflictResolver,
        },
      },
    },
  }) as unknown as HeyApiTypeScriptPlugin['Instance'];

const makeItem = (key: string) => ({ key, schema: {} as IR.SchemaObject });

describe('resolveItemsWithKeys', () => {
  it('assigns unique keys when a renamed key collides with another base key', () => {
    // Etc/GMT+1 and Etc/GMT-1 share the base key ETC_GMT_1, and renaming the
    // second one to ETC_GMT_12 collides with the key of Etc/GMT+12
    const items = [makeItem('Etc/GMT+1'), makeItem('Etc/GMT+12'), makeItem('Etc/GMT-1')];

    const resolved = resolveItemsWithKeys(items, makePlugin());
    const keys = resolved.map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(['ETC_GMT_1', 'ETC_GMT_12', 'ETC_GMT_13']);
  });

  it('assigns unique keys when the key is an `Object.prototype` property', () => {
    const items = [makeItem('constructor'), makeItem('constructor')];

    const resolved = resolveItemsWithKeys(items, makePlugin(undefined, 'preserve'));
    const keys = resolved.map(({ key }) => key);

    expect(keys[0]).toBe('constructor');
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('throws when `nameConflictResolver` cannot resolve a conflict', () => {
    const items = [makeItem('foo'), makeItem('foo')];

    expect(() =>
      resolveItemsWithKeys(
        items,
        makePlugin(() => 'FOO'),
      ),
    ).toThrow('Unresolvable enum key conflict: foo');
  });

  it('assigns the base key without a suffix when nothing collides', () => {
    const items = [makeItem('foo'), makeItem('bar')];

    const resolved = resolveItemsWithKeys(items, makePlugin());

    expect(resolved.map(({ key }) => key)).toEqual(['FOO', 'BAR']);
  });

  it('assigns unique keys with a custom `nameConflictResolver`', () => {
    const items = [makeItem('Etc/GMT+1'), makeItem('Etc/GMT+12'), makeItem('Etc/GMT-1')];
    const nameConflictResolver = ({ attempt, baseName }: { attempt: number; baseName: string }) =>
      `${baseName}_${attempt + 1}`;

    const resolved = resolveItemsWithKeys(items, makePlugin(nameConflictResolver));
    const keys = resolved.map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});
