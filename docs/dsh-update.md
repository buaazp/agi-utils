# `dsh-update` 使用手册

`dsh-update` 是面向 **DeepSeek Harness (DSH)** 的 macOS 一站式更新脚本，单次执行即可完成 **DSH Desktop**、`dsh` CLI 与全部已安装插件的检查、升级、校验与重启。

---

## 解决的问题

1. **`minimumReleaseAge` 阻断新包**：`pnpm` 默认拒绝安装发布不足 24 小时的最新构建；脚本会在升级时临时放行，随后自动同步 `pnpm-workspace.yaml` 中的 `minimumReleaseAgeExclude` 策略。
2. **`bundle-in-use` 占用锁**：应用运行时直接替换活跃插件会因文件/Fiber 占用失败；脚本先完成全部远端版本检查，再**一次性优雅退出应用**并执行全部替换，最后**一次性重启**。
3. **市场自更新限制**：内置市场自身无法在应用运行时自更新并重启宿主，脚本在离线状态下统一完成替换与模块加载校验。

---

## 核心功能

- **备份与回滚**：每次变更前自动将原 `.app`（如有桌面端更新）、`dsh` 版本与 `package.json` / `pnpm-lock.yaml` / `pnpm-workspace.yaml` 备份到 `~/.dsh/backups/dsh-update-*`，失败时自动回滚；也支持手动 `--rollback` 与 `clean` 清理旧备份。
- **使用应用内置工具链**：自动定位 `DeepSeek Harness.app` 内置的 `node` 与 `pnpm`，不依赖系统全局 `pnpm` 版本。
- **兼容两种 `dsh` CLI 形态**：自动区分随桌面端捆绑的 `dsh` 与全局 `@deepseek-ai/dsh` 安装。
- **安装后完整性校验**：校验每个插件的 `exports`、`./client` bundle、`dsh.bundle.patch` 是否齐全。

---

## 命令行用法

```bash
dsh-update                    # 检查并升级 DSH Desktop、dsh CLI 与全部插件，然后重启
dsh-update --dry-run          # 仅查看待升级项，不做任何修改
dsh-update --no-restart       # 升级完成后保持应用关闭，不自动重启
dsh-update --keep-running     # 不关闭应用（跳过桌面端升级，仅尝试更新不锁定的包）
dsh-update --only a b c       # 仅更新指定的插件包名（跳过桌面端与 CLI）
dsh-update --major            # 允许跨大版本升级
dsh-update --rollback         # 回滚到最近一次备份
dsh-update clean              # 清理 ~/.dsh/backups 下的全部历史备份
```

### 环境变量

- `DSH_PROFILE_DIR`：覆盖默认 profile 目录（默认为 `~/.dsh/profiles/desktop`）。
