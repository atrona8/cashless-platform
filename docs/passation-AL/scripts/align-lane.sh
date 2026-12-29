#!/bin/bash
# Réaligne kitty-specs/ d'une lane sur feat (sauf artefacts du runtime) et affiche ce qui reste.
set -e
R=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
cd "$R/.worktrees/alignement-spec-01MAR4RK-lane-$1" || exit 1
RT='status\.(json|events\.jsonl)$|baseline-tests\.json$|acceptance-matrix\.json$'
git diff --name-only feat/alignement-spec -- kitty-specs/ | grep -vE "$RT" | while read f; do
  if git cat-file -e "feat/alignement-spec:$f" 2>/dev/null; then git checkout feat/alignement-spec -- "$f"
  else git rm -q "$f"; fi
done
git diff --cached --quiet || git commit -q -m "chore: align planning artifacts with feat/alignement-spec" 2>/dev/null
echo "Restent (lane-$1) :"; git diff --name-only feat/alignement-spec -- kitty-specs/
