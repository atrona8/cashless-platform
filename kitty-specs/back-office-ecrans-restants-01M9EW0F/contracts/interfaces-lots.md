# Interfaces entre lots — 14m (fixées au /spec-kitty.tasks, 10/12/2026)

Source unique des noms, formes et règles partagés par les lots. Un lot qui croit devoir s'en écarter l'écrit dans son
rapport, sans le coder (règle 1 de `CLAUDE.md` si l'écart touche un droit, un secret ou un contrôle).
`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`.

## 0. Règles communes (tous les lots)

- Lire d'abord `docs/passation-bo14m/fiche-implementation.md` (fiche commune de l'orchestrateur), puis ce fichier, puis
  son prompt. Ne pas relire toute la mission.
- Rester dans ses `owned_files`. Seules exceptions admises (une ligne, notée dans le rapport) : § 9.
- Avant de rendre : `npm run lint` et `npm run typecheck` (lire le **code de sortie**, jamais à travers `| tail`) ; jest
  du paquet touché en `--runInBand` sur la base du lot (`PGDATABASE=cashless_wpXX`, voir la fiche) ; back-office :
  `cd apps/back-office && npx jest <chemins>`.
- Aucun texte en dur à l'écran : clés i18n, **cinq langues** (fr, en, es, it, pt) pour toute clé nouvelle, aucune dette ;
  aucune traduction avec HTML. Aucun faux en production. Dialogues : `WriteDialog`, `SidePanel` ou `useModalFocus`.
- Commandes Spec Kitty sous `LC_ALL=C LANG=C`. Commandes shell sans guillemets doubles dans les 100 premiers caractères
  (hook local) : passer par un script du scratchpad si besoin. Aucune boucle `until … sleep` : Monitor.

## 1. Contrat (WP01 écrit tout ; les autres lots implémentent)

Source : `<M>/contracts/contract-additions.md` (19 opérations, `requestWalletUnblock` modifiée). WP01 écrit les
opérations, schémas, `x-roles`, `x-process`, en-têtes et erreurs, la base de stabilité (`Décision du porteur :
10/12/2026 ADR-332`), `roles.json` (par `tools/contract-stability/x-roles/apply.mjs`), les types générés (TS et Dart).
Un lot d'API qui trouve un défaut dans le contrat le signale ; il ne modifie pas `openapi.yaml`.

