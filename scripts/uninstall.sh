#!/usr/bin/env bash
set -euo pipefail

# 仅移除指向本仓库 tools/* 的软链接，不删除仓库源码
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_BIN="${AGI_UTILS_BIN_DIR:-$HOME/bin}"

removed=0
for tool_dir in "$REPO_DIR"/tools/*; do
  [[ -d "$tool_dir" ]] || continue
  name="$(basename "$tool_dir")"
  src="$tool_dir/$name"
  dest="$TARGET_BIN/$name"
  if [[ -L "$dest" ]]; then
    target="$(readlink "$dest" || true)"
    if [[ "$target" == "$src" ]]; then
      rm -f "$dest"
      echo "✓ removed symlink $dest"
      removed=$((removed + 1))
    fi
  fi
done

echo "[agi-utils] 完成，共移除 $removed 个软链接"
