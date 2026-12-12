#!/usr/bin/env bash
set -euo pipefail
REPO=/data/workspace/signal/world/signal-stage
cd "$REPO"
export GIT_INDEX_FILE=/workspace/tmp/signal/pages-index
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' fetch -q origin gh-pages
OLD=$(git rev-parse origin/gh-pages)
rm -f "$GIT_INDEX_FILE"
git read-tree origin/gh-pages
while IFS= read -r f; do
  sha=$(git hash-object -w "web/$f")
  git update-index --add --cacheinfo "100644,$sha,port/$f"
done < <(cd web && find . -type f | sed 's#^\./##' | sort)
TREE=$(git write-tree)
NEW=$(git commit-tree "$TREE" -p "$OLD" -m "Publish the signal port under port/ (live at /signal/port/); the root build is unchanged")
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -q origin "$NEW:refs/heads/gh-pages"
echo "$OLD $NEW"
