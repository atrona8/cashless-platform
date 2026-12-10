# Suivi de consignation, mission 14m (WP15, 10/12/2026)

Mission `back-office-ecrans-restants-01M9EW0F`. Vérifié par `apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts`
(écarts, ADR, reports, bornes, variables) et par `consignation.spec.ts` (liste exacte OP-N277).

## Écarts et limites consignés (règle 3 de `CLAUDE.md`)

| OP | ADR | Nature | Test de borne |
|---|---|---|---|
| OP-N303 | ADR-333 | SUP-08 : annulation hors délai décidée par **une seule** personne du personnel (`SUPERVISOR`, portée `EVENT`), réauthentifiée (décision du porteur du 09/12, confirmée le 10/12) | `apps/api/test/integration/sale-reversal-requests/sale-reversal-requests.spec.ts` |
| OP-N304 | ADR-334 | OPE-14 : déblocage à deux `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` perd le droit (renforce) | `apps/api/test/integration/chargebacks/wallet-unblock.spec.ts` |
| OP-N305, OP-N308 | ADR-335 | `notifier` : anneau de clés copié, SMS comme canal | `apps/api/test/unit/notifier/notifier-architecture.spec.ts` |
| OP-N306, OP-N307 | ADR-336 | Compte SMS réglé par la plateforme, secret scellé par l'anneau SMTP | `apps/api/test/unit/operator-settings/sms/sms-vault.spec.ts` |
| OP-N309 | ADR-337 | Lecture de l'audit d'un prestataire par la plateforme | `apps/api/test/integration/audit/operator-audit-read.spec.ts` |
| OP-N310 | ADR-338 | Lectures élargies | `apps/api/test/integration/merchants-14m/merchant-reads.spec.ts` |
| OP-N311 | ADR-339 | Code d'activation du caissier | `apps/api/test/integration/identity/cashier-access.spec.ts` |
| OP-N312 | ADR-335 | Livraison « au moins une fois » | `apps/api/test/integration/notifier/dispatch.spec.ts` |
| OP-N313 | ADR-340 | **Aucun adaptateur SMS réel : bloque la production** (`notifier` et API publique refusent de démarrer) | `apps/api/test/unit/notifier/notifier-production.spec.ts`, `consignation-14m.spec.ts` |
| OP-N314 | ADR-340 | Coffre SMS : SELECT du secret non restreint, essai sous verrou, `SmsVaultError` en 500 | `consignation-14m.spec.ts` |
| OP-N315 | ADR-340 | Lien vers l'écran des notifications, langue `fr` seule | `apps/api/test/unit/notifier/messages.spec.ts`, `consignation-14m.spec.ts` |

Renforcements faits, **sans dette** : mot de passe géré du rôle `cashless_notifier` (`migrate` refusé en production sans
`CASHLESS_NOTIFIER_PASSWORD`) ; migration 0121 (rappel selon toutes les conditions de `set_event_status`, bail expiré à la
5e tentative passé en `FAILED`) ; empreinte du code du caissier liée à la personne, HMAC(clé, `<user_id>:<code>`).

## Variables de déploiement nouvelles

`CASHIER_CODE_HMAC_KEY` (obligatoire en production, 32 octets au moins), `CASHLESS_NOTIFIER_PASSWORD` (obligatoire en
production pour `migrate`), `DATABASE_URL_NOTIFIER` (obligatoire en production), `NOTIFIER_BACKOFFICE_URL` (https).
Documentées dans `docs/SERVICES-EXTERNES.md` § 2.24 et `.github/CI.md`.

## Reports (règle 3)

- **Mission E** : activation du caissier ; recherche par `user_id`, comparaison à temps constant, limite d'essais en base
  (`attempts`), un seul code ouvert de 72 h ; aucune limite d'essais n'est codée en 14m (`PROMPTS-A-ENVOYER.md`, `PRD.md`).
