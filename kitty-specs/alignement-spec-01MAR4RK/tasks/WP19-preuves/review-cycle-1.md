---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-29T07:09:14Z'
reviewer_agent: claude
wp_id: WP19
---

# WP19, relecture 1 : rejet (documents seulement ; aucun défaut de code trouvé)

## Bloquant

1. `docs/passation-AL/relecture-humaine.md` se dit la liste des fichiers d'argent, de droits et de clés (T082 : « liste exacte »)
   et il en manque beaucoup, tous modifiés depuis `9dc17e226` (`git diff --numstat 9dc17e226 HEAD`). Chemins sous `apps/api/src/`.
   - Argent : `topups/desk/desk-topup.service.ts` (+222 -29), `topups/psp/psp-payment-processor.ts`, `topups/psp/psp-topups.service.ts`,
     `ledger/ledger-engine.service.ts`, `ledger/db/ledger-queries.ts`, `ledger/status-matrix.ts`, `ledger/builders/closing/backoffice.ts`,
     `closing/calculators/breakage.ts`, `offline/processing/offline-operation.processor.ts`, `offline/processing/compliance-input.reader.ts`,
     `organization/tenant/fee-rules.service.ts`, `organization/tenant/fee-rule-applied.ts`, `configuration/sql-config-resolver.ts`,
     `media/lifecycle/deposit.service.ts`, et `tools/edge-admin/src/{commands,db,main}.ts` (pose le plafond des écritures manuelles).
   - Droits et sécurité : `processes/controls/long-transactions.worker.ts` (coupure, OP-N410), `vendors/vendors.service.ts`,
     `vendors/vendors.controller.ts`, `vendors/vendor-sessions.service.ts`, `vendors/vendor-cap.ts`, `kyc/kyc-revocation-action.ts`,
     `anomalies/anomalies.controller.ts`, `anomalies/anomalies.service.ts`, `config/config.ts` (garde de production, limites de codes),
     `media/claims/claims.service.ts`, `media/taps/tap.service.ts`, et `apps/back-office/src/server/bff/operations.ts` (relais).
   - Clés : `kms/aws/aws-kms.ts`, `kms/kms.module.ts`, `kms/kms.ports.ts`, `sealing/sealing.module.ts`.
   Les ajouter avec leur point sensible, ou écrire pourquoi un fichier n'a rien à relire. Repasser la commande sur tout le diff.

## À corriger dans la même passe

2. `docs/passation-AL/preuves.md:55` : « NFR-004 (`snapshot-latency`) » n'est pas le NFR-004 de la mission (`spec.md:219`, stockage
   borné des notifications refusées), qui n'a ainsi aucune ligne de preuve. Renommer la mesure et ajouter la preuve
   (`tests_al_rejected_body.sql`, assertions 17, 18, 24 : rouges contraintes retirées, rejoué à la relecture).
3. `docs/POINTS_OUVERTS.md` §21 : OP-N422 à OP-N433 n'ont pas de condition de levée, et la plupart pas de mission (« Porteur du
   projet »). Écrire la condition de levée de chacun ; la mission reste au porteur (« à désigner »).
4. `docs/registre-regles-tests.md:81` annonce « les règles vérifiées par mutation sont listées en fin de fichier » : la liste est dans
   `preuves.md`, le dire ainsi.

## Vérifié et conforme (ne pas refaire)

Les 24 têtes de lanes et de planification sont ancêtres ; les six fusions résolues à la main n'ont rien perdu ; 27 suites pgTAP de
droits et AL vertes sur base neuve ; 11 mutations rouges ; registre et consignation (348 tests) verts ; contrat 693/0 ; typecheck,
ESLint, Prettier, banc NFC verts.
