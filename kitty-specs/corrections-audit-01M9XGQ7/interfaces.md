# Interfaces entre lots : mission AU (`corrections-audit-01M9XGQ7`)

**Fait foi** sur les noms, chemins, routes, signatures, la répartition des fichiers communs et les arbitrages entre lots.
Un écart se signale dans la note du lot ; il ne se tranche jamais en silence. Ordre de priorité dans la mission :
`interfaces.md` > `data-model.md`, `research.md` > prompts des lots. `BO/` = `apps/back-office/`, `API/` = `apps/api/`,
`M/` = `packages/ledger-sql/migrations/`.

## 0. Arbitrages décidés aux tâches (orchestrateur, 15/12/2026)

- **A1 — Déjà livré par la reprise de la PR #68 (IC-00, `85ea7eacc`)** : FR-001 ; FR-013 (catalogue, AU-5) ; FR-006
  (coque : connexion perdue, session expirée, `offline-boundary.tsx`) ; FR-002 et FR-003 sur PLT-03, OPE-04 et ORG-07
  (`BO/src/features/staff/entity-admins.tsx`, invitation par lien, renvoi, retrait, réactivation) ; menu en 7 thèmes
  (FR-004, en partie) ; règlement, clôture et plafonds hors ligne à deux **côté API** (AU-1, `202`, action
  `OFFLINE_LIMITS_CHANGE`) ; bloc « terminaux à remonter » (`BO/src/features/closing/device-sync.tsx`, monté dans
  `status-transition.tsx` avant `RECONCILING` et `SETTLING`). Les lots **ne refont pas** ce qui existe : ils le
  vérifient et comblent l'écart nommé dans leur prompt. Reste de FR-002/FR-003 : MCH-08 (`MERCHANT_ADMIN`), dans WP10.
- **A2 — Relais du BFF : WP06 seul** modifie `BO/src/server/bff/operations.ts` et `BO/src/server/bff/validate.ts`. Il
  relaie **toutes** les opérations du §1 en une fois. Les lots d'écrans appellent ces opérations par leur nom, sans
  toucher au relais. Une opération manquante au §1 se signale ; elle ne s'ajoute pas hors de WP06.
- **A3 — Navigation : WP07 seul** modifie `BO/src/lib/nav/screen-map.json`, `nav-model.ts`, `screen-map.ts` et
  `profile.ts`. Chaque lot d'écran crée **sa** route (`BO/src/app/[locale]/(staff)/…/page.tsx`) et donne dans sa note
  l'identifiant d'écran, la route et les rôles ; WP07 les inscrit. Les routes nouvelles sont fixées au §3.
- **A4 — Fiches et maquettes : WP01 seul** modifie `docs/maquettes-backoffice-v2/**` (`screens.json`, `carte-ecrans.md`,
  carte PDF, `html/`, `png/`). Les lots d'écrans suivent la fiche ; un écart d'écran se signale.
- **A5 — Contrat : WP05 seul** modifie `packages/contracts/**`, `tools/contract-stability/**` et
  `BO/src/generated/operation-roles.ts` (régénéré). Seul changement admis : `x-roles` de `listVendors` et `getVendor`
  (C-002, `contracts/x-roles-vendors.md`). Tout autre besoin de contrat se signale au porteur.
- **A6 — Base : WP02 seul** écrit une migration : `M/0134_audit_corrections.sql`. Droits dans
  `packages/ledger-sql/post-roles.sql` (ajout **en fin de fichier**), pgTAP `packages/ledger-sql/tests/tests_au_corrections.sql`.
  Aucune migration ne nomme un rôle `cashless_*`. Aucun SQLSTATE nouveau (les refus réutilisent `CL001`).
- **A7 — Travailleur de rapprochement : WP03 seul** modifie `API/src/identity/staff-mirror/staff-mirror-reconcile.worker.ts`,
  `staff-mirror.ts`, `terminal-identity.ts`, `user-lifecycle.service.ts` et `identity-accounts.ts`.
- **A8 — Marque « à synchroniser » (FR-024) non exposée au contrat** : C-002 interdit d'ajouter un champ à `StaffUser`.
  L'échec reste visible par l'alerte d'exploitation existante (`ops_alert`, déjà écrite par `user-lifecycle.service.ts`)
  jusqu'au rattrapage, qui écrit une ligne d'audit `USER_KC_SYNC_RECOVERED` (code ajouté par WP03 au registre
  `audit.service.ts`, puis `BO/src/generated/audit-codes.ts` régénéré par WP03 ; libellés d'audit du back-office par
  WP15). Les codes d'audit ne sont pas une énumération du contrat : C-002 est respecté. L'affichage dans la fiche de la
  personne demande un champ de contrat : **question au porteur**, notée par WP03, rien de codé.
