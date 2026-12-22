---
work_package_id: WP07
title: Coffre des photos de reçus
dependencies:
- WP05
- WP06
requirement_refs:
- FR-109
- NFR-003
- NFR-004
- C-004
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T031
- T032
- T033
- T034
- T035
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP06 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/receipts/
create_intent:
- apps/api/src/receipts/receipt-format.ts
- apps/api/src/receipts/receipt-vault.ts
- apps/api/src/receipts/receipts.service.ts
- apps/api/src/receipts/receipts.controller.ts
- apps/api/src/receipts/receipts.module.ts
- apps/api/src/receipts/receipt-purge.worker.ts
- apps/api/test/unit/receipts/receipt-format.spec.ts
- apps/api/test/unit/receipts/receipt-vault.spec.ts
- apps/api/test/unit/receipts/receipt-config.spec.ts
- apps/api/test/integration/receipts/receipt-fixtures.ts
- apps/api/test/integration/receipts/receipt-read.spec.ts
- apps/api/test/integration/receipts/receipt-purge.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/receipts/**
- apps/api/src/config/config.ts
- apps/api/src/processes/maintenance.module.ts
- apps/api/test/unit/receipts/**
- apps/api/test/integration/receipts/**
role: implementer
---
# Work Package Prompt: WP07 : Coffre des photos de reçus

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §1.3 (fonctions de la base de WP05), §1.5 (`RECEIPT_INVALID`), §3.1, §3.2 ;
  `<M>/research/guichet.md` R-06, R-07 ; `<M>/data-model-guichet.md` (`receipt_photo`) ;
- modèles de chiffrement : `apps/api/src/common/iban-vault.ts` (l. 21-31 erreur nommée, 33-37 AAD, 40-103 `seal`/`open`,
  113-125 module global) et `apps/api/src/operator-settings/smtp-vault.ts` (l. 1-60) ; leurs tests
  `apps/api/test/unit/common/iban-vault.spec.ts`, `test/unit/operator-settings/smtp-vault.spec.ts` ;
- configuration : `apps/api/src/config/config.ts` (l. 158-172 champs `ibanKeyring`/`smtpKeyring`, l. 405-407 clés de test,
  l. 839-888 `STRICT_BASE64` et `ibanKeyring()`, l. 895 `smtpKeyring()` « dupliqué, non factorisé », l. 1592-1593 la propagation dans
  `loadConfig`) ; `apps/api/test/support/tls.ts` l. 176-179 (`DEVICE_PRODUCTION`) ;
- travail d'effacement : `apps/api/src/notifications/closing-reminders.worker.ts` (registre du processus `maintenance`),
  `apps/api/src/topups/poller/psp-event-purge.worker.ts` l. 13-27 et 40-65 (intervalle, alarme), `apps/api/src/processes/maintenance.module.ts` ;
  tests : `apps/api/test/integration/maintenance/purge.spec.ts`, `process-guard.spec.ts` ;
- lecture sous rôles : `apps/api/src/cash-sessions/desk-debt.controller.ts` l. 30-39 et `desk-debt.service.ts` l. 63-72
  (`TenantAccess.actor`/`read`, `resolveChain`, `exercisedRole`) ; `apps/api/src/audit/audit.service.ts` (union `AuditAction`).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

La photo d'un reçu est contrôlée (format, taille), chiffrée par l'API (AES-256-GCM, anneau `RECEIPT_KEYRING`), rangée
par la fonction de la base de WP05, lue seulement par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` de l'événement avec une
ligne d'audit par lecture, et effacée par le processus de maintenance à l'échéance. Aucune photo ne paraît dans un
journal ni une réponse d'erreur ; la production refuse de démarrer sans anneau (C-004).

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP05 (fonctions `store_receipt_photo`,
  `read_receipt_photo`, `purge_receipt_photos`) et de WP06 (contrat) : `merge-deps.sh <lettre>` d'abord.
- Travaille dans le worktree de la lane qui porte WP07 (`lanes.json` de la mission), jamais dans le checkout principal.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- `owned_files` seulement. **Retouches hors carte admises, une ligne chacune, listées dans la note** :
  `apps/api/src/audit/audit.service.ts` (ajouter `'RECEIPT_VIEWED'` à l'union `AuditAction`),
  `apps/api/src/app.module.ts` (importer `ReceiptVaultModule` et `ReceiptsModule` : `interfaces-guichet.md` §3.2),
  `apps/api/test/support/tls.ts` (`RECEIPT_KEYRING` et `RECEIPT_ACTIVE_KID` dans `DEVICE_PRODUCTION`, sinon tous les
  tests de production rougissent).
- Les routes d'achat (`createDeskTopup`) et la gestion du corps de 3 Mio sont à WP08, qui appellera
  `ReceiptsService.store(tx, otherPaymentId, operatorId, base64)` : ne change pas cette signature.
- `RECEIPT_INVALID` : le code est ajouté au contrat par WP06 ; son message fr/en (`http/language.ts`) et sa ligne de
  `sqlstate-map.ts` sont à WP08. **Ne touche pas ces deux fichiers.** Tant que WP08 n'a pas fusionné, le `satisfies`
  de `language.ts` fait échouer `tsc` : c'est la seule erreur de typecheck admise, à signaler dans la note ; toute
  autre erreur est la tienne. Lève une erreur nommée `ReceiptRejectedError` ; WP08 la traduit en `RECEIPT_INVALID`.
- Le coffre sert la photo (octets), jamais un texte : ne réutilise pas `IbanVault` (chaîne `enc:v1:`), écris un coffre
  à part sur le même schéma cryptographique.

## Subtask T031 : `receipt-format.ts`

- **But** : `checkReceipt(base64: string): { bytes: Buffer; mediaType: 'image/jpeg' | 'image/png'; sha256: string }`.
- Renvois : décodage strict en base64 comme `STRICT_BASE64` de `config.ts:839` (ré-encodage identique, pas d'espaces) ;
  octets magiques JPEG `FF D8 FF` et PNG `89 50 4E 47 0D 0A 1A 0A` ; borne **2 097 152 octets décodés**, vérifiée sur
  la longueur base64 AVANT de décoder (pas d'allocation d'un corps géant).
- Cas à tester : JPEG valide ; PNG 1×1 généré dans le test ; 2 097 152 octets accepté, 2 097 153 refusé ; base64
  invalide ; vide ; GIF, WebP, PDF, SVG, HTML déguisé en `.png` (octets magiques absents) ; `media_type` déclaré
  différent de celui des octets (les octets font foi) ; octets magiques corrects suivis de bruit : accepté (le
  contrôle porte sur le format annoncé, pas sur la validité du fichier : consigne-le dans le commentaire).
- Piège : le message de l'erreur ne contient ni le début de la photo ni sa longueur exacte.

## Subtask T032 : `receipt-vault.ts`, `RECEIPT_KEYRING`, refus de démarrage

- **But** : `ReceiptVault.seal(clear, { operatorId, otherPaymentId }) → { ciphertext: Buffer; kid }` et `open(...)`.
- Format : `ciphertext` = `iv(12) ‖ chiffré ‖ tag(16)` en octets (colonne `bytea`), `kid` à part (colonne `kid` de
  WP05) ; AES-256-GCM ; AAD `CASHLESS/RECEIPT/v1|<operator_id>|<other_payment_id>` : une photo ne s'ouvre ni pour un
  autre prestataire ni pour un autre achat. IV aléatoire de 12 octets à chaque `seal`. Erreur nommée à message fixe
  (`RECEIPT_VAULT_CONFIG`, `_UNKNOWN_KID`, `_OPEN_FAILED`), `toString`/`toJSON` neutres, comme `iban-vault.ts`.
- `config.ts` : champs `receiptKeyring`, `receiptActiveKid` (docs comme l. 158-162), fonction `receiptKeyring(env,
  production)` **dupliquée** de `smtpKeyring()` (leçon du fichier : ne pas factoriser, les messages des autres sont figés par
  des tests), clé de test distincte (`TEST_RECEIPT_KEY`, 32 octets), propagation dans `loadConfig`. Production : anneau et
  `kid` actif obligatoires, clé de test refusée, `RECEIPT_ACTIVE_KID` doit désigner un `kid` de l'anneau. Messages :
  `RECEIPT_KEYRING manquant : …`, sans jamais reproduire une clé.
- Module global `ReceiptVaultModule` fourni au seul processus public (comme `IbanVaultModule`, `iban-vault.ts:113-125`) ;
  le processus de maintenance ne l'importe pas (voir T034).
- Cas à tester (`receipt-vault.spec.ts`, `receipt-config.spec.ts`) : aller-retour ; deux `seal` du même clair donnent
  deux chiffrés ; un octet du chiffré, du tag, du `kid` ou de l'AAD change → `open` échoue ; autre prestataire et autre
  achat échouent ; rotation (deux clés, ouverture par l'ancienne) ; anneau mal formé (clé de 31 octets, `kid` en double) ;
  **production sans `RECEIPT_KEYRING` : `loadConfig` lève**, avec clé de test : lève, sans `RECEIPT_ACTIVE_KID` : lève (c'est
  le test de C-004 ; mets-le dans `receipt-config.spec.ts` et importe `DEVICE_PRODUCTION`).
- Piège : un `Error` qui cite la clé, l'enveloppe ou un octet du clair fait échouer le test de non-fuite (T035).

## Subtask T033 : `ReceiptsService`, lecture auditée

- **But** : `store(tx, otherPaymentId, operatorId, base64)` : `checkReceipt`, `seal`, puis
  `SELECT store_receipt_photo($1,$2,$3,$4,$5,$6)` (signature `interfaces-guichet.md` §1.3), dans la transaction de l'appelant.
  `getOtherPaymentReceipt` : route `GET /other-payments/{other_payment_id}/receipt` (contrôleur `other-payments`).
- Lecture : `TenantAccess.actor(req, ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN'])`, achat relu sous la RLS du prestataire
  (autre prestataire ou inconnu : 404 neutre), rôle exercé sur l'événement du grand livre de l'achat (autre rôle ou autre
  événement : 403, jamais d'information sur l'existence de la photo), puis `read_receipt_photo`. `purged_at` renseigné :
  **410** ; pas de photo : 404. L'audit `RECEIPT_VIEWED` (objet `other_payment`, jamais d'octets, `kid` seul) est écrit
  **avant** d'ouvrir et de rendre la photo, dans la même transaction : si l'audit échoue, rien n'est rendu.
- Réponse : octets déchiffrés, `Content-Type` du média stocké, `Cache-Control: no-store`, `X-Content-Type-Options:
  nosniff` (renforcement, à consigner), `Content-Disposition: inline` jamais `attachment` avec un nom tiré des données.
- Cas à tester (`receipt-read.spec.ts`, base `cashless_wp06`) : lecture réussie par chacun des deux rôles, une ligne
  d'audit par lecture (deux lectures, deux lignes) ; **CASHIER, SUPERVISOR, ORGANIZER_ADMIN d'un autre événement,
  OPERATOR_ADMIN d'un autre prestataire, `PLATFORM_ADMIN` : refusés** ; photo effacée : 410 ; achat sans photo : 404 ;
  octets lus égaux au clair d'origine ; en-têtes ; clé de l'anneau retirée de la configuration : 500 sans aucun octet.
- Fixtures (`receipt-fixtures.ts`) : le `TOPUP_OTHER` n'existe côté serveur qu'avec WP08, donc écris l'achat par le
  propriétaire de la base (`withOwner`), via `post_transaction` puis `INSERT other_payment`, sur le modèle de
  `packages/ledger-sql/tests/tests_desk_other_payment.sql` de WP03 ; PNG 1×1 généré, jamais un vrai reçu.
- Piège : `read_receipt_photo` est `SECURITY DEFINER` et `assert_tenant` : appelle-la dans la transaction cloisonnée
  (`tx.run(operatorId, …)`), jamais en `withoutTenant`.

## Subtask T034 : travail d'effacement du processus de maintenance

- **But** : `receipt-purge.worker.ts`, travailleur `receipt-purge` qui appelle
  `SELECT purge_receipt_photos(clock_timestamp())` et rend le nombre de photos effacées.
- Modèle : enregistrement au registre comme `closing-reminders.worker.ts` (le processus `maintenance` n'a pas de
  `KmsModule` ni d'`AuditModule`) ; intervalle `RECEIPT_PURGE_INTERVAL_SECONDS` (60 à 86 400, **86 400 par défaut**, valeur
  invalide : démarrage refusé), comme `pspPurgeIntervalSeconds` (`psp-event-purge.worker.ts:13-27`) ; rôle `cashless_maint`
  via `TenantTx.withoutTenant` : le `GRANT EXECUTE` à `cashless_maint` est dans `post-roles.sql` (WP05). **S'il manque, ne
  l'ajoute pas toi-même : signale-le** (fichier à WP05).
- Branche le module dans `processes/maintenance.module.ts`. **`test/unit/architecture.spec.ts` doit rester vert** : le
  travailleur n'importe ni le coffre, ni `AuditService`, ni `DbModule`, ni la configuration de l'anneau.
- Cas à tester (`receipt-purge.spec.ts`, modèle `integration/maintenance/purge.spec.ts`) : photo dont `purge_after` est
  passée : `ciphertext` NULL et `purged_at` posé ; photo à `purge_after` future ou NULL (OP-N325) : intacte ; deux passages :
  second à 0 ; échéance + 24 h (NFR-004) : effacée au passage suivant ; connexion `cashless_maint` réelle (`MAINT_URL`).

## Subtask T035 : tests de borne

- Rôles : un balayage qui énumère les opérations du contrat portant `receipt` et vérifie que seules les deux rôles
  lisent (`x-roles` de `getOtherPaymentReceipt`).
- Journaux : traque d'un octet-sentinelle (PNG fabriqué avec une chaîne `PHOTO-SENTINELLE-…` dans un bloc texte) :
  après `store`, lecture et refus, la sentinelle et sa version base64 ne figurent dans aucune sortie de journal capturée,
  aucune réponse d'erreur, aucune ligne d'audit, aucune colonne en dehors de `ciphertext` (requête SQL du propriétaire).
- Production : couvert par T032 ; ajoute le cas « processus public en production sans `RECEIPT_KEYRING` ne démarre pas »
  sur le modèle de `integration/maintenance/process-guard.spec.ts`.

## Tests

- Chaque test est écrit et vu **échouer** avant le code. Jest ciblé, base `cashless_wp06` (fiche commune) :
  `test/unit/receipts`, `test/unit/architecture.spec.ts`, `test/unit/config.spec.ts`, `test/unit/common/iban-vault.spec.ts`,
  `test/integration/receipts`, `test/integration/maintenance`.
- **Mutations**, une par contrôle, au premier plan : magiques JPEG retirés ; borne 2 Mio relevée d'un octet ; AAD réduit au
  seul prestataire ; refus de production sans anneau retiré ; audit `RECEIPT_VIEWED` retiré ; rôle `SUPERVISOR` ajouté à la
  lecture ; `no-store` retiré ; intervalle de purge non validé. Chacune doit rougir un test précis (cite-le dans la note).

## Definition of Done

- Code et tests commités ; `eslint`, `prettier --check` verts sur tes fichiers ; `tsc` : seule l'erreur de `language.ts`
  est admise (voir périmètre) ; retouches hors carte listées.
- Compte rendu : fichiers à faire relire par une personne : `receipt-vault.ts`, la fonction `receiptKeyring` de
  `config.ts`. Écarts : OP-N324 est l'écart déjà accepté ; tout autre affaiblissement est soumis au porteur avant code.

## Risques et points de sécurité

- La clé est dans la configuration du processus public (OP-N324, ADR-352) : ne l'élargis pas (pas de clé dans le processus
  de maintenance, pas de clé dans un journal de démarrage ; `loadConfig` ne l'affiche jamais).
- Le processus `maintenance` charge `loadConfig()` : il exige donc aussi `RECEIPT_KEYRING` en production, comme pour
  `IBAN_KEYRING` aujourd'hui. Constate-le, ne le contourne pas, signale-le à l'orchestrateur.
- Une photo restée sans `purge_after` n'est jamais effacée (OP-N325) : ne « corrige » pas ce comportement.

## Ce que le relecteur doit tenter de casser

Lire la photo avec un jeton de caissier, de superviseur, de `PLATFORM_ADMIN` ou d'un autre prestataire ; lire sans que
l'audit s'écrive ; lire après effacement (410) ; déchiffrer la photo d'un achat avec l'AAD d'un autre ; faire accepter un
GIF, un SVG, un fichier de 2 Mio + 1 octet, une base64 à espaces ; trouver un octet de photo dans un journal, une erreur, une
ligne d'audit ou un message de commit ; démarrer en production sans anneau, avec la clé de test, avec un `kid` actif absent ;
faire effacer une photo non échue ou laisser une photo échue après deux passages ; un travailleur d'effacement qui atteint
le coffre ou `AuditModule` (`architecture.spec.ts`) ; `Cache-Control` absent ou `public`.
