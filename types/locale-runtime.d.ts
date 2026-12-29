import type { Context } from '@deepseek-ai/cordis'

export class LocaleRuntime {
  constructor(ctx: Context)
  setLocale(locale: string): void
  bind(namespace: string): (key: string, params?: Record<string, unknown>) => string
  getSnapshot(): { revision: number }
  subscribe(listener: () => void): () => void
}
