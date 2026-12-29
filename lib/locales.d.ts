/** GlassesPaw Connector account text in every shipped language. */
import type { McpAccountCopy } from '@deepseek-ai/dsh-mcp-account';
type ShippedText = Readonly<Record<'zh' | 'en' | 'ja' | 'es' | 'fr' | 'de' | 'ru' | 'pt', string>>;
type ConnectorCopy = McpAccountCopy<ShippedText> & {
    signOut: {
        label: ShippedText;
    };
};
/** Localized account operations and status text for GlassesPaw Connector. */
export declare const COPY: ConnectorCopy;
export {};
//# sourceMappingURL=locales.d.ts.map