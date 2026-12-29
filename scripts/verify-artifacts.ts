import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'

interface ClientRegistration {
  readonly id: string
  readonly factory: (require: NodeJS.Require) => Record<string, unknown>
  readonly meta?: () => { stylesheets?: Record<string, { text: () => string }> }
}

const host = await import(pathToFileURL(resolve('lib/index.js')).href) as Record<string, unknown>
assert.equal(host.name, 'glasses-paw')
assert.equal(typeof host.apply, 'function')
assert.equal(typeof host.Config, 'function')
assert.deepEqual(host.inject, ['mcpManager', 'systemPrompt'])
assert.equal('default' in host, false)

let registration: ClientRegistration | undefined
runInNewContext(readFileSync('lib/client.js', 'utf8'), {
  window: { __ModuleLoader__: { load: (value: ClientRegistration) => { registration = value } } },
})
assert.ok(registration)
assert.equal(registration.id, '@glassespaw/dsh-connector')
const client = registration.factory(createRequire(import.meta.url))
assert.ok(Array.isArray(client.inject))
assert.deepEqual(Array.from(client.inject), ['slots', 'locale'])
assert.equal(typeof client.apply, 'function')
const styles = registration.meta?.().stylesheets ?? {}
const style = styles['src/client/GlassesPawCredential.module.css']
assert.ok(style)
assert.match(style.text(), /--dsw-alias-settings-card-fill/u)
console.log('Verified Host exports, Client factory registration, and stylesheet metadata.')
