# `agy-update` 使用手册

`agy-update` 是面向 **Google Antigravity**（`agy` CLI + Antigravity Desktop）的跨平台（macOS / Windows / Linux）升级与插件自愈编排工具。

---

## 核心特性

1. **升级前快照（Pre-Upgrade Snapshot）**
   在覆盖 `~/.local/bin/agy` 或 `Antigravity.app` 之前先行采集状态（包括 `agy` 二进制补丁、`app.asar` 注入标记、`language_server` 增强/解锁档位、CDP 守护进程状态），并持久化到 `~/.gemini/agy-update.state.json`。即使后台自动更新器提前替换了客户端，也能根据历史状态与磁盘标记恢复。
2. **多信号自动发现 + 分阶段流水线**
   不再把插件列表死锁在脚本里，而是按以下阶段拓扑调度：
   `cli-patch` → `asar-patch` → `binary-patch` → `finalize-mac` → `daemon-sync` → `live` → `verify`
3. **macOS 统一收口 (`finalize-mac`)**
   所有 ASAR 与二进制补丁执行完毕后，全局统一完成：
   - 重签 `resources/bin/language_server`（若发生改动）
   - 对齐 `Info.plist` 中的 `ElectronAsarIntegrity:Resources/app.asar:hash`
   - 同步 `~/.gemini/agy-kit/install-state.json`（含 `installedLanguageServerSha256`）
   - 统一执行 `codesign --force --deep --sign -`
4. **精准识别 `ShipIt` 进程**
   通过完整命令行精确匹配 `com.google.antigravity.ShipIt` / `Antigravity.app/Contents`，避免误判 VS Code 等其他 Electron 应用的 `ShipIt` 进程。

---

## 支持的内置适配器与插件

| 插件 ID | 阶段 | 触发与作用 |
| :--- | :--- | :--- |
| `agy-cli-unlock` | `cli-patch` | 自动检测并重打 `unlock/agy-cli/agy-patch.py`（`agy update` 覆盖 CLI 后自动恢复 `/model` Context 解锁） |
| `antigravity-context-viewer` | `asar-patch` | 核心 ASAR 插件，自动拉取源码、构建 `meter-renderer.js` 并注入 `app.asar` |
| `antigravity-thinking-translator` | `asar-patch` | 核心 ASAR 插件（依赖 `context-viewer` 先注入），构建 `tt-renderer.js` 并注入共存钩子 |
| `agy-kit` | `asar-patch` | 核心 ASAR 插件（依赖前置双插件），注入启动钩子与 `agy-kit-payload.js` |
| `cv-enhance` | `binary-patch` | 读取 `antigravity-context-viewer` 的 `enhance-status` 或 `context-mode.json`，在升级后恢复系统提示词精简档位 / 中文标题 / 上下文上限解锁 |
| `ls-py-unlock` | `binary-patch` | Windows / Linux 下基于 `patch-language_server.py` 的兜底适配 |
| `codex-theme` | `daemon-sync` | 检测 `antigravity-codex-theme` 系统守护进程（LaunchAgent / systemd / Windows 任务）是否启用；启用时同步更新并在重启时附带 `--remote-debugging-port=0` |
| `antigravity-token-monitor` | — | macOS 下若工作区存在该 Git 仓库，自动拉取并在更新后触发 `build.sh` |
| `agy` 内置插件 | — | 识别 `~/.gemini/config/plugins/`（`agy plugin list --json`）与其中的 `.agy-patch.json` |

---

## 命令行参数

```text
agy-update [选项]

选项:
  --check, --dry-run         仅检测当前版本、远端更新、工作区与插件状态（不做修改）
  --plugins, --list-plugins  仅探测并列出全部已发现插件及其激活原因
  --init-plugins-config      生成 ~/.gemini/agy-update.plugins.json 模板
  --skip-app                 跳过 Desktop 客户端远端更新检查
  --skip-git                 跳过插件仓库 git clone / git pull
  --force                    强制重新注入已激活插件、对齐 hash（macOS）并同步运行窗口
  --no-restart               关闭 Desktop 更新或注入后保持关闭，不自动重新拉起客户端
  --workspace <dir>          显式指定插件目录（也可用 AGY_WORKSPACE_DIR 环境变量）
  --app <path>               显式指定 Antigravity 安装目录、.app 或 app.asar 路径
  -h, --help                 显示帮助信息
```

---

## 接入新插件（无需修改 `agy-update` 源码）

### 方式一：在插件目录放置 `.agy-patch.json`

`agy-update` 会自动扫描以下目录下的 1 级子目录：
- 工作区目录（如 `~/develop/workspace/*/.agy-patch.json`）
- `~/.gemini/antigravity/*/.agy-patch.json`
- `~/.gemini/config/plugins/*/.agy-patch.json`

示例见 [examples/agy-patch.sample.json](../examples/agy-patch.sample.json)。常用字段：
- `id` / `name`：插件唯一标识与显示名
- `stage`：`cli-patch` | `asar-patch` | `binary-patch` | `daemon-sync`
- `order` / `dependsOn`：同阶段内排序权重与前置依赖插件 ID
- `platforms`：如 `["darwin", "win32"]`
- `detect.asarMarkers` / `detect.stateFiles` / `detect.command` / `detect.cdpExpr`：自动判定是否已安装
- `commands`：`build`、`install`、`live`、`verify`

### 方式二：在 `~/.gemini/agy-update.plugins.json` 中注册或覆盖

先运行以下命令生成模板（也可参考 [examples/agy-update.plugins.json](../examples/agy-update.plugins.json)）：

```bash
agy-update --init-plugins-config
```

可用于：
- 通过 `overrides` 禁用某个内置插件（`"enabled": false`）或强制启用
- 通过 `plugins` 数组注册工作区之外任意路径的第三方脚本/插件
