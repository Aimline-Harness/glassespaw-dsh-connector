import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { readRecord, readReleaseConfig, type ReleaseArtifact } from '../scripts/config.ts'
import { generateMarket } from '../scripts/market.ts'
import { capture } from '../scripts/process.ts'
import { publicTarballUrl } from '../scripts/publish-verdaccio.ts'
import { syncRelease } from '../scripts/sync.ts'
import { verifyRelease } from '../scripts/verify.ts'

/** Write one fixture file, creating its parent directory. */
function write(path: string, content: string): void {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, content)
}

/** Create a local release repository with one immutable package tag. */
function releaseFixture(root: string): { dir: string; commit: string } {
  const dir = join(root, 'release')
  mkdirSync(dir, { recursive: true })
  capture('git', ['init', '-b', 'release'], { cwd: dir })
  capture('git', ['config', 'user.name', 'Fixture'], { cwd: dir })
  capture('git', ['config', 'user.email', 'fixture@example.com'], { cwd: dir })
  const config = readReleaseConfig(process.cwd())
  write(join(dir, 'package.json'), `${JSON.stringify({
    name: '@glassespaw/dsh-connector', version: '0.1.0',
    repository: { type: 'git', url: `git+${config.repository}.git` },
    engines: readRecord('package.json').engines,
    exports: { '.': './lib/index.js', './client': './lib/client.js' },
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  })}\n`)
  write(join(dir, 'lib/index.js'), 'export const name = "glasses-paw"\n')
  write(join(dir, 'lib/client.js'), 'window.__ModuleLoader__.load({})\n')
  write(join(dir, 'cordis.patch.yml'), '[]\n')
  write(join(dir, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n')
  write(join(dir, 'README.md'), '# GlassesPaw Connector\n')
  write(join(dir, 'README.zh.md'), '# 养眼仪\n')
  write(join(dir, 'locale/en.json'), JSON.stringify({ meta: { title: 'GlassesPaw Connector', description: 'Connect GlassesPaw.', detail: 'README.md' } }))
  write(join(dir, 'locale/zh.json'), JSON.stringify({ meta: { title: 'GlassesPaw Connector', description: '连接 GlassesPaw。', detail: 'README.zh.md' } }))
  capture('git', ['add', '-A'], { cwd: dir })
  capture('git', ['commit', '-m', 'release 0.1.0'], { cwd: dir })
  capture('git', ['tag', 'v0.1.0'], { cwd: dir })
  return { dir, commit: capture('git', ['rev-parse', 'HEAD'], { cwd: dir }) }
}

/** Write artifact metadata for the fixture release. */
function artifact(root: string, commit: string, revokedVersions: readonly string[] = []): string {
  const directory = join(root, 'artifact')
  mkdirSync(directory, { recursive: true })
  const value: ReleaseArtifact = {
    ...readReleaseConfig(process.cwd()), revokedVersions,
    name: '@glassespaw/dsh-connector', version: '0.1.0', tarball: 'glassespaw-dsh-connector-0.1.0.tgz',
    sourceCommit: commit,
  }
  write(join(directory, 'artifact.json'), JSON.stringify(value))
  return directory
}

describe('release checkout and market generation', () => {
  it('syncs the final package and generates a localized fixed-commit index', () => {
    const root = mkdtempSync(join(tmpdir(), 'glassespaw-release-test-'))
    onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
    const { dir, commit } = releaseFixture(root)
    const artifactDir = artifact(root, commit)
    const target = join(root, 'target')
    mkdirSync(join(target, '.git'), { recursive: true })
    write(join(target, 'stale.txt'), 'stale\n')
    const packageDir = join(artifactDir, 'package')
    for (const file of ['package.json', 'lib/index.js', 'lib/client.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'README.zh.md']) {
      write(join(packageDir, file), readFileSync(join(dir, file), 'utf8'))
    }

    syncRelease(artifactDir, target)
    expect(readFileSync(join(target, 'lib/index.js'), 'utf8')).toContain('glasses-paw')
    expect(() => readFileSync(join(target, 'stale.txt'), 'utf8')).toThrow()

    generateMarket(dir, artifactDir, join(root, 'docs'))
    const index = JSON.parse(readFileSync(join(root, 'docs/index.json'), 'utf8')) as {
      plugins: Array<{ title: Record<string, string>; versions: Array<{ source: { commit: string } }> }>
    }
    expect(index.plugins[0]?.title.zh).toBe('GlassesPaw Connector')
    expect(index.plugins[0]?.versions[0]?.source.commit).toBe(commit)
  })

  it('builds the public Verdaccio tarball URL and exposes its publish command', () => {
    expect(publicTarballUrl({ name: '@glassespaw/dsh-connector', tarball: 'glassespaw-dsh-connector-0.1.0.tgz' }))
      .toBe('https://registry.xspace.fund/@glassespaw/dsh-connector/-/glassespaw-dsh-connector-0.1.0.tgz')
    expect(readRecord('package.json').scripts).toMatchObject({ 'release:verdaccio': 'tsx scripts/publish-verdaccio.ts' })
  })

  it('documents custom registry installation with the current version', () => {
    const version = readRecord('package.json').version
    for (const path of ['README.md', 'README.zh.md']) {
      const content = readFileSync(path, 'utf8')
      expect(content).toContain(`https://registry.xspace.fund/@glassespaw/dsh-connector/-/dsh-connector-${String(version)}.tgz`)
      expect(content).toContain('registry=https://registry.xspace.fund/')
    }
  })

  it('ships the formal Chinese name and selects the Chinese detail document', () => {
    expect(readRecord('locale/zh.json').meta).toMatchObject({ title: '养眼仪', detail: 'README.zh.md' })
    expect(readFileSync('README.zh.md', 'utf8')).toMatch(/^# 养眼仪\n/u)
    expect(readRecord('package.json').files).toEqual(expect.arrayContaining(['README.md', 'README.zh.md']))
  })

  it('omits every explicitly revoked release from the index', () => {
    const root = mkdtempSync(join(tmpdir(), 'glassespaw-revoke-test-'))
    onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
    const { dir, commit } = releaseFixture(root)
    expect(() => generateMarket(dir, artifact(root, commit, ['0.1.0']), join(root, 'docs'))).toThrow(/no publishable release tags/)
  })

  it('rejects a runtime other than the pinned dev version before installation', () => {
    const root = mkdtempSync(join(tmpdir(), 'glassespaw-version-test-'))
    onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
    const { commit } = releaseFixture(root)
    expect(() => verifyRelease(process.cwd(), artifact(root, commit), '0.4.0-rc.1'))
      .toThrow('release verification expects pinned dev runtime 0.3.0-rc.5, received 0.4.0-rc.1')
  })
})
