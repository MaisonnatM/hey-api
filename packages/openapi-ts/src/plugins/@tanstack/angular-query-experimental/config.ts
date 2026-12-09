import { definePluginConfig } from '@hey-api/shared';

import { handler } from '../../@tanstack/query-core/plugin';
import { angularQueryConfig } from '../angular-query/config';
import { tanStackQueryImports } from '../query-core/imports';
import type { TanStackAngularQueryExperimentalPlugin } from './types';

export const defaultConfig: TanStackAngularQueryExperimentalPlugin['Config'] = {
  config: angularQueryConfig,
  dependencies: ['@hey-api/sdk', '@hey-api/typescript'],
  handler,
  imports: tanStackQueryImports,
  name: '@tanstack/angular-query-experimental',
  symbolMeta() {
    return {
      artifact: '@tanstack/angular-query-experimental',
    };
  },
};

/**
 * Type helper for `@tanstack/angular-query-experimental` plugin, returns {@link Plugin.Config} object
 *
 * @deprecated `@tanstack/angular-query-experimental` is deprecated on npm. Use the `@tanstack/angular-query` plugin.
 */
export const defineConfig = definePluginConfig(defaultConfig);
