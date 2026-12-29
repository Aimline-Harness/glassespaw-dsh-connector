import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

interface HarnessPaths {
  readonly compilerOptions: {
    readonly paths: Record<string, readonly string[]>
  }
}

const harness = JSON.parse(readFileSync('tsconfig.harness.json', 'utf8')) as HarnessPaths
const aliases = Object.entries(harness.compilerOptions.paths).map(([name, targets]) => {
  const target = targets[0]
  if (target === undefined) throw new Error(`Harness alias ${name} has no target`)
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return name.includes('*')
    ? { find: new RegExp(`^${escaped.replace('\\*', '(.*)')}$`), replacement: resolve(target).replace('*', '$1') }
    : { find: new RegExp(`^${escaped}$`), replacement: resolve(target) }
})

export default defineConfig({
  resolve: { alias: aliases },
  test: {
    include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
    environment: 'node',
    restoreMocks: true,
  },
})
