/**
 * GlassesPaw Connector: registers the hosted MCP server with optional OAuth,
 * its model guidance, and its independent account on the Plugins page.
 * @module @glassespaw/dsh-connector
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
export declare const name = "glasses-paw";
export declare const inject: string[];
/** GlassesPaw MCP endpoint and tool loading for the managed server entry. */
export interface Config {
    /** Streamable HTTP MCP endpoint; defaults to the hosted GlassesPaw server. */
    url: string;
    /** Protocol negotiation mode; `legacy` avoids modern subscription listeners, `auto` enables modern negotiation (default `legacy`). */
    protocolMode: 'auto' | 'legacy';
    /** `on-demand` (default) keeps tools hidden from each agent until loaded; `eager` publishes the current generation. */
    toolLoading: 'eager' | 'on-demand';
}
/** Runtime configuration schema for GlassesPaw Connector. */
export declare const Config: z<Partial<Config>, Config>;
/**
 * Register GlassesPaw for this plugin's lifetime with independent optional OAuth.
 * @param ctx - Context carrying the MCP manager and system prompt.
 * @param config - GlassesPaw endpoint and tool loading.
 * @returns startup readiness after the initial anonymous or authorized tool generation is available.
 * @throws when another server already uses the `glasses-paw` name or credential key.
 */
export declare function apply(ctx: Context, config: Config): Promise<void>;
//# sourceMappingURL=index.d.ts.map