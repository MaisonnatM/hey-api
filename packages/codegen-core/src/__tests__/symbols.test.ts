import { SymbolRegistry } from '../symbols/registry';
import { Symbol } from '../symbols/symbol';

const meta = (m: any) => m as any;

describe('SymbolRegistry', () => {
  it('register() assigns increasing IDs and stores symbols', () => {
    const r = new SymbolRegistry();

    const a = r.register({ meta: meta({ kind: 'x' }), name: 'A' });
    const b = r.register({ meta: meta({ kind: 'y' }), name: 'B' });

    expect(a.id).toBe(0);
    expect(b.id).toBe(1);
    expect(r.get(0)).toBe(a);
    expect(r.get(1)).toBe(b);
  });

  it('query() returns symbols matching meta', () => {
    const r = new SymbolRegistry();

    const a = r.register({
      meta: meta({ nested: { x: 1 }, type: 'foo' }),
      name: 'A',
    });
    r.register({ meta: meta({ type: 'bar' }), name: 'B' });

    const results = r.query(meta({ nested: { x: 1 }, type: 'foo' }));
    expect(results).toEqual([a]);
  });

  it('query() returns empty array when no matches', () => {
    const r = new SymbolRegistry();
    r.register({ meta: meta({ type: 'x' }), name: 'A' });

    expect(r.query(meta({ type: 'nope' }))).toEqual([]);
  });

  it('reference() returns stub if not registered', () => {
    const r = new SymbolRegistry();
    const stub = r.reference(meta({ id: 1, kind: 'x' }));

    expect(stub).toBeInstanceOf(Symbol);
    expect(r.isRegistered(stub.id)).toBe(false);

    // same meta → same stub
    const again = r.reference(meta({ id: 1, kind: 'x' }));
    expect(again).toBe(stub);
  });

  it('reference() stub is replaced when real symbol registers', () => {
    const r = new SymbolRegistry();

    const stub = r.reference(meta({ group: 'abc', tag: 1 }));
    const real = r.register({
      meta: meta({ group: 'abc', tag: 1 }),
      name: 'Real',
    });

    // Stub should now canonicalize to the real one
    expect(stub.canonical).toBe(real);
    expect(r.get(stub.id)).toBe(stub);

    // Queries should now return the real one
    expect(r.query(meta({ group: 'abc', tag: 1 }))).toEqual([real]);
  });

  it('isRegistered() returns true only for registered symbols', () => {
    const r = new SymbolRegistry();
    const stub = r.reference(meta({ foo: 1 }));
    const real = r.register({ meta: meta({ foo: 1 }), name: 'X' });

    expect(r.isRegistered(stub.id)).toBe(false);
    expect(r.isRegistered(real.id)).toBe(true);
  });

  it('registered() iterates over only registered symbols (not stubs)', () => {
    const r = new SymbolRegistry();
    r.reference(meta({ x: 1 })); // stub
    const a = r.register({ meta: meta({ x: 2 }), name: 'A' });
    const b = r.register({ meta: meta({ x: 3 }), name: 'B' });

    expect([...r.registered()]).toEqual([a, b]);
  });

  it('cache invalidates when new symbol matches cached query', () => {
    const r = new SymbolRegistry();

    // prime cache
    expect(r.query(meta({ type: 'foo' }))).toEqual([]);

    const a = r.register({ meta: meta({ type: 'foo' }), name: 'A' });

    // now query again → cache should be invalidated → return new entry
    expect(r.query(meta({ type: 'foo' }))).toEqual([a]);
  });

  it('nested meta keys are indexed correctly', () => {
    const r = new SymbolRegistry();

    const a = r.register({
      meta: meta({ a: { b: { c: 123 } } }),
      name: 'A',
    });

    const result = r.query(meta({ a: { b: { c: 123 } } }));
    expect(result).toEqual([a]);
  });

  it('query() returns all symbols sharing the same meta but with different names', () => {
    const r = new SymbolRegistry();

    const sharedMeta = meta({ category: 'external', resource: '@shared/types' });

    const a = r.register({ meta: sharedMeta, name: 'CustomNumber' });
    const b = r.register({ meta: sharedMeta, name: 'FlakeIdString' });

    const results = r.query(sharedMeta);
    expect(results).toHaveLength(2);
    expect(results).toContain(a);
    expect(results).toContain(b);

    // filtering by name correctly identifies each symbol independently
    expect(results.find((s) => s.name === 'CustomNumber')).toBe(a);
    expect(results.find((s) => s.name === 'FlakeIdString')).toBe(b);
  });
});

