# 新增工具组件接入规范

`agi-utils` 用于沉淀 Agent 时代的个人实用脚本与 CLI 工具。新增工具请遵循以下约定，确保目录整洁、可测试、可一键软链安装：

---

## 1. 目录布局

每个独立工具放在 `tools/<tool-name>/` 下：

```text
tools/<tool-name>/
├── <tool-name>              # 主可执行文件（带 shebang 且 chmod 755）
└── test/
    └── <tool-name>.test.js  # Node.js 内置 test runner 测试（npm test 会自动执行）
```

> `scripts/install.sh` 会自动扫描 `tools/<name>/<name>` 并软链到 `~/bin/<name>`。

---

## 2. 编写原则

1. **零外部运行时依赖**：优先使用 Node.js 内置模块、Bash（兼容 macOS Bash 3.2+）或系统常见命令，保证克隆后开箱即用。
2. **路径与符号链接安全**：脚本可能通过 `~/bin/<name>` 软链调用，如需要定位仓库内部资源，使用 `fs.realpathSync(__filename)` 或解析软链后的真实路径，不要假设 `process.cwd()`。
3. **支持 `--dry-run` / `--check` 与 `-h` / `--help`**：凡涉及修改系统或应用文件的工具，都应提供只读预览模式。
4. **脱敏检查**：提交前确认不包含个人 token、内网域名、绝对个人用户名硬编码（优先用 `os.homedir()` / `$HOME`）。

---

## 3. 提交检查清单

1. 在 `package.json` 的 `check` 脚本中补充新脚本的语法检查（如 `node --check` 或 `bash -n`）。
2. 在 `tools/<tool-name>/test/` 补充单元测试，并运行 `npm test` 全部通过。
3. 在 `docs/<tool-name>.md` 补充使用说明，并在根 `README.md` 的工具组件清单中添加索引行。
