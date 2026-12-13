---
work_package_id: WP13
title: 'Back-office : ORG-12 servi, PIN des vendeurs, réglages'
dependencies: [WP07, WP09, WP12]
requirement_refs:
- FR-003
- FR-006
- FR-009
- FR-011
- FR-014
- FR-016
- FR-017
- NFR-002
- NFR-006
- SC-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T063, T064, T065, T066]
phase: Phase 4 - Back-office
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/cashier-access/
create_intent: [apps/back-office/test/ui/cashier-access/org12-flow.test.tsx, apps/back-office/test/ui/cashier-access/org12-secrets.test.tsx, apps/back-office/test/ui/vendors/vendors-pin-mode.test.tsx, apps/back-office/test/ui/config/pin-settings.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/cashier-access/cashier-access-dialog.tsx, apps/back-office/src/features/cashier-access/messages.ts, apps/back-office/src/features/cashier-access/messages.fr.json, apps/back-office/src/features/cashier-access/messages.en.json, apps/back-office/src/features/cashier-access/messages.es.json, apps/back-office/src/features/cashier-access/messages.it.json, apps/back-office/src/features/cashier-access/messages.pt.json, apps/back-office/src/features/staff/new-member-dialog.tsx, apps/back-office/src/features/vendors/pin-dialog.tsx, apps/back-office/src/features/vendors/vendors-screen.tsx, apps/back-office/src/features/vendors/messages.ts, apps/back-office/src/features/vendors/messages.fr.json, apps/back-office/src/features/vendors/messages.en.json, apps/back-office/src/features/vendors/messages.es.json, apps/back-office/src/features/vendors/messages.it.json, apps/back-office/src/features/vendors/messages.pt.json, apps/back-office/src/features/config/messages.fr.json, apps/back-office/src/features/config/messages.en.json, apps/back-office/src/features/config/messages.es.json, apps/back-office/src/features/config/messages.it.json, apps/back-office/src/features/config/messages.pt.json, apps/back-office/src/lib/nav/screen-map.json, apps/back-office/test/ui/cashier-access/cashier-access.test.tsx, apps/back-office/test/ui/cashier-access/org12-flow.test.tsx, apps/back-office/test/ui/cashier-access/org12-secrets.test.tsx, apps/back-office/test/ui/vendors/vendors.test.tsx, apps/back-office/test/ui/vendors/vendors-pin-mode.test.tsx, apps/back-office/test/ui/config/pin-settings.test.tsx, apps/back-office/test/ui/nav/nav-model.test.ts, apps/back-office/test/ui/nav/screen-map.test.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP13 : Back-office : ORG-12 servi, PIN des vendeurs, réglages

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E2, E3), §1.1 (`resendCashierAccess` dans §1.2, `unlockVendor`), §1.2 (`createVendor`,
  `setVendorPin`, `VendorCreated`), §7 (ORG-12, `pin-dialog.tsx`) ; `<M>/spec.md` Récits 5 et 6, FR-006, FR-009,
  FR-011, FR-016, SC-004 ; `<M>/research.md` R-26, R-28 ;
- le contrat de WP01 (`packages/contracts/openapi.yaml`, types générés) et le catalogue de l'API
  `apps/api/src/configuration/settings-catalog.ts` (clés `vendor_pin_mode`, `cashier_access_method`, posées par WP01) ;
- le code existant : `apps/back-office/src/features/cashier-access/cashier-access-dialog.tsx`,
  `features/staff/new-member-dialog.tsx` (formulaire, `Credentials`, enchaînement avec `GrantRoleForm`),
  `features/vendors/pin-dialog.tsx` et `vendors-screen.tsx`, `features/config/settings-catalog.ts` (copie typée du
  catalogue, comparée à la source par `test/server/config/settings-catalog.test.ts`),
  `src/lib/nav/screen-map.json` (entrée `ORG-12`), tests `test/ui/cashier-access/`, `test/ui/vendors/`,
  `test/ui/nav/nav-model.test.ts` (ligne 289) et `screen-map.test.ts` (ligne 91).

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E9** : l'accès (code d'activation) se renvoie aussi pour un `SUPERVISOR` ; les libellés disent « personnel du
  guichet » ou distinguent les deux rôles. **E12** : la copie du catalogue est à WP01 (voir T066).

