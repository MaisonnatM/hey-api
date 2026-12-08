<div align="center">
  <img alt="Hey API" height="214" src="https://heyapi.dev/assets/.gen/hey-api-hero-640w.png" width="438">
  <h1><b>Hey API</b></h1>
  <p><em>OpenAPI codegen for TypeScript and Python, maintained at MaisonnatM/hey-api.</em></p>
</div>

<p align="center">
  <a href="https://github.com/MaisonnatM/hey-api/actions?query=branch%3Amain"><img src="https://github.com/MaisonnatM/hey-api/actions/workflows/ci.yml/badge.svg?event=push&branch=main" alt="CI status" /></a>
  <a href="https://www.npmjs.com/package/@maisonnatm/openapi-ts"><img src="https://img.shields.io/npm/v/@maisonnatm/openapi-ts?label=%40maisonnatm%2Fopenapi-ts" alt="npm version" /></a>
  <a href="https://github.com/MaisonnatM/hey-api/blob/main/LICENSE"><img src="https://img.shields.io/github/license/MaisonnatM/hey-api" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://heyapi.dev/docs/openapi/typescript/get-started">Manual</a>
  <span>&nbsp;•&nbsp;</span>
  <a href="https://github.com/MaisonnatM/hey-api/issues">Issues</a>
  <span>&nbsp;•&nbsp;</span>
  <a href="CONTRIBUTING.md">Contribute</a>
  <span>&nbsp;•&nbsp;</span>
  <a href="SECURITY.md">Security</a>
</p>

## About

This repository is the home of the `@maisonnatm/*` packages: code generators that turn OpenAPI specifications into TypeScript and Python SDKs, schemas and validators.

It started as a fork of [hey-api/hey-api](https://github.com/hey-api/hey-api), created by Lubos and the Hey API contributors. It merges upstream regularly and carries fixes that are not released there yet. Credit for the design and almost all of the code goes to them; if you can use the upstream packages, please do, and consider [sponsoring Hey API](https://heyapi.dev/sponsors).

Report bugs in these packages [here](https://github.com/MaisonnatM/hey-api/issues), not upstream.

## Install

The packages are published on npm under the `@maisonnatm` scope. The source keeps the `@hey-api/*` names, so install each package under its `@hey-api/*` name with an npm alias. Imports, config files and the [Hey API documentation](https://heyapi.dev) then work unchanged.

```sh
npm install @hey-api/openapi-ts@npm:@maisonnatm/openapi-ts -D -E
pnpm add @hey-api/openapi-ts@npm:@maisonnatm/openapi-ts -D -E
yarn add @hey-api/openapi-ts@npm:@maisonnatm/openapi-ts -D -E
bun add @hey-api/openapi-ts@npm:@maisonnatm/openapi-ts -D
```

To run the CLI once without installing:

```sh
npx @maisonnatm/openapi-ts -i hey-api/backend -o src/client
```

## Packages

| Package                                                     | npm                                                                                                  | Description                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`openapi-ts`](packages/openapi-ts)                         | [`@maisonnatm/openapi-ts`](https://npmjs.com/package/@maisonnatm/openapi-ts)                         | TypeScript code generator with plugins for SDKs, Zod schemas, TanStack Query hooks. |
| [`openapi-python`](packages/openapi-python)                 | [`@maisonnatm/openapi-python`](https://npmjs.com/package/@maisonnatm/openapi-python)                 | Python code generator for SDKs and Pydantic models.                                 |
| [`vite-plugin`](packages/vite-plugin)                       | [`@maisonnatm/vite-plugin`](https://npmjs.com/package/@maisonnatm/vite-plugin)                       | Runs the generators inside a Vite build.                                            |
| [`nuxt`](packages/nuxt)                                     | [`@maisonnatm/nuxt`](https://npmjs.com/package/@maisonnatm/nuxt)                                     | Nuxt module for `openapi-ts`.                                                       |
| [`spec-types`](packages/spec-types)                         | [`@maisonnatm/spec-types`](https://npmjs.com/package/@maisonnatm/spec-types)                         | TypeScript definitions for OpenAPI and JSON Schema specifications.                  |
| [`codegen-core`](packages/codegen-core)                     | [`@maisonnatm/codegen-core`](https://npmjs.com/package/@maisonnatm/codegen-core)                     | Core code generation utilities.                                                     |
| [`json-schema-ref-parser`](packages/json-schema-ref-parser) | [`@maisonnatm/json-schema-ref-parser`](https://npmjs.com/package/@maisonnatm/json-schema-ref-parser) | Parses, resolves and dereferences JSON Schema `$ref` pointers.                      |

<!-- template-contributing-start -->

## Contributing

Bug reports and pull requests are welcome on [MaisonnatM/hey-api](https://github.com/MaisonnatM/hey-api). Read the [Contributing](https://github.com/MaisonnatM/hey-api/blob/main/CONTRIBUTING.md) guide first.
<!-- template-contributing-end -->

<!-- template-license-start -->

## License

Released under the [MIT License](https://github.com/MaisonnatM/hey-api/blob/main/LICENSE). Based on [hey-api/hey-api](https://github.com/hey-api/hey-api) by the Hey API contributors.
<!-- template-license-end -->
