import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readRecord, readReleaseArtifact, requiredString } from './config.ts'
import { capture } from './process.ts'

/** Install a final package through the pinned dev DSH CLI and compose an isolated headless profile. */
export function verifyRelease(root: string, artifactDir: string, dshVersion: string, spec?: string): void {
  const artifact = readReleaseArtifact(artifactDir)
  if (spec !== undefined) {
    const prefix = `git+${artifact.repository}.git#`
    if (!spec.startsWith(prefix) || !/^[0-9a-f]{40}$/u.test(spec.slice(prefix.length))) {
      throw new Error('spec must pin the artifact repository to a full lowercase Git commit')
    }
  }
  const harness = readRecord(join(root, 'harness.json'))
  const sourceRuntime = requiredString(harness, 'runtimeVersion', 'harness.json')
  if (dshVersion !== sourceRuntime) {
    throw new Error(`release verification expects pinned dev runtime ${sourceRuntime}, received ${dshVersion}`)
  }
  const consumer = mkdtempSync(join(tmpdir(), 'glassespaw-install-'))
  const environment = { ...process.env }
  delete environment.NODE_OPTIONS
  delete environment.NODE_PATH
  environment.DSH_HOME = join(consumer, 'home')
  environment.DSH_AGENTS_HOME = join(consumer, 'agents')
  environment.DSH_TELEMETRY_DISABLED = '1'
  const sourceCli = join(root, '.harness/apps/cli/lib/bin.js')
  if (!existsSync(sourceCli)) {
    throw new Error('The pinned Harness CLI is missing; run pnpm run harness:prepare --build')
  }
  const dsh = (args: readonly string[]): string => capture(process.execPath, [sourceCli, ...args], { cwd: root, env: environment })
  try {
    dsh(['plugin', '--profile', 'headless', 'add', spec ?? join(artifactDir, artifact.tarball)])
    const profileDir = join(consumer, 'home', 'profiles', 'headless')
    const profile = JSON.parse(readFileSync(join(profileDir, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
      dsh?: { profile?: { bundles?: string[] } }
    }
    if (profile.dependencies?.[artifact.name] === undefined || !profile.dsh?.profile?.bundles?.includes(artifact.name)) {
      throw new Error(`${artifact.name}: installed profile did not select the bundle`)
    }
    const installed = join(profileDir, 'node_modules', ...artifact.name.split('/'))
    capture(process.execPath, ['--check', join(installed, 'lib/index.js')], { cwd: root, env: environment })
    if (!existsSync(join(installed, 'lib/client.js'))) throw new Error(`${artifact.name}: installed package lacks lib/client.js`)
    const dump = dsh(['--profile', 'headless', '--dump-config'])
    if (!dump.includes(artifact.name)) throw new Error(`${artifact.name}: composed profile omits the bundle`)
    console.log(`Verified ${artifact.name}@${artifact.version} with DSH ${dshVersion}`)
  } finally {
    rmSync(consumer, { recursive: true, force: true })
  }
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({
    options: {
      from: { type: 'string' }, spec: { type: 'string' }, 'dsh-version': { type: 'string' },
    },
    allowPositionals: false,
  })
  if (values.from === undefined || values['dsh-version'] === undefined) {
    throw new Error('usage: verify.ts --from <artifact directory> --dsh-version <version> [--spec <fixed Git commit>]')
  }
  verifyRelease(process.cwd(), resolve(values.from), values['dsh-version'], values.spec)
}

if (import.meta.main) main()
