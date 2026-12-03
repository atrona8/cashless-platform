---
affected_files: []
cycle_number: 2
mission_slug: back-office-web-01M8W82D
reproduction_command:
reviewed_at: '2026-12-03T10:53:12Z'
reviewer_agent: claude
wp_id: WP02
---

Relecture du commit f49c552 (postérieur à l'approbation).
Constat unique (mineur, bloquant par erreur de typage) : tools/demo-data/seed-backoffice-demo.ts ligne 126 utilise `before.needOperator`, propriété absente du retour de `gaps()` (seulement needPending et missingAnomalies). tsc --strict : TS2339. Au runtime `!undefined` vaut true, donc sans effet, mais c'est un reste de code mort. Corriger : retirer `&& !before.needOperator`.
Le reste est conforme : garde checkSeedTarget appelée avant toute écriture, refus en production, UPDATE des dates limité à starts_at/ends_at vides (COALESCE + WHERE NULL), aucun GRANT/déclencheur/rôle ajouté (personnes et rôles inchangés), lectures avant écriture, aucun secret. eslint et prettier passent.
