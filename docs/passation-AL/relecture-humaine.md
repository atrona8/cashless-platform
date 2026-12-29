# Mission AL : fichiers à faire relire par une personne

Aucune relecture faite par un agent ne vaut relecture indépendante (règle des écarts de sécurité, point 4). La base de
comparaison est `9dc17e226` (`main` avant la mission).

**Par où commencer** : les priorités se lisent dans l'ordre. P1 : ce qui ne se rattrape pas (clés détruites, argent parti,
écriture au grand livre). P2 : les autres chemins d'argent. P3 : droits, identités, secrets. P4 : contrat, écrans servis,
outillage.

**Liste contrôlée** : `python3 -I docs/passation-AL/scripts/verifier-relecture.py` compare cette page à
`git diff --name-only 9dc17e226...HEAD`. Chaque fichier modifié est cité ici avec son chemin complet, ou écarté par une
règle de la dernière section ; sinon le script échoue. Le contrôle n'est pas dans le test permanent du registre : la
comparaison part d'un commit fixe, donc tout changement postérieur à la mission ferait échouer ce test, et la CI n'a pas
toujours l'historique nécessaire.

**État au 29/12/2026** : le porteur déclare les fichiers P1 relus par une personne (réponse donnée avant la fusion de la PR #89).
P2, P3 et P4 : non confirmés.

## P1 : irréversible et écritures au grand livre

| Fichiers | Point sensible, question à se poser |
|---|---|
| `packages/ledger-sql/migrations/0159_tag_key_deletion_guard.sql`, `packages/ledger-sql/migrations/0161_tag_key_single_operator.sql` | Destruction **irréversible** d’une clé de bracelets. Une clé encore utile, chez un prestataire quelconque, peut-elle être détruite ? |
| `apps/api/src/kms/aws/aws-key-destruction.ts`, `apps/api/src/kms/key-destruction.module.ts`, `apps/api/src/media/keys/key-admin.worker.ts`, `apps/api/src/media/keys/job-gate.ts`, `apps/api/src/processes/key-admin.module.ts` | Droits `kms:ScheduleKeyDeletion` et `kms:DescribeKey` (OP-N412). Seul le processus `key-admin` les porte-t-il, dans le code et dans IAM ? |
| `packages/ledger-sql/migrations/0164_payout_entry_guard.sql` | Écriture de versement liée à son ordre (OP-N420, **reste ouvert jusqu’à cette relecture**). Peut-on engager, confirmer ou défaire un versement sans ordre ni seconde personne, ou empêcher un versement légitime ? |
| `packages/ledger-sql/migrations/0163_reversal_exact_mirror.sql` | Liste fermée et inverse exact (OP-N417). Une voie d’écriture échappe-t-elle au contrôle ? Un parcours légitime est-il refusé ? |
| `packages/ledger-sql/migrations/0154_anomaly_resolution.sql`, `packages/ledger-sql/migrations/0162_resolution_compensation.sql` | Écriture manuelle à deux (OP-N407) et compensation après versement. Peut-on écrire sans seconde personne, deux fois, au-delà du montant figé ou du plafond ? La somme est-elle nulle par partie ? |
| `apps/api/src/offline/anomalies/anomaly-resolution.ts`, `apps/api/src/anomalies/resolution/anomaly-resolution-action.ts`, `apps/api/src/anomalies/resolution/anomaly-resolution-debits.ts`, `apps/api/src/anomalies/resolution/anomaly-resolution-refusal.ts`, `apps/api/src/anomalies/resolution/anomaly-resolution.guard.ts`, `apps/api/src/anomalies/resolution/anomaly-resolution.view.ts`, `apps/api/src/anomalies/anomalies.controller.ts`, `apps/api/src/anomalies/anomalies.service.ts`, `apps/api/src/anomalies/anomalies.dto.ts`, `apps/api/src/anomalies/anomalies.module.ts` | Le plan exécuté est-il celui que le valideur a vu ? Qui peut demander et valider ? |
| `tools/edge-admin/src/commands.ts`, `tools/edge-admin/src/db.ts`, `tools/edge-admin/src/main.ts` | Réglage du plafond par règlement, hors de l’API. Qui peut le monter, et la trace d’audit est-elle fiable ? |

## P2 : montants pris, crédits, frais, casse

| Fichiers | Point sensible, question à se poser |
|---|---|
| `packages/ledger-sql/migrations/0160_activation_fee.sql`, `packages/ledger-sql/migrations/0152_fee_and_config_version.sql`, `packages/ledger-sql/migrations/0153_jurisdiction_and_psp_side.sql` | Frais sur le premier crédit (`CL160`), version et règle gardées, profil jamais rétroactif, levée brève de la RLS forcée (OP-N414). La reprise des lignes est-elle juste ? La levée est-elle refermée dans tous les cas ? |
| `apps/api/src/activation-fee/activation-fee.service.ts`, `apps/api/src/activation-fee/pending.ts`, `apps/api/src/media/lifecycle/activation.service.ts`, `apps/api/src/media/lifecycle/deposit.service.ts`, `apps/api/src/media/lifecycle/deferred-audit.ts`, `apps/api/src/media/lifecycle/lifecycle.module.ts`, `apps/api/src/media/claims/claims.service.ts`, `apps/api/src/media/taps/tap.service.ts`, `apps/api/src/customer-app/me.service.ts` | Frais, caution et minimum : le festivalier paie-t-il exactement ce qui lui a été annoncé, une seule fois ? Les verrous sont-ils pris dans le même ordre partout ? |
| `apps/api/src/topups/desk/desk-topup.service.ts`, `apps/api/src/topups/psp/psp-payment-processor.ts`, `apps/api/src/topups/psp/psp-topups.service.ts`, `apps/api/src/topups/psp/psp-refusals.ts`, `apps/api/src/topups/poller/poller.module.ts` | Recharge au guichet et par PSP sous le minimum. Un paiement encaissé peut-il être perdu ou crédité deux fois (OP-N416) ? |
| `apps/api/src/ledger/ledger-engine.service.ts`, `apps/api/src/ledger/db/ledger-queries.ts`, `apps/api/src/ledger/status-matrix.ts`, `apps/api/src/ledger/builders/closing/backoffice.ts`, `apps/api/src/closing/calculators/breakage.ts` | Casse et clés admises selon l’état de l’événement. Une écriture est-elle admise hors de son état ou envoyée au mauvais bénéficiaire ? |
| `apps/api/src/offline/processing/offline-operation.processor.ts`, `apps/api/src/offline/processing/compliance-input.reader.ts` | Opérations hors ligne refusées. Un refus laisse-t-il la bonne anomalie et le bon montant ? |
| `apps/api/src/configuration/sql-config-resolver.ts`, `apps/api/src/organization/tenant/fee-rules.service.ts`, `apps/api/src/organization/tenant/fee-rule-applied.ts` | Choix de la règle de frais (OP-N422). Une règle acceptée est-elle bien celle qui s’applique ? |

## P3 : droits, identités, secrets

| Fichiers | Point sensible, question à se poser |
|---|---|
| `packages/ledger-sql/post-roles.sql` | Sections 32 à 40 : droits, `SECURITY DEFINER`, listes de colonnes. Un rôle gagne-t-il plus que sa fonction n’exige ? Section 37 : `ledger_tx_cutter` reste-t-il sans connexion (OP-N410) ? |
| `packages/ledger-sql/migrations/0150_identity_and_party_guards.sql`, `packages/ledger-sql/migrations/0151_views_security_invoker.sql`, `packages/ledger-sql/migrations/0155_vendor_pos_access.sql`, `packages/ledger-sql/migrations/0158_terminate_long_transactions.sql` | Identité et actions à deux, vues sous les droits du lecteur, habilitation par point de vente, coupure de sessions. Peut-on valider sa propre demande, lire un secret, vendre après retrait, couper une session hors liste ? |
| `apps/api/src/processes/controls/long-transactions.worker.ts`, `apps/api/src/processes/bootstrap.ts`, `apps/api/src/processes/maintenance.module.ts` | Coupure et assemblage des processus. Un contrôle de démarrage a-t-il été retiré ? |
| `apps/api/src/approval/approval.controller.ts`, `apps/api/src/approval/approval.service.ts`, `apps/api/src/audit/audit.service.ts`, `apps/api/src/kyc/kyc-revocation-action.ts`, `apps/api/src/events/events.service.ts`, `apps/api/src/events/participations/participation-approval-actions.ts`, `apps/api/src/events/participations/participations.service.ts`, `apps/api/src/organization/platform/operators.service.ts`, `apps/api/src/organization/platform/identity-settings.service.ts`, `apps/api/src/configuration/jurisdiction.service.ts`, `apps/api/src/config/config.ts` | Voies d’approbation, identité de l’agent, réglages de plateforme. Un contrôle a-t-il été retiré en chemin ? Un réglage faible est-il admis en production ? |
| `apps/api/src/vendors/vendor-activation.service.ts`, `apps/api/src/vendors/vendor-cap.ts`, `apps/api/src/vendors/vendor-session-guard.ts`, `apps/api/src/vendors/vendor-sessions.service.ts`, `apps/api/src/vendors/vendors.controller.ts`, `apps/api/src/vendors/vendors.dto.ts`, `apps/api/src/vendors/vendors.service.ts`, `apps/api/src/payment-requests/payment-request.service.ts`, `apps/api/src/payment-requests/payment-request.dto.ts` | Sessions de vendeur, plafond, durée du QR. Un vendeur non habilité encaisse-t-il (OP-N426) ? |
| `packages/ledger-sql/migrations/0156_operator_sms_policy.sql`, `apps/api/src/operator-settings/sms/sms-account.controller.ts`, `apps/api/src/operator-settings/sms/sms-account.dto.ts`, `apps/api/src/operator-settings/sms/sms-account.repository.ts`, `apps/api/src/operator-settings/sms/sms-account.service.ts`, `apps/api/src/operator-settings/sms/sms-policy.controller.ts`, `apps/api/src/operator-settings/sms/sms-policy.service.ts`, `apps/api/src/operator-settings/sms/sms-sender.port.ts`, `apps/api/src/operator-settings/sms/sms.module.ts`, `apps/api/src/operator-settings/sms/fake-sms-sender.ts`, `apps/api/src/notifier/notification-dispatch.worker.ts`, `apps/api/src/notifier/notifier.module.ts` | Secret saisi par le prestataire, scellé sans KMS (OP-N408, OP-N428). Sort-il dans une réponse, un journal, un audit ? Le faux expéditeur est-il refusé en production ? |
| `packages/ledger-sql/migrations/0157_rejected_webhook_body.sql`, `apps/api/src/webhooks/rejected-body.ts`, `apps/api/src/webhooks/webhook-body.ts`, `apps/api/src/webhooks/webhook-intake.service.ts`, `apps/api/src/webhooks/rejected-body-purge.worker.ts`, `apps/api/src/webhooks/webhook-rejections.ts`, `apps/api/src/webhooks/webhooks.controller.ts`, `apps/api/src/webhooks/webhooks.module.ts` | Contenu envoyé par un inconnu, gardé 30 jours (OP-N409, avis du juriste en plus). Les plafonds et le masque tiennent-ils ? |
| `apps/api/src/kms/aws/aws-kms.ts`, `apps/api/src/kms/kms.module.ts`, `apps/api/src/kms/kms.ports.ts`, `apps/api/src/kms/fake-kms.ts`, `apps/api/src/sealing/sealing.module.ts`, `apps/api/src/psp/psp.providers.ts` | Région exigée, ports du KMS. Un faux ou une valeur par défaut est-il possible en production ? |

## P4 : contrat, relais, relevés, outillage

| Fichiers | Point sensible, question à se poser |
|---|---|
| `packages/contracts/openapi.yaml`, `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json` | Chaque écart à la base est-il un ajout accepté ? Aucun rôle n’est-il élargi ? |
| `apps/back-office/src/app/api/bff/[operation]/route.ts`, `apps/back-office/src/server/bff/operations.ts` | Relais du navigateur : liste des opérations et reconnexion récente exigée. |
| `apps/api/src/statements/chunked-csv.ts`, `apps/api/src/statements/heavy-statement-limit.ts`, `apps/api/src/statements/merchant-article-statement.service.ts`, `apps/api/src/statements/party-statement.controller.ts`, `apps/api/src/statements/party-statement.service.ts`, `apps/api/src/statements/statement-access.ts`, `apps/api/src/statements/statement-categories.ts`, `apps/api/src/statements/statements.module.ts` | Qui lit quel relevé ; calcul partagé entre demandes. Deux demandeurs d’un même calcul ont-ils les mêmes droits ? |
| `apps/api/src/errors/problem.filter.ts`, `apps/api/src/errors/sqlstate-map.ts`, `apps/api/src/http/messages.en.json`, `apps/api/src/http/messages.fr.json` | Codes et détails d’erreur. Un détail interne sort-il ? |
| `.github/workflows/ledger-tests.yml`, `apps/api/jest.config.cjs` | Suites écartées ou lancées seules. Une suite ne tourne-t-elle plus du tout ? |

## Déjà signalé aux relecteurs

- La forme des autres écritures n'est pas contrôlée (OP-N421, mission FE) : la relecture de `0163` et `0164` ne la couvre pas.
- La base n'authentifie pas les personnes (OP-N56).

## Fichiers écartés, par règle

`**` couvre tout chemin, `*` un seul nom. Un fichier sensible qui tomberait sous une règle se cite quand même plus haut.

| Motif | Raison |
|---|---|
| `docs/**` | Documents et consignes |
| `kitty-specs/**` | Artefacts de planification |
| `**.md` | Documents |
| `**/test/**` | Tests et leurs montages |
| `**/tests/**` | Tests pgTAP |
| `**.spec.ts` | Tests |
| `**.test.ts` | Tests |
| `**.test.tsx` | Tests |
| `**.test.mjs` | Tests |
| `apps/back-office/e2e/**` | Essais au navigateur |
| `packages/ledger-sql/scenario_reference_test.sql` | Test généré |
| `packages/ledger-sql/tests_grand_livre_cashless.sql` | Test généré |
| `packages/ledger-sql/gen_golden.py` | Générateur des tests |
| `packages/ledger-sql/gen_tests.py` | Générateur des tests |
| `packages/ledger-sql/schema_consolide.sql` | Généré des migrations, comparé par `check:schema` |
| `**/generated/**` | Code généré du contrat, comparé par `check:generated` |
| `**.dart` | Client généré du contrat |
| `**/i18n/**.json` | Textes traduits |
| `apps/back-office/src/features/**` | Écrans : affichage et saisie, droits et montants décidés par l'API |
| `apps/back-office/src/components/**` | Composants d'affichage |
| `apps/back-office/src/lib/**` | Aides d'affichage et de navigation |
| `tools/activite-simulee/**` | Démonstration, jamais en production |
| `tools/demo-data/**` | Démonstration, refusée en production (`seed-guard.ts`) |
| `tools/audit-ui/**` | Audit des écrans, base d'essai |
| `tools/dev-db/**` | Poste de développement |
| `tools/nfc-bench/**` | Banc d'essai des bracelets |