Numéros réservés : **ADR-332** (contrat de la 14m, ajouts et retrait de `ORGANIZER_ADMIN`), **ADR-333** (SUP-08),
**ADR-334** (OPE-14), **ADR-335** (COM-08 : processus `notifier`, anneau copié, SMS comme canal, modifie ADR-306),
**ADR-336** (PLT-09 : compte réglé par la plateforme, modifie ADR-288 ; secret scellé par l'anneau SMTP),
**ADR-337** (COM-06), **ADR-338** (lectures du commerçant, de l'organisateur, file SUP-08), **ADR-339** (ORG-12) ;
**OP-N303** à **OP-N312** (un par écart à limite subsistante, attribués par WP01, liste dans la fiche).

Codes de problème nouveaux : `SMS_SECRET_MISSING`, `SMS_ACCOUNT_NOT_TESTED` (WP01 : `language.ts`, `satisfies`).
Actions d'audit nouvelles (WP01 : union `AuditAction` de `apps/api/src/audit/audit.service.ts` et
`apps/back-office/src/generated/audit-codes.ts`) : `SALE_REVERSAL_REQUESTED`, `SALE_REVERSAL_VALIDATED`,
`SALE_REVERSAL_REFUSED`, `OPERATOR_SMS_ACCOUNT_UPDATED`, `OPERATOR_SMS_ACCOUNT_ACTIVATED`,
`OPERATOR_SMS_ACCOUNT_DEACTIVATED`, `OPERATOR_SMS_TEST_SENT`, `AUDIT_READ_BY_PLATFORM`, `CASHIER_ACCESS_CODE_ISSUED`.

## 2. Gardes de stabilité (WP01)

- `apps/api/test/unit/contracts/mission-14m-strip.ts` : retire les 19 ajouts et **restaure** `x-roles` et description de
  `requestWalletUnblock` ; appliquée avant `withoutMission14k` dans les tests figés.
- `apps/api/test/support/mission-14m-operations.ts` : `MISSION_14M_STAFF_OPERATIONS` (15), `MISSION_14M_DEVICE_OPERATIONS`
  (2), `MISSION_14M_PLATFORM_OPERATIONS` (les opérations de la plateforme), `MISSION_14M_CONTRACT_OPERATIONS` (toutes).
- Balayages anciens (`media-`, `topup-`, `payment-`, `configuration-isolation.spec.ts`) : excluent
  `MISSION_14M_CONTRACT_OPERATIONS` (leçon de la 14k : un motif de chemin attrape les nouvelles routes).
- `backoffice-isolation.spec.ts` et `x-roles-matrix.spec.ts` : listes et gardes d'effectif à jour (WP01) ; chaque lot
  d'API **dépose ses cas** dans `backoffice-isolation-cases/<lot>-14m.cases.ts` et
  `x-roles-cases/<lot>-14m.cases.ts` (les registres lisent le dossier). Opérations `DEVICE` : cas dans les balayages du
  terminal par WP03.

## 3. Relais BFF (WP01 seul)

`apps/back-office/src/server/bff/operations.ts` et `apps/back-office/src/lib/api/types.ts` (`BffOperationId`) : WP01
ajoute les 17 opérations du personnel (pas les 2 `DEVICE`), avec chemin, paramètres, `write`, `idempotent`, `body`
exacts ; **en-tête `X-Audit-Reason`** relayé pour `listOperatorAuditEvents` seulement ; réponse de
`resendCashierAccess` **jamais mise en cache ni journalisée**. Les lots d'écrans n'éditent pas ces fichiers.

## 4. Base de données (WP02 seul)

Migrations : `0116_sale_reversal_requests.sql`, `0117_wallet_unblock_operator.sql`, `0118_closing_reminders.sql`,
`0119_notifier.sql`, `0120_sms_account_cashier_code.sql`. Rôle nouveau `cashless_notifier` (`roles.sql`). Droits dans
`post-roles.sql` § 22 seulement. Signatures (les lots d'API appellent exactement celles-ci) :

```sql
sale_reversal_request_create(p_device uuid, p_vendor_session uuid, p_tx uuid, p_reason text, p_note text) RETURNS uuid
sale_reversal_request_decide(p_request uuid, p_user uuid, p_validate boolean, p_refusal text) RETURNS sale_reversal_request
assert_reversible(... 6 paramètres existants ..., p_request uuid DEFAULT NULL)   -- mode SUPERVISOR_REQUEST
record_reversal_request_attribution(p_tx uuid, p_request uuid) RETURNS void
unblock_wallet(p_wallet uuid, p_request uuid)                                    -- deux OPERATOR_ADMIN
ops_issue_closing_reminders(p_now timestamptz DEFAULT NULL) RETURNS integer       -- cashless_maint
ops_claim_deliveries(p_worker text, p_limit int) RETURNS SETOF delivery_job       -- cashless_notifier
ops_finish_delivery(p_delivery uuid, p_status text, p_failure_code text) RETURNS void -- cashless_notifier
```

`delivery_job` (type composite) : `delivery_id`, `channel`, `operator_id`, `recipient_email`, `recipient_phone`,
`event_name`, `expected_step`, `kind`, `reminder_no`, `locale`, `smtp_settings` (champs de `operator_email_settings`
sans le clair), `sms_account` (fournisseur, expéditeur, `secret_sealed`). Codes SQL nouveaux : numéros libres de
`sqlstate-map.ts` (jamais CL065 à CL070), mappés par WP03.

## 5. Ports et processus (COM-08, PLT-09)

```ts
// apps/api/src/operator-settings/mail/mail-sender.port.ts (WP07 étend)
sendMessage(input: MailMessageInput): Promise<MailResult>   // MailMessageInput = TestMailInput + subject, text

// apps/api/src/operator-settings/sms/sms-sender.port.ts (WP06)
export const SMS_SENDER = Symbol('SMS_SENDER');
export interface SmsSender { readonly isFake: boolean; readonly service: 'sms.operator';
  send(i: { provider: SmsProvider; senderId: string; secret: Buffer; to: string; text: string }): Promise<SmsResult> }
export type SmsProvider = 'FAKE_A' | 'FAKE_B';   // liste fermée ; le réel viendra (point ouvert)

// apps/api/src/notifications/reminder-clock.port.ts (WP05)
export const REMINDER_CLOCK = Symbol('REMINDER_CLOCK');   // isFake ; now() passé à ops_issue_closing_reminders seulement si faux
```

Gardes de production (WP07 seul édite `processes/bootstrap.ts` et `external-services/services.ts`) : libellés
« l’envoi des SMS du prestataire », « l’horloge des rappels » ; service `sms.operator` hors
`PRODUCTION_ENABLED_SERVICES`. Processus `notifier` : `apps/api/src/main.notifier.ts`,
`apps/api/src/processes/notifier.module.ts`, rôle de base `cashless_notifier` (aucun accès de table).

## 6. Réauthentification et idempotence

`@RequireRecentAuth()` : `validateSaleReversalRequest`, `requestWalletUnblock`, `setOperatorSmsAccount`,
`setOperatorSmsAccountState`, `testOperatorSmsAccount`, `listOperatorAuditEvents`, `resendCashierAccess`. La liste
OP-N277 de `consignation.spec.ts` est mise à jour par WP15. Idempotence : `@Idempotent({scope:'bo:'})` personnel,
`{scope:'plt:', platform:true}` plateforme, portée `device:<id>:` et clé UUID au terminal, `transient: true` pour
`resendCashierAccess`.

## 7. Écrans nouveaux (routes, profil, lot)

| Écran | Route | Lot |
|---|---|---|
| SUP-08 demandes d'annulation | `/[locale]/events/[eventId]/sale-reversal-requests` | WP10 |
| OPE-14 portefeuilles bloqués | `/[locale]/operator/blocked-wallets` | WP10 |
| COM-08 notifications + cloche (coque) | `/[locale]/notifications` | WP11 |
| PLT-09 compte SMS (dans « Identité et SMS ») | `/[locale]/platform/identity` | WP11 |
| MCH-06 catalogue, MCH-07 versements, MCH-08 administrateurs | `/[locale]/merchant/{catalog,payouts,admins}` | WP12 |
| PLT-01 tuiles, ORG-15 tuile, COM-06 audit d'un prestataire, ORG-12 code | pages existantes | WP13 |

Menu, carte des écrans (`screen-map.json`), `i18n-complete.test.ts` (`MISSION_SCREENS`), axe et mesures : WP16.

## 8. Fichiers à faire relire par une personne (règle 4)

Migrations 0116 à 0120, `post-roles.sql` § 22, `roles.sql` ; `assert_reversible` ; `notifier` et `sms-vault.ts` ;
`identity/cashier-access/*` ; `audit/operator-audit-read.*` ; `organization/platform/platform-overview.*` ;
`contract-baseline.json`, `roles.json`. Chaque lot les liste dans son rapport.

## 9. Éditions hors lot admises (une ligne, notée au rapport)

- `apps/api/src/processes/public.module.ts` (ou le module du processus) : une ligne d'import de son module par lot
  d'API ; conflits résolus par union à la consolidation.
- `apps/back-office/src/app/[locale]/...` : chaque lot d'écran crée ses pages ; il ne touche pas au menu (WP16).
