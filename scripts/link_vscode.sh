#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXT_ID="mariozaizar.email"
EXT_VERSION="$(node -p "require('${REPO_ROOT}/package.json').version")"

usage() {
  cat <<'EOF'
Usage: ./scripts/link_vscode.sh [--target <editor> | --all] [--unlink]

Symlinks this repository into your editor's local extensions directory and
registers it in extensions.json (required by VS Code >= 1.75 and forks).

Targets:
  vscode       ~/.vscode/extensions (default)
  codium       ~/.vscode-oss/extensions
  cursor       ~/.cursor/extensions
  windsurf     ~/.windsurf/extensions
  antigravity  ~/.antigravity/extensions
  --all        Link into ~/.vscode/extensions and any installed fork directories

Options:
  --unlink     Remove the symlink and extensions.json entry
EOF
}

register_in_extensions_json() {
  local ext_dir="$1"
  local link_path="${ext_dir}/${EXT_ID}"

  node - "${ext_dir}/extensions.json" "${EXT_ID}" "${EXT_VERSION}" "${link_path}" <<'NODE'
const fs = require('node:fs');
const [registryPath, extId, version, linkPath] = process.argv.slice(2);

let entries = [];
if (fs.existsSync(registryPath)) {
  const raw = fs.readFileSync(registryPath, 'utf8').trim();
  if (raw) {
    entries = JSON.parse(raw);
  }
}

entries = entries.filter((entry) => entry?.identifier?.id !== extId);
entries.push({
  identifier: { id: extId },
  version,
  location: {
    $mid: 1,
    path: linkPath,
    scheme: 'file',
  },
  relativeLocation: extId,
  metadata: {
    installedTimestamp: Date.now(),
    source: 'vsix',
  },
});

fs.writeFileSync(registryPath, `${JSON.stringify(entries)}\n`, 'utf8');
NODE
}

unregister_from_extensions_json() {
  local ext_dir="$1"

  node - "${ext_dir}/extensions.json" "${EXT_ID}" <<'NODE'
const fs = require('node:fs');
const [registryPath, extId] = process.argv.slice(2);

if (!fs.existsSync(registryPath)) {
  process.exit(0);
}

const raw = fs.readFileSync(registryPath, 'utf8').trim();
if (!raw) {
  process.exit(0);
}

const entries = JSON.parse(raw).filter((entry) => entry?.identifier?.id !== extId);
fs.writeFileSync(registryPath, `${JSON.stringify(entries)}\n`, 'utf8');
NODE
}

link_dir() {
  local label="$1"
  local ext_dir="$2"

  echo "Linking extension for ${label}: ${ext_dir}/${EXT_ID}"
  mkdir -p "${ext_dir}"
  ln -sfnv "${REPO_ROOT}" "${ext_dir}/${EXT_ID}"
  register_in_extensions_json "${ext_dir}"
}

unlink_dir() {
  local label="$1"
  local ext_dir="$2"

  echo "Unlinking extension for ${label}: ${ext_dir}/${EXT_ID}"
  rm -f "${ext_dir}/${EXT_ID}"
  unregister_from_extensions_json "${ext_dir}"
}

TARGET="vscode"
ACTION="link"

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --all)
      TARGET="all"
      shift
      ;;
    --unlink)
      ACTION="unlink"
      shift
      ;;
    --target)
      if [ "$#" -lt 2 ]; then
        echo "Error: --target requires an argument." >&2
        usage >&2
        exit 1
      fi
      TARGET="$2"
      shift 2
      ;;
    vscode|codium|cursor|windsurf|antigravity)
      TARGET="$1"
      shift
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [ "${ACTION}" = "link" ] && [ ! -f "${REPO_ROOT}/dist/extension.js" ]; then
  echo "Note: dist/extension.js not found yet. Run 'npm run compile' before reloading your editor."
fi

apply_target() {
  local label="$1"
  local ext_dir="$2"
  if [ "${ACTION}" = "unlink" ]; then
    unlink_dir "${label}" "${ext_dir}"
  else
    link_dir "${label}" "${ext_dir}"
  fi
}

case "${TARGET}" in
  vscode)
    apply_target "VS Code" "${HOME}/.vscode/extensions"
    ;;
  codium)
    apply_target "VSCodium" "${HOME}/.vscode-oss/extensions"
    ;;
  cursor)
    apply_target "Cursor" "${HOME}/.cursor/extensions"
    ;;
  windsurf)
    apply_target "Windsurf" "${HOME}/.windsurf/extensions"
    ;;
  antigravity)
    apply_target "Antigravity" "${HOME}/.antigravity/extensions"
    ;;
  all)
    apply_target "VS Code" "${HOME}/.vscode/extensions"
    [ -d "${HOME}/.vscode-oss" ] && apply_target "VSCodium" "${HOME}/.vscode-oss/extensions"
    [ -d "${HOME}/.cursor" ] && apply_target "Cursor" "${HOME}/.cursor/extensions"
    [ -d "${HOME}/.windsurf" ] && apply_target "Windsurf" "${HOME}/.windsurf/extensions"
    [ -d "${HOME}/.antigravity" ] && apply_target "Antigravity" "${HOME}/.antigravity/extensions"
    ;;
  *)
    echo "Unknown target: ${TARGET}" >&2
    usage >&2
    exit 1
    ;;
esac

echo "Done! Reload your editor window (Cmd+Shift+P -> Developer: Reload Window) to pick up changes."