- **A9 — Écran du grand livre de l'app (FR-010)** : le contrat n'a aucune opération d'action de la mission H au
  15/12/2026. OPE-12 reste en lecture seule avec le message « Les actions arrivent avec la mission H » (5 langues) ;
  aucune action n'est codée. FR-010 est livré sous cette forme (spec, Hypothèses).
- **A10 — Justificatif (FR-009)** : `getOperatorPayoutJustification` rend `403` au `PLATFORM_ADMIN` (OP-N237, gardé par
  F ou P). Le lien « Justificatif » est affiché dans OPE-09 (`OPERATOR_ADMIN`) et **masqué** dans PLT-07 tant
  qu'OP-N237 est ouvert ; un test le prouve.
- **A11 — Secrets du terrain** : la réponse de `issueClaimCodeOrder` (fichier pour l'imprimeur) n'est **jamais** gardée
  dans un état React persistant, le stockage du navigateur, l'URL ni un journal : téléchargement immédiat
  (`Blob` + lien temporaire révoqué), puis oubli ; un second appel rend `409` (afficher « codes déjà commandés »). Le
  CSV de `importClaimCodeAssociations` part en corps `csv` et n'est jamais relu ni affiché.
- **A12 — Textes** : chaque lot écrit ses textes dans les `messages.*.json` **de ses dossiers** (fr, en, es, it, pt).
  Les fichiers communs `BO/src/i18n/*.json` (erreurs, coque) appartiennent à WP08. Les libellés d'audit
  (`BO/src/features/operator-audit/messages.*.json`) appartiennent à WP15.
- **A13 — Documents de consignation** : `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, le rapport d'audit et
  `apps/api/test/integration/invariants-cloture/consignation-au.spec.ts` appartiennent à **WP15**. Les autres lots
  écrivent dans leur note le texte à consigner (risque, bornes, test). `PRD.md` et `PROMPTS-A-ENVOYER.md` restent à
  l'orchestrateur.
- **A14 — Numéros libres** : ADR-379 et suivants ; OP-N350 et suivants ; migration `0134` (une seule).
- **A15 — Exception du 16/12/2026 (ADR-380, OP-N351)** : WP16 ajoute au contrat trois opérations dédiées
  (`inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin`, `x-roles: [MERCHANT_ADMIN]`) et étend
  `MerchantAdmin` (`assignment_id`, indicateurs d'action) ; il les relaie au BFF (exception à A2 et A5). MCH-08 (§3) passe
  de WP10 à WP16. Délta : `wp16-contrat.md` ; décisions : `wp16-questions.md`. ADR-379, ADR-380, OP-N350, OP-N351 sont
  déjà écrits par l'orchestrateur : WP15 les complète, ne les duplique pas (exception à A13).

- **A16 — Exception du 16/12/2026 (question A8 tranchée, ADR-381)** : WP18 ajoute à `StaffUser` le champ en lecture
  seule `kc_sync_pending` et l'affiche dans la fiche de la personne ; A8 est remplacé pour ce point. WP17 et WP19
  (décisions du même jour) retouchent des fichiers de lots approuvés, listés dans leur prompt ; WP17 peut relayer
  `getCatalogVersion` s'il manque (opération déjà au contrat, exception à A2).

## 1. Opérations relayées par WP06 (aucune n'existe au BFF le 15/12/2026)

Forme de `operations.ts` (`get`, `post`, `upstream`, `write`, `idempotent`, `body`). Toute écriture : `write`,
`idempotent` (clé obligatoire), réauthentification récente. Le relais ne juge d'aucun droit (l'API juge).

| Opération | Contrat | Corps | Lot qui l'affiche |
|---|---|---|---|
| `setOfflineCeiling` | PUT `/operators/{operator_id}/offline-ceiling` (`202` possible) | json | WP09 |
| `setOrganizerOfflinePolicy` | PUT `/organizers/{organizer_id}/offline-policy` (`202` possible) | json | WP09 |
| `updateOperator` | PATCH `/operators/{operator_id}` | json | WP10 |
| `updateOrganizer` | PATCH `/operators/{operator_id}/organizers/{organizer_id}` | json | WP10 |
| `updateMerchant` | PATCH `/operators/{operator_id}/merchants/{merchant_id}` | json | WP10 |
| `getParticipation` | GET `/operators/{operator_id}/participations/{participation_id}` | — | WP10 |
| `updateParticipation` | PATCH `…/participations/{participation_id}` (`202` possible) | json | WP10 |
| `getPointOfSale` | GET `/operators/{operator_id}/points-of-sale/{pos_id}` | — | WP10 |
| `renamePointOfSale` | PATCH `…/points-of-sale/{pos_id}` | json | WP10 |
| `listPlatformFeeRules` | GET `/operators/{operator_id}/platform-fee-rules` | — | WP11 |
| `createPlatformFeeRule` | POST `/operators/{operator_id}/platform-fee-rules` | json | WP11 |
| `upsertPhoneModel` | PUT `/phone-models/{manufacturer}/{model}` (pas de clé d'idempotence au contrat) | json | WP11 |
| `deletePhoneModel` | DELETE `/phone-models/{manufacturer}/{model}` | none | WP11 |
| `listAccountMappings` | GET `/operators/{operator_id}/account-mappings` (`entity_party_id`) | — | WP12 |
| `createAccountMappingVersion` | POST `/operators/{operator_id}/account-mappings` | json | WP12 |
| `retryTagKeyJob` | POST `/operators/{operator_id}/tag-key-jobs/{job_id}/retry` | none | WP12 |
| `listTagKeyCheckRuns` | GET `/operators/{operator_id}/tag-key-check-runs` | — | WP12 |
| `getOperatorPayoutJustification` | GET `/ledgers/{ledger_id}/operator-payout-justification` (`payout_id`) | — | WP12 |
| `updateMediaBatch` | PATCH `/operators/{operator_id}/media-batches/{batch_id}` | json | WP13 |
| `issueClaimCodeOrder` | POST `…/media-batches/{batch_id}/claim-code-order` (secret, A11) | none | WP13 |
| `importClaimCodeAssociations` | POST `…/media-batches/{batch_id}/claim-code-associations` | csv | WP13 |
| `catchUpBatchPreload` | POST `…/media-batches/{batch_id}/preload-catchup` | none | WP13 |
| `getPayment` | GET `/payments/{transaction_id}` | — | WP13 |
| `getPspTopup` | GET `/topups/psp/{topup_id}` | — | WP13 |
| `getVendor` | GET `/vendors/{vendor_id}` | — | WP05 |

Déjà relayées, à **utiliser** sans les toucher : `getEventDeviceSyncStatus` (WP09), `getDeviceJournalImport` (WP13),
`getRoyaltyLine` (WP11), `listVendors` (WP05), `listFeeRules`, `listPhoneModels`, `listTagKeyJobs`, `getMediaBatch`,
`getOperatorAppLedger`.

**Paramètres texte** (`manufacturer`, `model`) : le BFF n'accepte aujourd'hui que des UUID, des entiers et des
énumérations. WP06 ajoute `textParams` à `BffOperation` : longueur 1 à 100 (contrat), refus de `/`, `\`, `..`, `?`,
`#`, `%` et de tout caractère de contrôle, encodé par `encodeURIComponent` vers l'API ; un test par refus. Ce
fichier est à faire relire par une personne (liste fermée du relais).

## 2. Interfaces serveur

### 2.1 Base, `M/0134_audit_corrections.sql` (WP02)

- `ALTER TABLE app_user ADD COLUMN kc_sync_pending boolean NOT NULL DEFAULT false`.
- Deux fonctions SECURITY DEFINER, `search_path` fixé (analyse du 15/12/2026, I1 : une seule fonction à deux sens
  aurait refusé ses appelants) :
  - `app_user_mark_kc_sync_pending(p_user uuid) RETURNS void`, EXECUTE à `cashless_app` seul (réactivation) : même
    borne que `user_reactivate` — personne d'un rôle du prestataire de la session (`app.operator_id`) pour un acteur
    de prestataire ; pour un acteur de la plateforme, personne dont **tous** les rôles actifs sont `OPERATOR_ADMIN`,
    avec ou sans `app.operator_id` ; exige `status = 'ACTIVE'`. Sinon `CL001`, même refus pour l'inexistant.
  - `app_user_clear_kc_sync(p_user uuid) RETURNS void`, EXECUTE à `cashless_maint` seul (travailleur, sans session
    de prestataire) : efface la marque si elle est posée, sans effet sinon ; aucune autre colonne touchée.
- `app_user_kc_sync_pending(p_limit int) RETURNS TABLE(user_id uuid, issuer text, subject text)` — SECURITY DEFINER,
  EXECUTE à `cashless_maint` seul ; personnes `ACTIVE` avec `kc_sync_pending`, `p_limit` borné à 1..500.
- `staff_mirror_missing(p_limit int) RETURNS TABLE(user_id uuid, operator_id uuid)` (analyse, U1) — SECURITY DEFINER,
  EXECUTE à `cashless_maint` seul ; personnes `ACTIVE` qui ont un rôle `CASHIER` ou `SUPERVISOR` actif **et** un code
  d'activation du personnel déjà émis (tables de `0129`), **sans** ligne `staff_mirror_account` ; `p_limit` 1..500,
  ordre `user_id`. Aucune donnée personnelle rendue.
- Une désactivation (`status` → `DISABLED`) remet `kc_sync_pending` à `false` (dans le garde existant ou un
  déclencheur ; pas d'UPDATE direct accordé).
- `user_reactivate(p_user uuid, p_actor uuid)` (redéfinie) : un acteur de la plateforme (aucun rôle de prestataire)
  ne réactive qu'une cible dont **tous** les rôles actifs, au moins un, sont `OPERATOR_ADMIN`, **avec ou sans**
  `app.operator_id` ; le terme `user_scope_check(...) = 'MANAGES'` ne vaut plus que pour un acteur de prestataire.
  Tout autre cas : `CL001`, même refus qu'aujourd'hui (research R-06).

### 2.2 API (WP03, WP04)

- `TerminalIdentity.findMirrorSubject(userId: string): Promise<string | null>` (`terminal-identity.ts`) : recherche
  **exacte** `GET /admin/realms/{realm}/users?username={userId}&exact=true&briefRepresentation=true`, lecture seule,
  rend l'`id` Keycloak ou `null`. `bruteForceStatus` est **retiré** (aucun appelant) : la liste fermée garde le même
  nombre d'actions (ADR-378, OP-N349). Délai : celui du client existant (1 à 15 s, 5 s par défaut), prouvé par test
  (NFR-007).
- `staff-mirror.ts` : une erreur SQL n'est plus avalée ; un `409` de Keycloak à la création déclenche
  `findMirrorSubject`, puis `staff_mirror_upsert` ; toute autre erreur remonte (pas de `null` silencieux).
- `staff-mirror-reconcile.worker.ts` : à chaque passe, (a) personnes qui ont un accès de caissier ou de superviseur
  sans miroir (`staff_mirror_missing`) → recherche, puis enregistrement ; (b) `app_user_kc_sync_pending` →
  `setEnabled(true)` dans le royaume `cashless` (`identity-accounts.ts`), puis `app_user_clear_kc_sync(user)` et audit
  `USER_KC_SYNC_RECOVERED`.
  Rattrapage en 2 passes au plus (NFR-006). Compteurs par type d'erreur (rapport de E, ligne 173).
- `user-lifecycle.service.ts` : à l'échec de l'appel Keycloak de réactivation, `app_user_mark_kc_sync_pending(user)`
  dans la même transaction que la réactivation en base ; la réponse reste un succès (la base fait foi, A8).
- Processus `vendor-pin` (WP04) : en-tête interne `Idempotency-Key` (UUID) sur `activate` et `change` ; le processus
  garde `{status, code}` sous cette clé 10 min en mémoire (**jamais** de PIN, d'empreinte ni de code) ; un rejeu de la
  même clé rend le résultat gardé sans compter d'essai. Côté API (`vendor-pin.client.ts`) : une clé par opération ;
  à la coupure de 2 s, **un** seul nouvel appel avec la même clé ; s'il échoue aussi, `503 SERVICE_UNAVAILABLE`
  (jamais `INTERNAL_ERROR` alors que l'état a pu changer). La signature d'appel interne existante couvre l'en-tête.

### 2.3 Lecture des vendeurs par l'organisateur (WP05)

`x-roles` de `listVendors` et `getVendor` : `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]`. Borne de l'API pour
`ORGANIZER_ADMIN` : celle de `createVendor` (commerçant dont `party.parent_id` est l'organisateur de la portée de
l'administrateur) ; sinon `404` identique à l'inexistant. `MERCHANT_ADMIN` et `OPERATOR_ADMIN` inchangés.

## 3. Écrans, dossiers et routes

| Écran | Rôle | Lot | Dossier (`BO/src/features/`) | Route (`/[locale]/…`) |
|---|---|---|---|---|
| OPE-07 réglages du prestataire (page) | `OPERATOR_ADMIN` | WP08 | `config/` | `operator-settings` (nouvelle) : niveau `OPERATOR` de la configuration + panneau du plafond de WP09 |
| OPE-07 plafond hors ligne (panneau) | `OPERATOR_ADMIN` | WP09 | `offline-policy/operator-ceiling-panel.tsx` (export `OperatorCeilingPanel`, sans propriété) | monté par WP08 dans OPE-07 |
| ORG-05 politique hors ligne | `ORGANIZER_ADMIN` | WP09 | `offline-policy/` | `events/[eventId]/offline` (existante) + bloc de l'organisateur |
| ORG-17 clôture | `ORGANIZER_ADMIN` | WP09 | `closing/` | existante |
| Fiches PLT-03, OPE-04, ORG-07 | rôles du contrat | WP10 | `operators/`, `organizers/`, `merchants/` | existantes |
| Participation, point de vente | rôles du contrat | WP10 | `events/`, `merchants/` | existantes (panneaux de détail) |
| MCH-08 administrateurs | `MERCHANT_ADMIN` | WP16 | `merchant-admins/` | `merchant/admins` (existante) |
| PLT-12 règles de redevance | `PLATFORM_ADMIN` | WP11 | `platform-fee-rules/` (nouveau) | `platform/fee-rules` (nouvelle) |
| PLT-07 ligne de redevance | `PLATFORM_ADMIN` | WP11 | `royalty/` | existante (détail en panneau) |
| BO-05 modèles de téléphone | `PLATFORM_ADMIN` | WP11 | `devices/phone-models-screen.tsx` | `phone-models` (existante) |
| OPE-19 correspondances comptables | `OPERATOR_ADMIN` (écrit), `ORGANIZER_ADMIN` (lit) | WP12 | `account-mappings/` (nouveau) | `account-mappings` (nouvelle) |
| OPE-08 clés | `OPERATOR_ADMIN` | WP12 | `tag-keys/` | existante |
| OPE-09 versements | `OPERATOR_ADMIN` | WP12 | `payouts/` | existante |
| OPE-12 grand livre de l'app | `OPERATOR_ADMIN` | WP12 | `app-ledger/` | existante |
| ORG-13b lot de bracelets | `ORGANIZER_ADMIN` | WP13 | `media-batches/` | `media/batches/[batchId]` (existante ou créée par WP13) |
| SUP-04 import de journal | `SUPERVISOR`, `ORGANIZER_ADMIN` | WP13 | `devices/` (sauf `phone-models-screen.tsx`) | existante |
| Détail d'un paiement | rôles de `getPayment` | WP13 | `sales/` | panneau depuis la liste |
| Détail d'une recharge PSP | rôles de `getPspTopup` | WP13 | `topups-psp/` (nouveau) | panneau depuis la liste qui la montre |
| Vendeurs de l'organisateur | `ORGANIZER_ADMIN` | WP05 | `vendors/` | `vendors` (nouvelle, profil ORG) |
| Accueils, réglages uniques | tous | WP08 | `operator-dashboard/`, `platform-overview/`, `config/`, `psp/`, `psp-selection/`, `supervision/` | redirections des routes fondues |

**Fusions (FR-005, WP08)** : BO-01 (`/[locale]`) redirige vers l'accueil du rôle (PLT-01, OPE-01, ORG-01, SUP-01,
MCH-01) ; BO-06 à BO-08 (`/[locale]/config…`) sont fondus : niveau `PLATFORM` dans PLT-05, niveau `OPERATOR` dans OPE-07
(`operator-settings`), niveau `ORGANIZER` dans ORG-04 ; les anciennes routes redirigent. BO-16 (`events/[eventId]/psp`)
est fondu dans ORG-20 (réglages de l'app festivalier, onglet de ORG-04) ; BO-09 à BO-11 s'intitulent « Prestataires de
paiement ».

## 4. Tests communs

- Liste des relais ajoutés : `BO/test/server/bff/added-au.ts` (WP06), forme de `added-e.ts`.
- Cas d'isolement des opérations nouvellement servies (NFR-005) : WP06 vérifie que chaque opération du §1 a un cas
  dans `API/test/integration/end-to-end/x-roles-cases/*` et `backoffice-isolation-cases/*` ; les manquants vont dans
  `backoffice-isolation-cases/audit-corrections.cases.ts` (nouveau, inscrit dans `registry.ts`). WP05 ajoute ses cas
  dans `x-roles-cases/vendors.cases.ts`.
- États d'écran (NFR-004) : chaque écran touché a un test d'interface couvrant vide, chargement, erreur, `409` et
  lecture seule (`BO/test/ui/<dossier>/`).
- Scénarios et accessibilité (WP14, WP15) : `BO/e2e/audit/` (nouveau) et `BO/e2e/a11y/ecrans-au.spec.ts`, lancés en
  local par `tools/audit-ui/run-scenarios.sh` (DM du plan), jamais en CI GitHub.