## Objective

ORG-12 passe de « partiel » à « servi » : après la création d'un caissier, l'organisateur voit son code d'activation une
seule fois. Les écrans de vendeurs ne demandent plus de PIN : ils affichent le PIN tiré ou le code d'activation, une
fois, et offrent « Débloquer ». Les deux réglages `vendor_pin_mode` et `cashier_access_method` se règlent à l'écran.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP07, WP09, WP12 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission personnel-droits-01M9R1ES`.

## Répartition avec WP12 (aucun fichier en commun)

WP12 possède `features/staff/` **sauf `new-member-dialog.tsx`** (à toi), les `messages.*.json` du dossier `staff`, la
liste, la fiche, `GrantRoleForm`, `operations.ts`. Tu **n'ajoutes aucune clé** à `staff/messages.*.json` : tes textes
neufs (dont ceux de `NewMemberDialog`) vont dans `cashier-access/messages.*.json` (`useT(CASHIER_ACCESS_MESSAGES)` est
déjà utilisé côté `staff-screen.tsx`). Ne change pas les propriétés exportées de `CashierAccessDialog` ni de
`NewMemberDialog`. WP12 ajoute à `onDone` de `GrantRoleForm` un argument facultatif `{ role, scope_type, scope_id }` :
tu l'utilises. `operations.ts` est à WP12 (`unlockVendor` y est déjà) ; si une opération te manque, c'est une retouche
hors carte déclarée. Les tests existants de `test/ui/staff/` (WP12) qui exercent `NewMemberDialog` et que ton
changement casse sont une retouche hors carte, nommée dans la note.

## Sous-tâches

### T063 — ORG-12 : création du caissier et code affiché une fois (`new-member-dialog.tsx`, `cashier-access-dialog.tsx`)

- Enchaînement décidé en E2 : `createUser` (sans rôle) → `grantRole` (`CASHIER`, portée `EVENT`, via `GrantRoleForm`) →
  `resendCashierAccess`, chaque appel jugé par l'API. Le code vient de la **dernière** étape et seulement en
  `cashier_access_method` = `IN_PERSON` ; en `SMS` ou `EMAIL` l'écran dit « envoyé à … » sans code. Un échec au milieu
  laisse un compte sans code : l'écran propose « renvoyer l'accès » (déjà au `CashierAccessDialog`), jamais de reprise
  silencieuse. Le chemin `createStaffAccount` ne sert plus aux caissiers (E2) ; il reste pour les administrateurs.
- Écritures avec réauthentification récente (`useWrite`) ; clé d'idempotence par étape.
- **Le code vit en mémoire de la page** : jamais dans l'adresse, `localStorage`, `sessionStorage`, un cookie, un
  journal (`console.*`), un titre de page ; effacé à la fermeture du dialogue et au changement d'onglet de l'application.
  Pas d'Échap qui ferme sans avoir montré l'avertissement « ne sera plus affiché » (comportement actuel de `Credentials`).
- Le corps de la réponse de `resendCashierAccess` n'est jamais mis en cache de requêtes partagé (`invalidateQueries`
  seulement ; pas de `setQueryData` avec le code).

### T064 — Carte des écrans (`screen-map.json`) et tests de navigation

