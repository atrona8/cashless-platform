---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-26T17:24:42Z'
reviewer_agent: claude
wp_id: WP12
---

# WP12, relecture : changement demandé (un bloquant)

## B1. Test de limite d'ADR-440 absent, et la limite n'est pas tenue dans le code

- `apps/api/src/kms/aws/aws-kms.ts:63` met `scheduleKeyDeletion` (qui appelle `DescribeKey`, lignes 224-225) dans le droit
  `keyAdmin`. Ce droit n'est pas réservé au processus `key-admin` : `apps/api/src/cli/device-keys.ts:303` et les essais
  (`external-services/trial/aws-trial.ts:30`, `device-keys-trial.ts:84`) le reçoivent par `createKms(config, ['keyAdmin'])`.
  Ils peuvent donc programmer une destruction, et lire la clé.
- Reproduit : ajouter `await keyAdmin.scheduleKeyDeletion(ref, 30);` après `cli/device-keys.ts:151` ; les suites
  `unit/kms`, `unit/architecture`, `unit/processes`, `unit/device-keys` passent toutes (12 suites, 301 tests).
- ADR-440, « Test de limite » : un test doit échouer si un autre processus que `key-admin` peut appeler cette lecture.

Attendu (renforcement, à faire puis signaler) : la destruction programmée sort du droit partagé (droit et port propres, donnés
au seul processus `key-admin`, pas à la commande des clés des terminaux ni aux essais), avec un test qui échoue si un autre
appelant de `createKms` ou un autre droit l'expose, et si `DescribeKeyCommand` est utilisé ailleurs que dans la reprise d'une
destruction.

## Constats non bloquants (à ne pas traiter sans décision)

- `0159_tag_key_deletion_guard.sql` : la jointure sur `kms_key_ref` se limite au même prestataire. Une référence partagée
  entre deux prestataires (saisie manuelle) ne serait pas protégée. L'étendre serait un renforcement.
- Les clés désactivées avant cette version ne sont jamais programmées : à consigner dans `POINTS_OUVERTS.md` (WP19).
- Rien n'empêche `key-admin` lancé depuis un poste avec `KMS_BACKEND=real` et des droits de production de programmer une
  destruction (déjà vrai pour `DisableKey`, mais celle-ci est irréversible) : à porter au porteur.
