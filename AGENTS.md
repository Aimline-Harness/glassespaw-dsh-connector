# AGENTS.md

## 开发边界

- 本仓库独立拥有 GlassesPaw Connector 的 Host、Client、测试、文档和发布工程。
- 不引用其他 checkout 的相对路径或绝对路径。Harness 源码解析只能使用 `harness.json` 和生成的 `tsconfig.harness.json`。
- 日常验证使用 `pnpm run build` 和 `pnpm run test`，不运行 Harness 仓库的全量检查。
- 所有 Cordis 注册必须随插件 effect 清理。保留 `glasses-paw`、`mcp-client/glasses-paw` 和 `mcp:glasses-paw`，除非单独设计标识变更。
- 业务工具、算法和错误优先由 MCP 服务端迭代。只有固定 scope、模型指导、UI 或 Host 集成变化才需要插件发布。
- 公开仓库不得写入真实 token、grant、用户数据或内部凭据。测试使用 loopback fixture 和合成数据。

## Harness 同步

1. 在 `harness.json` 中更新公开仓库的完整 `commit`，并把 `runtimeVersion` 改为该提交根 manifest 的版本。
2. 运行 `pnpm run harness:prepare --build`。准备脚本会校验提交、运行时版本和 Node `engines` 一致性。
3. 检查 `engines.dsh`，确保它接受 `runtimeVersion`。插件只适配 `dev` 分发本体；版本不匹配时准备和安装验收必须失败，不使用版本豁免或 npm 上游兼容矩阵。
4. 更新受影响的测试、快照和 README。Client 平台 external 清单直接从固定 Harness 源码读取，不手工复制。
5. 运行 `pnpm run build` 和 `pnpm run test`，再使用固定 `dev` CLI 验收最终 tarball。

## 发布

- 后续默认仅通过自建 Verdaccio 发布，不主动创建 GitHub Release、版本标签或更新 GitHub 插件索引；只有用户明确要求 GitHub 发布时才执行。
- 源码进入 `main`，预构建包进入 `release`，版本标签使用 `vX.Y.Z`。
- `package.json.version`、工作流输入、标签和索引版本必须一致。
- 发布只能使用通过验收的最终 tarball。不得从源码分支直接安装需要构建的版本。
- 发布提交和标签采用追加历史，禁止强制推送、删除或覆盖。
- 撤版只修改 `release.json` 的 `revokedVersions`，然后运行工作流的 `index` 操作。
- 自建 Verdaccio 发布使用 `pnpm run release:verdaccio`。账号密码和 token 只保存在被 Git 忽略的 `.verdaccio/`，公开包可通过输出的 tarball 地址直接安装。
- 模型指导或工具可见性变化必须同步更新 `snapshots/glasses-paw-plugin/` 和对应测试。
