---
'@hey-api/openapi-ts': patch
---

**plugin(zod)**: generate `z.discriminatedUnion()` when discriminated union members are composed with `allOf`, instead of falling back to `z.union()` (hey-api/hey-api#4241)
