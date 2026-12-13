#!/usr/bin/env bash
set -euo pipefail
REPO=/data/workspace/signal/world/signal-stage
cd "$REPO"
GIT_AUTH=(-c credential.helper= -c 'credential.helper=!gh auth git-credential')
git "${GIT_AUTH[@]}" fetch -q origin main gh-pages
OLD=$(git rev-parse origin/gh-pages)
SRC=$(git rev-parse origin/main)
mkdir -p /workspace/tmp/signal
export GIT_INDEX_FILE=/workspace/tmp/signal/pages-index
rm -f "$GIT_INDEX_FILE"
git read-tree "$SRC:web"
if git cat-file -e "$SRC:web/port/index.html" 2>/dev/null; then
  echo "web/port/index.html exists; the port/ redirect would replace it" >&2
  exit 1
fi
REDIRECT=$(git hash-object -w --stdin <<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Signal</title>
<meta http-equiv="refresh" content="0; url=../">
<link rel="canonical" href="../">
<script>location.replace('../' + location.search + location.hash);</script>
</head>
<body><a href="../">Signal has moved to the site root.</a></body>
</html>
HTML
)
NOJEKYLL=$(git hash-object -w --stdin </dev/null)
git update-index --add --cacheinfo "100644,$REDIRECT,port/index.html"
git update-index --add --cacheinfo "100644,$NOJEKYLL,.nojekyll"
TREE=$(git write-tree)
NEW=$(git commit-tree "$TREE" -p "$OLD" -m "Publish the signal port at the root (web/ at main $(git rev-parse --short "$SRC")); /port/ redirects to it; the old build is removed and stays in history")
git "${GIT_AUTH[@]}" push -q origin "$NEW:refs/heads/gh-pages"
echo "$OLD $NEW"
