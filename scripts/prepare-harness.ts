import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import semver from 'semver'
import ts from 'typescript'
import { isRecord, readRecord, requiredString } from './config.ts'
import { capture, pnpm } from './process.ts'

/** Fixed Harness source used by independent plugin verification. */
interface HarnessSource {
  readonly repository: string
  readonly commit: string
  readonly runtimeVersion: string
}

/** Read and validate `harness.json`. */
function sourceConfig(root: string): HarnessSource {
  const value = readRecord(join(root, 'harness.json'))
  const repository = requiredString(value, 'repository', 'harness.json')
  const url = new URL(repository)
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    throw new Error('harness.json: repository must be an HTTPS URL without credentials, query, or fragment')
  }
  const commit = requiredString(value, 'commit', 'harness.json')
  if (!/^[0-9a-f]{40}$/u.test(commit)) throw new Error('harness.json: commit must be a full lowercase Git SHA')
  const runtimeVersion = requiredString(value, 'runtimeVersion', 'harness.json')
  if (semver.valid(runtimeVersion) !== runtimeVersion) throw new Error('harness.json: runtimeVersion must be exact SemVer')
  return { repository, commit, runtimeVersion }
}

/** Clone or refresh the pinned Harness checkout and install its dependencies. */
function prepareSource(root: string, source: HarnessSource): string {
  const checkout = join(root, '.harness')
  let currentCommit = ''
  if (existsSync(join(checkout, '.git'))) {
    try {
      currentCommit = capture('git', ['rev-parse', 'HEAD'], { cwd: checkout })
    } catch {
      // A previously interrupted clone has no usable HEAD and is replaced below.
      rmSync(checkout, { recursive: true, force: true })
    }
  }
  if (existsSync(checkout) && currentCommit !== source.commit) rmSync(checkout, { recursive: true, force: true })
  if (!existsSync(checkout)) {
    mkdirSync(checkout, { recursive: true })
    capture('git', ['init'], { cwd: checkout })
    capture('git', ['remote', 'add', 'origin', source.repository], { cwd: checkout })
    capture('git', ['fetch', '--depth', '1', 'origin', source.commit], { cwd: checkout })
    capture('git', ['checkout', '--detach', source.commit], { cwd: checkout })
  }
  pnpm(['install', '--frozen-lockfile'], { cwd: checkout })
  const manifest = readRecord(join(checkout, 'package.json'))
  if (manifest.version !== source.runtimeVersion) {
    throw new Error(`harness.json: runtimeVersion ${source.runtimeVersion} does not match checkout version ${String(manifest.version)}`)
  }
  return checkout
}

/** Generate TypeScript paths that resolve every Harness import into the pinned source checkout. */
function writeHarnessTsconfig(root: string, checkout: string): void {
  const source = ts.readConfigFile(join(checkout, 'tsconfig.base.json'), ts.sys.readFile)
  if (source.error !== undefined) throw new Error(ts.flattenDiagnosticMessageText(source.error.messageText, '\n'))
  if (!isRecord(source.config)) throw new Error('Harness tsconfig.base.json must contain an object')
  const compiler = source.config.compilerOptions
  if (!isRecord(compiler) || !isRecord(compiler.paths)) throw new Error('Harness tsconfig.base.json lacks paths')
  const paths: Record<string, string[]> = {}
  for (const [name, targets] of Object.entries(compiler.paths)) {
    if (!Array.isArray(targets) || !targets.every(target => typeof target === 'string')) {
      throw new Error(`Harness path ${name} must be a string array`)
    }
    paths[name] = targets.map(target => target.startsWith('./') ? `./.harness/${target.slice(2)}` : target)
  }
  for (const [name, targets] of Object.entries(paths)) {
    if (!/^@deepseek-ai\/[^/]+$/u.test(name) || targets[0] === undefined) continue
    const match = /^(.*\/src)(?:\/[^/]*)?$/u.exec(targets[0])
    if (match?.[1] === undefined) continue
    const sourceRoot = match[1]
    paths[`${name}/src/*`] ??= [`${sourceRoot}/*`]
    if (existsSync(join(root, sourceRoot, 'client/index.ts'))) paths[`${name}/client`] ??= [`${sourceRoot}/client/index.ts`]
    if (existsSync(join(root, sourceRoot, 'types.ts'))) paths[`${name}/types`] ??= [`${sourceRoot}/types.ts`]
    const remoteTypes = join(sourceRoot, '../lib/typert.remote-client.d.ts')
    if (existsSync(join(root, remoteTypes))) paths[`${name}/remote`] ??= [remoteTypes]
  }
  writeFileSync(join(root, 'tsconfig.harness.json'), `${JSON.stringify({
    extends: './tsconfig.base.json',
    compilerOptions: { noEmit: true, paths },
  }, null, 2)}\n`)
}

/** Require the plugin and Harness to use the same supported Node range. */
function verifyNodeRange(root: string, checkout: string): void {
  const plugin = readRecord(join(root, 'package.json'))
  const harness = readRecord(join(checkout, 'package.json'))
  if (!isRecord(plugin.engines) || !isRecord(harness.engines)) throw new Error('Both package manifests must declare engines')
  const pluginNode = requiredString(plugin.engines, 'node', 'package.json engines')
  const harnessNode = requiredString(harness.engines, 'node', 'Harness package.json engines')
  if (pluginNode !== harnessNode) {
    throw new Error(`Node engine mismatch: plugin ${pluginNode}, Harness ${harnessNode}; update engines.node with the Harness change`)
  }
}

/** Prepare the fixed Harness source and optionally build its Host CLI. */
export function prepareHarness(root: string, build: boolean): void {
  const source = sourceConfig(root)
  const checkout = prepareSource(root, source)
  verifyNodeRange(root, checkout)
  writeHarnessTsconfig(root, checkout)
  if (build) pnpm(['exec', 'tsx', 'scripts/compile-referenced-projects.ts', 'host-libraries'], { cwd: checkout })
  const plugin = readRecord(join(root, 'package.json'))
  if (!isRecord(plugin.engines)) throw new Error('package.json: engines must be an object')
  const range = requiredString(plugin.engines, 'dsh', 'package.json engines')
  const accepted = semver.satisfies(source.runtimeVersion, range, { includePrerelease: true })
  if (!accepted) {
    throw new Error(`package.json engines.dsh ${range} does not accept pinned dev runtime ${source.runtimeVersion}`)
  }
  console.log(`Harness ${source.commit} (${source.runtimeVersion}) prepared; engines.dsh accepts this runtime.`)
}

/** CLI entrypoint. */
function main(): void {
  const { values } = parseArgs({ options: { build: { type: 'boolean', default: false } }, allowPositionals: false })
  prepareHarness(process.cwd(), values.build)
}

if (import.meta.main) main()
