---
work_package_id: WP19
title: Banc avec activité réelle, scénarios partiels joués de bout en bout, passage final et rapport
dependencies: [WP15, WP17, WP18]
requirement_refs:
- FR-028
- FR-026
- NFR-002
- SC-001
- SC-004
- SC-005
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
subtasks: [T090, T091, T092, T093]
phase: Phase 5 - Revérification
agent: claude
history:
- timestamp: '2026-12-16T17:30:00Z'
  agent: claude
  action: 'Prompt written by hand (décision du porteur du 16/12/2026 : enrichir le banc dans AU)'
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/e2e/audit/seed-activite.ts
create_intent: [apps/back-office/e2e/audit/seed-activite.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/e2e/audit/seed-activite.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP19 : Banc avec activité réelle, passage final et rapport

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan`. Lis la fiche commune `docs/passation-AU/fiche-implementation.md`,
ce prompt, puis seulement les fichiers listés.

**Décision du porteur du 16/12/2026, à appliquer, pas à rouvrir** : les scénarios joués « à vide » par WP15 faute
d'activité au banc (CU-16 versements, CU-18 annulation à deux, CU-19 caisses, numéros manquants, liste noire, CU-20 ventes
du commerçant, CU-26, CU-27, CU-28, CU-31) sont joués **de bout en bout** dans AU. Les parties qui dépendent d'une mission
non livrée restent partielles, avec la mission nommée (CU-16 calendrier → F, CU-21 grand livre de l'app → H, CU-24 → G).

À lire : rapport de WP15 (`docs/audit-ui-ux/`, `resultats-2026-12-16/`, constats « partiel ») ; `docs/audit-ui-ux/SCENARIOS_TEST.md`
pour ces scénarios ; banc `tools/audit-ui/run-scenarios.sh`, `guards.sh`, `e2e/audit/seed.ts`, `support.ts`,
`support-wp15.ts` ; **outillage d'activité existant, à réutiliser** : `tools/demo-data/seed-ventes-demo.ts` (ventes par la
vraie route de paiement du terminal, `PaymentWorld`, `FakeDeviceCa`, `DeviceTokenService`, `seedVendor`),
`tools/demo-data/seed-demo.ts`, `seed-backoffice-demo.ts`, `seed-guard.ts`, `apps/api/test/integration/payments/payments-fixtures.ts`,
fixtures de caisse, de versements et de KYC sous `apps/api/test/integration/`.

## Fichiers hors carte admis (décision du porteur du 16/12/2026)

Lots **approuvés** WP14 et WP15 : `apps/back-office/e2e/audit/seed.ts`, `support.ts`, `support-wp15.ts`, `cu-1[6-9].spec.ts`,
`cu-2*.spec.ts`, `cu-3*.spec.ts`, `tools/audit-ui/**`, `docs/audit-ui-ux/**`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`,
`apps/api/test/integration/invariants-cloture/consignation-au.spec.ts` ; chaque retouche justifiée dans la note. Les faux
(`FakeDeviceCa`, `FakeIdp`, PSP simulée) restent dans le banc : **aucun faux en production** (règle 2), la garde de base
du banc (`guards.sh` = `BENCH_DB_ALLOWED`) inchangée ou seulement élargie à une base `cashless_auwp19`, avec le test.

## Sous-tâches

### T090 — Activité au banc (`seed-activite.ts`)
Après l'amorçage existant, par les **vrais chemins** (routes de l'API, fonctions de la base ; aucun INSERT direct dans le
grand livre) : un terminal enrôlé et un vendeur par commerçant du scénario ; bracelets rechargés ; des ventes ; une session
de caisse ouverte avec un écart ; un bracelet en liste noire et un numéro manquant (trou de séquence) ; un client identifié
(KYC) ; un versement demandé, prêt à valider. Heures réelles (jamais antidatées). Lancé par `run-scenarios.sh`.

### T091 — Scénarios complétés
CU-16, 18, 19, 20, 26, 27, 28, 31 jouent l'action réelle (demande et validation à deux, fermeture de caisse avec écart,
sortie de liste noire, levée d'un numéro, ventes du commerçant, …) avec assertions exactes ; le constat « partiel » ne
reste que pour une partie qui dépend d'une mission non livrée, nommée.

### T092 — Passage final
Suite complète avec `--a11y`, en série, au premier plan, **après** fusion de WP17 et WP18 dans la lane : les `test.fail`
de WP15 liés aux défauts corrigés par WP17 sont retirés et passent ; aucun échec. Pour mettre au point un scénario, repars
d'une copie de base figée avant lui (`CREATE DATABASE … TEMPLATE …`) et lance les scénarios indépendants en parallèle
(consigne du porteur du 16/12), mais la preuve reste le passage complet en série.

### T093 — Rapport et consignation
Rapport de `docs/audit-ui-ux/` mis à jour : scénarios devenus complets, UX-013 et défauts de WP17 levés avec preuve, A8
levé (WP18, ADR-381), résultats et captures du passage final (`resultats-2026-12-16/` remplacé ou complété) ;
`consignation-au.spec.ts` vert.

## Points de sécurité du lot
Aucun secret (codes, PIN, jetons, liens) dans les captures, journaux ou rapports (A11) ; traces Playwright désactivées.
Jamais le Keycloak ni l'API partagés du porteur, aucun pkill. Un défaut de l'application trouvé : consigné et signalé, pas
masqué.

## Ce que le relecteur doit tenter de casser
Un scénario déclaré complet qui ne joue pas l'action ; une écriture d'activité qui contourne l'API (INSERT direct) ; une
vente antidatée ; un faux atteignable hors du banc ; une base hors liste d'autorisation ; un secret dans un rapport ; un
`test.fail` restant pour un défaut corrigé ; un UX-nnn levé sans preuve.

## Definition of Done
T090 à T093 faits ; passage final complet vert, joint ; `guards.test.mjs`, consignation, i18n verts ; eslint, prettier, tsc
(code de sortie) ; commit `feat(WP19): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
