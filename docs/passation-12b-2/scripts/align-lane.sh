#!/bin/bash
# Réaligne kitty-specs/ d'une lane sur feat (sauf artefacts du runtime) et affiche ce qui reste.
set -e
R=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
cd "$R/.worktrees/autorite-terminaux-kms-01M8NZVS-lane-$1" || exit 1
RT='status\.(json|events\.jsonl)$|baseline-tests\.json$|acceptance-matrix\.json$'
git diff --name-only feat/autorite-terminaux-kms -- kitty-specs/ | grep -vE "$RT" | while read f; do
  if git cat-file -e "feat/autorite-terminaux-kms:$f" 2>/dev/null; then git checkout feat/autorite-terminaux-kms -- "$f"
  else git rm -q "$f"; fi
done
git diff --cached --quiet || git commit -q -m "chore: align planning artifacts with feat/autorite-terminaux-kms" 2>/dev/null
echo "Restent (lane-$1) :"; git diff --name-only feat/autorite-terminaux-kms -- kitty-specs/
