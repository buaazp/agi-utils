# agi-utils

> Agent 时代的个人实用工具组件库 — 聚焦于 AI Coding Agent / Desktop 客户端（Antigravity、DeepSeek Harness 等）的自动化升级、插件自愈、内核补丁编排与日常效率脚本。
>
> *A personal utility & automation toolkit for the AI Agent era — cross-platform updaters, self-healing plugin patch orchestrators, and workflow helpers.*

---

## 目录结构

```text
agi-utils/
├── README.md                              # 总览与快速开始
├── LICENSE                                # MIT 协议
├── package.json                           # 统一检查、测试与软链脚本（零第三方依赖）
├── scripts/
│   ├── install.sh                         # 一键软链 tools/* 到 ~/bin（或 AGI_UTILS_BIN_DIR）
│   └── uninstall.sh                       # 卸载软链（保留仓库源码）
├── docs/
│   ├── agy-update.md                      # agy-update 使用手册与插件自动发现/扩展规范
│   ├── dsh-update.md                      # dsh-update 使用手册与工作原理
│   └── contributing-tool.md               # 新工具组件接入指南
├── examples/
│   ├── agy-update.plugins.json            # ~/.gemini/agy-update.plugins.json 注册表示例
│   └── agy-patch.sample.json              # 插件目录 .agy-patch.json 自描述清单示例
└── tools/
    ├── agy-update/                        # Antigravity CLI / Desktop / 插件自愈升级器
    │   ├── agy-update
    │   └── test/agy-update.test.js
    └── dsh-update/                        # DeepSeek Harness (DSH) 桌面端 / CLI / 插件一体升级器
        ├── dsh-update
        └── test/dsh-update.test.js
```

---

## 工具组件清单

| 工具 | 运行平台 | 核心能力 | 详细文档 |
| :--- | :--- | :--- | :--- |
| **`agy-update`** | macOS / Windows / Linux | 升级 `agy` CLI 与 Antigravity Desktop；升级前采集快照，自动发现并分阶段修复 `app.asar`、二进制内核补丁与 CDP 守护进程插件，统一对齐 macOS `Info.plist` hash 与 `codesign` 签名 | [docs/agy-update.md](docs/agy-update.md) |
| **`dsh-update`** | macOS | 一站式检查与升级 DeepSeek Harness Desktop、`dsh` CLI 与所有已安装插件；解决 `pnpm` 24h `minimumReleaseAge` 阻断、运行中 bundle 占用及市场自更新限制，支持备份回滚与供应链策略同步 | [docs/dsh-update.md](docs/dsh-update.md) |

---

## 快速开始

### 1. 克隆并安装软链到 `~/bin`

```bash
git clone git@github.com:buaazp/agi-utils.git
cd agi-utils
bash scripts/install.sh
```

> 默认会将 `tools/<name>/<name>` 软链接到 `~/bin/<name>`（如原有同名文件会自动带时间戳备份）。如需安装到其他目录（例如 `~/.local/bin`），可指定：
> ```bash
> AGI_UTILS_BIN_DIR="$HOME/.local/bin" bash scripts/install.sh
> ```

确保 `~/bin` 已在 `PATH` 中：

```bash
export PATH="$HOME/bin:$PATH"
```

### 2. 常用命令速览

```bash
# Antigravity：列出自动发现的插件与所在阶段
agy-update --plugins

# Antigravity：仅检测环境、远端更新与补丁状态（不做任何修改）
agy-update --check

# Antigravity：执行完整更新与插件自愈
agy-update

# DeepSeek Harness：仅预览待升级项
dsh-update --dry-run

# DeepSeek Harness：一键升级桌面端、CLI 与全部插件
dsh-update
```

---

## 运行环境要求与本地测试

- **Node.js**：`>= 20.0.0`（运行 `agy-update`、部分插件构建与 `node --test` 单测）
- **Bash / Python 3**：`dsh-update` 兼容 macOS 自带 Bash 3.2；可选 Python 3 用于 `agy-patch.py` 等扩展补丁
- **零外部 npm 依赖**：本仓库所有工具与测试均只使用 Node.js / Bash / Python 标准库

运行全量检查与单元测试：

```bash
npm test
```

---

## 扩展新工具

想把新的个人效率脚本或 Agent 辅助组件纳入 `agi-utils`？请参考 [docs/contributing-tool.md](docs/contributing-tool.md)。
