---
affected_files: []
cycle_number: 2
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T09:58:40Z'
reviewer_agent: claude
wp_id: WP03
---

# WP03 cycle 2 : une correction demandée

1. `apps/back-office/src/generated/audit-codes.ts` n'est plus à jour depuis la retouche de `0134` (ADR-379) : la migration
   écrit désormais `USER_KC_SYNC_RECOVERED`, le générateur classe donc ce code `migration+union` et non `union`.
   Preuve : `node apps/back-office/scripts/gen-audit-codes.mjs --check` répond « diffère des sources » ; le test
   `apps/back-office/test/server/audit-codes/audit-codes.test.ts` échoue (2 tests, `--check` attendu à 0).
   Correction : lancer `node apps/back-office/scripts/gen-audit-codes.mjs` (jamais à la main), committer le résultat
   (une seule ligne change), puis relancer `npx jest test/server/audit-codes` dans `apps/back-office`.

Tout le reste est conforme (voir note).
