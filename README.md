# GlassesPaw Connector

[中文](README.zh.md)

`@glassespaw/dsh-connector` connects Harness conversations to the hosted GlassesPaw MCP service. Product queries work without signing in. Account, order, earnings, task, sub-account, and mining tools require independent OAuth authorization.

## Install

Enable **Custom plugin index**, open **Plugins → Discover**, and add:

```text
https://aimline-harness.github.io/glassespaw-dsh-connector/index.json
```

Install **GlassesPaw Connector** from the index. To install a reviewed revision directly, use **Plugins → Add plugin** with:

```text
git+https://github.com/Aimline-Harness/glassespaw-dsh-connector.git#<commit>
```

### Install from a custom npm registry

The public package can be installed directly from its tarball URL under **Plugins → Add plugin**, without configuring a global registry:

```text
https://registry.xspace.fund/@glassespaw/dsh-connector/-/dsh-connector-0.1.1.tgz
```

To install by package name and discover updates, add this to the current Harness profile's `.npmrc`:

```ini
registry=https://registry.xspace.fund/
```

Then install `@glassespaw/dsh-connector@0.1.1`. This setting applies only to that profile and is unnecessary for direct tarball installation.

The `engines.dsh` range in `package.json` is the install-time compatibility contract for Harness builds distributed from `dev`.

## Use

Without an OAuth grant, the connector publishes only tools whose `_meta.securitySchemes` explicitly includes `noauth`. A valid grant publishes the complete authorized tool set. When the access token expires, the connector uses the grant's refresh token through the MCP OAuth flow and persists the new tokens and expiration. Anonymous tools return with a reauthorization reason when refresh fails or the grant is deleted.

The plugin page and **Settings → Main account** show the same `mcp:glasses-paw` account state. **Delete credential** removes only the local `mcp-client/glasses-paw` grant; it does not revoke server-side authorization or affect the main account and other connectors.

MCP requests and tool arguments go to `https://appapi3.xspace.fund`. Public product requests need no account data. Account requests carry the current OAuth access token. The grant remains in `$DSH_HOME/.credentials.yaml` until deletion or replacement.

### Configuration

| Field | Default | Meaning |
| --- | --- | --- |
| `url` | `https://appapi3.xspace.fund/mcp` | Streamable HTTP MCP endpoint |
| `protocolMode` | `legacy` | Plain initialize; `auto` enables modern negotiation |
| `toolLoading` | `on-demand` | Agents load current tools on demand; `eager` publishes the current generation directly |

The fixed OAuth scope is:

```text
earnings:read tasks:read mining:read orders:read subaccounts:read
```

A new scope requires a plugin release and reauthorization. Ordinary business tools and algorithms can evolve on the MCP server without changing the plugin.

## Develop

Install Node from `.nvmrc`, then run:

```sh
pnpm install
pnpm run harness:prepare
pnpm run build
pnpm run test
```

The plugin repository owns its complete build and test commands. It does not run the Harness repository's build, lint, snapshot corpus, or release gates.

`harness:prepare` reads `harness.json`, creates the ignored `.harness/` checkout at the fixed commit, installs its dependencies, verifies the Node engine range, and generates `tsconfig.harness.json`. Vitest resolves Harness imports into that source checkout. TypeScript checks against the published DSH development dependencies; keep their versions aligned with `runtimeVersion`. Do not replace the Vitest mappings with absolute paths to a developer's checkout.

### Build artifacts

- `tsc` emits the ESM Host entry and declarations under `lib/`.
- `tsdown` emits `lib/client.js` and its source map.
- The Client artifact registers `@glassespaw/dsh-connector` through `window.__ModuleLoader__.load()` and carries its compiled CSS metadata.
- `scripts/verify-artifacts.ts` imports the Host, executes the Client factory registration, and checks the stylesheet metadata.
- `tsdown.config.ts` reads platform externals from the pinned Harness `dsh-client-web` source instead of maintaining a second module list.

