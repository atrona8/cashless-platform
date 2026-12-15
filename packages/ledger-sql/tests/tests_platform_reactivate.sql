-- Réactivation par un PLATFORM_ADMIN et CHECK « commerçant => organisateur parent » (mission E, WP14,
-- migration 0131) — pgTAP, écrit à la main. Un PLATFORM_ADMIN ne réactive qu'une personne dont il gère
-- TOUS les rôles actifs (OPERATOR_ADMIN seul) ; toute autre cible : CL001, sans oracle.
-- Lancer : bash docs/passation-E/scripts/pgtap.sh tests/tests_platform_reactivate.sql
-- A FAIRE RELIRE PAR UNE PERSONNE : fonction DEFINER sur les droits.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT md5('wp14/' || p)::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;

INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a1'), 'OPERATOR', 'Prestataire A', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('b1'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 1');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('d1'), 'SN', 131001, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
  funds_holder)
VALUES (pg_temp.id('e1'), pg_temp.id('a1'), pg_temp.id('b1'), 'Événement', 'XOF', 'Africa/Dakar',
  pg_temp.id('d1'), 'ORGANIZER');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), CASE WHEN o IS NULL THEN NULL ELSE pg_temp.id(o) END, 'https://idp.test',
  's131' || u, u || '@test', 'Personne ' || u
  FROM (VALUES ('pa', NULL), ('pa2', NULL), ('oa1', 'a1'), ('oa2', 'a1'), ('mixte', 'a1'),
               ('og', 'a1'), ('cas', 'a1'), ('vide', 'a1'), ('pa_off', NULL)) v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('pa'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
 (pg_temp.id('pa2'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
 (pg_temp.id('pa_off'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
 (pg_temp.id('oa1'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('oa2'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('mixte'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('mixte'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b1'), NULL),
 (pg_temp.id('og'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b1'), NULL),
 (pg_temp.id('cas'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og'));
-- Désactivés : deux OPERATOR_ADMIN, un mixte, un ORGANIZER_ADMIN, un caissier, un sans rôle, un PLATFORM_ADMIN.
UPDATE app_user SET status = 'DISABLED', disabled_at = now()
 WHERE id IN (pg_temp.id('oa2'), pg_temp.id('mixte'), pg_temp.id('og'), pg_temp.id('cas'),
              pg_temp.id('vide'), pg_temp.id('pa2'));
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);

-- 1. PLATFORM_ADMIN : borné aux personnes dont il gère tous les rôles ------------------------------
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('mixte'), pg_temp.id('pa'))$$), 'CL001',
  'OPERATOR_ADMIN et ORGANIZER_ADMIN à la fois : refusé (il ne gère pas tous les rôles)');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('og'), pg_temp.id('pa'))$$), 'CL001',
  'ORGANIZER_ADMIN : refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('cas'), pg_temp.id('pa'))$$), 'CL001',
  'CASHIER : refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('vide'), pg_temp.id('pa'))$$), 'CL001',
  'personne sans rôle actif : refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('pa2'), pg_temp.id('pa'))$$), 'CL001',
  'autre PLATFORM_ADMIN : refusé');
SELECT is(pg_temp.msg($$SELECT user_reactivate(pg_temp.id('og'), pg_temp.id('pa'))$$),
  pg_temp.msg($$SELECT user_reactivate(gen_random_uuid(), pg_temp.id('pa'))$$),
  'cible refusée et cible inconnue : même message (sans oracle)');
RESET ROLE;
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('pa')
 WHERE user_id = pg_temp.id('pa_off');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('pa_off'))$$), 'CL001',
  'PLATFORM_ADMIN dont le rôle est retiré : refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('pa'))$$), NULL,
  'PLATFORM_ADMIN réactive un OPERATOR_ADMIN : accepté');
RESET ROLE;
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('oa2')), 'ACTIVE', 'oa2 : ACTIVE');
SELECT is((SELECT count(*)::int FROM app_user WHERE status = 'DISABLED'
            AND id IN (pg_temp.id('mixte'), pg_temp.id('og'), pg_temp.id('cas'), pg_temp.id('vide'),
                       pg_temp.id('pa2'))), 5, 'les cinq cibles refusées sont restées DISABLED');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('pa'))$$), 'CL001',
  'cible déjà ACTIVE : refusé');
RESET ROLE;

-- 2. Un commerçant a un organisateur parent --------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO party (id, kind, operator_id, legal_name)
  VALUES (gen_random_uuid(), 'MERCHANT', pg_temp.id('a1'), 'Sans parent')$$), '23514',
  'commerçant sans parent_id : 23514');
SELECT is(pg_temp.code($$INSERT INTO party (id, kind, operator_id, parent_id, legal_name)
  VALUES (gen_random_uuid(), 'MERCHANT', pg_temp.id('a1'), pg_temp.id('b1'), 'Avec parent')$$),
  NULL, 'commerçant avec organisateur parent : accepté');
SELECT is(pg_temp.code($$INSERT INTO party (id, kind, operator_id, legal_name)
  VALUES (gen_random_uuid(), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 2')$$), NULL,
  'un organisateur n''a pas de parent : accepté');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conname = 'party_merchant_has_parent'),
  1, 'contrainte party_merchant_has_parent présente');

SELECT * FROM finish();
ROLLBACK;
