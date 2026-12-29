import semver from 'semver'
import { describe, expect, it } from 'vitest'
import { isRecord, readRecord, requiredString } from '../scripts/config.ts'

function publishedRange(): string {
  const manifest = readRecord('package.json')
  if (!isRecord(manifest.engines)) throw new Error('package.json: engines must be an object')
  return requiredString(manifest.engines, 'dsh', 'package.json engines')
}

describe('dev distribution compatibility', () => {
  it('accepts the pinned dev runtime through the published package requirement', () => {
    const runtime = requiredString(readRecord('harness.json'), 'runtimeVersion', 'harness.json')
    expect(semver.satisfies(runtime, publishedRange(), { includePrerelease: true })).toBe(true)
  })

  it('accepts later 0.3 releases and rejects the next minor line', () => {
    const range = publishedRange()
    expect(semver.satisfies('0.3.0', range, { includePrerelease: true })).toBe(true)
    expect(semver.satisfies('0.3.1', range, { includePrerelease: true })).toBe(true)
    expect(semver.satisfies('0.4.0-rc.1', range, { includePrerelease: true })).toBe(false)
  })
})
