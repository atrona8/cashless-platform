-- desk_debt_writeoff_open_at en SECURITY DEFINER étroit (migration 0109 ; mission J, lot WP06 ; ADR-313).
-- Lancer : PGDATABASE=<base> bash docs/passation-J/scripts/pgtap.sh tests/tests_desk_debt_open_at.sql
-- Couvre : date du prestataire de la session, refus entre prestataires, grand livre inconnu, refus fermé,
-- et fonction DEFINER à chemin de recherche fixé.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;

INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('109a00'), 'PLATFORM', 'Plateforme 0109', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('109a01'), 'OPERATOR', 'Prestataire 0109 A', 'SN'),
       (pg_temp.id('109a02'), 'OPERATOR', 'Prestataire 0109 B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('109b01'), 'ORGANIZER', pg_temp.id('109a01'), 'Organisateur 0109', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('109c01'), 'SN', 109001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
VALUES (pg_temp.id('109d01'), pg_temp.id('109a01'), pg_temp.id('109b01'), 'Événement 0109', 'XOF',
        'Africa/Dakar', pg_temp.id('109c01'), 'ORGANIZER', 'ORGANIZER', 'DRAFT', 'PLATFORM',
        '2026-06-01 00:00+00'),
       (pg_temp.id('109d02'), pg_temp.id('109a01'), pg_temp.id('109b01'), 'Sans fin 0109', 'XOF',
        'Africa/Dakar', pg_temp.id('109c01'), 'ORGANIZER', 'ORGANIZER', 'DRAFT', 'PLATFORM', NULL);
SELECT set_config('app.operator_id', pg_temp.id('109a01')::text, true);
CREATE TEMP TABLE lg AS
SELECT e AS ev, open_event_ledger(pg_temp.id(e)) AS id FROM (VALUES ('109d01'), ('109d02')) v(e);

SELECT is(desk_debt_writeoff_open_at((SELECT id FROM lg WHERE ev = '109d01')),
  '2026-06-16 00:00+00'::timestamptz, 'prestataire de la session : fin + 15 jours');
SELECT is(desk_debt_writeoff_open_at((SELECT id FROM lg WHERE ev = '109d02')), 'infinity'::timestamptz,
  'sans date de fin : refus fermé (infinity)');
SELECT is(pg_temp.msg($$SELECT desk_debt_writeoff_open_at(pg_temp.id('109ffff'))$$),
  'P0002 Objet introuvable', 'grand livre inconnu : introuvable');
SELECT set_config('app.operator_id', pg_temp.id('109a02')::text, true);
SELECT is(pg_temp.msg(format('SELECT desk_debt_writeoff_open_at(%L)', (SELECT id FROM lg WHERE ev = '109d01'))),
  'P0002 Objet introuvable', 'grand livre d''un autre prestataire : refusé (assert_tenant)');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.msg(format('SELECT desk_debt_writeoff_open_at(%L)', (SELECT id FROM lg WHERE ev = '109d01'))),
  'P0002 Objet introuvable', 'sans prestataire de session : refusé');
SELECT is((SELECT prosecdef FROM pg_proc WHERE proname = 'desk_debt_writeoff_open_at'), true, 'SECURITY DEFINER');
SELECT ok((SELECT 'search_path=public, pg_temp' = ANY (proconfig) FROM pg_proc
            WHERE proname = 'desk_debt_writeoff_open_at'), 'search_path fixé');
SELECT is(has_function_privilege('public', 'desk_debt_writeoff_open_at(uuid)', 'EXECUTE'), false,
  'aucun EXECUTE pour PUBLIC');
SELECT is(has_function_privilege('cashless_app', 'desk_debt_writeoff_open_at(uuid)', 'EXECUTE'), true,
  'cashless_app exécute');
SELECT is(has_function_privilege('cashless_platform', 'desk_debt_writeoff_open_at(uuid)', 'EXECUTE'), false,
  'cashless_platform n''exécute pas');

SELECT * FROM finish();
ROLLBACK;
