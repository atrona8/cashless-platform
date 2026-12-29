# Registre : chaque règle alignée et le test qui la protège

Mission AL (alignement sur la SPEC), FR-030, AL-115. Une ligne par ligne de l'inventaire (`revalidation.md` de la mission), puis
les règles ajoutées par la mission. `apps/api/test/unit/rules-register.spec.ts` échoue si un fichier cité n'existe plus, si une ligne
de l'inventaire manque ici, ou si une ligne « faite » ou « consignée » ne cite rien.

Le registre prouve qu'un test existe, pas qu'il est suffisant. Les règles vérifiées par mutation le 29/12/2026 sont listées dans
`docs/passation-AL/preuves.md`. Sections : `docs/SPECIFICATION.md`.

**Issues** : `faite` (code aligné, test cité), `déjà faite` (avant AL), `texte` (la SPEC a été corrigée, aucun code), `consignée`
(point ouvert), `renvoyée` (hors AL, mission ou personne nommée).

## Lignes de l'inventaire

| Ligne | Règle | SPEC | Test ou texte | Issue |
|---|---|---|---|---|
| AL-002 | Aucune région supposée : la production refuse de démarrer sans `AWS_REGION` | §2.2 | `apps/api/test/unit/config.spec.ts`, `apps/api/test/unit/kms/kms-module.spec.ts` | faite |
| AL-005 | La base contrôle le type du parent d'un commerçant | §3.1 | `packages/ledger-sql/tests/tests_al_identity_guards.sql`, `apps/api/test/integration/organization/party-parent-concurrency.spec.ts` | faite |
| AL-008 | Un vendeur ne vend que sur un point de vente où il est habilité (100 au plus par point de vente) | §3.3 | `packages/ledger-sql/tests/tests_al_vendor_pos_access.sql`, `apps/api/test/integration/vendors/vendor-pos-access.spec.ts`, `apps/api/test/integration/vendors/vendor-cap.spec.ts` | faite |
| AL-009 | Compte SMS du prestataire : fermé par défaut, ouvert par la plateforme (ADR-434) | §3.2 | `packages/ledger-sql/tests/tests_al_sms_policy.sql`, `apps/api/test/integration/operator-settings/sms/sms-operator.spec.ts`, `apps/api/test/integration/operator-settings/sms/sms-policy-dispatch.spec.ts` | faite |
| AL-010 | La liste des vendeurs d'un terminal est bornée à 100 | §3.3 | `apps/api/test/integration/vendors/vendor-cap.spec.ts`, `apps/api/test/unit/vendors/vendors.dto.spec.ts` | faite |
| AL-011 | Une opération en espèces s'écrit sur la session de son caissier | §8 | `apps/api/test/integration/topups/desk-topup-session.spec.ts` | déjà faite (RS) |
| AL-014 | La base connaît toutes les actions à deux personnes du contrat | §3.4 | `packages/ledger-sql/tests/tests_al_identity_guards.sql`, `apps/api/test/integration/approval/approval-actions-check.spec.ts` | faite |
| AL-018 | Le contrat ne prête plus d'accès à la passerelle reportée en V2 | §3.4 | `apps/api/test/unit/contracts/mission-al-contract.spec.ts` | faite |
| AL-021 | Ligne renvoyée | §4 | mission RV | renvoyée |
| AL-022 | Un profil de législation ne prend jamais effet avant le jour de sa création (ADR-443 : le propriétaire n'est pas visé) | §4.1 | `packages/ledger-sql/tests/tests_al_jurisdiction_psp.sql` | faite |
| AL-026 | Chaque écriture garde sa version de configuration | §4.1 | `packages/ledger-sql/tests/tests_al_config_version.sql`, `apps/api/test/integration/organization/config-version-snapshot.spec.ts`, `apps/api/test/integration/organization/config-version-backfill-rls.spec.ts` | faite |
| AL-032 | Niveaux de `spend_order` | §4.2 | SPEC corrigée | texte |
| AL-040 | L'ancien champ d'émetteur est retiré, l'émetteur du grand livre gardé (OP-N405) | §4.4 | `packages/ledger-sql/tests/tests_al_identity_guards.sql`, `packages/ledger-sql/tests/tests_configuration.sql` | faite |
| AL-042 | Le compte d'un PSP ne passe pas du mauvais côté sans alerte | §5.2 | `packages/ledger-sql/tests/tests_al_jurisdiction_psp.sql` | faite |
| AL-043 | Titulaire « Plateforme » de la banque et des PSP (vrai depuis le modèle unique) | §5.2 | `packages/ledger-sql/tests/tests_single_funds_model.sql` | déjà faite (MU) |
| AL-044 | Phrase sur `account_merchant_hot` | §5.2 | SPEC corrigée | texte |
| AL-045 | Liste des types d'écriture | §5.3 | SPEC corrigée | texte |
| AL-046 | Écriture manuelle au grand livre à deux, bornée par la base (ADR-433, ADR-444) | §5.3, §10.4 | `packages/ledger-sql/tests/tests_al_anomaly_resolution.sql`, `packages/ledger-sql/tests/tests_al_resolution_compensation.sql`, `apps/api/test/integration/offline/anomaly-resolution.spec.ts`, `apps/api/test/integration/anomalies/anomaly-resolution-api.spec.ts`, `apps/api/test/integration/anomalies/anomaly-resolution-closing.spec.ts`, `apps/back-office/test/ui/anomalies/anomaly-resolution.test.tsx` | faite |
| AL-047 | La casse destinée au prestataire est partagée selon le contrat (ADR-438) | §5.3 | `apps/api/test/unit/ledger/breakage.spec.ts`, `apps/api/test/unit/closing/calculators.spec.ts` | faite |
| AL-049 | La marge de recharge exige la date de l'opération | §5.3 | `packages/ledger-sql/tests/tests_al_identity_guards.sql` | faite |
| AL-050 | Gardes avant l'étape 1 de `post_transaction` | §5.4 | SPEC corrigée | texte |
| AL-051 | Toute règle de frais que le système n'applique pas est refusée | §5.5, §5.6 | `apps/api/test/integration/organization/fee-rules-applied.spec.ts`, `apps/api/test/integration/organization/fee-rules-concurrency.spec.ts` | faite |
| AL-052 | Montants relus de la base en `Number` | §5.5 | OP-N411 | consignée |
| AL-053 | Un agent sans téléphone ne peut pas identifier | §6.3 | `packages/ledger-sql/tests/tests_al_identity_guards.sql`, `packages/ledger-sql/tests/tests_kyc_functions.sql`, `apps/api/test/integration/kyc/create.spec.ts` | faite |
| AL-054 | La révocation d'une identification exige la demande approuvée, relue par la base | §6.3 | `packages/ledger-sql/tests/tests_al_identity_guards.sql`, `apps/api/test/integration/kyc/revoke.spec.ts` | faite |
| AL-055 | Numéro de pièce complet | §6 | changements du collaborateur, avis du juriste | renvoyée |
| AL-057 | Seuls deux cas d'ajustement ; aucun transfert de solde | §6.5 | `packages/ledger-sql/tests/tests_al_anomaly_resolution.sql`, `apps/api/test/integration/anomalies/anomaly-resolution-api.spec.ts` | faite |
| AL-058 | Destruction d'une clé désactivée et sans bracelet, programmée à 30 jours (ADR-439, ADR-440) | §7.7 | `apps/api/test/unit/kms/key-destruction-boundary.spec.ts`, `apps/api/test/unit/kms/aws/aws-kms.spec.ts`, `apps/api/test/integration/media/keys.spec.ts` | faite |
| AL-059 | Activation d'un bracelet à sa première recharge | §7.8 | `apps/api/test/integration/topups/desk-topup-first.spec.ts` | faite |
| AL-060 | Aucune recharge en espèces hors ligne | §8.1, §9.3 | `packages/ledger-sql/tests/tests_offline_policy.sql` | déjà faite (RS) |
| AL-061 | Relevé commerçant par article et par taux (ADR-445, ADR-446) | §8.1 | `apps/api/test/integration/statements/merchant-article-statement.spec.ts`, `apps/api/test/integration/statements/merchant-article-access.spec.ts`, `apps/api/test/integration/statements/heavy-statement-limit.spec.ts`, `apps/api/test/unit/statements/chunked-csv.spec.ts`, `apps/back-office/test/ui/merchant-space/merchant-article-statement.test.tsx` | faite |
| AL-062 | Pas de guichet de recharge sur iOS (ADR-437) | §8.1, §8.2 | SPEC corrigée | texte |
| AL-064 | Un QR de paiement dure toujours 60 s | §8.3, §9.8 | `apps/api/test/unit/contracts/mission-al-contract.spec.ts`, `apps/api/test/integration/payment-requests/merchant-qr.spec.ts` | faite |
| AL-065 | 10 demandes de code au plus par adresse et par heure en production | §8.5 | `apps/api/test/unit/config.spec.ts`, `apps/api/test/unit/production-guard.spec.ts` | faite |
| AL-073 | Préfixe `plt:` des clés d'idempotence | §10.2 | SPEC corrigée | texte |
| AL-074 | Contenu d'une notification refusée gardé 30 jours, 64 Ko, plafonné (ADR-435) | §11.1 | `packages/ledger-sql/tests/tests_al_rejected_body.sql`, `apps/api/test/unit/webhooks/rejected-body-mask.spec.ts`, `apps/api/test/integration/webhooks/rejections.spec.ts` | faite |
| AL-079 | `DESK_DEBT_TO_OPERATOR` dans la matrice | §12.1 | SPEC corrigée | texte |
| AL-080 | Aucune casse au guichet pendant le règlement | §12.1 | `apps/api/test/unit/status-matrix.spec.ts`, `apps/api/test/integration/media/release-breakage.spec.ts` | faite |
| AL-087 | Type d'anomalie `ISSUANCE_COVERAGE_GAP` | §12.2 | SPEC corrigée | texte |
| AL-089 | Toutes les vues en `security_invoker` | §13.1 | `packages/ledger-sql/tests/tests_al_security_invoker.sql` | faite |
| AL-090 | Ligne de l'application terminal | §14 | équipe terminal, hors dépôt | renvoyée |
| AL-095 | Durées de conservation | §14 | juriste | renvoyée |
| AL-097 | Les transactions applicatives de plus de 60 s sont coupées (ADR-436) | §13.7 | `packages/ledger-sql/tests/tests_al_terminate.sql`, `apps/api/test/integration/controls/controls-terminate.spec.ts`, `apps/api/test/integration/controls/controls-terminate-schema-owner.spec.ts` | faite |
| AL-098 | `PHONE_CHANGE` dans `otp_challenge.purpose` | §14.3 | SPEC corrigée | texte |
| AL-101 | Niveaux de lecture NFC sans p99 | §15 | `tools/nfc-bench/reference/test_analyse_mesures.py` | faite |
| AL-104 | Codes d'erreur de l'API en cinq langues | §10 | porteur | renvoyée |
| AL-106 | Sans effet sous 50 millions de lignes | §13 | à décider | renvoyée |
| AL-111 | Coupure de 30 minutes sur 10 terminaux : aucun doublon, aucun écart inexpliqué | §16 | `apps/api/test/integration/offline-outage/outage.spec.ts`, `apps/api/test/integration/offline-outage/reversal-lock-order.spec.ts` | faite |
| AL-115 | Registre règle et test | §16 | `apps/api/test/unit/rules-register.spec.ts` | faite |

## Règles ajoutées par la mission

| Règle | SPEC | Test | Issue |
|---|---|---|---|
| Frais d'activation et caution de mode C pris sur le premier crédit payé, crédit trop faible refusé (ADR-441) | §5.4, §7.9 | `packages/ledger-sql/tests/tests_al_activation_fee.sql`, `apps/api/test/integration/activation-fee/desk.spec.ts`, `apps/api/test/integration/activation-fee/psp.spec.ts`, `apps/api/test/integration/activation-fee/rules.spec.ts`, `apps/api/test/integration/activation-fee/concurrency.spec.ts` | faite |
| Le plafond anonyme reste atteignable avec les frais, la caution et les frais du moyen de paiement (ADR-441) | §6, §7.9 | `apps/api/test/integration/activation-fee/cap-http.spec.ts`, `apps/api/test/integration/activation-fee/cap-concurrency.spec.ts`, `apps/api/test/integration/activation-fee/event-creation.spec.ts`, `apps/back-office/test/ui/errors/first-credit-over-cap.test.ts` | faite |
| Une clé de bracelets appartient à un seul prestataire (ADR-442) | §7.7 | `packages/ledger-sql/tests/tests_al_key_single_operator.sql`, `apps/api/test/integration/media/key-single-operator.spec.ts` | faite |
| Vente tardive ou indemnisation après le versement : compensation à somme nulle (ADR-444) | §11.4 | `packages/ledger-sql/tests/tests_al_resolution_compensation.sql` | faite |
| Annulation : inverse exact, et seulement d'une vente, d'un achat « Autre » en caisse ouverte ou d'une résolution avec sa vente (ADR-447) | §3.4, §5.3 | `packages/ledger-sql/tests/tests_al_reversal_mirror.sql`, `packages/ledger-sql/tests/tests_al_reversal_other_session.sql`, `apps/api/test/integration/cash-sessions/stale-count.spec.ts`, `apps/api/test/integration/statements/reversal-commission.spec.ts` | faite |
| Écriture de versement liée à son ordre ; clés de versement réservées (ADR-448) | §3.4, §5.4, §11.4 | `packages/ledger-sql/tests/tests_al_payout_entry.sql`, `apps/api/test/integration/payouts/payout-entry-guard.spec.ts` | faite |
| Frais appliqués : la règle de chaque ligne de frais est gardée (FR-008) | §5.5 | `packages/ledger-sql/tests/tests_al_config_version.sql` | faite |
