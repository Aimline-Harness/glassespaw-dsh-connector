/** GlassesPaw Client: contributes its independent credential card to the main-account settings page. */
import type { Context } from '@deepseek-ai/cordis';
import { type GlassesPawLocaleKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        /** GlassesPaw credential card copy. */
        glassesPaw: GlassesPawLocaleKey;
    }
    interface SlotMap {
        /** Independent connector credential cards below the main-account profile. */
        'settings.main-account.credentials': {
            kind: 'list';
            scope: 'root';
            owner: {};
        };
    }
}
/** Services required by the browser credential card. */
export declare const inject: string[];
/** Register the credential card for as long as its slot and account Factory exist. */
export declare function apply(ctx: Context): void;
//# sourceMappingURL=index.d.ts.map