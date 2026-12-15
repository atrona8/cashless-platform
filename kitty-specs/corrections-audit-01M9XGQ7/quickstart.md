# Démarrage : mission AU

## Avant les lots : reprise de la PR #68 (orchestrateur)

```bash
git fetch origin fix/audit-au7-coque
git switch -c tmp/au-reprise origin/fix/audit-au7-coque
git rebase feat/corrections-audit        # conflits : la version de E prime pour la désactivation
# appliquer la table de renumérotation (research.md R-01), régénérer les types et roles.json
npm run check -w @cashless/contracts && npm run lint && npm run typecheck   # lire le code de sortie
# relecture distincte, puis : git switch feat/corrections-audit && git merge --no-ff tmp/au-reprise
```

## Pendant un lot

- Base de dev : `colima start` ; tests de l'API sur la base du lot (`PGDATABASE`, voir `apps/api/test/support/db.ts`).
- Back-office : `npx jest` dans `apps/back-office` ; `npm run i18n:status -w @cashless/back-office`.
- Contrat (lot des vendeurs seulement) : `node tools/contract-stability/check.mjs`,
  `node --test tools/contract-stability/check.test.mjs tools/contract-stability/check-baseline-decision.test.mjs tools/contract-stability/x-roles/x-roles.test.mjs`.

## Revérification (dernier lot)

```bash
bash tools/audit-ui/run-scenarios.sh     # pile locale, semis de deux comptes par rôle, e2e/audit puis e2e/a11y
# résultats et captures : docs/audit-ui-ux/resultats-AAAA-MM-JJ/, rapport d'audit mis à jour
```
