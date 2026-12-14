---
work_package_id: WP12
title: 'Back-office : écran Utilisateurs selon « qui gère qui »'
dependencies: [WP01, WP04, WP05]
requirement_refs:
- FR-001
- FR-002
- FR-004
- FR-005
- FR-006
- FR-007
- FR-009
- FR-014
- FR-018
- NFR-006
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 5fa22e271e9a14d43cafad02d4f73660f8d71ddc
created_at: '2026-12-14T10:41:33.411998+00:00'
subtasks: [T058, T059, T060, T061, T062]
phase: Phase 4 - Back-office
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/staff/
create_intent: [apps/back-office/src/features/staff/user-detail.tsx, apps/back-office/src/features/staff/user-actions.tsx, apps/back-office/test/ui/staff/staff-managed.test.tsx, apps/back-office/test/ui/staff/staff-detail.test.tsx, apps/back-office/test/server/bff/added-e.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/staff/staff-screen.tsx, apps/back-office/src/features/staff/grant-role-dialog.tsx, apps/back-office/src/features/staff/role-scope.ts, apps/back-office/src/features/staff/user-detail.tsx, apps/back-office/src/features/staff/user-actions.tsx, apps/back-office/src/features/staff/messages.ts, apps/back-office/src/features/staff/messages.fr.json, apps/back-office/src/features/staff/messages.en.json, apps/back-office/src/features/staff/messages.es.json, apps/back-office/src/features/staff/messages.it.json, apps/back-office/src/features/staff/messages.pt.json, apps/back-office/src/server/bff/operations.ts, apps/back-office/test/server/bff/added-e.ts, apps/back-office/test/ui/staff/staff.test.tsx, apps/back-office/test/ui/staff/staff-coherence.test.tsx, apps/back-office/test/ui/staff/staff-tous-roles.test.tsx, apps/back-office/test/ui/staff/staff-managed.test.tsx, apps/back-office/test/ui/staff/staff-detail.test.tsx]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP12 : Back-office : écran Utilisateurs selon « qui gère qui »

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E5), §1.1 (`enableUser`, `unlockVendor`, `unlockCashier`), §1.2 (`listUsers`, `getUser`,
  `disableUser`, `grantRole`), §2 (table complète : c'est elle que le test de cohérence rejoue), §7 ;
- `<M>/spec.md` Récits 1 à 4, FR-004, FR-005, FR-018 ; `<M>/research.md` R-27 ; `<M>/contracts/openapi-additions.yaml`
  (formes de `StaffUser`, `UserAuditEntry`) ;
- le contrat modifié par WP01 : `packages/contracts/openapi.yaml` (fusionné par `merge-deps.sh`) et les types
  générés ; `apps/back-office/src/generated/operation-roles.ts` (généré, ne pas toucher) ;
- le code existant : `apps/back-office/src/features/staff/` (`staff-screen.tsx`, `grant-role-dialog.tsx`,
  `role-scope.ts`, `messages.ts`), `src/server/bff/operations.ts` (formes `get(...)`, `post(...)`, lignes de
  `listUsers`, `grantRole`, `resendCashierAccess`), `src/features/operator-admins/operator-admins-screen.tsx` (importe
  `role-scope.ts`), tests `test/ui/staff/*.test.tsx`, `test/server/bff/added-14m.ts` (modèle d'une liste d'ajouts) et
  `operations-contract.test.ts`.

## Objective

L'écran « Utilisateurs » de chaque niveau (SPEC 2.0 §3.2) liste la descendance de l'administrateur, marque chaque
personne « géré par moi » ou « lecture seule », ouvre une fiche (rôles, état, dernières actions d'audit) et n'affiche un
bouton que si l'API l'autorise. La règle vit **seulement** dans l'API (E5) : le back-office lit `managed`, `can_disable`
et `role_assignments[].managed`, il ne recopie plus `GRANTERS`.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP01, WP04, WP05 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission personnel-droits-01M9R1ES`.

## Répartition avec WP13 (aucun fichier en commun)

WP12 possède `features/staff/` **sauf** `new-member-dialog.tsx` (WP13), les cinq `messages.*.json` du dossier `staff` et
`operations.ts`. WP13 possède `features/cashier-access/` (dont `CashierAccessDialog`), `features/vendors/`,
`screen-map.json`, `config/`. **Ne change pas** les propriétés de `CashierAccessDialog` ni de `NewMemberDialog` : WP13
les réécrit à l'intérieur ; tu continues de les importer comme aujourd'hui. Les textes neufs de ton lot vont dans
`staff/messages.*.json`.

## Sous-tâches

### T058 — Liste « Utilisateurs » (`staff-screen.tsx`)

- Colonne d'état par personne : « Géré par moi » (`managed`) ou « Lecture seule » ; filtres : tous, géré par moi,
  lecture seule, rôle, état (active, désactivée). Les filtres sont **locaux** à la page chargée ; la pagination reste
  celle de l'API. Les personnes hors descendance n'arrivent pas : ne rien deviner côté client.
- Chaque attribution (`role_assignments[]`) affiche son rôle, sa portée et un repère « lecture seule » si
  `managed` est faux. Supprimer toute logique qui déduit un droit du rôle de la personne connectée.

### T059 — Fiche d'une personne (`user-detail.tsx`, à créer)

- Panneau ou page ouverte depuis la liste : `getUser` (relais, voir T060) ; identité, état, rôles et portées,
  `recent_audit` (10 lignes : action traduite, date, auteur affiché ; **jamais** de `before`/`after`). Une `404` affiche
  le même texte « Personne introuvable » que l'identifiant inventé (pas d'oracle côté écran).

### T060 — Actions et relais (`user-actions.tsx`, `operations.ts`)

- Boutons : Désactiver (`can_disable`), Réactiver (compte `DISABLED` et `managed`), Retirer un rôle (`managed` de
  l'attribution), Renvoyer l'accès (existant), Débloquer le caissier (`unlockCashier`), Débloquer le vendeur
  (`unlockVendor`). **Aucun bouton n'est affiché ni activé sans que l'API l'autorise.** Une action qui échoue en
  `403` affiche le message du code (`USER_HAS_OTHER_MANAGERS` : texte sans lister d'autres rôles).
- Écritures : réauthentification récente (`useWrite`, `needsReauth`, comme les écrans existants) ; clé d'idempotence par
  action ; **aucun PIN ni code saisi ici** (le déblocage ne touche pas au PIN).
- `operations.ts` : ajouter `getUser`, `disableUser`, `enableUser`, `unlockVendor`, `unlockCashier` (chemins de
  `interfaces.md` §1.1 et openapi) ; **ne pas** relayer `activateCashier`, `createStaffSession`, `createApprovalToken`,
  `activateVendor`, `changeVendorPin` (terminal seul). `test/server/bff/added-e.ts` (à créer, forme de `added-14m.ts`)
  liste ces ajouts pour les tests de contrat ; si `operations-contract.test.ts` ou `operations-list.test.ts` demandent
  un enregistrement, c'est une retouche hors carte déclarée.

### T061 — Dialogue d'attribution (`grant-role-dialog.tsx`, `role-scope.ts`)

- N'offre que ce que l'API accepte à l'administrateur : **niveau direct seulement**, `SUPERVISOR` et `CASHIER` en
  portée `EVENT` (un événement à la fois, pas d'événement `CLOSED`), `ORGANIZER` jamais proposée. Les rôles proposés
  viennent d'une table d'**affichage** minimale par rôle de l'administrateur (miroir lisible de §2) ; `role-scope.ts` ne
  contient plus `GRANTERS` ni `canManageAssignment` (libellés et portées d'affichage seulement). Garder les exports
  utilisés par `operator-admins-screen.tsx` (ou, à défaut, une retouche hors carte d'une ligne, déclarée).
- `GrantRoleForm` reste utilisé par `NewMemberDialog` (WP13) avec ses propriétés actuelles (`userId`, `heading`,
  `cancelLabel`, `onDone`, `onCancel`, `onBusy`). Seul ajout permis, rétrocompatible : `onDone` reçoit en argument
  facultatif `{ role, scope_type, scope_id }` de l'attribution réussie, pour que WP13 enchaîne `resendCashierAccess`
  quand le rôle est `CASHIER`. Ne casse aucun appel existant.
- Les refus de l'API (`403`, `409` pour `CASHIER` et `SUPERVISOR` du même événement, `422`) s'affichent par code.

### T062 — Cinq langues et test de cohérence (`messages.*.json`, `staff-coherence.test.tsx`)

- Toute clé nouvelle existe en fr, en, es, it, pt (`i18n-translations.test.ts` échoue sinon) ; valeurs non vides.
- `staff-coherence.test.tsx` (à étendre) rejoue la table §2 : pour chaque couple (administrateur, cible) et chaque
  action, **présence du bouton = autorisation de l'API** (réponse simulée fondée sur `managed` et `can_disable`) ; un
  bouton affiché pour une action refusée, ou caché pour une action permise, fait échouer le test (FR-018).
  `staff-managed.test.tsx` : liste, filtres, lecture seule sans bouton. `staff-detail.test.tsx` : fiche, `404`, audit.

## Points de sécurité du lot

- Aucun écart nouveau. Le contrôle reste dans l'API ; l'écran ne fait que refléter. Test de borne : aucune
  duplication de la règle (`grep` du test sur `GRANTERS` dans `apps/back-office/src` = 0) ; ce test échoue si elle
  revient (E5).
- Aucun secret : ni code, ni PIN, ni jeton affiché ou stocké par ce lot ; rien dans l'adresse ni le stockage du
  navigateur.
- Fichiers à faire relire par une personne : aucun (aucun contrôle d'accès n'est décidé ici).

## Tests ciblés à lancer

```
cd apps/back-office
npx jest test/ui/staff test/ui/i18n-translations.test.ts test/ui/i18n-complete.test.ts \
  test/ui/i18n-keys.test.ts test/server/bff --runInBand
npm run i18n:status -w @cashless/back-office
npx tsc --noEmit -p apps/back-office   # depuis la racine : aucune erreur nouvelle hors de test/
```

## Ce que le relecteur doit tenter de casser

Un bouton présent pour une action que l'API refuse (couple de la table §2) ; un bouton absent pour une action permise ;
`OPERATOR_ADMIN` qui voit « Géré par moi » sur un `CASHIER` ; portée `ORGANIZER` proposée pour `SUPERVISOR` ou
`CASHIER` ; une personne qui se voit des boutons sur elle-même ; un `403` `USER_HAS_OTHER_MANAGERS` qui liste d'autres
rôles ; un `404` de fiche différent d'un identifiant inventé ; `recent_audit` qui montre `before`/`after` ; relais d'une
opération de terminal ; clé de texte absente dans une des cinq langues ; `GRANTERS` recopié.

## Definition of Done

- T058 à T062 faits ; tests ciblés verts ; `npx eslint`, `npx prettier --check` propres ; `npx tsc` sans erreur nouvelle.
- Mutation vérifiée pour : bouton affiché sans `managed`, portée `ORGANIZER` proposée, relais d'une opération de terminal.
- Commit `feat(WP12): …` avec la ligne `Co-Authored-By`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
