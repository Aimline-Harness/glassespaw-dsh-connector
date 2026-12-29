import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { globSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import semver from 'semver'
import { readReleaseConfig, isRecord, readRecord, requiredString, type ReleaseArtifact } from './config.ts'
import { capture, pnpm } from './process.ts'

/** Recursively collect string targets from an exports value. */
function exportTargets(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(exportTargets)
  if (isRecord(value)) return Object.values(value).flatMap(exportTargets)
  return []
}

/** Validate dependencies in every manifest section that pnpm pack preserves. */
function validateDependencies(manifest: Record<string, unknown>): void {
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    const dependencies = manifest[section]
    if (!isRecord(dependencies)) continue
    for (const [name, range] of Object.entries(dependencies)) {
      if (typeof range !== 'string' || /^(?:workspace|file|link):/u.test(range)) {
        throw new Error(`package.json: ${section}.${name} has non-publishable range ${String(range)}`)
      }
    }
  }
}

/** Validate a final package directory against its release configuration. */
export function validatePackage(packageDir: string, repository: string): void {
  const manifest = readRecord(join(packageDir, 'package.json'))
  const name = requiredString(manifest, 'name', 'package.json')
  const version = requiredString(manifest, 'version', 'package.json')
  if (name !== '@glassespaw/dsh-connector') throw new Error(`package.json: unexpected package ${name}`)
  if (semver.valid(version) !== version) throw new Error(`package.json: version must be exact SemVer`)
  if (manifest.private !== undefined) throw new Error('package.json: published manifest must omit private')
  if (!isRecord(manifest.repository) || manifest.repository.url !== `git+${repository}.git`) {
    throw new Error('package.json: repository does not match release.json')
  }
  if (isRecord(manifest.scripts) && manifest.scripts.prepare !== undefined) {
    throw new Error('package.json: published package must not define prepare')
  }
  validateDependencies(manifest)
  if (!isRecord(manifest.exports)) throw new Error('package.json: exports must be an object')
  for (const target of exportTargets(manifest.exports)) {
    if (!target.startsWith('./')) throw new Error(`package.json: export target ${target} must be package-relative`)
    if (target.includes('*')) {
      if (globSync(target, { cwd: packageDir }).length === 0) throw new Error(`package.json: ${target} matches no files`)
    } else if (!existsSync(join(packageDir, target))) {
      throw new Error(`package.json: export target ${target} does not exist`)
    }
  }
  for (const required of ['lib/index.js', 'lib/client.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'README.zh.md']) {
    if (!existsSync(join(packageDir, required))) throw new Error(`package.json: missing ${required}`)
  }
}

/** Return the only tarball in a directory. */
function onlyTarball(directory: string): string {
  const tarballs = readdirSync(directory).filter(name => name.endsWith('.tgz'))
  if (tarballs.length !== 1 || tarballs[0] === undefined) throw new Error(`${directory}: expected exactly one tarball`)
  return join(directory, tarballs[0])
}

/** Pack the independently versioned source into its final install artifact. */
export function packRelease(root: string, output: string, expectedVersion?: string): ReleaseArtifact {
  const source = readRecord(join(root, 'package.json'))
  const name = requiredString(source, 'name', 'package.json')
  const version = requiredString(source, 'version', 'package.json')
  if (expectedVersion !== undefined && expectedVersion !== '' && expectedVersion !== version) {
    throw new Error(`package.json: source version ${version} does not match requested ${expectedVersion}`)
  }
  const config = readReleaseConfig(root)
  rmSync(output, { recursive: true, force: true })
  mkdirSync(output, { recursive: true })
  const work = join(output, '.work')
  mkdirSync(work, { recursive: true })
  try {
    pnpm(['pack', '--pack-destination', work], { cwd: root })
    const tarball = onlyTarball(work)
    const manifest = readRecordFromTarball(tarball)
    if (manifest.name !== name || manifest.version !== version) {
      throw new Error(`${tarball}: packed identity does not match ${name}@${version}`)
    }
    capture('tar', ['-xzf', tarball, '-C', work])
    const packageDir = join(output, 'package')
    renameSync(join(work, 'package'), packageDir)
    validatePackage(packageDir, config.repository)
    renameSync(tarball, join(output, basename(tarball)))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  const tarball = onlyTarball(output)
  const artifact: ReleaseArtifact = {
    ...config, name, version, tarball: basename(tarball), sourceCommit: capture('git', ['rev-parse', 'HEAD'], { cwd: root }),
  }
  writeFileSync(join(output, 'artifact.json'), `${JSON.stringify(artifact, null, 2)}\n`)
  return artifact
}

/** Read package.json from a packed tarball. */
function readRecordFromTarball(tarball: string): Record<string, unknown> {
  const value: unknown = JSON.parse(capture('tar', ['-xOzf', basename(tarball), 'package/package.json'], { cwd: dirname(tarball) }))
  if (!isRecord(value)) throw new Error(`${tarball}: invalid package manifest`)
  return value
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({
    options: { out: { type: 'string' }, version: { type: 'string' } }, allowPositionals: false,
  })
  if (values.out === undefined) throw new Error('usage: pack.ts --out <artifact directory> [--version <exact version>]')
  const artifact = packRelease(process.cwd(), resolve(values.out), values.version)
  console.log(`Packed ${artifact.name}@${artifact.version}: ${join(resolve(values.out), artifact.tarball)}`)
}

if (import.meta.main) main()
