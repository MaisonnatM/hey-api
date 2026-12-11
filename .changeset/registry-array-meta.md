---
'@hey-api/codegen-core': patch
---

**symbols**: match array meta values by content in `SymbolRegistry`. A `query()` or `reference()` whose array value (such as `path` or `tags`) equals a registered symbol's but is another array instance no longer misses that symbol, caches an empty result for later lookups, or leaves the stub unresolved.
