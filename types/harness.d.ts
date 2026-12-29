import type {} from '@deepseek-ai/dsh-mcp-client'

declare module '@deepseek-ai/dsh-mcp-client' {
  interface McpOAuthConfig {
    /** Optional OAuth is present in the pinned Harness source and required by this plugin. */
    optional: boolean
    /** Fixed callback path is present in the pinned Harness source. */
    callbackPath?: string
  }
}

declare module '@deepseek-ai/dsh-mcp-manager' {
  interface McpManagedServerEntry {
    /** Protocol negotiation is present in the pinned Harness source. */
    protocolMode?: 'auto' | 'legacy'
  }
}
