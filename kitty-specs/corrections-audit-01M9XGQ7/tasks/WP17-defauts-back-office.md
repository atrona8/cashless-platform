---
work_package_id: WP17
title: Défauts du back-office trouvés par le passage complet (MCH-06, Taxe, focus d'OPE-13, profil de législation)
dependencies: [WP15]
requirement_refs:
- FR-002
- FR-028
- NFR-002
- NFR-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 4d3266049d16dc9d56593cb2e7a4fcd7a09386ce
created_at: '2026-12-16T17:09:03.975970+00:00'
subtasks: [T081, T082, T083, T084, T085]
phase: Phase 5 - Revérification
agent: claude
history:
- timestamp: '2026-12-16T17:30:00Z'
  agent: claude
  action: 'Prompt written by hand (décision du porteur du 16/12/2026 : les quatre défauts de WP15 corrigés dans AU)'
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/test/ui/au-defauts/
create_intent: [apps/back-office/test/ui/au-defauts/catalog-item-edit.test.tsx, apps/back-office/test/ui/au-defauts/catalog-version.test.tsx, apps/back-office/test/ui/au-defauts/tax-column.test.tsx, apps/back-office/test/ui/au-defauts/remove-role-focus.test.tsx, apps/back-office/test/ui/au-defauts/jurisdiction-labels.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/test/ui/au-defauts/**, apps/back-office/src/features/merchant-catalog/**]
role: implementer
tags: []
---
# Work Package Prompt: WP17 : Défauts du back-office trouvés par le passage complet

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan`. Lis la fiche commune `docs/passation-AU/fiche-implementation.md`
(ne la relis pas ici), ce prompt, puis seulement les fichiers listés. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.

**Décision du porteur du 16/12/2026, à appliquer, pas à rouvrir** : les quatre défauts constatés par le passage complet de
WP15 (`docs/audit-ui-ux/`, rapport et `resultats-2026-12-16/`) sont corrigés dans AU, MCH-06 compris.

À lire : le rapport de WP15 (`docs/audit-ui-ux/`, défauts 1 à 4, UX-013) ; contrat `packages/contracts/openapi.yaml`
`updateCatalogItem`, `getCatalogVersion`, `getCatalog` (x-roles `OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN`) ;
`apps/back-office/src/features/merchants/catalog-panel.tsx`, `src/features/merchant-catalog/`, `src/server/bff/operations.ts`
(relais : `updateCatalogItem` y est, vérifie `getCatalogVersion`), `src/lib/api/types.ts` ; messages `{pct}` dans
`features/merchants/messages.*.json` et `features/contracts/messages.*.json` ; `features/jurisdictions/` et
`app/[locale]/(staff)/jurisdictions/[profileId]/page.tsx` ; dialogue « Retirer » d'OPE-13 (`features/operator-admins/` ou
`features/staff/`, `src/components/write-dialog.tsx`). Modèles : `features/fee-rules/`, `features/staff/entity-admins.tsx`.

## Fichiers hors carte admis (décision du porteur du 16/12/2026)

Ils appartiennent à des lots **approuvés** (WP06, WP08, WP10, WP12) ; WP17 les retouche, chaque retouche justifiée en une
ligne dans la note du lot : `features/merchants/**`, `features/contracts/messages.*.json`, `features/jurisdictions/**`,
`app/[locale]/(staff)/jurisdictions/**`, `features/operator-admins/**` ou `features/staff/**` (dialogue de retrait seulement),
`src/components/write-dialog.tsx` (si le focus se règle là), `src/server/bff/operations.ts` et `src/lib/api/types.ts`
(seulement pour relayer `getCatalogVersion` si absent, opération déjà au contrat), `test/server/bff/*` correspondant,
`src/i18n/**`. **Aucune modification du contrat**, aucune migration, rien côté API.

## Objective

Les quatre défauts du passage complet disparaissent, chacun prouvé par un test d'interface qui échouait avant.

## Sous-tâches

### T081 — MCH-06 : modifier un article (`updateCatalogItem`)
Depuis le catalogue (MCH-06 pour le `MERCHANT_ADMIN`, même panneau pour l'organisateur et le prestataire) : action
« Modifier » sur un article (prix, taux, libellés, catégorie, actif), formulaire comme la création, `useWrite`,
réauthentification, clé d'idempotence, `409` → message et relecture, événement `CLOSED` → lecture seule. Le bouton ne
s'affiche que si `operation-roles.ts` l'autorise. Message rappelant que les ventes passées gardent leur prix.

### T082 — MCH-06 : consulter une version passée (`getCatalogVersion`)
Sélecteur de version (numéros connus par `getCatalog`), affichage en lecture seule de la version (articles, prix, taux,
libellés) ; `404` → « version introuvable ». Relais au BFF seulement s'il manque (opération déjà au contrat).

### T083 — Colonne Taxe « {pct} % »
Le gabarit ICU n'est pas rempli : passe la valeur (`pct`) au message, dans tous les écrans qui l'utilisent (catalogue,
contrats). Test : la cellule affiche « 18 % » (ou la valeur du banc), jamais une accolade.

### T084 — Focus après fermeture d'OPE-13 par Échap
À la fermeture du dialogue « Retirer un rôle » (Échap, Annuler, après succès), le focus revient au bouton qui l'a ouvert.
Corrige au niveau du composant de dialogue commun si le défaut y est (tous les dialogues en profitent), sinon dans OPE-13.
Test d'interface clavier ; `e2e/a11y/ecrans-au.spec.ts` (test « OPE-13 retirer un rôle ») doit passer **sans** `test.fail`.

### T085 — Profil de législation : libellés au lieu de clés brutes
La fiche d'un profil affiche des clés techniques (`unidentified_max_balance`, `rules.*`…) : libellé lisible pour chaque
champ connu (§6.3 de la SPECIFICATION : plafonds de solde et mensuels, identifiés ou non ; règles), cinq langues ; une
clé inconnue s'affiche avec un libellé générique et la clé en petit, sans planter.

## Tests (écrits d'abord, ils doivent échouer avant le code)
Un test par sous-tâche dans `test/ui/au-defauts/`, plus les états d'écran (vide, chargement, erreur, `409`, lecture seule)
pour T081 et T082. Mutations : retirer le passage de `pct` → T083 rouge ; retirer le retour du focus → T084 rouge ;
afficher `can_*`/x-roles ignorés → T081 rouge.

## Points de sécurité du lot
Aucun droit nouveau : l'API décide (x-roles, portée). Écritures : réauth, idempotence. Aucun écart prévu ; tout écart au
porteur avant le code.

## Ce que le relecteur doit tenter de casser
Un bouton « Modifier » affiché pour un rôle que l'API refuse ou sur un événement clos ; un `409` qui écrase la saisie ;
une version d'un autre point de vente lue ; une accolade restante dans une langue ; un dialogue qui perd le focus ; une clé
de législation brute restante ; une clé de texte absente dans une langue ; une retouche hors carte non justifiée.

## Definition of Done
T081 à T085 faits ; tests du back-office ciblés, i18n (`npm run i18n:status -w @cashless/back-office`), `test/server/bff`
verts ; eslint, prettier, `tsc --noEmit -p apps/back-office` (code de sortie) ; commit `feat(WP17): …`, `mark-status`,
`align-lane.sh`, `move-task … --to for_review` avec la note (retouches hors carte, mutations). Note pour WP19 : les
scénarios et l'accessibilité à rejouer (CU-20, OPE-13, profil de législation) ; UX-013 à déclarer levé avec preuve.
