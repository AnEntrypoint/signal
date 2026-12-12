#!/usr/bin/env bash
set -euo pipefail
REPO=/data/workspace/signal/world/signal-stage
cd "$REPO"
OLD="$1"
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' fetch -q origin gh-pages
CUR=$(git rev-parse origin/gh-pages)
NEW=$(git commit-tree "$(git rev-parse "$OLD^{tree}")" -p "$CUR" -m "Revert the signal port publish; restore the Pages tree from before it")
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -q origin "$NEW:refs/heads/gh-pages"
echo "$CUR $NEW"
