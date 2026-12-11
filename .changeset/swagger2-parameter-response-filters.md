---
'@hey-api/openapi-ts': patch
'@hey-api/shared': patch
---

fix(parser): Swagger 2.0 filters keep operations that reference `#/parameters` or `#/responses`, apply regex `parameters` and `responses` filters, and warn that `requestBodies` filters do not apply
