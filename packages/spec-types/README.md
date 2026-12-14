<div align="center">
  <img alt="Hey API presents openapi-ts" height="214" src="https://heyapi.dev/assets/.gen/openapi-ts-hero-640w.png" width="438">
  <h1><b>Spec Types</b></h1>
  <p>TypeScript definitions for OpenAPI and JSON Schema specifications with complete inline documentation.</p>
</div>

<p align="center">
  <a href="https://github.com/MaisonnatM/hey-api/actions?query=branch%3Amain"><img src="https://github.com/MaisonnatM/hey-api/actions/workflows/ci.yml/badge.svg?event=push&branch=main" alt="CI status" /></a>
  <a href="https://github.com/MaisonnatM/hey-api"><img src="https://img.shields.io/github/stars/MaisonnatM/hey-api?style=flat&logo=github&label=GitHub&color=54C82D" alt="GitHub stars" /></a>
  <a href="https://github.com/MaisonnatM/hey-api/blob/main/LICENSE"><img src="https://img.shields.io/github/license/MaisonnatM/hey-api" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://heyapi.dev">Manual</a>
  <span>&nbsp;•&nbsp;</span>
  <a href="https://github.com/MaisonnatM/hey-api/issues">Issues</a>
  <span>&nbsp;•&nbsp;</span>
  <a href="https://github.com/MaisonnatM/hey-api/blob/main/CONTRIBUTING.md">Contribute</a>
</p>

## About

TypeScript definitions for OpenAPI and JSON Schema specifications with complete inline documentation.

Part of the Hey API ecosystem.

## Features

- OpenAPI 2.0 (Swagger), 3.0, and 3.1 specifications
- JSON Schema Draft 4 and Draft 2020-12
- inline JSDoc on every property
- zero runtime footprint, types only

<!-- template-contributing-start -->

## Contributing

Bug reports and pull requests are welcome on [MaisonnatM/hey-api](https://github.com/MaisonnatM/hey-api). Read the [Contributing](https://github.com/MaisonnatM/hey-api/blob/main/CONTRIBUTING.md) guide first.
<!-- template-contributing-end -->

## Installation

This repository publishes `@hey-api/spec-types` on npm as `@maisonnatm/spec-types`. Install it under its `@hey-api/spec-types` name with an npm alias, so imports and the examples below work unchanged.

#### npm

```sh
npm install @hey-api/spec-types@npm:@maisonnatm/spec-types -D -E
```

#### pnpm

```sh
pnpm add @hey-api/spec-types@npm:@maisonnatm/spec-types -D -E
```

#### yarn

```sh
yarn add @hey-api/spec-types@npm:@maisonnatm/spec-types -D -E
```

#### bun

```sh
bun add @hey-api/spec-types@npm:@maisonnatm/spec-types -D
```

## Usage

### OpenAPI

Hover over any property to see its definition from the specification.

```ts
import type { OpenAPIV3_1 } from '@hey-api/spec-types';

const doc = {
  openapi: '3.1.2',
  info: {
    title: 'My OpenAPI document',
    version: '1.0.0',
  },
} satisfies OpenAPIV3_1.Document;
```

### JSON Schema

Full type coverage for Draft 4 and Draft 2020-12 schemas.

```ts
import type { JSONSchemaDraft2020_12 } from '@hey-api/spec-types';

const doc = {
  properties: {
    foo: {
      type: 'string',
    },
  },
  type: 'object',
} satisfies JSONSchemaDraft2020_12.Document;
```

<!-- template-license-start -->

## License

Released under the [MIT License](https://github.com/MaisonnatM/hey-api/blob/main/LICENSE). Based on [hey-api/hey-api](https://github.com/hey-api/hey-api) by the Hey API contributors.
<!-- template-license-end -->
