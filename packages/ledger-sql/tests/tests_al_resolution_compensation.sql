-- Compensation d'une résolution réglée après le versement (migration 0162, mission AL, lot WP08 ;
-- ADR-444) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent, droits de la base.
-- Les bornes (montant, unicité, jamais avant le versement, somme nulle, verrou) sont jouées par les
-- routes : apps/api/test/integration/anomalies/anomaly-resolution-closing.spec.ts. Ici : droits,
-- cloisonnement, immuabilité.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

SELECT ok(has_table_privilege('cashless_app', 'anomaly_resolution_compensation', 'SELECT'),
          'app : lit le justificatif');
SELECT ok(NOT has_table_privilege('cashless_app', 'anomaly_resolution_compensation', p),
          'app : pas de ' || p)
  FROM unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p;
SELECT ok(NOT has_table_privilege(r, 'anomaly_resolution_compensation', 'SELECT'),
          r || ' : ne lit pas')
  FROM unnest(ARRAY['cashless_platform', 'cashless_maint', 'cashless_edge']) r;
SELECT ok(NOT has_function_privilege(r, 'compensate_resolution(uuid)', 'EXECUTE'),
          r || ' : n''écrit aucune compensation')
  FROM unnest(ARRAY['cashless_app', 'cashless_platform', 'cashless_maint', 'cashless_edge']) r;
SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
            WHERE relname = 'anomaly_resolution_compensation'), 'cloisonnement imposé');
SELECT is((SELECT count(*)::int FROM pg_trigger
            WHERE tgrelid = 'anomaly_resolution_compensation'::regclass AND NOT tgisinternal
              AND tgfoid = 'forbid_mutation'::regproc), 2, 'ajout seul');

SELECT * FROM finish(true);
ROLLBACK;
