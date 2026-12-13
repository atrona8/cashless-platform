---
work_package_id: WP10
title: 'Back-office : mon profil, fiche du support, statistiques'
dependencies: [WP04, WP08]
requirement_refs:
- FR-004
- FR-015
- FR-012
- NFR-006
- SC-002
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: fb283c5d11244df375fbfaf4bd491a8d64b02a7c
created_at: '2026-12-12T21:38:58.030051+00:00'
subtasks: [T044, T045, T046, T047, T048, T049]
phase: Phase 5 - Transverse et interface
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/profile/
create_intent: [apps/back-office/src/features/profile/my-profile-screen.tsx, apps/back-office/src/features/profile/support-profile-screen.tsx, apps/back-office/src/features/profile/profile-reminder.tsx, apps/back-office/src/features/audience/audience-screen.tsx, 'apps/back-office/src/app/[locale]/(staff)/account/profile/page.tsx', 'apps/back-office/src/app/[locale]/(staff)/profiles/[kind]/[id]/page.tsx', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/audience/page.tsx']
execution_mode: code_change
model: sonnet
owned_files: [apps/back-office/src/features/profile/**, apps/back-office/src/features/audience/**, apps/back-office/src/server/bff/operations.ts, apps/back-office/src/generated/audit-codes.ts, 'apps/back-office/src/app/[locale]/(staff)/account/profile/**', 'apps/back-office/src/app/[locale]/(staff)/profiles/**', 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/audience/**', apps/back-office/test/ui/profile/**]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP10 : Back-office : mon profil, fiche du support, statistiques

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E3), §2 ; `<M>/spec.md` récits 1, 2, 4, 5, FR-004, FR-015 ; le contrat fusionné
  (`openapi.yaml`, 23 opérations) et `apps/back-office/src/lib/api/types.ts` (WP04) ;
- relais : `apps/back-office/src/server/bff/operations.ts` (en-tête : liste fermée, `upstream` PUT/DELETE, `get`,
  `post`, `maxBodyBytes`, `idempotent`, `write`) et `src/app/api/bff/[operation]/route.ts` ;
- écrans modèles : `src/features/account/account-screen.tsx` (Mon compte), `src/features/staff/staff-screen.tsx` et
  `new-member-dialog.tsx` (dialogue, écriture par `use-write.ts`, clé d'idempotence), `src/features/customer-wallet/`
  (fiche d'un festivalier), un écran d'événement (`src/app/[locale]/(staff)/events/[eventId]/`), la coque
  `src/app/[locale]/(staff)/shell/` et `layout.tsx` ;
- langues : `src/features/*/messages.{fr,en,es,it,pt}.json` et `messages.ts`, `test/ui/i18n-translations.test.ts`,
  `npm run i18n:status -w @cashless/back-office` ; codes d'audit : `scripts/gen-audit-codes.mjs`.

## Objective

Le personnel voit et complète son profil (avec vérification du numéro) depuis « Mon compte », reçoit une invitation
**non bloquante** tant qu'il est incomplet ; le support ouvre la fiche d'un festivalier ou d'un membre du personnel ;
l'organisateur voit la grille de son événement. Cinq langues.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP04 et WP08 : `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouches hors carte admises (une ligne ou un lien chacune) : la coque (`shell/`) pour monter
  `ProfileReminder` ; `account-screen.tsx` (lien « Mon profil ») ; `customer-wallet-screen.tsx` et `staff-screen.tsx`
  (lien « Profil » vers la fiche du support, visible seulement si le rôle l'autorise : `operation-roles.ts`) ; l'écran
  de l'événement (lien « Public »). Un lien n'accorde rien : l'API juge.
- Le relais ne relaie que du JSON : la photo arrive en `data_base64` (E3) et s'affiche par une URL `data:` ; aucune
  photo n'est mise en cache ni journalisée (`log.ts`).
- Les opérations `/me/*` du festivalier **ne** sont **pas** relayées (app festivalier hors dépôt) : 16 opérations au
  relais (7 du personnel, 8 du support, 1 statistique), pas 23.
- Aucune donnée du profil dans une URL du back-office : la fiche du support prend `kind` (`customer`, `staff`), `id`
  et, pour `PLATFORM_ADMIN`, le prestataire en paramètre de requête (`?operator=<uuid>`), tous opaques.

## Subtask T044 : relais

- Ajoute les 16 opérations à `operations.ts` : PUT/DELETE par `upstream`, `idempotent` et `write` sur les écritures,
  `maxBodyBytes: 3_145_728` sur les deux dépôts de photo (seules exceptions à 16 Kio, avec `importDeviceJournal`) ;
  mets à jour le décompte de l'en-tête et les tests du relais qui l'épinglent.

## Subtask T045 : « Mon profil »

- Page `account/profile` : formulaire date de naissance (sélecteur de date, pas d'avenir), sexe (3 choix, « Ne
  souhaite pas répondre »), ville, quartier ; photo : dépôt (JPEG ou PNG, ≤ 2 Mio vérifiés côté client avant envoi),
  aperçu, suppression ; numéro : saisie, envoi du code, saisie du code, états d'erreur (`OTP_INVALID`,
  `OTP_RATE_LIMITED` avec délai, `PHONE_UNAVAILABLE`).

## Subtask T046 : invitation non bloquante

- `ProfileReminder` dans la coque : lit `getMyStaffUserProfile` une fois par session ; si `complete` est faux, bandeau
  discret avec lien vers « Mon profil » et bouton « Plus tard » (masqué pour la session) ; **aucun écran n'est
  bloqué** ; erreur de lecture : rien n'est affiché.

## Subtask T047 : fiche du support

- `profiles/[kind]/[id]` : profil, numéro, photo ; mention « Cette consultation est enregistrée » avant
  l'affichage ; `PLATFORM_ADMIN` → opérations `getOperator*` avec `?operator=` ; 404 → « Profil introuvable ».

## Subtask T048 : statistiques

- `events/[eventId]/audience` : tableau 6 tranches × 3 sexes, case masquée affichée « < 5 » (jamais 0), date de
  référence, **aucun total** ni graphique qui en recompose un ; export CSV seulement s'il reprend la même grille.

## Subtask T049 : langues, codes d'audit, tests

- Textes en fr, en, es, it, pt (`messages.*.json` des deux nouvelles fonctions) ; `npm run i18n:status` sans clé
  manquante ; `PROFILE_VIEWED` et `PROFILE_PHOTO_VIEWED` libellés dans l'écran d'audit après
  `node scripts/gen-audit-codes.mjs` (régénère `audit-codes.ts`).
- `test/ui/profile/` : formulaire (validation de la date future, des choix), invitation masquée puis absente quand
  complet, aucun blocage de navigation, fiche du support (mention, photo), grille (« < 5 », pas de total), lien du
  support absent pour un rôle non autorisé.

## Definition of Done

- `npx jest` des tests du lot et `test/ui/i18n-*.test.ts` verts ; tests du relais verts ; typecheck du back-office à
  0 ; eslint, prettier. Commit, `mark-status T044 … T049`, `align-lane`, `move-task --to for_review`.

## Reviewer Guidance

- Une opération relayée hors des 16 ? Une donnée du profil dans une URL, un journal du relais ? Un écran bloqué par
  un profil incomplet ? Un total dans la grille ? Une clé manquante dans une langue ?
