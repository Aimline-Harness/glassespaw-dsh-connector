import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'

/** Repository-owned release destinations and withdrawn versions. */
export interface ReleaseConfig {
  readonly repository: string
  readonly indexUrl: string
  readonly marketTitle: string
  readonly revokedVersions: readonly string[]
}

/** Final artifact metadata passed between verification and publication jobs. */
export interface ReleaseArtifact extends ReleaseConfig {
  readonly name: string
  readonly version: string
  readonly tarball: string
  readonly sourceCommit: string
}

/** Return whether a value is a non-array object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Read a JSON object from disk. */
export function readRecord(path: string): Record<string, unknown> {
  const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (!isRecord(value)) throw new Error(`${path}: expected a JSON object`)
  return value
}

/** Require a nonempty string field. */
export function requiredString(value: Record<string, unknown>, field: string, origin: string): string {
  const result = value[field]
  if (typeof result !== 'string' || result.trim() === '') throw new Error(`${origin}: ${field} must be a nonempty string`)
  return result
}

/** Validate a public HTTPS URL without credentials or request-specific fields. */
function httpsUrl(value: string, field: string, origin: string): string {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    throw new Error(`${origin}: ${field} must be an HTTPS URL without credentials, query, or fragment`)
  }
  return value.replace(/\/$/u, '')
}

/** Parse shared release fields from a JSON object. */
function parseConfig(value: Record<string, unknown>, origin: string): ReleaseConfig {
  const revoked = value.revokedVersions
  if (!Array.isArray(revoked) || !revoked.every(version => typeof version === 'string' && semver.valid(version) === version)) {
    throw new Error(`${origin}: revokedVersions must contain exact SemVer versions`)
  }
  if (new Set(revoked).size !== revoked.length) throw new Error(`${origin}: revokedVersions must not contain duplicates`)
  return {
    repository: httpsUrl(requiredString(value, 'repository', origin), 'repository', origin),
    indexUrl: httpsUrl(requiredString(value, 'indexUrl', origin), 'indexUrl', origin),
    marketTitle: requiredString(value, 'marketTitle', origin),
    revokedVersions: revoked.map(version => String(version)),
  }
}

/** Read `release.json` from the repository root. */
export function readReleaseConfig(root: string): ReleaseConfig {
  return parseConfig(readRecord(join(root, 'release.json')), 'release.json')
}

/** Read the final artifact metadata from its output directory. */
export function readReleaseArtifact(directory: string): ReleaseArtifact {
  const origin = join(directory, 'artifact.json')
  const value = readRecord(origin)
  const config = parseConfig(value, origin)
  const name = requiredString(value, 'name', origin)
  const version = requiredString(value, 'version', origin)
  if (semver.valid(version) !== version) throw new Error(`${origin}: version must be exact SemVer`)
  const tarball = requiredString(value, 'tarball', origin)
  if (tarball !== `${name.replace('@', '').replace('/', '-')}-${version}.tgz`) {
    throw new Error(`${origin}: tarball does not match ${name}@${version}`)
  }
  const sourceCommit = requiredString(value, 'sourceCommit', origin)
  if (!/^[0-9a-f]{40}$/u.test(sourceCommit)) throw new Error(`${origin}: sourceCommit must be a full lowercase Git SHA`)
  return { ...config, name, version, tarball, sourceCommit }
}
