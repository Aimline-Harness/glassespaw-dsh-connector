import { cpSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readReleaseArtifact } from './config.ts'
import { validatePackage } from './pack.ts'

/** Replace a release-branch checkout with the verified final package, preserving only Git metadata. */
export function syncRelease(artifactDir: string, repositoryDir: string): void {
  const artifact = readReleaseArtifact(artifactDir)
  for (const entry of readdirSync(repositoryDir)) {
    if (entry !== '.git') rmSync(join(repositoryDir, entry), { recursive: true, force: true })
  }
  const packageDir = join(artifactDir, 'package')
  for (const entry of readdirSync(packageDir)) {
    cpSync(join(packageDir, entry), join(repositoryDir, entry), { recursive: true })
  }
  validatePackage(repositoryDir, artifact.repository)
  console.log(`Synced ${artifact.name}@${artifact.version} into ${repositoryDir}`)
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({
    options: { from: { type: 'string' }, 'repository-dir': { type: 'string' } }, allowPositionals: false,
  })
  if (values.from === undefined || values['repository-dir'] === undefined) {
    throw new Error('usage: sync.ts --from <artifact directory> --repository-dir <release checkout>')
  }
  syncRelease(resolve(values.from), resolve(values['repository-dir']))
}

if (import.meta.main) main()
