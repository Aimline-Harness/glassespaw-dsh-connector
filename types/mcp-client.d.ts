import type { Context } from '@deepseek-ai/cordis'

export interface StreamableHttpConfig {
  transport: 'streamable-http'
  serverName: string
  url: string
  headers: Record<string, string>
  oauth?: {
    credentialKey: string
    optional?: boolean
  }
  reconnect: { enabled: boolean }
}

export function Config(value: unknown): StreamableHttpConfig

export interface McpOAuthAttemptView {
  phase: string
  authorizationUrl?: string
}

export class McpOAuthAuthorization {
  constructor(ctx: Context, options: StreamableHttpConfig & { oauth: NonNullable<StreamableHttpConfig['oauth']> }, changed: () => void)
  start(): Promise<void>
  current(): McpOAuthAttemptView | undefined
  dispose(): Promise<{ closeConfirmed: boolean }>
}
