#!/usr/bin/env bash
set -euo pipefail

# 将 tools/<name>/<name> 软链接到目标 bin 目录（默认 ~/bin）
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_BIN="${AGI_UTILS_BIN_DIR:-$HOME/bin}"

mkdir -p "$TARGET_BIN"

linked=0
for tool_dir in "$REPO_DIR"/tools/*; do
  [[ -d "$tool_dir" ]] || continue
  name="$(basename "$tool_dir")"
  src="$tool_dir/$name"
  [[ -f "$src" ]] || continue
  chmod 755 "$src"
  dest="$TARGET_BIN/$name"
  if [[ -L "$dest" ]]; then
    rm -f "$dest"
  elif [[ -e "$dest" ]]; then
    bak="${dest}.pre-agi-utils.$(date +%Y%m%d-%H%M%S).bak"
    mv "$dest" "$bak"
    echo "[agi-utils] 已备份原有文件: $dest -> $bak"
  fi
  ln -s "$src" "$dest"
  echo "✓ linked $dest -> $src"
  linked=$((linked + 1))
done

echo "[agi-utils] 完成，共安装 $linked 个工具到 $TARGET_BIN"
