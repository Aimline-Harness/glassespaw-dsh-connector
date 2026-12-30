# 养眼仪

[English](README.md)

`@glassespaw/dsh-connector` 把 Harness 对话连接到养眼仪托管 MCP 服务。商品查询无需登录；账号、订单、收益、任务、子账号和挖矿工具需要独立 OAuth 授权。

## 安装

启用**自定义插件索引**，打开**插件 → 发现**，添加：

```text
https://aimline-harness.github.io/glassespaw-dsh-connector/index.json
```

从索引安装**养眼仪**。如需直接安装经过检查的提交，在**插件 → 添加插件**中使用：

```text
git+https://github.com/Aimline-Harness/glassespaw-dsh-connector.git#<commit>
```

### 通过自定义 npm registry 安装

公开包可以直接在**插件 → 添加插件**的自定义地址中输入 tarball 地址，无需配置全局 registry：

```text
https://registry.xspace.fund/@glassespaw/dsh-connector/-/dsh-connector-0.1.1.tgz
```

如果希望按包名安装和检查更新，在当前 Harness profile 的 `.npmrc` 中添加：

```ini
registry=https://registry.xspace.fund/
```

然后安装 `@glassespaw/dsh-connector@0.1.1`。该配置只影响当前 profile；直接 tarball 安装不需要这项配置。

`package.json` 的 `engines.dsh` 是从 `dev` 分发的 Harness 构建在安装时的兼容性约定。

## 使用

没有 OAuth grant 时，连接器只发布 `_meta.securitySchemes` 明确包含 `noauth` 的工具。有效 grant 发布完整授权工具集。access token 过期时，连接器使用 grant 中的 refresh token 按 MCP OAuth 流程刷新并保存新的令牌和过期时间。无法刷新或授权被删除时恢复匿名工具，并保留重新授权原因。

插件页和**设置 → 主账号**显示同一个 `mcp:glasses-paw` 状态。**删除凭据**只删除本机 `mcp-client/glasses-paw` grant，不撤销服务端授权，也不影响主账号和其他 Connector。

MCP 请求和工具参数发送到 `https://appapi3.xspace.fund`。公共商品请求不需要账号数据，账号请求携带当前 OAuth access token。grant 保存在 `$DSH_HOME/.credentials.yaml`，直到删除或替换。

### 配置

| 字段 | 默认值 | 含义 |
| --- | --- | --- |
| `url` | `https://appapi3.xspace.fund/mcp` | Streamable HTTP MCP 端点 |
| `protocolMode` | `legacy` | 普通 initialize；`auto` 启用现代协商 |
| `toolLoading` | `on-demand` | Agent 按需加载当前工具；`eager` 直接发布当前代际 |

固定 OAuth scope：

```text
earnings:read tasks:read mining:read orders:read subaccounts:read
```

新增 scope 需要发布插件并重新授权。普通业务工具和算法可以直接由 MCP 服务端迭代，无需修改插件。

## 开发

安装 `.nvmrc` 指定的 Node，然后运行：

```sh
pnpm install
pnpm run harness:prepare
pnpm run build
pnpm run test
```

插件仓库拥有自己的完整构建和测试命令，不运行 Harness 仓库的构建、lint、快照语料或发布检查。

`harness:prepare` 读取 `harness.json`，在忽略的 `.harness/` 中创建固定提交 checkout，安装依赖，校验 Node 版本范围，并生成 `tsconfig.harness.json`。Vitest 通过该文件把 Harness import 解析到固定源码。TypeScript 使用已发布的 DSH 开发依赖进行检查，其版本应与 `runtimeVersion` 保持一致。不要把 Vitest 映射改成开发者本机 checkout 的绝对路径。

### 构建产物

- `tsc` 在 `lib/` 生成 ESM Host 入口和类型声明。
- `tsdown` 生成 `lib/client.js` 及源码映射。
- Client 产物通过 `window.__ModuleLoader__.load()` 注册 `@glassespaw/dsh-connector`，并携带编译后的 CSS 元信息。
- `scripts/verify-artifacts.ts` 导入 Host、执行 Client factory 注册并检查样式元信息。
- `tsdown.config.ts` 从固定 Harness 的 `dsh-client-web` 源码读取平台 external 清单，不维护第二份模块列表。

