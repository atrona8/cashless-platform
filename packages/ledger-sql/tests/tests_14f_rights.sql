-- Droits de la table de la mission 14f (back-office, mise en place et argent ; migration 0111, post-roles.sql §19 ;
-- FR-015, NFR-002, NFR-003) — pgTAP, écrit à la main à la clôture (revue post-fusion : la table n'avait de borne
-- que dans les tests Jest de l'API). Droits EXACTS par rôle sur operator_email_settings, RLS activée et forcée,
-- contrôles positifs et négatifs du cloisonnement sous cashless_app.
-- A FAIRE RELIRE PAR UNE PERSONNE : la liste attendue ci-dessous est la source de vérité des droits de la table.
-- Lancer : pg_prove -d <base> tests/tests_14f_rights.sql (base créée par les migrations, roles.sql et post-roles.sql
-- rejoués). Comptages limités aux objets du test (suites parallèles en CI).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
-- Résultat d'une instruction : NULL si elle passe, sinon le SQLSTATE.
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

-- 1. Droits exacts : seul cashless_app, et seulement SELECT, INSERT, UPDATE (jamais DELETE ni TRUNCATE) -----------
SELECT is((SELECT coalesce(string_agg(grantee || ':' || privilege_type, ' ' ORDER BY grantee, privilege_type), '')
             FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = 'operator_email_settings'
              AND grantee <> (SELECT tableowner FROM pg_tables
                               WHERE schemaname = 'public' AND tablename = 'operator_email_settings')),
          'cashless_app:INSERT cashless_app:SELECT cashless_app:UPDATE',
          'operator_email_settings : seul cashless_app y accède, en SELECT, INSERT et UPDATE');
SELECT ok(NOT has_table_privilege('public', 'operator_email_settings', 'SELECT'),
          'PUBLIC ne lit pas operator_email_settings');

-- 2. RLS activée ET forcée, politique tenant_isolation -----------------------------------------------------------
SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
            WHERE oid = 'public.operator_email_settings'::regclass),
          'operator_email_settings : RLS activée et forcée');
SELECT policies_are('public', 'operator_email_settings', ARRAY['tenant_isolation'],
                    'operator_email_settings : seule la politique tenant_isolation');

-- 3. Données (propriétaire) : deux prestataires, un réglage chacun ----------------------------------------------
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('14fa01'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('14fa02'), 'OPERATOR', 'Prestataire B', 'CI');
SELECT set_config('app.operator_id', pg_temp.id('14fa02')::text, true);
INSERT INTO operator_email_settings (operator_id, from_address, display_name, smtp_host, smtp_port, smtp_username)
VALUES (pg_temp.id('14fa02'), 'b@exemple.test', 'B', 'smtp.exemple.test', 587, 'b');

-- 4. Sous cashless_app, session du prestataire A ------------------------------------------------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('14fa01')::text, true);
SELECT is(pg_temp.code($$INSERT INTO operator_email_settings
            (operator_id, from_address, display_name, smtp_host, smtp_port, smtp_username)
          VALUES (pg_temp.id('14fa01'), 'a@exemple.test', 'A', 'smtp.exemple.test', 587, 'a')$$), NULL,
          'contrôle positif : A écrit son propre réglage');
SELECT is((SELECT count(*)::int FROM operator_email_settings
            WHERE operator_id IN (pg_temp.id('14fa01'), pg_temp.id('14fa02'))), 1,
          'A ne voit que sa ligne (celle de B est masquée par la RLS)');
SELECT is(pg_temp.code($$INSERT INTO operator_email_settings
            (operator_id, from_address, display_name, smtp_host, smtp_port, smtp_username)
          VALUES (pg_temp.id('14fa02'), 'x@exemple.test', 'X', 'smtp.exemple.test', 587, 'x')$$), '42501',
          'A ne peut pas écrire un réglage au nom de B (WITH CHECK)');
UPDATE operator_email_settings SET display_name = 'pirate' WHERE operator_id = pg_temp.id('14fa02');
SELECT is(pg_temp.code($$DELETE FROM operator_email_settings WHERE operator_id = pg_temp.id('14fa01')$$), '42501',
          'DELETE refusé à cashless_app, même sur sa propre ligne');
SELECT is(pg_temp.code($$TRUNCATE operator_email_settings$$), '42501', 'TRUNCATE refusé à cashless_app');
RESET ROLE;
SELECT is((SELECT display_name FROM operator_email_settings WHERE operator_id = pg_temp.id('14fa02')), 'B',
          'la mise à jour de A n’a pas touché la ligne de B (vérifié par le propriétaire)');

SELECT * FROM finish();
ROLLBACK;