- **Mission H** : OPE-12 et portefeuilles hors événement.
- **Mission d'hébergement** : KMS des secrets d'envoi (OP-N305, OP-N306), ouverture du secret SMS par une fonction
  `SECURITY DEFINER` (OP-N314), variables de déploiement.
- **Mission de recette** : fournisseur SMS réel et son essai (OP-N313), relecture native des cinq langues.

## Liste OP-N277 (réauthentification récente) : contrôleurs ajoutés par la 14m

`sale-reversal-requests.controller.ts` (WP03), `chargebacks.controller.ts` (WP04, existant), `sms/sms-account.controller.ts`
(WP06), `audit/operator-audit-read.controller.ts` et `identity/cashier-access/cashier-access.controller.ts` (WP09). Liste
vérifiée **exacte** par `consignation.spec.ts` (aucun contrôleur de plus, aucun de moins).

## Fichiers à faire relire par une personne (règle 4)

L'agent qui a écrit le code ne vaut pas relecture indépendante.

- Base et droits : `packages/ledger-sql/migrations/0116_sale_reversal_requests.sql`,
  `packages/ledger-sql/migrations/0117_wallet_unblock_operator.sql`, `packages/ledger-sql/migrations/0118_closing_reminders.sql`,
  `packages/ledger-sql/migrations/0119_notifier.sql`, `packages/ledger-sql/migrations/0120_sms_account_cashier_code.sql`,
  `packages/ledger-sql/migrations/0121_reminders_fixes.sql`, `packages/ledger-sql/post-roles.sql` (§ 22),
  `packages/ledger-sql/roles.sql`, `packages/ledger-sql/src/migrate.ts` (mot de passe du rôle `cashless_notifier`) ;
  fonctions `assert_reversible` et `unblock_wallet`.
- Cryptographie et secrets : `apps/api/src/operator-settings/sms/sms-vault.ts`,
  `apps/api/src/operator-settings/sms/sms-account.repository.ts`, `apps/api/src/operator-settings/sms/sms-account.service.ts`,
  `apps/api/src/identity/cashier-access/cashier-code.ts`, `apps/api/src/identity/cashier-access/cashier-access.service.ts`.
- Processus d'envoi : `apps/api/src/notifier/notification-dispatch.worker.ts`, `apps/api/src/notifier/deliveries.repository.ts`,
  `apps/api/src/db/notifier-role-guard.ts`, `apps/api/src/main.notifier.ts`.
- Droits et lectures : `apps/api/src/sale-reversal-requests/sale-reversal-requests.service.ts`,
  `apps/api/src/audit/operator-audit-read.service.ts`, `apps/api/src/organization/platform/platform-overview.service.ts`,
  `apps/api/src/merchants/merchants.service.ts`.
- Contrat : `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`.

## Point à signaler au porteur

OP-N313 : aucun adaptateur SMS réel ; en production, `SmsModule` étant chargé par l'API publique, **l'API publique refuse
de démarrer** tant qu'aucun adaptateur n'a d'essai consigné. Bloque toute mise en production (fournisseur à choisir).

## Revue post-fusion (10/12/2026)

Verdict PASS WITH NOTES (`kitty-specs/back-office-ecrans-restants-01M9EW0F/mission-review-report.md`). Suites données :

- M4 (`external_reference` rendu au commerçant par `listMerchantPayouts`) : **champ retiré** sur décision du porteur
  (renforcement, consigné dans ADR-338) ; contrat, référence épinglée, API et tests ajustés.
- M1 : `recette-14m.md` rapatriée de la lane `lane-planning` (`051b8a7fd`), sautée par consolidate.
- L3 (refus d'annulation sans réauthentification récente, alors que l'ADR-333 dit « valide ou refuse, réauthentifié ») :
  contradiction entre l'ADR et le contrat, qui ne l'exige que pour `validateSaleReversalRequest`. Le contrat prime
  (SPECIFICATION §0.3). Signalée au porteur, rien changé.
- Autres constats LOW : laissés en l'état, détail dans le rapport.
