<div align="center">
  <img alt="Hey API presents openapi-ts" height="214" src="https://heyapi.dev/assets/.gen/openapi-ts-hero-640w.png" width="438">
  <h1><b>Vite Plugin</b></h1>
  <p>Vite plugin for <code>@hey-api/openapi-ts</code>.</p>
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

[Vite](https://vite.dev) is a blazing fast frontend build tool powering the next generation of web applications.

The Vite plugin integrates [`@hey-api/openapi-ts`](https://heyapi.dev/docs/openapi/typescript) into the Vite build pipeline, running automatically whenever Vite resolves its configuration – no separate script or manual step required.

Part of the Hey API ecosystem.

## Features

- runs automatically as part of your Vite build
- reads your existing configuration (or accepts inline config)
- supports Vite 5, 6, 7, and 8
- [sync with Hey API Registry](https://heyapi.dev/docs/openapi/typescript/integrations) for spec management

<!-- template-contributing-start -->

## Contributing

Bug reports and pull requests are welcome on [MaisonnatM/hey-api](https://github.com/MaisonnatM/hey-api). Read the [Contributing](https://github.com/MaisonnatM/hey-api/blob/main/CONTRIBUTING.md) guide first.
<!-- template-contributing-end -->

## Installation

This repository publishes `@hey-api/vite-plugin` on npm as `@maisonnatm/vite-plugin`. Install it under its `@hey-api/vite-plugin` name with an npm alias, so imports and the examples below work unchanged.

#### npm

```sh
npm install @hey-api/vite-plugin@npm:@maisonnatm/vite-plugin -D -E
```

#### pnpm

```sh
pnpm add @hey-api/vite-plugin@npm:@maisonnatm/vite-plugin -D -E
```

#### yarn

```sh
yarn add @hey-api/vite-plugin@npm:@maisonnatm/vite-plugin -D -E
```

#### bun

```sh
bun add @hey-api/vite-plugin@npm:@maisonnatm/vite-plugin -D
```

## Usage

Add the plugin to your `vite.config.ts`:

```ts
import { heyApiPlugin } from '@hey-api/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [heyApiPlugin()],
});
```

The plugin will automatically pick up your [configuration](https://heyapi.dev/docs/openapi/typescript/configuration) file. You can also pass options inline using the `config` option:

```ts
import { heyApiPlugin } from '@hey-api/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    heyApiPlugin({
      config: {
        input: 'hey-api/backend', // sign up at app.heyapi.dev
        output: 'src/client',
      },
    }),
  ],
});
```

<!-- template-license-start -->

## License

Released under the [MIT License](https://github.com/MaisonnatM/hey-api/blob/main/LICENSE). Based on [hey-api/hey-api](https://github.com/hey-api/hey-api) by the Hey API contributors.
<!-- template-license-end -->
