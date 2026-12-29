/** Credential identity and the shared account section on the main-account settings page. */
import type { ReactNode } from 'react'
import type { PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-connector-account/client'
import css from './GlassesPawCredential.module.css'

/** Show only the safe credential key; the shared Factory owns status and operations. */
export function GlassesPawCredential(
  props: PropsRuntime<'settings.main-account.credentials'> & PropsLocale<'glassesPaw'> & PropsRenderFactories,
): ReactNode {
  const { t } = props
  return (
    <section className={css.credential} aria-label={t('title')}>
      <div className={css.heading}>
        <h3 className={css.title}>{t('title')}</h3>
        <code className={css.key}>{t('credentialKey')}</code>
      </div>
      {props.renderFactorySlot('connector.account', { account: 'mcp:glasses-paw', presentation: 'section' })}
    </section>
  )
}
