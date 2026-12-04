---
work_package_id: WP04
title: Relais des écritures (51 opérations) et client d'écriture
dependencies: [WP01, WP02]
requirement_refs:
- FR-016
- FR-017
- NFR-002
- C-001
- C-006
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: ed063a0d73cfce6c3dd4f9a94c343b4fbba4a933
created_at: '2026-12-04T15:30:21.077513+00:00'
subtasks: [T017, T018, T019, T020, T021, T022]
phase: Phase 1 - Socle de sécurité
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent:
- apps/back-office/src/server/bff/write-guard.ts
- apps/back-office/src/lib/api/use-write.ts
- apps/back-office/src/components/write-dialog.tsx
- apps/back-office/src/components/reauth-prompt.tsx
- apps/back-office/test/server/bff/write-guard.test.ts
- apps/back-office/test/server/bff/operations-list.test.ts
- apps/back-office/test/server/bff/route-write.test.ts
- apps/back-office/test/ui/socle/use-write.test.tsx
- apps/back-office/test/ui/socle/write-dialog.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/bff/**
- apps/back-office/src/app/api/bff/**
- apps/back-office/src/lib/api/**
- apps/back-office/src/components/write-dialog.tsx
- apps/back-office/src/components/reauth-prompt.tsx
- apps/back-office/src/i18n/**
- apps/back-office/src/features/anomalies/**
- apps/back-office/test/server/bff/**
- apps/back-office/test/ui/socle/**
- apps/back-office/test/ui/anomalies/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Relais des écritures et client d'écriture

`<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-ecritures-01M90MS5`, `<R>` = racine du dépôt.

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1 (`StaffSession.authTime`, magasin asynchrone), §2 (`isRecentAuth`, message
  `bo-reauth-done`), §4 (fait foi : registre, ordre des contrôles, `useWrite`, `WriteDialog`) et §6 (ligne WP04) ;
- `<M>/contracts/bff-operations.md` en entier (les 27 opérations ajoutées, réponses propres) ;
  `<M>/contracts/session.md` (§ Authentification récente) ; `<M>/research.md` R-07 ; `<M>/spec.md` : FR-016,
  FR-017, NFR-002, C-001, C-006 ;
- le code à étendre : `<A>/src/server/bff/{operations,validate,log}.ts`, `<A>/src/app/api/bff/[operation]/route.ts`,
  `<A>/src/lib/api/{types,bff-client}.ts`, `<A>/src/features/anomalies/classify-dialog.tsx`,
  `<A>/src/generated/operation-roles.ts`, `<A>/test/server/bff/*.test.ts`, `<A>/src/i18n/common.*.json` ;
- `packages/contracts/openapi.yaml` : seulement les 27 opérations ajoutées, par `grep -n "operationId: <nom>"`.

## Objective

`/api/bff/{operationId}` relaie **les 51 opérations de la liste, et seulement elles** ; toute écriture exige une
authentification de moins de 5 min (sinon `401 REAUTH_REQUIRED`, sans appel à l'API) et une clé d'idempotence ; le
client dispose de `useWrite` (une clé par action, reprise après réauthentification) et de `WriteDialog` que les lots
05 à 11 utiliseront. Le relais ne juge d'aucun droit (l'API juge, NFR-002). Lot de sécurité : chaque contrôle a son
test et sa mutation.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP01 et
  WP02 : fusionner leurs branches dans la lane (script de la fiche commune) puis `npm ci --prefer-offline`.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-ecritures-01M90MS5`.
- Les lots 05 à 11 partent de ce lot : aucun nom de `interfaces.md` §4 ne change sans le signaler.

## Subtask T017 — Liste fermée étendue à 51 opérations, corps CSV

- **But** : registre à 51 entrées (24 du premier lot + les 27 de `contracts/bff-operations.md`), champs `write` et
  `body` de `interfaces.md` §4.
- **Fichiers** : `<A>/src/server/bff/operations.ts`, `validate.ts`, `<A>/src/lib/api/types.ts` (`BffOperationId` étendu),
  `<A>/src/generated/operation-roles.ts` régénéré par `npm run gen:roles -w @cashless/back-office` (jamais à la main, C-006).
- **Points précis** :
  - Méthode, chemin, paramètres de chemin (UUID) et de requête admis relevés du contrat `openapi.yaml`, pas devinés.
    Les paramètres de requête non listés sont ignorés (pas transmis).
  - Toute opération `POST` de la liste : `idempotent: true` et `write: true`, **sauf** `searchCustomerByPhone`
    (lecture par POST, inchangée). `recoverMedia` : `body: 'none'`. `importAccountStatement` : `body: 'csv'`, requête
    `source`, `statement_date`, `closing_balance` seulement. Corps JSON des autres : ≤ 16 Kio. Les opérations
    `createKycVerification` : corps **jamais journalisé** (`log.ts`).
  - `classifyAnomaly` reçoit `write: true` (elle passe sous la garde).
  - `test/server/bff/operations-list.test.ts` : **égalité exacte** entre les clés du registre et la liste des 51 noms de
    `contracts/bff-operations.md` (24 + 27, lue dans le fichier ou recopiée en dur et comparée), plus cohérence de
    chaque nouvelle entrée avec `openapi.yaml` (comme `operations-contract.test.ts`) ; le test échoue si une opération
    est ajoutée ou retirée sans mise à jour du contrat (C-001).
- **Validation** : `operations-contract.test.ts` étendu et `operations-list.test.ts` verts.

## Subtask T018 — Garde de réauthentification récente dans le relais

- **But** : `write-guard.ts` (`checkWrite`) et son insertion dans le relais à la bonne place.
- **Fichiers** : `<A>/src/server/bff/write-guard.ts`, `<A>/src/app/api/bff/[operation]/route.ts`.
- **Points précis** : **ordre exact** de `interfaces.md` §4 pour une écriture : opération connue → méthode → session →
  **réauthentification récente** → clé d'idempotence → corps (JSON ≤ 16 Kio ; CSV ≤ 1 Mio et
  `content-type: text/csv`) → appel API. `checkWrite` rend `{ ok: false, code: 'REAUTH_REQUIRED' }` si
  `!isRecentAuth(session.authTime, now)` (importé de WP02) ; le relais répond alors `401` en problème JSON
  `{ status: 401, code: 'REAUTH_REQUIRED' }` **sans appel à l'API** ni lecture du corps. Les lectures (`GET`, et
  `searchCustomerByPhone`) ne passent pas par cette garde. Les autres réponses propres (`SESSION_EXPIRED`,
  `VALIDATION_FAILED`, `NOT_FOUND`) restent celles de `contracts/bff-operations.md`.
  Corps CSV : lire en flux avec borne dure (arrêter à 1 Mio + 1 octet, ne pas lire sans fin) ; `Content-Length` absent
  ou faux ne contourne pas la borne. Clé d'idempotence : format UUID attendu comme au premier lot.
  Les `await` ajoutés par WP01 dans ce fichier restent ; ne rien en retirer.
- **Validation** : `write-guard.test.ts` et `route-write.test.ts` (T022).

## Subtask T019 — Client : types, `bffPost` CSV, `useWrite`, fenêtre de réauthentification

- **But** : selon `interfaces.md` §4 : `bffPost` accepte `opts.csv?: string` ; une `ApiFailure` de code
  `REAUTH_REQUIRED` est levée telle quelle ; `use-write.ts` (nouveau) avec `newIdempotencyKey` (déplacée de
  `classify-dialog.tsx`, même code), `WriteState`, `useWrite`.
- **Fichiers** : `<A>/src/lib/api/{bff-client,types}.ts`, `<A>/src/lib/api/use-write.ts`.
- **Points précis** : la clé est créée **au montage** et gardée pour tous les essais (double clic et nouvel essai
  après coupure ne produisent qu'une écriture, FR-017) ; `submit()` ignore un second appel tant que `pending` ;
  `REAUTH_REQUIRED` → `reauthenticate()` ouvre `window.open('/auth/reauth', …)` **dans le même geste** que le clic
  (sinon le navigateur bloque) ; sur blocage (`null`) → `needsReauth = true` ; l'écoute `message` n'accepte que
  `event.origin === location.origin` **et** `data.type === 'bo-reauth-done'` ; à réception, relance `submit()` avec la
  **même clé** ; ne stocker aucun jeton ni aucune donnée de formulaire hors de l'état du composant ; retirer l'écouteur
  au démontage.
- **Validation** : `use-write.test.tsx`.

## Subtask T020 — Composants `WriteDialog` et `ReauthPrompt`, messages communs

- **But** : dialogue générique et bouton de réauthentification selon `interfaces.md` §4.
- **Fichiers** : `<A>/src/components/write-dialog.tsx`, `<A>/src/components/reauth-prompt.tsx`,
  `<A>/src/i18n/common.fr.json` et `common.en.json` (clés `write.*` et libellés de menu `nav.media`, `nav.config`, `nav.psp` ; `write.*` : confirmer, annuler, motif, note obligatoire,
  réauthentification, session fermée).
- **Points précis** : props : titre, résumé, champ motif/note (optionnel ou obligatoire), confirmation `destructive`
  possible, erreurs par champ, `useWrite` branché ; le bouton de confirmation est désactivé pendant `pending` ; motif
  obligatoire vide → erreur locale, **aucun appel**. Les erreurs de l'API s'affichent via `ApiFailure` sans HTML
  injecté (texte seulement). Les lots 05 à 11 apportent leurs propres textes ; ici seulement les clés communes, FR et EN
  complets (NFR-004). Accessibilité : focus piégé dans le dialogue, `Échap` annule, rôle `dialog`.
- **Validation** : `write-dialog.test.tsx` (FR et EN).

## Subtask T021 — Classement d'anomalie passé à `useWrite`

- **But** : `classify-dialog.tsx` utilise `useWrite` et `newIdempotencyKey` du nouveau module, même comportement
  visible ; la copie locale de `newIdempotencyKey` est supprimée.
- **Fichiers** : `<A>/src/features/anomalies/classify-dialog.tsx`, `<A>/test/ui/anomalies/**`.
- **Validation** : tests existants des anomalies verts + un cas « authentification ancienne → invite de
  réauthentification, puis reprise avec la même clé ».

## Subtask T022 — Tests du relais et du client d'écriture

- **Fichiers** : `test/server/bff/{write-guard,operations-list,route-write}.test.ts`, `test/ui/socle/{use-write,write-dialog}.test.tsx`.
- **Points précis** (un test et une mutation par contrôle) : écriture avec `authTime` à 301 s → `401 REAUTH_REQUIRED`
  et `callApi` **non appelé** ; à 299 s → relayée ; ordre des contrôles (opération inconnue avant session, session
  avant réauthentification, réauthentification avant clé d'idempotence, clé avant corps) ; écriture sans clé →
  `VALIDATION_FAILED` sans appel ; opération hors liste → `404`, mauvaise méthode → `404` ; JSON de 17 Kio et CSV de
  1 Mio + 1 octet refusés sans appel ; CSV sans `content-type: text/csv` refusé ; lecture non soumise à la garde ;
  aucun en-tête `Authorization` ni jeton dans une réponse au navigateur (NFR-001) ; `useWrite` : même clé à
  l'essai suivant la réauthentification, message d'une autre origine ignoré, fenêtre bloquée → `needsReauth`.
- **Validation** : « Tests ciblés ».

## Points de sécurité

- **Règle 1** : tout écart qui affaiblit la sécurité (opération ajoutée hors contrat, garde déplacée après la lecture
  du corps ou après l'appel, clé d'idempotence facultative, borne de corps relevée, `postMessage` accepté de toute
  origine, jeton exposé au client) est soumis au porteur **avant d'être codé** ; arrêter ce point, continuer le reste.
  Une opération manquante pour un écran se signale à l'orchestrateur, elle ne s'ajoute pas ici (C-001).
- **Règle 2** : aucun faux. L'ordre des contrôles et la liste fermée sont les mêmes en toute configuration.
- **Règle 3** : aucun écart attendu ; tout écart accepté est consigné par WP13 et épinglé par un test.
- **Règle 4 — à faire relire par une personne** : `src/app/api/bff/**`, `src/server/bff/**` (relais : ce qui part
  vers l'API, jetons), `src/lib/api/use-write.ts` (fenêtre, `postMessage`).

## Tests ciblés

```
cd apps/back-office
npm run gen:roles -w @cashless/back-office && git diff --stat src/generated
npx jest --selectProjects server test/server/bff
npx jest --selectProjects ui test/ui/socle test/ui/anomalies
npm run typecheck -w @cashless/back-office
```

(Le nom du projet Jest `ui` est celui de `jest.config.cjs` ; adapter s'il diffère.)

## Definition of Done

- [ ] T017 à T022 faits ; `interfaces.md` §4 respecté nom pour nom (divergence signalée dans la note).
- [ ] 51 opérations, test d'égalité avec `contracts/bff-operations.md` ; aucune opération hors contrat.
- [ ] Écriture ancienne : `401 REAUTH_REQUIRED` sans appel API ; clé d'idempotence obligatoire ; bornes 16 Kio / 1 Mio.
- [ ] `useWrite` : une clé par action ; reprise après réauthentification avec la même clé ; origine vérifiée.
- [ ] `classifyAnomaly` sous la garde ; messages `write.*` FR et EN ; carte des rôles régénérée, pas éditée.
- [ ] Note du lot : fichiers à relire, aucun écart non soumis.

## Ce que le relecteur doit casser

- Écrire avec une session dont `authTime` a 301 s : `401 REAUTH_REQUIRED`, vérifier que l'API simulée n'a reçu **aucun**
  appel. Même chose avec `authTime` absent ou dans le futur.
- Écrire sans `Idempotency-Key`, ou avec une clé non UUID : refus avant l'API. Rejouer deux fois la même action avec la
  même clé (double clic) : une seule écriture côté API simulée.
- Appeler une opération hors liste (`/api/bff/deleteEverything`, un `operationId` du contrat non listé), ou `GET` sur une
  écriture : `404`.
- Envoyer un CSV de 1 Mio + 1 octet, avec `Content-Length` mensonger, en `application/json`, en flux sans fin : refus
  borné, pas d'épuisement mémoire. JSON de 17 Kio : refus.
- Ajouter une opération au registre sans toucher au contrat : le test d'égalité doit échouer. Retirer `write: true` de
  `blacklistMedia` ou de `classifyAnomaly` : un test doit échouer.
- Envoyer un `message` d'une autre origine ou d'un autre `type` à la page : aucune relance. Chercher un jeton dans
  l'état ou le stockage du navigateur pendant la réauthentification.
- Mutation : déplacer `checkWrite` après la lecture du corps ou après `callApi` : un test d'ordre doit échouer.
