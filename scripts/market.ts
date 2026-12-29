import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import semver from 'semver'
import { isRecord, readReleaseArtifact, type ReleaseArtifact } from './config.ts'
import { capture } from './process.ts'

/** One manifest read from an immutable release tag. */
interface TaggedManifest {
  readonly tag: string
  readonly version: string
  readonly manifest: Record<string, unknown>
}

/** Read a JSON object from one tag, returning undefined for an absent file. */
function jsonAt(releaseDir: string, tag: string, path: string): Record<string, unknown> | undefined {
  const result = capture('git', ['show', `${tag}:${path}`], { cwd: releaseDir })
  if (result === '') return undefined
  const value: unknown = JSON.parse(result)
  if (!isRecord(value)) throw new Error(`${tag}:${path} must contain an object`)
  return value
}

/** Read every valid matching release tag from the release checkout. */
function taggedManifests(releaseDir: string, artifact: ReleaseArtifact): TaggedManifest[] {
  const tags = capture('git', ['tag', '--list', 'v*'], { cwd: releaseDir }).split('\n').filter(tag => tag !== '')
  const revoked = new Set(artifact.revokedVersions)
  const tagged: TaggedManifest[] = []
  for (const tag of tags) {
    const version = tag.slice(1)
    if (semver.valid(version) !== version || revoked.has(version)) continue
    const manifest = jsonAt(releaseDir, tag, 'package.json')
    if (manifest === undefined) continue
    if (manifest.name === artifact.name && manifest.version === version && isRecord(manifest.dsh)) {
      tagged.push({ tag, version, manifest })
    }
  }
  tagged.sort((left, right) => semver.rcompare(left.version, right.version))
  if (tagged.length === 0) throw new Error(`${artifact.name}: no publishable release tags remain after revocation`)
  return tagged
}

/** Read localized title and description fields from the highest retained release. */
function localizedMetadata(releaseDir: string, tagged: TaggedManifest): Record<string, string> {
  const result: Record<string, string> = {}
  const files = capture('git', ['ls-tree', '--name-only', tagged.tag, 'locale/'], { cwd: releaseDir })
    .split('\n').filter(path => path.endsWith('.json'))
  for (const path of files) {
    const locale = basename(path, '.json')
    const value = jsonAt(releaseDir, tagged.tag, path)
    if (value === undefined || !isRecord(value.meta) || typeof value.meta.title !== 'string' || typeof value.meta.description !== 'string') continue
    result[locale] = value.meta.title
    result[`${locale}.description`] = value.meta.description
  }
  return result
}

/** Build the localized plugin title and description maps. */
function displayText(metadata: Record<string, string>, suffix: string, fallback: string): Record<string, string> {
  const entries = Object.keys(metadata).filter(key => !key.includes('.')).map(locale => [locale, metadata[`${locale}${suffix}`]!])
  if (!metadata[`en${suffix}`]) return { en: fallback }
  return Object.fromEntries([['en', metadata[`en${suffix}`]], ...entries.filter(([locale]) => locale !== 'en')])
}

/** Generate the complete static index from local immutable release tags. */
export function generateMarket(releaseDir: string, artifactDir: string, output: string): void {
  const artifact = readReleaseArtifact(artifactDir)
  const tagged = taggedManifests(releaseDir, artifact)
  const latest = tagged[0]!
  const metadata = localizedMetadata(releaseDir, latest)
  const descriptionFallback = typeof latest.manifest.description === 'string' ? latest.manifest.description : artifact.name
  const index = {
    format: 1,
    title: artifact.marketTitle,
    plugins: [{
      name: artifact.name,
      title: displayText(metadata, '', artifact.name),
      description: displayText(metadata, '.description', descriptionFallback),
      icon: 'icons/glasses-paw.svg',
      repository: { url: artifact.repository },
      versions: tagged.map(({ tag, version, manifest }) => ({
        version,
        publishTimestamp: Number(capture('git', ['show', '-s', '--format=%ct', tag], { cwd: releaseDir })),
        source: {
          type: 'git', url: artifact.repository,
          commit: capture('git', ['rev-list', '-n', '1', tag], { cwd: releaseDir }),
        },
        ...isRecord(manifest.engines) && typeof manifest.engines.dsh === 'string'
          ? { engines: { dsh: manifest.engines.dsh } } : {},
      })),
    }],
  }
  parseMarketIndex(index, artifact.indexUrl)
  rmSync(output, { recursive: true, force: true })
  mkdirSync(join(output, 'icons'), { recursive: true })
  writeFileSync(join(output, 'index.json'), `${JSON.stringify(index, null, 2)}\n`)
  const icon = capture('git', ['show', `${latest.tag}:icon.svg`], { cwd: releaseDir })
  writeFileSync(join(output, 'icons/glasses-paw.svg'), `${icon}\n`)
  console.log(`Generated ${artifact.indexUrl} with ${String(tagged.length)} version(s)`)
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({
    options: {
      'release-dir': { type: 'string' }, from: { type: 'string' }, out: { type: 'string', default: 'docs' },
    },
    allowPositionals: false,
  })
  if (values['release-dir'] === undefined || values.from === undefined || values.out === undefined) {
    throw new Error('usage: market.ts --release-dir <release checkout> --from <artifact directory> [--out docs]')
  }
  generateMarket(resolve(values['release-dir']), resolve(values.from), resolve(values.out))
}

if (import.meta.main) main()
