import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

interface Workflow {
  readonly permissions?: Record<string, string>
  readonly env?: Record<string, string>
  readonly jobs: Record<string, {
    permissions?: Record<string, string>
    environment?: string
    concurrency?: { cancelInProgress?: boolean }
    steps?: Array<Record<string, unknown>>
  }>
}

function workflow(path: string): Workflow {
  return parse(readFileSync(path, 'utf8')) as Workflow
}

describe('publication workflows', () => {
  it('keeps verification read-only and serializes approved same-repository publication', () => {
    const definition = workflow('.github/workflows/connector.yml')
    expect(definition.jobs.verify?.permissions).toBeUndefined()
    expect(definition.env?.GIT_CONFIG_VALUE_0).toBeUndefined()
    const allSteps = Object.values(definition.jobs).flatMap(job => job.steps ?? [])
    const prepare = allSteps.filter(step => typeof step.run === 'string' && step.run.includes('harness:prepare'))
    expect(prepare).toHaveLength(3)
    for (const step of prepare) expect(step.env).toMatchObject({
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
      GIT_CONFIG_VALUE_0: 'AUTHORIZATION: bearer ${{ github.token }}',
    })
    expect(definition.jobs.publish).toMatchObject({
      environment: 'glassespaw-release',
      permissions: { contents: 'write' },
    })
    const steps = definition.jobs.publish?.steps ?? []
    const sync = steps.findIndex(step => step.name === 'Stage the verified package')
    const fixed = steps.findIndex(step => step.name === 'Commit and verify the fixed package revision')
    const tag = steps.findIndex(step => step.name === 'Create the immutable tag and GitHub Release')
    const market = steps.findIndex(step => step.name === 'Generate and publish the plugin index')
    expect(sync).toBeGreaterThanOrEqual(0)
    expect(fixed).toBeGreaterThan(sync)
    expect(tag).toBeGreaterThan(fixed)
    expect(market).toBeGreaterThan(tag)
  })

  it('publishes only main/docs through Pages and verifies the public index', () => {
    const definition = workflow('.github/workflows/pages.yml')
    const deploy = definition.jobs.deploy
    expect(definition.permissions).toMatchObject({ pages: 'write', 'id-token': 'write' })
    const upload = deploy?.steps?.find(step => step.uses === 'actions/upload-pages-artifact@v5')
    expect(upload).toMatchObject({ with: { path: 'docs' } })
    expect(JSON.stringify(deploy?.steps)).toContain('INDEX_URL')
  })

  it('verifies only the pinned dev runtime', () => {
    const definition = workflow('.github/workflows/connector.yml')
    expect(definition.jobs.compatibility).toBeUndefined()
    expect(JSON.stringify(definition.jobs.verify?.steps)).not.toContain('compat:matrix')
  })
})
