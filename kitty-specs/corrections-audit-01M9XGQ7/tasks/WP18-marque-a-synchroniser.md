---
work_package_id: WP18
title: Marque « à synchroniser » dans la fiche de la personne (A8, FR-024, ADR-381)
dependencies: [WP15]
requirement_refs:
- FR-024
- NFR-004
- NFR-005
- C-002
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 4d3266049d16dc9d56593cb2e7a4fcd7a09386ce
created_at: '2026-12-16T17:09:03.975961+00:00'
subtasks: [T086, T087, T088, T089]
phase: Phase 5 - Revérification
agent: claude
history:
- timestamp: '2026-12-16T17:30:00Z'
  agent: claude
  action: 'Prompt written by hand (décision du porteur du 16/12/2026 sur la question A8 : afficher la marque)'
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/identity/kc-sync-pending-field.spec.ts
create_intent: [apps/api/test/integration/identity/kc-sync-pending-field.spec.ts, apps/back-office/test/ui/kc-sync/kc-sync-badge.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/test/integration/identity/kc-sync-pending-field.spec.ts, apps/back-office/test/ui/kc-sync/**]
role: implementer
tags: []
---
# Work Package Prompt: WP18 : Marque « à synchroniser » dans la fiche de la personne (A8)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan`. Lis la fiche commune `docs/passation-AU/fiche-implementation.md`,
ce prompt, puis seulement les fichiers listés. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.

**Décision du porteur du 16/12/2026 (question A8), à appliquer, pas à rouvrir** : la marque « à synchroniser »
(`app_user.kc_sync_pending`, posée par la réactivation quand Keycloak n'a pas suivi, effacée par le travailleur de WP03)
est **affichée** dans la fiche de la personne au back-office. Cela demande **un champ en lecture seule ajouté au contrat**
(ajout rétrocompatible, exception A16 de `interfaces.md`, ADR-381).

À lire : `<M>/interfaces.md` A8 (remplacé par A16), A6, A7, §2 (`0134`) ; `<M>/spec.md` FR-024, C-002 ;
`packages/ledger-sql/migrations/0134_audit_corrections.sql` (lecture seule) ; contrat `StaffUser` et les opérations qui
le rendent (`getUser`, `listUsers`… : cherche `StaffUser` dans `openapi.yaml`) ; `tools/contract-stability/` ;
`apps/api/src/identity/users/users.service.ts` (`describe`) et le DTO de la personne ; modèle de bande de contrat
`apps/api/test/unit/contracts/audit-au4-strip.ts` ; back-office `src/features/staff/user-detail.tsx`.

## Fichiers hors carte admis (décision du porteur du 16/12/2026)

Ils appartiennent à des lots **approuvés** (WP05 contrat, WP10 écrans de personnes, WP16 `users.service.ts`) ; chaque
retouche justifiée en une ligne dans la note : `packages/contracts/openapi.yaml`, `packages/contracts/generated/**`, `apps/api/test/unit/contracts/**` (bande de contrat),
`packages/contracts/dart/**`, `tools/contract-stability/contract-baseline.json`, `apps/api/src/identity/users/**`
(lecture et DTO seulement), `apps/back-office/src/features/staff/user-detail.tsx` et `messages.*.json` de `features/staff`,
`apps/back-office/src/lib/api/types.ts`, `docs/DECISIONS_ADR.md` et `docs/POINTS_OUVERTS.md` (ADR-381, mise à jour
d'OP-N349 si elle cite A8). **Aucune migration** : si la lecture de `kc_sync_pending` par `cashless_app` exige un droit ou
une fonction nouvelle, **arrête-toi et signale-le** (règle 1 : droit de base, au porteur avant le code).

## Sous-tâches

### T086 — Contrat
`StaffUser` gagne `kc_sync_pending: boolean` (`readOnly`, requis dans la réponse ; description : la réactivation n'a
pas encore été répercutée dans le serveur d'identité ; elle sera rattrapée automatiquement). Fichiers dérivés régénérés
(jamais à la main), `contract-baseline.json` par l'outil, `node tools/contract-stability/check.mjs` et
`npm run check -w @cashless/contracts` verts. Aucune autre clé, aucun x-roles changé.

### T087 — API
Le service rend la valeur réelle de la base pour toute personne que l'appelant a déjà le droit de lire (aucun élargissement
de portée) ; `false` pour une personne désactivée (garde de `0134`). Test d'intégration : réactivation dont l'appel
Keycloak échoue (faux du test existant de WP03) → `true` ; après le travailleur → `false` ; hors portée → `404`
identique à l'inexistant.

### T088 — Back-office
Dans la fiche de la personne : une marque « À synchroniser » (avec une phrase : « La réactivation sera répercutée
automatiquement dans quelques minutes. ») quand le champ vaut `true` ; rien sinon. Cinq langues. États d'écran (NFR-004).

### T089 — Consignation
ADR-381 dans `docs/DECISIONS_ADR.md` (décision du porteur, ajout rétrocompatible au contrat, risque : un administrateur
apprend qu'un appel au serveur d'identité a échoué pour une personne qu'il gère déjà ; accepté, aucune donnée nouvelle
sur la personne) ; OP-N349 mis à jour si elle cite A8 ; `consignation-au.spec.ts` (WP15) : ajoute ADR-381 si le test
liste les ADR de la mission (retouche hors carte justifiée).

## Tests (écrits d'abord, ils doivent échouer avant le code)
Bande de contrat (`audit-au-kc-sync-strip.ts`, sur le modèle d'`audit-au4-strip.ts`) ; `kc-sync-pending-field.spec.ts` ;
`test/ui/kc-sync/kc-sync-badge.test.tsx`. Mutations : champ forcé à `false` dans le service → test d'intégration
rouge ; marque toujours affichée → test d'interface rouge.

## Points de sécurité du lot
Écart de contrat décidé par le porteur (ADR-381), aucun droit élargi. Ne rends **rien d'autre** de `app_user`
(sujet, émetteur, dates de synchronisation). `404` sans oracle. Fichiers à faire relire par une personne :
`openapi.yaml`, `contract-baseline.json`, le service modifié.

## Ce que le relecteur doit tenter de casser
Une clé de plus dans `StaffUser` ; un fichier généré modifié à la main ; une personne hors portée dont on apprend la
marque ; une marque affichée à tort ; une clé de texte absente ; une migration ou un GRANT ajouté.

## Definition of Done
T086 à T089 faits ; verts : contrat (`check.mjs`, `npm run check -w @cashless/contracts`, `apps/api/test/unit/contracts`),
suites ciblées de l'API (identité, `x-roles-matrix`, `backoffice-isolation`, en série, base du lot), jest du back-office
(`test/ui/staff*`, `test/ui/i18n-*`, `test/server/bff`), typecheck de l'API et du back-office (code de sortie) ;
commit `feat(WP18): …` avec `Décision du porteur : 16/12/2026 A8`, `mark-status`, `align-lane.sh`, `move-task`.
