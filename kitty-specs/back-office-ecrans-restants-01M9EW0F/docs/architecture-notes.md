# Notes d'architecture : mission back-office-ecrans-restants-01M9EW0F

> État : **plan finalisé le 10/12/2026, non implémentée** (plan `10076679e`, artefacts `26fc3de97`). Tout est **prévu**. ADR-332 et suivants et OP-N303 et suivants sont à écrire par le lot du contrat (règle 3 de `CLAUDE.md`).

## Composant(s) introduit(s) ou modifié(s) par cette mission
- **Processus nouveau `notifier`** (`apps/api/src/notifier/`, `main.notifier.ts`), rôle de base **`cashless_notifier`** limité à `ops_claim_deliveries` et `ops_finish_delivery` : envoi des e-mails et SMS hors tenant. L'anneau de clés SMTP/SMS y est copié (écart accepté). Il n'importe ni `kms/` ni `PlatformTx`.
- **Travailleur `closing-reminders`** dans le processus de maintenance existant (`apps/api/src/processes/`) : `ops_issue_closing_reminders` (horloge de la base).
- **Six tables** (migrations à partir de `0116`) : `sale_reversal_request`, `event_reminder`, `staff_notification`, `notification_delivery`, `operator_sms_account`, `cashier_activation_code` ; fonctions SECURITY DEFINER (`sale_reversal_request_*`, `assert_reversible` à 7 paramètres, `unblock_wallet` révisée, `ops_*`) ; droits dans `post-roles.sql` § 22.
- **Modules de l'API** : `sale-reversal-requests/`, `chargebacks/`, `notifications/`, `operator-settings/sms/` (port `SmsSender`, faux, coffre SMS), `merchants/`, `anomalies/`, `organization/platform/`, `audit/`, `identity/cashier-access/`.
- **Contrat** : 19 opérations ajoutées, `requestWalletUnblock` de `ORGANIZER_ADMIN` à `OPERATOR_ADMIN` avec réauthentification (premier changement d'un `x-roles` existant) ; relais du back-office élargi d'autant.
- Back-office : écrans et cloche, `use-modal-focus.ts` imposé à tous les dialogues, cinq langues. **Aucune dépendance nouvelle.**

## Décisions d'architecture prises dans cette mission
| Décision | Justification | Alternative envisagée |
|---|---|---|
| Processus `notifier` et rôle `cashless_notifier` (DM `01M9EXABEQ3YXAM8KMXB6S9DAR`) | envoi sans élargir les droits du rôle applicatif | envoi depuis le processus public, écarté par le porteur |
| Mode `SUPERVISOR_REQUEST` de `assert_reversible` (7 paramètres), validation par le superviseur réauthentifié seul (DM `01M9EXA445NS1437Q9VD38E7YN`) | toutes les règles d'annulation restent en base ; aucun mode existant ne convient | contrôle dans l'API seule ; mode `BACKOFFICE` (auteur distinct impossible) |
| Cadence des rappels par fonction de base et travailleur de 5 s | pas de planificateur dans la pile | `@nestjs/schedule`, pg-boss, pg_cron, écartés |
| Compte SMS par prestataire réglé par la plateforme, secret scellé par l'anneau SMTP (AAD distincte), fournisseur factice refusé en production (DM `01M9EXAJR2G0AJ43R5EP0WTKC4`) | aucun fournisseur choisi ; même dette qu'ADR-322 | KMS pour le secret ; adaptateur réel sans choix |
| Lecture croisée de l'audit dans la transaction cloisonnée du prestataire, trace imposée par le code (DM `01M9EXAT1K2B0NP4XG9ETFQ31Z`) | aucun droit de base nouveau | fonction de base imposant la trace, écartée par le porteur |
| Agrégats de la plateforme : une lecture cloisonnée par prestataire, plafond 200, `truncated` (DM `01M9EXB194X3HKFZEBQSK6RPWV`) | aucun droit de base nouveau | lecture transverse en base |
| ORG-12 : émission du code seule (DM `01M9EX9WSGANQ39G838PMAC0CB`) | l'API n'a ni client d'administration du serveur d'identité ni PIN ; la session du personnel est à la mission E | activation et PIN en table de l'API (écart à ADR-286) |
| Contrat élargi par ajouts, un seul droit retiré | « back-office complet » voulu par le porteur | écrans réduits, écartés |

## Écarts de sécurité à consigner (règle 3), soumis et acceptés au plan
SUP-08 (décision d'une personne, affaiblit), COM-08 (anneau de clés copié, secret plus exposé), PLT-09 (même dette qu'ADR-322 ; compte réglé par la plateforme, écart à ADR-288), COM-08 SMS (écart à ADR-306), COM-06 (élargit un droit), MCH-07 et MCH-08, ORG-15 et file SUP-08 (lectures élargies), ORG-12 (secret d'authentification nouveau), OPE-14 (renforce : retire un droit), livraison « au moins une fois » (limite). Chaque écart a son test de borne prévu (voir `plan.md`). **Aucun faux en production** : faux SMS, faux courrier, horloge des rappels refusés au démarrage, preuve par test (C-004).

## Fichiers à faire relire par une personne (règle 4)
Migration(s) 0116+ et `post-roles.sql` § 22 (droits, `cashless_notifier`, `assert_reversible`, `unblock_wallet`) ; `notifier` et coffre SMS ; `cashier-access` (code, empreinte, clé `CASHIER_CODE_HMAC_KEY`) ; lecture croisée de l'audit ; agrégats de la plateforme ; contrat (`x-roles`, baseline).

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14m) ; `docs/09-class-diagram.md` (six tables prévues).

## Nécessaire pour cette mission ? Oui (proposition de l'Agent) : nouveau processus, nouveau rôle de base, six tables, écarts de sécurité à tracer.
## Complet ? Oui pour le plan (proposition de l'Agent), à recaler après la revue ; vue C4 non redessinée (le conteneur `notifier` est décrit en table), ADR et points ouverts à écrire par le lot du contrat.
## Validé par : porteur, le 10/12/2026 (nécessaire : oui, sans 03 ni 08 ; complet : oui pour le plan)
