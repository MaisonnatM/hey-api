import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { getReleasePlan } from '@changesets/get-release-plan';

import { isExecutedDirectly } from './changelog/config';

const UPSTREAM_SCOPE = '@hey-api/';
const UPSTREAM_REGISTRY = 'https://registry.npmjs.org';
const FORK_SCOPE = '@maisonnatm/';
const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const PACKAGES_DIR = path.join(ROOT_DIR, 'packages');
const ALIASED_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;
const REGISTRY_POLL_MS = 10_000;
const REGISTRY_TIMEOUT_MS = 20 * 60_000;
const PUBLISH_FAILURE = /Failed to publish package \S+ \(status (\d+)[^)]*\): (.*)$/gm;
const STAGED_CONFLICT = 'previously staged';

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
 * so each fork release opens a minor line upstream had not reached when it was versioned.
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
  };
  for (const field of ALIASED_FIELDS) {
    renamed[field] = mapForkDependencies(manifest[field], versions, (name, version, range) => {
      if (range !== 'workspace:*') {
        throw new Error(`${manifest.name} depends on ${name}@${range}; use workspace:*`);
      }
      return `npm:${forkName(name)}@${version}`;
    });
  }
  // changesets leaves a peer dependent unbumped while its peer stays in range, so a published
  // workspace peer must keep accepting later fork releases
  renamed.peerDependencies = mapForkDependencies(
    manifest.peerDependencies,
    versions,
    (_, version, range) => (range === 'workspace:*' ? `>=${version}` : range),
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

/**
 * Runs `command`, streaming its output. With `allowFailure`, its captured output is echoed and
 * passed to `allowFailure`, which decides whether a non-zero exit still counts as success.
 */
function run(
  command: string,
  args: ReadonlyArray<string>,
  {
    allowFailure,
    env = {},
  }: { allowFailure?: (output: string) => boolean; env?: NodeJS.ProcessEnv } = {},
): void {
  const { error, status, stderr, stdout } = spawnSync(command, args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
    stdio: allowFailure ? ['inherit', 'pipe', 'pipe'] : 'inherit',
  });
  if (allowFailure) {
    process.stdout.write(stdout);
    process.stderr.write(stderr);
  }
  if (error) {
    throw error;
  }
  if (status !== 0 && !allowFailure?.(`${stdout}${stderr}`)) {
    throw new Error(`${command} ${args.join(' ')} exited with ${status}`);
  }
}

/** The version `versionOrTag` names for `name` on npm, or `undefined` when npm has none. */
async function npmVersion(name: string, versionOrTag: string): Promise<string | undefined> {
  const response = await fetch(`${UPSTREAM_REGISTRY}/${name}/${versionOrTag}`);
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(`${name}@${versionOrTag}: ${UPSTREAM_REGISTRY} answered ${response.status}`);
  }
  const { version } = (await response.json()) as { version: string };
  return version;
}

/**
 * Runs `changeset version` with each released fork package raised to at least the minor after
 * upstream's latest npm release.
 */
async function versionForkPackages(): Promise<void> {
  const packages = readForkPackages();
  const { releases } = await getReleasePlan(ROOT_DIR);
  const planned = releases.filter(({ name, type }) => type !== 'none' && packages.has(name));
  const upstream = await Promise.all(
    planned.map(async ({ name }) => [name, await npmVersion(name, 'latest')] as const),
  );
  const floors = new Map(
    upstream.flatMap(([name, version]) => (version ? [[name, forkFloor(version)] as const] : [])),
  );
  const bases = floorBaseVersions(planned, floors);
  for (const { file, manifest } of packages.values()) {
    const base = bases.get(manifest.name);
    if (base) {
      writeManifest({ file, manifest: { ...manifest, version: base } });
    }
  }
  run('pnpm', ['changeset', 'version']);
}

