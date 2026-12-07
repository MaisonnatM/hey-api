---
'@hey-api/openapi-ts': patch
'@hey-api/custom-client': patch
---

**plugin(@hey-api/sdk)**: keep `Headers` instances and `[name, value]` tuples passed as `headers` to operations with a request body. Generated SDKs now import `headersToRecord` from the client, so a custom client must export it (`@hey-api/custom-client` does from this release).
