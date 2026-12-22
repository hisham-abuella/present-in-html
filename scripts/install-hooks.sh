#!/bin/bash
# Installs the git pre-push hook that runs the security gate (scripts/check-security.mjs) and the plugin drift check.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOOKS="$(git -C "$ROOT" rev-parse --git-path hooks)"; case "$HOOKS" in /*) ;; *) HOOKS="$ROOT/$HOOKS" ;; esac
mkdir -p "$HOOKS"
if [ -e "$HOOKS/pre-push" ] && ! cmp -s "$ROOT/scripts/hooks/pre-push" "$HOOKS/pre-push"; then
    echo "a different pre-push hook exists at $HOOKS/pre-push; move it first" >&2; exit 1; fi
cp "$ROOT/scripts/hooks/pre-push" "$HOOKS/pre-push" && chmod +x "$HOOKS/pre-push"
echo "installed: $HOOKS/pre-push"