/**
 * Versions upstream released that the fork has not, such as a version a sync took from upstream.
 * Versions the fork already published are left to `changeset publish`, which skips them.
 */
async function upstreamTakenVersions(packages: ReadonlyArray<PackageFile>): Promise<Array<string>> {
  const taken = await Promise.all(
    packages.map(async ({ manifest: { name, version } }) => {
      const [upstream, fork] = await Promise.all([
        npmVersion(name, version),
        npmVersion(forkName(name), version),
      ]);
      return upstream && !fork ? [`${name}@${version}`] : [];
    }),
  );
  return taken.flat();
}

/**
 * `changeset publish` reports success once npm accepts the upload; npm lists the version later.
 */
export async function waitForRegistry(
  releases: ReadonlyArray<Pick<PackageManifest, 'name' | 'version'>>,
  {
    intervalMs = REGISTRY_POLL_MS,
    lookup = npmVersion,
    timeoutMs = REGISTRY_TIMEOUT_MS,
  }: {
    intervalMs?: number;
    lookup?: (name: string, version: string) => Promise<string | undefined>;
    timeoutMs?: number;
  } = {},
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let pending = releases;
  for (;;) {
    const listed = await Promise.all(
      pending.map(({ name, version }) => lookup(name, version).catch(() => undefined)),
    );
    pending = pending.filter((_, index) => !listed[index]);
    if (!pending.length) {
      return;
    }
    const missing = pending.map(({ name, version }) => `${name}@${version}`).join(', ');
    if (Date.now() >= deadline) {
      throw new Error(`npm still does not list ${missing} after changeset publish`);
    }
    process.stdout.write(`Waiting for npm to list ${missing}\n`);
    await sleep(intervalMs);
  }
}

/**
 * Whether each failure in `changeset publish` output is npm's 409 for a version an earlier run
 * uploaded and npm still stages: npm lists it minutes later, so a rerun inside that window would
 * otherwise fail on packages that are already published. The earlier run tagged them.
 */
export function onlyStagedPublishFailures(output: string): boolean {
  const failures = [...output.matchAll(PUBLISH_FAILURE)];
  return (
    failures.length > 0 &&
    failures.every(([, status, body]) => status === '409' && body?.includes(STAGED_CONFLICT))
  );
}

function renameForkPackages(packages: ReadonlyArray<PackageFile>): void {
  const versions = new Map(packages.map(({ manifest }) => [manifest.name, manifest.version]));
  for (const { file, manifest } of packages) {
    const renamed = renameManifest(manifest, versions);
    writeManifest({ file, manifest: renamed });
    process.stdout.write(`${manifest.name} → ${renamed.name}@${renamed.version}\n`);
  }
}

async function publishForkPackages(): Promise<void> {
  const packages = [...readForkPackages().values()];
  const taken = await upstreamTakenVersions(packages);
  if (taken.length) {
    throw new Error(
      `Upstream already released ${taken.join(', ')}; add a changeset and run fork-release.ts version`,
    );
  }
  run('pnpm', ['tb', `${UPSTREAM_SCOPE}**`]);
  renameForkPackages(packages);
  run('pnpm', ['changeset', 'publish'], {
    allowFailure: onlyStagedPublishFailures,
    env: {
      // renamed manifests no longer match the lockfile; packages were built above
      pnpm_config_ignore_scripts: 'true',
      pnpm_config_verify_deps_before_run: 'false',
    },
  });
  await waitForRegistry(
    packages.map(({ manifest }) => ({ name: forkName(manifest.name), version: manifest.version })),
  );
}

async function main([command]: Array<string>): Promise<void> {
  if (command === 'version') {
    await versionForkPackages();
    return;
  }
  if (command === 'publish') {
    await publishForkPackages();
    return;
  }
  throw new Error('Usage: fork-release.ts version | fork-release.ts publish');
}

if (isExecutedDirectly(import.meta.url)) {
  await main(process.argv.slice(2));
}
