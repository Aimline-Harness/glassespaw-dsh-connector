// @vitest-environment jsdom
/** GlassesPaw credential card registration, safe identity, Factory input, and teardown. */
import type { ReactNode } from 'react'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/src/client/index.ts'
import { en as connectorAccountEn, zh as connectorAccountZh } from '@deepseek-ai/dsh-client-ui-connector-account/src/client/locales.ts'
import { SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime'
import type { FactoryComponentPropsOf } from '@deepseek-ai/dsh-client-ui-slots/client'
import { expect, it, onTestFinished } from 'vitest'
import { apply, inject } from '../src/client/index.ts'

function AccountFactory(props: FactoryComponentPropsOf<'connector.account'>): ReactNode {
  return <div data-testid="connector-account">{props.account}</div>
}

it('registers the safe credential card in the main-account slot and removes it on disposal', async () => {
  const runtime = await SlotTestRuntime.create()
  onTestFinished(() => runtime.dispose())
  const locale = new LocaleRuntime(runtime.ctx)
  locale.setLocale('zh')
  runtime.ctx.provide('locale', locale)
  runtime.slots.installLocale(locale)
  await runtime.declare({ 'settings.main-account.credentials': { kind: 'list', scope: 'root' } })
  onTestFinished(runtime.ctx.locale.register('connectorAccount', { en: connectorAccountEn, zh: connectorAccountZh }))
  onTestFinished(runtime.ctx.slots.registerFactory({ name: 'connector.account', scope: 'root', locale: 'connectorAccount', inject: () => ({}) as never }, AccountFactory))

  const feature = await runtime.mount({ inject: [...inject], apply })
  expect(runtime.ctx.slots.entries('settings.main-account.credentials').map(entry => entry.options.id)).toEqual(['glasses-paw'])
  const page = runtime.renderSlot('settings.main-account.credentials', {})
  await page.view.findByRole('heading', { name: '养眼仪凭据' })
  expect(page.view.getByText('mcp-client/glasses-paw')).toBeDefined()
  expect(page.view.getByTestId('connector-account').textContent).toBe('mcp:glasses-paw')

  await feature.fiber.dispose()
  expect(runtime.ctx.slots.entries('settings.main-account.credentials')).toEqual([])
})
