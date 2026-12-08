import fs from 'node:fs';
import path from 'node:path';

import { isExecutedDirectly } from './changelog/config';

const UPSTREAM_SCOPE = '@hey-api/';
const FORK_SCOPE = '@maisonnatm/';
const FORK_PRERELEASE = 'mm';
const FORK_REPOSITORY_URL = 'git+https://github.com/MaisonnatM/hey-api.git';
const PACKAGES_DIR = path.resolve(import.meta.dirname, '..', 'packages');
const ALIASED_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;

type Dependencies = Record<string, string>;

export interface PackageManifest {
  dependencies?: Dependencies;
  devDependencies?: Dependencies;
  name: string;
  optionalDependencies?: Dependencies;
  peerDependencies?: Dependencies;
  private?: boolean;
  repository?: { directory?: string; type?: string; url: string };
  version: string;
}

interface PackageFile {
  file: string;
  manifest: PackageManifest;
}

export function forkName(name: string): string {
  return `${FORK_SCOPE}${name.slice(UPSTREAM_SCOPE.length)}`;
}

/**
 * Next patch of `version` as a prerelease of fork build `build`: `0.99.0` → `0.99.1-mm.42`.
 */
export function forkVersion(version: string, build: number): string {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(version);
  if (!match) {
    throw new Error(`Unsupported version "${version}"`);
  }
  if (!Number.isSafeInteger(build) || build < 0) {
    throw new Error(`Invalid build number "${build}"`);
  }
  const [, major, minor, patch] = match;
  return `${major}.${minor}.${Number(patch) + 1}-${FORK_PRERELEASE}.${build}`;
}

function mapForkDependencies(
  dependencies: Dependencies | undefined,
  versions: ReadonlyMap<string, string>,
  toSpec: (name: string, version: string, range: string) => string,
): Dependencies | undefined {
  if (!dependencies) {
    return dependencies;
  }
  return Object.fromEntries(
    Object.entries(dependencies).map(([name, range]) => {
      const version = versions.get(name);
      return [name, version ? toSpec(name, version, range) : range];
    }),
  );
}

/**
 * Publishes the package as `@maisonnatm/*`. Dependencies on other fork packages keep their
 * `@hey-api/*` key and point at the fork build through an npm alias, so built code that
 * imports `@hey-api/*` still resolves.
 */
export function renameManifest(
  manifest: PackageManifest,
  versions: ReadonlyMap<string, string>,
): PackageManifest {
  const renamed: PackageManifest = {
    ...manifest,
    name: forkName(manifest.name),
    repository: { ...manifest.repository, url: FORK_REPOSITORY_URL },
  };
  for (const field of ALIASED_FIELDS) {
    renamed[field] = mapForkDependencies(manifest[field], versions, (name, version, range) => {
      if (range !== 'workspace:*') {
        throw new Error(`${manifest.name} depends on ${name}@${range}; use workspace:*`);
      }
      return `npm:${forkName(name)}@${version}`;
    });
  }
  renamed.peerDependencies = mapForkDependencies(
    manifest.peerDependencies,
    versions,
    (_, version) => version,
  );
  return renamed;
}

function readForkPackages(): Array<PackageFile> {
  const packages = fs
    .readdirSync(PACKAGES_DIR)
    .map((dir) => path.join(PACKAGES_DIR, dir, 'package.json'))
    .filter((file) => fs.existsSync(file))
    .map((file) => ({
      file,
      manifest: JSON.parse(fs.readFileSync(file, 'utf8')) as PackageManifest,
    }))
    .filter(({ manifest }) => !manifest.private && manifest.name.startsWith(UPSTREAM_SCOPE));
  if (!packages.length) {
    throw new Error(`No public ${UPSTREAM_SCOPE}* packages in ${PACKAGES_DIR}; already renamed?`);
  }
  return packages;
}

function writeManifest({ file, manifest }: PackageFile): void {
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function setForkVersions(build: number): void {
  for (const { file, manifest } of readForkPackages()) {
    const version = forkVersion(manifest.version, build);
    writeManifest({ file, manifest: { ...manifest, version } });
    process.stdout.write(`${manifest.name}@${version}\n`);
  }
}

function renameForkPackages(): void {
  const packages = readForkPackages();
  const versions = new Map(packages.map(({ manifest }) => [manifest.name, manifest.version]));
  for (const [name, version] of versions) {
    if (!version.includes(`-${FORK_PRERELEASE}.`)) {
      throw new Error(`${name}@${version} has no fork version; run the version command first`);
    }
  }
  for (const { file, manifest } of packages) {
    const renamed = renameManifest(manifest, versions);
    writeManifest({ file, manifest: renamed });
    process.stdout.write(`${manifest.name} → ${renamed.name}@${renamed.version}\n`);
  }
}

function main([command, build]: Array<string>): void {
  if (command === 'version' && build && /^\d+$/.test(build)) {
    setForkVersions(Number(build));
    return;
  }
  if (command === 'rename') {
    renameForkPackages();
    return;
  }
  throw new Error('Usage: fork-release.ts version <build> | fork-release.ts rename');
}

if (isExecutedDirectly(import.meta.url)) {
  main(process.argv.slice(2));
}