The current Client entry uses one bundle without dynamic chunks or image assets. Add output validation and publication entries together if either is introduced.

### Harness source and release versions

`harness.json` records three related values:

- `repository`: the publicly readable Harness source repository.
- `commit`: the exact source revision used by real installation verification.
- `runtimeVersion`: the root `package.json` version at that revision.

Update the commit deliberately when the plugin needs newer Harness behavior. `harness:prepare` rejects a runtime version that differs from the checkout and a Node range that differs from Harness. Run `pnpm run harness:prepare --build` when the real CLI is needed; it uses Harness's `host-libraries` entry to compile the Host packages and CLI required for installation verification.

The `engines.dsh` range covers the Harness versions distributed from `dev` and must accept the `runtimeVersion` recorded in `harness.json`. Preparation and installation verification reject a version mismatch.

### Recorded Session evidence

`snapshots/glasses-paw-plugin/` retains the recorded public-tool flow, system prompt, and tool-schema evidence. `tests/snapshot.spec.ts` checks the anonymous loading contract, recorded calls, results, and completed turn. Update the fixture and its assertions together when model-visible behavior changes.

## Release

The repository uses one branch for source and one for installable artifacts:

- `main` owns source, tests, documentation, and `docs/` plugin indexes.
- `release` owns only the unpacked final npm package.
- `vX.Y.Z` tags point to immutable commits on `release`.
- GitHub Releases record the source commit and CI run.
- GitHub Pages publishes `main/docs`.

Prepare a release by changing `package.json.version` in the source change and passing the required tests. Then run **GlassesPaw Connector → Publish the release or index**, select `release`, and enter the same version. The `glassespaw-release` Environment owns publication approval.

The workflow verifies the final tarball with the pinned Harness CLI, commits the unpacked package to `release`, installs the fixed Git commit, creates the tag and Release, then generates and publishes the index. Repeating an interrupted run reuses the matching release commit and never rewrites an existing tag.

### Withdraw a version

Add the exact version to `revokedVersions` in `release.json`, merge that change, and run the same workflow with the `index` operation. The generator reads immutable release tags, removes exactly those versions, validates the result, and commits `docs/`.

Removing every version is an error. To replace a broken release without changing history, publish the reviewed content under a new higher version. Users already running a withdrawn version keep their local installation until they explicitly install another version.

## Publish to Verdaccio

For the initial setup, create `.verdaccio/` in the project root and register an account. The directory is ignored by Git and holds the account credentials and token locally:

```sh
mkdir -p .verdaccio
chmod 700 .verdaccio
NPM_CONFIG_USERCONFIG="$PWD/.verdaccio/npmrc" npm adduser --registry="https://registry.xspace.fund/"
```

For subsequent releases, run:

```sh
pnpm run release:verdaccio
```

This runs the complete build and tests, packs the final tarball, and publishes it as a public package with the credentials in `.verdaccio/npmrc`. The command prints the direct installation URL. Use `--version <exact-version>` or `--out <artifact-directory>` to override the version check or output directory.

When adding a plugin by custom address in Harness, use the printed tarball URL rather than the registry root or plugin index URL. The current version is available at:

```text
https://registry.xspace.fund/@glassespaw/dsh-connector/-/dsh-connector-0.1.1.tgz
```

## Repository settings

- Enable GitHub Pages with **GitHub Actions** as its source.
- Let the release workflow append to `main` for `docs/` updates and append to `release` for package commits.
- Prevent force pushes and deletion on `main` and `release`.
- Prevent updates and deletion for `v*` tags.
- Require approval through the `glassespaw-release` Environment for publication.

## Known limitations

- Main-account settings are a credential display location; single sign-on and account binding are separate features.
- Conversation results use generic tool cards.
- One Host-wide grant serves every conversation on that Host.
- The browser completing OAuth must reach the Host callback directly at the `/callback` path.
