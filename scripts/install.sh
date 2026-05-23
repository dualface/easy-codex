#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"
SKILLS_SOURCE_DIR="${REPO_ROOT}/skills"
CODEX_SKILLS_DIR="${HOME}/.codex/skills"
SKILL_PREFIX="easy-codex--"

log() {
  printf '%s\n' "$1"
}

ensure_dir() {
  local dir_path="$1"
  if [[ ! -d "$dir_path" ]]; then
    mkdir -p "$dir_path"
    log "created directory: ${dir_path}"
  fi
}

install_skill_copy() {
  local skill_dir="$1"
  local skill_name
  local source_path
  local target_path

  skill_name="$(basename "$skill_dir")"
  source_path="$(cd -- "$skill_dir" && pwd -P)"
  target_path="${CODEX_SKILLS_DIR}/${SKILL_PREFIX}${skill_name}"

  if [[ -e "$target_path" || -L "$target_path" ]]; then
    rm -rf "$target_path"
    cp -R "$source_path" "$target_path"
    log "skill updated: ${SKILL_PREFIX}${skill_name}"
  else
    cp -R "$source_path" "$target_path"
    log "skill installed: ${SKILL_PREFIX}${skill_name}"
  fi
}

remove_stale_skill_targets() {
  local candidate
  local base_name
  local skill_name

  [[ -d "$CODEX_SKILLS_DIR" ]] || return

  shopt -s nullglob
  for candidate in "${CODEX_SKILLS_DIR}/${SKILL_PREFIX}"*; do
    base_name="$(basename "$candidate")"
    skill_name="${base_name#${SKILL_PREFIX}}"
    if [[ ! -d "${SKILLS_SOURCE_DIR}/${skill_name}" ]]; then
      rm -rf "$candidate"
      log "stale skill removed: ${base_name}"
    fi
  done
  shopt -u nullglob
}

update_repo() {
  log "updating repository: git pull"
  (
    cd "$REPO_ROOT"
    git pull
  )
  log "repository updated"
}

main() {
  local skill_count=0
  local skill_dir
  local do_update=0

  for arg in "$@"; do
    case "$arg" in
      --update) do_update=1 ;;
      *) printf 'unknown argument: %s\n' "$arg" >&2; exit 1 ;;
    esac
  done

  if [[ "$do_update" -eq 1 ]]; then
    update_repo
  fi

  if [[ ! -d "$SKILLS_SOURCE_DIR" ]]; then
    printf 'error: skills directory not found: %s\n' "$SKILLS_SOURCE_DIR" >&2
    exit 1
  fi

  log "validating skill pack: npm run validate"
  (
    cd "$REPO_ROOT"
    npm run validate
  )

  ensure_dir "$CODEX_SKILLS_DIR"
  remove_stale_skill_targets

  shopt -s nullglob
  for skill_dir in "$SKILLS_SOURCE_DIR"/*; do
    [[ -d "$skill_dir" ]] || continue
    install_skill_copy "$skill_dir"
    skill_count=$((skill_count + 1))
  done
  shopt -u nullglob

  if [[ "$skill_count" -eq 0 ]]; then
    printf 'error: no skill directories found under skills/\n' >&2
    exit 1
  fi

  cat <<EOF
install complete
- skills synced: ${skill_count}
- target directory: ${CODEX_SKILLS_DIR}
EOF
}

main "$@"
