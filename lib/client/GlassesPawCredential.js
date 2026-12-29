import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import css from './GlassesPawCredential.module.css';
/** Show only the safe credential key; the shared Factory owns status and operations. */
export function GlassesPawCredential(props) {
    const { t } = props;
    return (_jsxs("section", { className: css.credential, "aria-label": t('title'), children: [_jsxs("div", { className: css.heading, children: [_jsx("h3", { className: css.title, children: t('title') }), _jsx("code", { className: css.key, children: t('credentialKey') })] }), props.renderFactorySlot('connector.account', { account: 'mcp:glasses-paw', presentation: 'section' })] }));
}
//# sourceMappingURL=GlassesPawCredential.js.map