describe('SymbolRegistry query cache', () => {
  it('a cached query picks up each later matching registration', () => {
    const r = new SymbolRegistry();
    const filter = { category: 'schema', role: 'response' };

    expect(r.query(filter)).toEqual([]);

    const a = r.register({ meta: { ...filter, resourceId: 'a' }, name: 'A' });
    expect(r.query(filter)).toEqual([a]);

    const b = r.register({ meta: { ...filter, resourceId: 'b' }, name: 'B' });
    expect(r.query(filter)).toEqual([a, b]);

    r.register({ meta: { category: 'schema', role: 'request' }, name: 'C' });
    expect(r.query(filter)).toEqual([a, b]);
  });

  it('cached queries sharing a meta entry are all refreshed', () => {
    const r = new SymbolRegistry();
    const zodFilter = { category: 'schema', tool: 'zod' };
    const valibotFilter = { category: 'schema', tool: 'valibot' };

    expect(r.query(zodFilter)).toEqual([]);
    expect(r.query(valibotFilter)).toEqual([]);

    const zod = r.register({ meta: { ...zodFilter, resourceId: 'Pet' }, name: 'zPet' });
    expect(r.query(zodFilter)).toEqual([zod]);
    expect(r.query(valibotFilter)).toEqual([]);

    const valibot = r.register({ meta: { ...valibotFilter, resourceId: 'Pet' }, name: 'vPet' });
    expect(r.query(valibotFilter)).toEqual([valibot]);
    expect(r.query(zodFilter)).toEqual([zod]);
  });

  it('a cached nested query is refreshed by a registration with more nested keys', () => {
    const r = new SymbolRegistry();
    const filter = { resource: { id: 'Pet' } };

    expect(r.query(filter)).toEqual([]);

    const pet = r.register({ meta: { resource: { id: 'Pet', kind: 'definition' } }, name: 'Pet' });
    expect(r.query(filter)).toEqual([pet]);
  });

  it('matches array meta values by content, whichever equal array is queried first', () => {
    const r = new SymbolRegistry();
    const path = ['components', 'schemas', 'Pet'];

    const pet = r.register({ meta: { category: 'schema', path }, name: 'Pet' });

    expect(r.query({ category: 'schema', path: [...path] })).toEqual([pet]);
    expect(r.query({ category: 'schema', path })).toEqual([pet]);
    expect(r.query({ category: 'schema', path: path.slice(0, 2) })).toEqual([]);
  });

  it('does not serve a stale empty result after an equal array was queried', () => {
    const r = new SymbolRegistry();
    const tags = ['pets'];

    expect(r.query({ tags: ['pets'] })).toEqual([]);

    const pet = r.register({ meta: { tags }, name: 'Pet' });

    expect(r.query({ tags: ['pets'] })).toEqual([pet]);
    expect(r.query({ tags })).toEqual([pet]);
  });
});

describe('SymbolRegistry stubs', () => {
  it('returns the same stub for the same meta in any key order', () => {
    const r = new SymbolRegistry();

    const stub = r.reference({ resource: 'definition', resourceId: 'Pet', tool: 'zod' });

    // oxlint-disable-next-line sort-keys
    expect(r.reference({ resourceId: 'Pet', tool: 'zod', resource: 'definition' })).toBe(stub);
    expect(r.reference({ resource: 'definition', resourceId: 'User', tool: 'zod' })).not.toBe(stub);
  });

  it('a registration resolves every stub its meta covers, and only those', () => {
    const r = new SymbolRegistry();
    const byId = r.reference({ resource: 'definition', resourceId: 'Pet' });
    const byIdAndTool = r.reference({ resource: 'definition', resourceId: 'Pet', tool: 'zod' });
    const otherTool = r.reference({ resource: 'definition', resourceId: 'Pet', tool: 'valibot' });
    const otherId = r.reference({ resource: 'definition', resourceId: 'User' });

    const pet = r.register({
      meta: { resource: 'definition', resourceId: 'Pet', tool: 'zod' },
      name: 'Pet',
    });

    expect(byId.canonical).toBe(pet);
    expect(byIdAndTool.canonical).toBe(pet);
    expect(otherTool.isCanonical).toBe(true);
    expect(otherId.isCanonical).toBe(true);

    const user = r.register({ meta: { resource: 'definition', resourceId: 'User' }, name: 'User' });

    expect(otherId.canonical).toBe(user);
    expect(otherTool.isCanonical).toBe(true);
  });

  it('reference() returns the registered symbol once its stub resolved', () => {
    const r = new SymbolRegistry();
    const petMeta = { resource: 'definition', resourceId: 'Pet' };

    const stub = r.reference(petMeta);
    const pet = r.register({ meta: { ...petMeta, tool: 'zod' }, name: 'Pet' });

    expect(stub.canonical).toBe(pet);
    expect(r.reference(petMeta)).toBe(pet);
  });

  it('a resolved stub keeps the first matching registration', () => {
    const r = new SymbolRegistry();
    const petMeta = { resource: 'definition', resourceId: 'Pet' };

    const stub = r.reference(petMeta);
    const zod = r.register({ meta: { ...petMeta, tool: 'zod' }, name: 'zPet' });
    r.register({ meta: { ...petMeta, tool: 'valibot' }, name: 'vPet' });

    expect(stub.canonical).toBe(zod);
    expect(r.reference(petMeta)).toBe(zod);
  });

  it('a stub referenced with an array meta value resolves when an equal array registers', () => {
    const r = new SymbolRegistry();

    const stub = r.reference({ category: 'schema', path: ['components', 'schemas', 'Pet'] });
    const otherPath = r.reference({ category: 'schema', path: ['components', 'schemas', 'User'] });
    const pet = r.register({
      meta: { category: 'schema', path: ['components', 'schemas', 'Pet'], tool: 'zod' },
      name: 'Pet',
    });

    expect(stub.canonical).toBe(pet);
    expect(otherPath.isCanonical).toBe(true);
    expect(r.reference({ category: 'schema', path: ['components', 'schemas', 'Pet'] })).toBe(pet);
  });
});
