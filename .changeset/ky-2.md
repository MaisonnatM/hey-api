---
'@hey-api/openapi-ts': patch
---

**client(@hey-api/client-ky)**: support ky 2, which reads HTTP error bodies into `error.data`, and omit its `prefix` option from `kyOptions` (ky 1 keeps working)
