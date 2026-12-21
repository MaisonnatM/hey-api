# @hey-api/custom-client

## 0.1.9

### Patch Changes

### Updated Dependencies:
  - @hey-api/openapi-ts@0.101.5

## 0.1.8

### Patch Changes

### Updated Dependencies:
  - @hey-api/openapi-ts@0.101.4

## 0.1.7

### Patch Changes

### Updated Dependencies:
  - @hey-api/openapi-ts@0.101.3

## 0.1.6

### Patch Changes

### Updated Dependencies:
  - @hey-api/codegen-core@0.10.3
  - @hey-api/openapi-ts@0.101.2

## 0.1.5

### Patch Changes

### Updated Dependencies:
  - @hey-api/codegen-core@0.10.2
  - @hey-api/openapi-ts@0.101.1

## 0.1.4

### Patch Changes

### Updated Dependencies:
  - @hey-api/openapi-ts@0.101.0

## 0.1.3

### Patch Changes

### Updated Dependencies:
  - @hey-api/codegen-core@0.10.1
  - @hey-api/openapi-ts@0.100.1

## 0.1.2

### Patch Changes

- **plugin(@hey-api/sdk)**: keep `Headers` instances and `[name, value]` tuples passed as `headers` to operations with a request body. Generated SDKs now import `headersToRecord` from the client, so a custom client must export it (`@hey-api/custom-client` does from this release). ([#7](https://github.com/MaisonnatM/hey-api/pull/7)) ([`23140b5`](https://github.com/MaisonnatM/hey-api/commit/23140b5dc479ef3de234f205916e3372051f4101)) by [@MaisonnatM](https://github.com/MaisonnatM)
### Updated Dependencies:
  - @hey-api/openapi-ts@0.100.0
  - @hey-api/codegen-core@0.10.0

## 0.1.1

### Patch Changes

- [#2165](https://github.com/hey-api/hey-api/pull/2165) [`f23f3ae`](https://github.com/hey-api/hey-api/commit/f23f3ae874385e758eb8d43bb4e274c9858a4e40) Thanks [@mrlubos](https://github.com/mrlubos)! - fix(client): do not serialize path param name in url

## 0.1.0

### Minor Changes

- [#2148](https://github.com/hey-api/hey-api/pull/2148) [`10d2e03`](https://github.com/hey-api/hey-api/commit/10d2e03b8295e4e887fab8d023aa823699efbae8) Thanks [@mrlubos](https://github.com/mrlubos)! - feat: export `buildClientParams` function

## 0.0.1

### Patch Changes

- [#2039](https://github.com/hey-api/hey-api/pull/2039) [`565e0b8`](https://github.com/hey-api/hey-api/commit/565e0b89fbab4556ecdc63dfe08250942681140e) Thanks [@Le0Developer](https://github.com/Le0Developer)! - fix(clients): fix query string encoding with empty lists/objects
