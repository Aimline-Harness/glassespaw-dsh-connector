import { readFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { PLATFORM_MODULES } from './.harness/packages/client/web/src/platform.ts'
import { transform } from 'lightningcss'
import { defineConfig, type TsdownPlugin } from 'tsdown'

const PACKAGE_ID = '@glassespaw/dsh-connector'
const CSS_PREFIX = '\0glassespaw-css:'
const CSS_SUFFIX = '.mjs'
const externals = new Set<string>(PLATFORM_MODULES)
const styles = new Map<string, string>()

const cssModules: TsdownPlugin = {
  name: 'glassespaw-css-modules',
  buildStart() { styles.clear() },
  resolveId(source, importer) {
    if (!source.endsWith('.module.css')) return null
    if (importer === undefined) throw new Error(`CSS module ${source} has no importer`)
    return CSS_PREFIX + resolve(dirname(importer), source) + CSS_SUFFIX
  },
  async load(id) {
    if (!id.startsWith(CSS_PREFIX)) return null
    const path = id.slice(CSS_PREFIX.length, -CSS_SUFFIX.length)
    this.addWatchFile(path)
    const { code, exports } = transform({
      filename: path,
      code: await readFile(path),
      cssModules: { pattern: '[hash]_[local]' },
      minify: true,
    })
    const classes = Object.fromEntries(Object.entries(exports ?? {}).map(([name, value]) => [name, value.name]))
    styles.set(relative(process.cwd(), path).split('\\').join('/'), code.toString())
    return { code: `export default ${JSON.stringify(classes)}`, moduleSideEffects: 'no-treeshake' }
  },
}

export default defineConfig({
  name: `${PACKAGE_ID}/client`,
  entry: ['src/client/index.ts'],
  outDir: 'lib',
  format: 'cjs',
  platform: 'neutral',
  target: 'es2024',
  dts: false,
  sourcemap: true,
  minify: { compress: false, mangle: false },
  clean: false,
  deps: {
    neverBundle: [...externals],
    alwaysBundle: specifier => !externals.has(specifier),
  },
  inputOptions: {
    platform: 'browser',
    resolve: { conditionNames: ['production', 'browser', 'import', 'module', 'default'] },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  plugins: [cssModules],
  outputOptions: {
    entryFileNames: 'client.js',
    codeSplitting: false,
    sourcemapExcludeSources: false,
    banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(PACKAGE_ID)}, factory: (require) => {`,
    intro: 'var module = { exports: {} }; var exports = module.exports;',
    footer: () => {
      const stylesheets = [...styles].map(([path, text]) =>
        `${JSON.stringify(path)}: { text: () => ${JSON.stringify(text)} }`).join(',')
      return `return module.exports; }, meta: () => ({ stylesheets: {${stylesheets}} }) });`
    },
  },
})
