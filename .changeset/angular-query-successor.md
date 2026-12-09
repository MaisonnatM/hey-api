---
'@hey-api/openapi-ts': minor
---

**plugin(@tanstack/angular-query)**: add `@tanstack/angular-query` plugin generating imports from `@tanstack/angular-query`, the successor of the deprecated `@tanstack/angular-query-experimental` package. The `tanstackAngularQuery` helper now points to it. The `@tanstack/angular-query-experimental` plugin still works and emits the old imports, but is deprecated; switch the plugin name in your config after installing `@tanstack/angular-query`.

App code moves with TanStack's own migration: for example, `provideTanStackQuery` now takes a `QueryClient` factory.
