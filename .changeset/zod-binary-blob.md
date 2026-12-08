---
'@hey-api/openapi-ts': patch
---

**plugin(zod)**: validate binary strings with `z.instanceof(Blob)` instead of `z.string()`, matching the `Blob | File` type
