import type { DefinePlugin, Plugin } from '@hey-api/shared';

import type {
  Config as AngularQueryConfig,
  UserConfig as AngularQueryUserConfig,
} from '../angular-query/types';
import type { TanStackQueryImports } from '../query-core/imports';

/**
 * @deprecated `@tanstack/angular-query-experimental` is deprecated on npm. Use the `@tanstack/angular-query` plugin.
 */
export type UserConfig = Plugin.Name<'@tanstack/angular-query-experimental'> &
  Omit<AngularQueryUserConfig, 'name'>;

/**
 * @deprecated `@tanstack/angular-query-experimental` is deprecated on npm. Use the `@tanstack/angular-query` plugin.
 */
export type Config = Plugin.Name<'@tanstack/angular-query-experimental'> &
  Omit<AngularQueryConfig, 'name'>;

/**
 * @deprecated `@tanstack/angular-query-experimental` is deprecated on npm. Use the `@tanstack/angular-query` plugin.
 */
export type TanStackAngularQueryExperimentalPlugin = DefinePlugin<
  UserConfig,
  Config,
  never,
  TanStackQueryImports
>;
