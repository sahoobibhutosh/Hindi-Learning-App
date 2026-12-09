#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p .agents/skills

install_skill() {
  local name="$1" repository="$2" revision="$3" path="$4" version="${5:-}"
  local destination=".agents/skills/$name"
  if [[ -f "$destination/SKILL.md" ]]; then
    if [[ -n "$version" ]] && ! awk -v wanted="$version" 'index($0, wanted) { found=1 } END { exit !found }' "$destination/SKILL.md"; then
      printf '%s\n' "$destination exists with a different version. Keep or move it before reinstalling." >&2
      return 1
    fi
    printf '%s\n' "$name already installed"
    return
  fi
  mkdir -p "$work/$name"
  curl --fail --silent --show-error --location --retry 2 \
    "https://codeload.github.com/$repository/tar.gz/$revision" -o "$work/$name.tgz"
  tar -xzf "$work/$name.tgz" -C "$work/$name" --strip-components=1
  test -f "$work/$name/$path/SKILL.md"
  if [[ -n "$version" ]]; then
    awk -v wanted="$version" 'index($0, wanted) { found=1 } END { exit !found }' "$work/$name/$path/SKILL.md"
  fi
  cp -a "$work/$name/$path" "$destination"
  printf '%s\n' "Installed $name"
}

install_skill ui-ux-pro-max NextLevelBuilder/ui-ux-pro-max-skill 7a2be2524d438f1b9518172cdefcafde63d8ef9a .claude/skills/ui-ux-pro-max
install_skill impeccable pbakaus/impeccable 4192acd317acc338a5e2a931eec6ba483af81698 .agents/skills/impeccable 4.12.1
install_skill frontend-design anthropics/skills c82f95bc9d46711013adb11f692bcd915f559ce0 skills/frontend-design
install_skill emil-design-eng emilkowalski/skills 1251a9da920a3bb161f5210fa812c0d5e3405712 skills/emil-design-eng
install_skill design-taste-frontend Leonxlnx/taste-skill 952435f63acece7d2fcb4b4d3c1786c1c43603e0 skills/taste-skill 2.5.1