当前 Client 使用单个 bundle，没有动态分包或图片资源。引入任一能力时，需要同时增加产物验证和发布文件检查。

### Harness 源码与发布版本

`harness.json` 记录三个相关值：

- `repository`：可公开读取的 Harness 源码仓库。
- `commit`：真实安装验收使用的精确源码提交。
- `runtimeVersion`：该提交根 `package.json` 的版本。

插件需要更新的 Harness 行为时，应明确更新提交。`harness:prepare` 会拒绝与 checkout 不符的运行时版本，以及与 Harness 不一致的 Node 范围。需要真实 CLI 时运行 `pnpm run harness:prepare --build`；该命令使用 Harness 的 `host-libraries` 入口，编译安装验收所需的 Host 包和 CLI。

`engines.dsh` 描述从 `dev` 分发的 Harness 兼容版本，并且必须接受 `harness.json` 记录的 `runtimeVersion`。准备和安装验收会拒绝版本不匹配。

### 会话记录证据

`snapshots/glasses-paw-plugin/` 保存公共工具调用流程、系统提示和工具 Schema 证据。`tests/snapshot.spec.ts` 检查匿名加载约定、记录的调用、结果和完成状态。模型可见行为变化时，同步更新 fixture 与断言。

## 发布

仓库使用一个源码分支和一个可安装产物分支：

- `main` 保存源码、测试、文档和 `docs/` 插件索引。
- `release` 只保存解包后的最终 npm 包。
- `vX.Y.Z` 标签指向 `release` 上不可变的提交。
- GitHub Release 记录源码提交和 CI 运行。
- GitHub Pages 发布 `main/docs`。

发布前在源码改动中更新 `package.json.version` 并通过测试。然后运行 **GlassesPaw Connector → Publish the release or index**，选择 `release`，输入相同版本。`glassespaw-release` Environment 负责发布审批。

工作流先使用固定 Harness CLI 验收最终 tarball，再把解包后的包提交到 `release`，安装固定 Git 提交，创建标签和 Release，最后生成并发布索引。中断后重复运行会复用匹配的发布提交，不重写已有标签。

### 撤销版本

在 `release.json` 的 `revokedVersions` 中加入精确版本，合并后使用同一工作流的 `index` 操作。生成器读取不可变发布标签，只删除指定版本，校验结果并提交 `docs/`。

删除全部版本会直接失败。需要替代问题版本时，以更高的新版本号发布经过检查的内容，不修改历史。已经运行撤销版本的用户会保留本地安装，直到显式安装其他版本。

## 自建 Verdaccio 发布

首次配置时，在项目根目录创建 `.verdaccio/`，然后注册账号。该目录已被 `.gitignore` 排除，账号密码和 token 只保存在这个目录中：

```sh
mkdir -p .verdaccio
chmod 700 .verdaccio
NPM_CONFIG_USERCONFIG="$PWD/.verdaccio/npmrc" npm adduser --registry="https://registry.xspace.fund/"
```

之后每次发布运行：

```sh
pnpm run release:verdaccio
```

该命令依次执行完整构建和测试、生成最终 tarball，并使用 `.verdaccio/npmrc` 中的凭据发布公开包。命令输出直接安装地址。需要指定版本或输出目录时，可运行 `pnpm run release:verdaccio --version <精确版本> --out <产物目录>`。

在本体的“添加自定义地址插件”中，应使用输出中的 tarball 地址，而不是 registry 根地址或插件索引地址。当前版本的直接安装地址为：

```text
https://registry.xspace.fund/@glassespaw/dsh-connector/-/dsh-connector-0.1.1.tgz
```

## 仓库设置

- 启用 GitHub Pages，来源选择 **GitHub Actions**。
- 允许发布工作流向 `main` 追加 `docs/` 更新，并向 `release` 追加包提交。
- 禁止对 `main` 和 `release` 强制推送或删除。
- 禁止更新或删除 `v*` 标签。
- 通过 `glassespaw-release` Environment 要求发布审批。

## 已知限制

- 主账号设置页只是凭据展示位置，单点登录和账号绑定属于独立功能。
- 对话结果使用通用工具卡片。
- 一份 Host 级 grant 服务该 Host 的所有对话。
- 完成 OAuth 的浏览器必须能够直接访问 Host 回调地址，回调路径为 `/callback`。
