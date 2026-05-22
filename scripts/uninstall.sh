#!/usr/bin/env bash
set -euo pipefail

CODEX_SKILLS_DIR="${HOME}/.codex/skills"
SKILL_PREFIX="easy-codex--"

log() {
  printf '%s\n' "$1"
}

main() {
  local removed_skills=0
  local candidate

  if [[ -d "$CODEX_SKILLS_DIR" ]]; then
    shopt -s nullglob
    for candidate in "${CODEX_SKILLS_DIR}/${SKILL_PREFIX}"*; do
      rm -rf "$candidate"
      removed_skills=$((removed_skills + 1))
      log "skill removed: $(basename "$candidate")"
    done
    shopt -u nullglob
  fi

  cat <<EOF
uninstall complete
- skills removed: ${removed_skills}
- target directory: ${CODEX_SKILLS_DIR}
EOF
}

main "$@"
