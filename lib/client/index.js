import { GlassesPawCredential } from "./GlassesPawCredential.js";
import { en, zh, ja, es, fr, de, ru, pt } from "./locales.js";
/** Services required by the browser credential card. */
export const inject = ['slots', 'locale'];
/** Register the credential card for as long as its slot and account Factory exist. */
export function apply(ctx) {
    ctx.effect(() => ctx.locale.register('glassesPaw', { en, zh, ja, es, fr, de, ru, pt }), 'glasses-paw: dictionaries');
    ctx.slots.inject('settings.main-account.credentials', () => ctx.slots.register({
        name: 'settings.main-account.credentials', id: 'glasses-paw', locale: 'glassesPaw',
    }, GlassesPawCredential));
}
//# sourceMappingURL=index.js.map