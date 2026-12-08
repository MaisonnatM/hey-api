import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { getReleasePlan } from '@changesets/get-release-plan';

import { isExecutedDirectly } from './changelog/config';

const UPSTREAM_SCOPE = '@hey-api/';
const UPSTREAM_REGISTRY = 'https://registry.npmjs.org';
const FORK_SCOPE = '@maisonnatm/';
const FORK_REPOSITORY_URL = 'git+https://github.com/MaisonnatM/hey-api.git';
const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const PACKAGES_DIR = path.join(ROOT_DIR, 'packages');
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

export interface PlannedRelease {
  name: string;
  newVersion: string;
}

export function forkName(name: string): string {
  return `${FORK_SCOPE}${name.slice(UPSTREAM_SCOPE.length)}`;
}

function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) {
    throw new Error(`Unsupported version "${version}"; fork releases are stable x.y.z`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isBelow(version: string, floor: string): boolean {
  const [major, minor, patch] = parseVersion(version);
  const [floorMajor, floorMinor, floorPatch] = parseVersion(floor);
  if (major !== floorMajor) {
    return major < floorMajor;
  }
  if (minor !== floorMinor) {
    return minor < floorMinor;
  }
  return patch < floorPatch;
}

/**
 * Lowest version a fork release may take: the minor after upstream's latest, `0.99.0` → `0.100.0`,
 * so the fork never releases into a minor line upstream has reached.
 */
export function forkFloor(upstreamVersion: string): string {
  const [major, minor] = parseVersion(upstreamVersion);
  return `${major}.${minor + 1}.0`;
}

/**
 * Versions to write before `changeset version` so each planned release below its floor lands on
 * it: changesets bumps `0.100.0-0` to `0.100.0` for a patch or minor, and to `1.0.0` for a major.
 */
export function floorBaseVersions(
  releases: ReadonlyArray<PlannedRelease>,
  floors: ReadonlyMap<string, string>,
): Map<string, string> {
  const bases = new Map<string, string>();
  for (const { name, newVersion } of releases) {
    const floor = floors.get(name);
    if (floor && isBelow(newVersion, floor)) {
      bases.set(name, `${floor}-0`);
    }
  }
  return bases;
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
 * `@hey-api/*` key and point at the fork release through an npm alias, so built code that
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

function readForkPackages(): Map<string, PackageFile> {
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
  return new Map(packages.map((pkg) => [pkg.manifest.name, pkg]));
}

function writeManifest({ file, manifest }: PackageFile): void {
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function run(command: string, args: ReadonlyArray<string>, env: NodeJS.ProcessEnv = {}): void {
  const { error, status } = spawnSync(command, args, {
    cwd: ROOT_DIR,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
  if (error) {
    throw error;
  }
  if (status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${status}`);
  }
}

async function upstreamLatest(name: string): Promise<string | undefined> {
  const response = await fetch(`${UPSTREAM_REGISTRY}/${name}/latest`);
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(`${name}: ${UPSTREAM_REGISTRY} answered ${response.status}`);
  }
  const { version } = (await response.json()) as { version: string };
  return version;
}

/**
 * Runs `changeset version` with each released fork package raised to at least the minor after
 * upstream's latest npm release, so a fork version never names an upstream release.
 */
async function versionForkPackages(): Promise<void> {
  const packages = readForkPackages();
  const { releases } = await getReleasePlan(ROOT_DIR);
  const planned = releases.filter(({ name, type }) => type !== 'none' && packages.has(name));
  const floors = new Map<string, string>();
  await Promise.all(
    planned.map(async ({ name }) => {
      const upstream = await upstreamLatest(name);
      if (upstream) {
        floors.set(name, forkFloor(upstream));
      }
    }),
  );
  const bases = floorBaseVersions(planned, floors);
  for (const { file, manifest } of packages.values()) {
    const base = bases.get(manifest.name);
    if (base) {
      writeManifest({ file, manifest: { ...manifest, version: base } });
    }
  }

  run('pnpm', ['changeset', 'version']);

  for (const { manifest } of readForkPackages().values()) {
    const floor = floors.get(manifest.name);
    if (floor && isBelow(manifest.version, floor)) {
      throw new Error(
        `${manifest.name}@${manifest.version} is below upstream's next minor ${floor}`,
      );
    }
    if (floor) {
      process.stdout.write(`${manifest.name}@${manifest.version}\n`);
    }
  }
}

function renameForkPackages(): void {
  const packages = [...readForkPackages().values()];
  const versions = new Map(packages.map(({ manifest }) => [manifest.name, manifest.version]));
  for (const { file, manifest } of packages) {
    const renamed = renameManifest(manifest, versions);
    writeManifest({ file, manifest: renamed });
    process.stdout.write(`${manifest.name} → ${renamed.name}@${renamed.version}\n`);
  }
}

function publishForkPackages(): void {
  run('pnpm', ['tb', `${UPSTREAM_SCOPE}**`]);
  renameForkPackages();
  run('pnpm', ['changeset', 'publish'], {
    // renamed manifests no longer match the lockfile; packages were built above
    pnpm_config_ignore_scripts: 'true',
    pnpm_config_verify_deps_before_run: 'false',
  });
}

async function main([command]: Array<string>): Promise<void> {
  if (command === 'version') {
    await versionForkPackages();
    return;
  }
  if (command === 'publish') {
    publishForkPackages();
    return;
  }
  throw new Error('Usage: fork-release.ts version | fork-release.ts publish');
}

if (isExecutedDirectly(import.meta.url)) {
  await main(process.argv.slice(2));
}