- Entrée `ORG-12` : `classement: "servi"`, `route` non nulle (celle de l'écran qui l'ouvre : `/[locale]/staff`, comme
  `ORG-11`), `operations` = `createUser`, `grantRole`, `resendCashierAccess` (retirer `createStaffAccount` si le
  parcours caissier ne l'utilise plus), `manques: []`, `nav: null` (déjà sous ORG-11).
- Mettre à jour `nav-model.test.ts` (ligne 289 : passer de « 20 servis, ORG-12 et OPE-12 partiels » à « 21 servis, OPE-12
  seul partiel ») et `screen-map.test.ts` (ligne 91) ; SC-004 : **6 partiels sur 91** au total, vérifié par un
  comptage dans le test. Si le comptage réel diffère, **signale-le sans le forcer**.

### T065 — Vendeurs (`pin-dialog.tsx`, `vendors-screen.tsx`)

- Création et réinitialisation : plus aucun champ PIN (`VendorCreate.pin` et `VendorPinChange.pin` sont retirés du
  contrat). `GENERATED` : la réponse porte `pin`, affiché **une fois** (même traitement qu'au T063). `SELF_CHOSEN` : la
  réponse porte `activation_code` et `activation_expires_at`, affichés une fois avec la date limite. Le mode vient de
  la configuration résolue (réglage T066) ou de la forme de la réponse ; **ne jamais le deviner côté client**.
- Colonne « État » (`TO_ACTIVATE`, `ACTIVE`, `LOCKED`) et bouton « Débloquer » (`unlockVendor`, sans PIN dans le corps),
  affiché seulement si l'API l'autorise (même principe que WP12 : pas de règle recopiée). Réactiver un vendeur ne
  débloque pas : texte d'aide à jour.

### T066 — Réglages à l'écran, cinq langues (`config/messages.*.json`)

- La **copie** du catalogue (`features/config/settings-catalog.ts`) reçoit `vendor_pin_mode` et
  `cashier_access_method` en **WP01** (fichier de WP01, comparé à l'API par `test/server/config/settings-catalog.test.ts`) :
  ne le modifie pas, vérifie seulement que les deux clés y sont après `merge-deps.sh`. Libellés et
  aides : clés `setting.<clé>.label` et `.help` dans `config/messages.*.json`, fr, en, es, it, pt. Ne pas recopier de
  règle de droit : l'API juge l'écriture.
- Tous les textes neufs du lot en cinq langues (`i18n-translations.test.ts`, `npm run i18n:status` ne tolère aucune
  dette).

## Points de sécurité du lot

- Aucun écart nouveau. Concernés : E3 (réponses de secret transitoires : l'écran ne compte jamais sur un rejeu ; un
  `409` au renvoi de la même clé affiche « déjà utilisé, renvoyez l'accès ») ; NFR-002.
- Tests de borne à écrire (`org12-secrets.test.tsx`) : après affichage puis fermeture, le code est absent du DOM, de
  `window.location`, de `localStorage`, de `sessionStorage` et des appels `console.*` ; le test échoue si le code est
  écrit dans l'un d'eux. Idem pour le PIN tiré d'un vendeur.
- Fichiers à faire relire par une personne : `cashier-access-dialog.tsx` et `pin-dialog.tsx` (affichage d'un secret).

## Tests ciblés à lancer

```
cd apps/back-office
npx jest test/ui/cashier-access test/ui/vendors test/ui/staff test/ui/config test/ui/nav \
  test/server/config test/ui/i18n-translations.test.ts test/ui/i18n-complete.test.ts \
  test/ui/i18n-keys.test.ts --runInBand
npm run i18n:status -w @cashless/back-office
npx tsc --noEmit -p apps/back-office   # depuis la racine : aucune erreur nouvelle hors de test/
```

## Ce que le relecteur doit tenter de casser

Un code d'activation retrouvé dans l'adresse, le stockage, un cookie, un journal, le cache de requêtes ou un nouvel
onglet ; code affiché deux fois ; code affiché en mode `SMS` ou `EMAIL` ; un champ PIN encore présent à la création ou
à la réinitialisation d'un vendeur ; un bouton « Débloquer » affiché sans droit ; ORG-12 « servi » sans route ; copie du
catalogue différente de l'API ; clé de texte manquante en es, it ou pt ; reprise silencieuse après un échec au milieu
de l'enchaînement ; `staff/messages.*.json` modifié par ce lot.

## Definition of Done

- T063 à T066 faits ; tests ciblés verts ; `npx eslint`, `npx prettier --check` propres ; `npx tsc` sans erreur nouvelle.
- Mutation vérifiée pour : code écrit dans le stockage, champ PIN réintroduit, `classement` d'ORG-12.
- Commit `feat(WP13): …` avec la ligne `Co-Authored-By`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
