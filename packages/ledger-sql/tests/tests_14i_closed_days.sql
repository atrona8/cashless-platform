-- Jours fermés (migration 0114, mission 14i, lot WP02 ; ADR-328) — pgTAP, écrit à la main.
-- Doublons refusés par type, CHECK de forme par type, droits exacts : la plateforme lit, insère et supprime (jamais
-- de mise à jour) les jours du pays ; depuis 0140 (mission RS, SPEC §11.4, ADR-411, ADR-413), cashless_app lit le
-- pays et les siens et n'écrit que les siens (cloisonnement détaillé : tests_payout_schedule.sql).
-- A FAIRE RELIRE PAR UNE PERSONNE : la liste des droits attendus est la source de vérité de la table.
-- Lancer : pg_prove -d <base> tests/tests_14i_closed_days.sql (base migrée, roles.sql et post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE ROLE t14i_plat2 IN ROLE cashless_platform;
CREATE ROLE t14i_app2 IN ROLE cashless_app;

-- 1. Droits et RLS ---------------------------------------------------------------------------------------------------------
SELECT is((SELECT coalesce(string_agg(grantee || ':' || privilege_type, ' ' ORDER BY grantee, privilege_type), '')
             FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = 'closed_day'
              AND grantee <> (SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'closed_day')),
          'cashless_app:DELETE cashless_app:INSERT cashless_app:SELECT '
          || 'cashless_platform:DELETE cashless_platform:INSERT cashless_platform:SELECT',
          'closed_day : lecture, insertion, suppression (0140, ADR-413) ; jamais de mise à jour');
SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.closed_day'::regclass),
          'closed_day : RLS activée et forcée');
SELECT policies_are('public', 'closed_day',
  ARRAY['platform_read', 'platform_read_bound', 'platform_insert', 'platform_insert_bound', 'platform_update',
        'platform_update_bound', 'platform_delete', 'platform_delete_bound',
        'app_read', 'app_insert', 'app_delete'],
  'closed_day : politiques nominatives de la plateforme et du prestataire (0140)');
SELECT ok(NOT has_table_privilege('public', 'closed_day', 'SELECT'), 'PUBLIC ne lit pas closed_day');

-- 2. Plateforme : insertion, doublons, CHECK -----------------------------------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t14i_plat2;
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 7, 'Dimanche', gen_random_uuid())$$), NULL, 'WEEKLY inséré');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 7, 'Dimanche bis', gen_random_uuid())$$), '23505', 'WEEKLY en double refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('CI', 'WEEKLY', 7, 'Dimanche', gen_random_uuid())$$), NULL, 'même jour de semaine dans un autre pays : permis');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, month_day, label, created_by)
          VALUES ('SN', 'FIXED', '04-04', 'Indépendance', gen_random_uuid())$$), NULL, 'FIXED inséré');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, month_day, label, created_by)
          VALUES ('SN', 'FIXED', '04-04', 'Indépendance bis', gen_random_uuid())$$), '23505', 'FIXED en double refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, on_date, label, created_by)
          VALUES ('SN', 'DATED', '2026-12-25', 'Noël', gen_random_uuid())$$), NULL, 'DATED inséré');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, on_date, label, created_by)
          VALUES ('SN', 'DATED', '2026-12-25', 'Noël bis', gen_random_uuid())$$), '23505', 'DATED en double refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, on_date, label, created_by)
          VALUES ('SN', 'DATED', '2027-12-25', 'Noël 2027', gen_random_uuid())$$), NULL, 'même fête une autre année : permis');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, label, created_by)
          VALUES ('SN', 'WEEKLY', 'sans jour', gen_random_uuid())$$), '23514', 'WEEKLY sans jour de semaine refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 8, 'jour 8', gen_random_uuid())$$), '23514', 'jour de semaine hors 1-7 refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, on_date, label, created_by)
          VALUES ('SN', 'DATED', 1, '2026-01-01', 'deux champs', gen_random_uuid())$$), '23514', 'DATED avec un jour de semaine en plus refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, month_day, label, created_by)
          VALUES ('SN', 'FIXED', '13-01', 'mois 13', gen_random_uuid())$$), '23514', 'FIXED : mois invalide refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, month_day, label, created_by)
          VALUES ('SN', 'FIXED', '1-1', 'forme invalide', gen_random_uuid())$$), '23514', 'FIXED : forme MM-DD exigée');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('sn', 'WEEKLY', 1, 'minuscules', gen_random_uuid())$$), '23514', 'code pays en majuscules exigé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 1, repeat('x', 81), gen_random_uuid())$$), '23514', 'libellé de plus de 80 caractères refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 1, '', gen_random_uuid())$$), '23514', 'libellé vide refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'HEBDO', 1, 'type inconnu', gen_random_uuid())$$), '23514', 'type inconnu refusé');
SELECT is((SELECT count(*)::int FROM closed_day WHERE country_code = 'SN'), 4, 'la plateforme lit les jours fermés');
SELECT is(pg_temp.code($$UPDATE closed_day SET label = 'autre'$$), '42501', 'mise à jour refusée à la plateforme');
SELECT is(pg_temp.code($$DELETE FROM closed_day WHERE country_code = 'SN' AND kind = 'WEEKLY'$$), NULL, 'la plateforme supprime un jour fermé');
SELECT is((SELECT count(*)::int FROM closed_day WHERE country_code = 'SN' AND kind = 'WEEKLY'), 0, 'suppression effective');
SELECT is(pg_temp.code($$TRUNCATE closed_day$$), '42501', 'TRUNCATE refusé');
RESET SESSION AUTHORIZATION;

-- 3. Prestataire : lit les jours du pays, n'en écrit ni n'en retire aucun (0140, ADR-411, ADR-413) ----------------------
SET LOCAL SESSION AUTHORIZATION t14i_app2;
SELECT ok((SELECT count(*) FROM closed_day WHERE country_code = 'SN') = 3, 'cashless_app lit les jours du pays');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 2, 'x', gen_random_uuid())$$), '42501', 'cashless_app n''insère pas de jour du pays');
WITH d AS (DELETE FROM closed_day RETURNING 1)
SELECT is((SELECT count(*)::int FROM d), 0, 'cashless_app ne supprime aucun jour du pays');
SELECT is(pg_temp.code($$UPDATE closed_day SET label = 'x'$$), '42501', 'cashless_app ne met pas à jour');
RESET SESSION AUTHORIZATION;

SELECT * FROM finish();
ROLLBACK;
