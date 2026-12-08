# Contributing

Thanks for helping. This repository, [MaisonnatM/hey-api](https://github.com/MaisonnatM/hey-api), is where the `@maisonnatm/*` packages are built and released. It is based on [hey-api/hey-api](https://github.com/hey-api/hey-api) and merges its `main` branch regularly.

## Issues

Open bugs and feature requests in [this repository's issues](https://github.com/MaisonnatM/hey-api/issues). Include the package version, your config, and the smallest OpenAPI spec that shows the problem.

If the bug also happens with the upstream `@hey-api/*` packages, say so: the fix may belong upstream, and we will link the two issues.

## Development setup

You need Node.js (version in `.nvmrc`) and pnpm (version in `package.json` under `packageManager`). `openapi-python` also needs Python 3.10 or newer.

```sh
pnpm install
pnpm build --filter="@hey-api/**"
```

Useful commands:

```sh
pnpm test                          # build, then run tests in watch mode
pnpm tt -- @hey-api/openapi-ts     # tests for one package
pnpm tu -- @hey-api/openapi-ts     # update snapshots for one package
pnpm typecheck                     # type check
pnpm lint                          # formatting and lint
pnpm lint:fix                      # fix formatting and lint
pnpm dev:ts                        # watch mode for openapi-ts, from dev/
```

The source keeps the `@hey-api/*` package names so upstream merges stay simple. The release workflow renames them to `@maisonnatm/*` when it publishes.

## Pull requests

1. Branch from `main` with a prefix: `feat/`, `fix/`, `chore/`, `refactor/` or `docs/`.
2. For a bug fix, add a test that fails before the fix.
3. Update snapshots when generated output changes.
4. Add a changeset with `pnpm changeset` when a published package changes.
5. Run `pnpm lint`, `pnpm typecheck` and the tests of the packages you changed.
6. Open the pull request against `main` of MaisonnatM/hey-api, with a [Conventional Commits](https://www.conventionalcommits.org) title.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
