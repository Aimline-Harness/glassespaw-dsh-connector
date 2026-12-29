/** GlassesPaw Client: contributes its independent credential card to the main-account settings page. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-connector-account/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import { GlassesPawCredential } from './GlassesPawCredential.tsx'
import { en, zh, ja, es, fr, de, ru, pt, type GlassesPawLocaleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** GlassesPaw credential card copy. */
    glassesPaw: GlassesPawLocaleKey
  }
  interface SlotMap {
    /** Independent connector credential cards below the main-account profile. */
    'settings.main-account.credentials': { kind: 'list'; scope: 'root'; owner: {} }
  }
}

/** Services required by the browser credential card. */
export const inject = ['slots', 'locale']

/** Register the credential card for as long as its slot and account Factory exist. */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register('glassesPaw', { en, zh, ja, es, fr, de, ru, pt }), 'glasses-paw: dictionaries')
  ctx.slots.inject('settings.main-account.credentials', () => ctx.slots.register({
    name: 'settings.main-account.credentials', id: 'glasses-paw', locale: 'glassesPaw',
  }, GlassesPawCredential))
}
