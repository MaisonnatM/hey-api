---
"@hey-api/openapi-ts": patch
---

**client**: fix: cancel the body of a response without `Content-Type` when `parseAs` is inferred, so the connection is released (fetch, ky, next)
