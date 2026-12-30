import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { ReleaseArtifact } from './config.ts'
import { packRelease } from './pack.ts'
import { capture, pnpm } from './process.ts'

const DEFAULT_REGISTRY = 'https://registry.xspace.fund/'

interface PublishOptions {
  readonly registry?: string
  readonly expectedVersion?: string | undefined
}

/** Normalize a credential-free HTTPS registry URL for publication and direct tarball links. */
function normalizeRegistry(value: string): string {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    throw new Error('Verdaccio registry must be an HTTPS URL without credentials, query, or fragment')
  }
  return value.replace(/\/+$/u, '') + '/'
}

/** Build the unauthenticated direct installation URL for one published artifact. */
export function publicTarballUrl(artifact: Pick<ReleaseArtifact, 'name' | 'tarball'>, registry = DEFAULT_REGISTRY): string {
  return `${normalizeRegistry(registry)}${artifact.name}/-/${artifact.tarball}`
}

/** Verify, pack, and publish the current version with only the project-local Verdaccio credentials. */
export function publishVerdaccio(root: string, output: string, options: PublishOptions = {}) {
  pnpm(['run', 'build'], { cwd: root })
  pnpm(['run', 'test'], { cwd: root })
  const artifact = packRelease(root, output, options.expectedVersion)
  const userconfig = join(root, '.verdaccio', 'npmrc')
  if (!existsSync(userconfig)) {
    throw new Error(`Missing ${userconfig}; run NPM_CONFIG_USERCONFIG="$PWD/.verdaccio/npmrc" npm adduser --registry="${DEFAULT_REGISTRY}"`)
  }
  const registry = normalizeRegistry(options.registry ?? DEFAULT_REGISTRY)
  capture('npm', [
    'publish', join(output, artifact.tarball), '--access', 'public', `--registry=${registry}`,
    '--fetch-retries=5', '--fetch-retry-mintimeout=2000', '--fetch-retry-maxtimeout=10000', '--fetch-timeout=30000',
  ], { cwd: root, env: { ...process.env, NPM_CONFIG_USERCONFIG: userconfig } })
  const url = publicTarballUrl(artifact, registry)
  console.log(`Published ${artifact.name}@${artifact.version}: ${url}`)
  return { artifact, url }
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({
    options: {
      out: { type: 'string', default: 'dist' },
      registry: { type: 'string', default: DEFAULT_REGISTRY },
      version: { type: 'string' },
    },
    allowPositionals: false,
  })
  publishVerdaccio(process.cwd(), resolve(values.out), { registry: values.registry, expectedVersion: values.version })
}

if (import.meta.main) main()
