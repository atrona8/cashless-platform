-- Mission AL, lot WP13 (migration 0156, post-roles.sql § 35 ; ADR-434, modifie ADR-336) : compte SMS du prestataire,
-- seulement si la plateforme l'autorise — pgTAP.
-- TEST DE LIMITE de l'ADR-434 : droits exacts, aucun autre rôle n'écrit, réglage fermé (ou ligne absente) = rien.
-- A FAIRE RELIRE PAR UNE PERSONNE : les listes attendues ci-dessous sont la source de vérité des droits du lot.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.rows(p text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint; BEGIN EXECUTE p; GET DIAGNOSTICS n = ROW_COUNT; RETURN n; END $$;

INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a13001'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('a13002'), 'OPERATOR', 'Prestataire B', 'SN');

-- 1. Réglage : une ligne, fermé par défaut ------------------------------------------------------------------------------
SELECT is((SELECT string_agg(sms_operator_choice, ',') FROM platform_sms_policy), 'PLATFORM_ONLY',
  'réglage : une seule ligne, PLATFORM_ONLY par défaut');
SELECT is(pg_temp.code($$INSERT INTO platform_sms_policy DEFAULT VALUES$$), '23505', 'réglage : jamais deux lignes');
SELECT is(pg_temp.code($$INSERT INTO platform_sms_policy (singleton) VALUES (false)$$), '23514',
  'réglage : la clé ne peut pas être fausse');
SELECT is(pg_temp.code($$UPDATE platform_sms_policy SET sms_operator_choice = 'AUTRE'$$), '23514', 'réglage : liste fermée');
SELECT is(operator_sms_choice_open(), false, 'fermé');
DELETE FROM platform_sms_policy;
SELECT is(operator_sms_choice_open(), false, 'ligne absente : fermé');
SELECT is(operator_sms_choice_lock(), false, 'ligne absente : fermé sous verrou aussi');
INSERT INTO platform_sms_policy DEFAULT VALUES;

-- 2. Droits exacts (ADR-434) --------------------------------------------------------------------------------------------
SELECT is((SELECT string_agg(coalesce(g.rolname, 'PUBLIC') || ':' || a.privilege_type, ' ' ORDER BY g.rolname, a.privilege_type)
             FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a LEFT JOIN pg_roles g ON g.oid = a.grantee
            WHERE c.oid = 'platform_sms_policy'::regclass AND a.grantee <> c.relowner),
  'cashless_platform:INSERT cashless_platform:SELECT', 'réglage : droits de table de la seule plateforme');
SELECT is((SELECT string_agg(g.rolname || ':' || x.privilege_type || ':' || a.attname, ' ' ORDER BY g.rolname, a.attname)
             FROM pg_attribute a CROSS JOIN LATERAL aclexplode(a.attacl) x JOIN pg_roles g ON g.oid = x.grantee
            WHERE a.attrelid = 'platform_sms_policy'::regclass),
  'cashless_platform:UPDATE:sms_operator_choice cashless_platform:UPDATE:updated_at cashless_platform:UPDATE:updated_by',
  'réglage : colonnes modifiables de la seule plateforme');
SELECT is((SELECT string_agg(p || '=' || cols, ' ; ' ORDER BY p) FROM (
             SELECT x.privilege_type AS p, string_agg(a.attname, ',' ORDER BY a.attname) AS cols
               FROM pg_attribute a CROSS JOIN LATERAL aclexplode(a.attacl) x JOIN pg_roles g ON g.oid = x.grantee
              WHERE a.attrelid = 'operator_sms_account'::regclass AND g.rolname = 'cashless_app' GROUP BY 1) s),
  'INSERT=operator_id,provider,secret_sealed,secret_set_at,sender_id,updated_by ; '
  'SELECT=active,config_version,last_test_at,last_test_config_version,last_test_failure_code,last_test_ok,operator_id,'
  'provider,recent_test_at,secret_set_at,sender_id,updated_at,updated_by ; '
  'UPDATE=active,config_version,last_test_at,last_test_config_version,last_test_failure_code,last_test_ok,provider,'
  'recent_test_at,secret_sealed,secret_set_at,sender_id,updated_at,updated_by',
  'compte SMS : droits par colonne du rôle applicatif (jamais la lecture du secret scellé, ni son origine, ni la clé en écriture)');
SELECT ok(NOT has_column_privilege('cashless_app', 'operator_sms_account', 'secret_sealed', 'SELECT'),
  'rôle applicatif : le secret scellé n''est pas lisible');
SELECT ok(NOT has_table_privilege('cashless_app', 'operator_sms_account', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE'),
  'rôle applicatif : aucun droit de table entière sur le compte');
SELECT is((SELECT string_agg(t || ':' || r.rolname || ':' || p, ' ' ORDER BY t, r.rolname, p)
             FROM unnest(ARRAY['operator_sms_account', 'platform_sms_policy']) t CROSS JOIN pg_roles r
            CROSS JOIN unnest(ARRAY['INSERT', 'UPDATE']) p
            WHERE r.rolname LIKE 'cashless\_%' AND r.rolname <> 'cashless_bo_app' AND has_any_column_privilege(r.oid, t, p)),
  'operator_sms_account:cashless_app:INSERT operator_sms_account:cashless_app:UPDATE '
  'operator_sms_account:cashless_platform:INSERT operator_sms_account:cashless_platform:UPDATE '
  'platform_sms_policy:cashless_platform:INSERT platform_sms_policy:cashless_platform:UPDATE',
  'LIMITE ADR-434 : aucun autre rôle n''écrit le compte ni le réglage');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['operator_sms_account', 'platform_sms_policy']) t CROSS JOIN pg_roles r
            WHERE r.rolname LIKE 'cashless\_%' AND has_table_privilege(r.oid, t, 'DELETE, TRUNCATE')), 0,
  'aucune suppression, pour aucun rôle');
SELECT policies_are('public', 'operator_sms_account', ARRAY['tenant_isolation', 'platform_read', 'platform_read_bound',
  'platform_insert', 'platform_insert_bound', 'platform_update', 'platform_update_bound',
  'app_sms_choice_read', 'app_sms_choice_insert', 'app_sms_choice_update'], 'compte SMS : politiques exactes');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE policyname LIKE 'app\_sms\_%'
             AND (roles <> '{cashless_app}' OR permissive <> 'RESTRICTIVE')), 0,
  'politiques du réglage : restrictives et réservées au rôle applicatif');
SELECT is((SELECT string_agg(f || ':' || coalesce((SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r
              WHERE r.rolname LIKE 'cashless\_%' AND r.rolname <> 'cashless_bo_app'
                AND has_function_privilege(r.oid, f::regprocedure, 'EXECUTE')), '-'), ' ' ORDER BY f)
             FROM unnest(ARRAY['operator_sms_account_policy_guard()', 'operator_sms_choice_lock()',
               'operator_sms_choice_open()', 'operator_sms_secret_for_test()', 'platform_sms_policy_withdraw()']) f),
  'operator_sms_account_policy_guard():- operator_sms_choice_lock():cashless_app,cashless_platform '
  'operator_sms_choice_open():cashless_app,cashless_platform operator_sms_secret_for_test():cashless_app '
  'platform_sms_policy_withdraw():-', 'fonctions : EXECUTE exact');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['operator_sms_account_policy_guard()', 'operator_sms_choice_lock()',
               'operator_sms_choice_open()', 'operator_sms_secret_for_test()', 'platform_sms_policy_withdraw()']) f
            WHERE has_function_privilege('public', f::regprocedure, 'EXECUTE')), 0, 'PUBLIC : aucune de ces fonctions');

-- 3. Réglage fermé : le rôle applicatif ne lit ni n'écrit rien ----------------------------------------------------------
INSERT INTO operator_sms_account (operator_id, provider, sender_id, secret_sealed, secret_set_at)
VALUES (pg_temp.id('a13002'), 'FAKE_A', 'BSMS', 'enc:v1:k1:secret-de-B', now());
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a13001')::text, true);
SELECT is(pg_temp.code(format($$INSERT INTO operator_sms_account (operator_id, provider, sender_id) VALUES (%L, 'FAKE_A', 'ASMS')$$,
  pg_temp.id('a13001'))), 'CL041', 'fermé : insertion refusée');
SELECT is(pg_temp.code($$SELECT operator_sms_secret_for_test()$$), 'CL041', 'fermé : secret refusé');
RESET ROLE;
INSERT INTO operator_sms_account (operator_id, provider, sender_id) VALUES (pg_temp.id('a13001'), 'FAKE_A', 'ASMS');
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a13001')::text, true);
SELECT is((SELECT count(provider)::int FROM operator_sms_account), 0, 'fermé : aucune ligne lisible, même la sienne');
SELECT is(pg_temp.rows($$UPDATE operator_sms_account SET sender_id = 'PIRATE'$$), 0::bigint, 'fermé : aucune ligne modifiable');
RESET ROLE;

-- 4. Réglage ouvert : sa ligne, et elle seule ---------------------------------------------------------------------------
UPDATE platform_sms_policy SET sms_operator_choice = 'OPERATOR_CHOICE';
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a13001')::text, true);
SELECT is((SELECT string_agg(sender_id, ',') FROM operator_sms_account), 'ASMS', 'ouvert : sa ligne seulement');
SELECT is(pg_temp.code($$SELECT secret_sealed FROM operator_sms_account$$), '42501', 'secret scellé jamais lisible directement');
SELECT is(pg_temp.code($$SELECT secret_origin FROM operator_sms_account$$), '42501', 'origine du secret non lisible');
SELECT is(pg_temp.rows($$UPDATE operator_sms_account SET sender_id = 'ASMS2', secret_sealed = 'enc:v1:k1:secret-de-A',
  secret_set_at = now(), config_version = config_version + 1$$), 1::bigint, 'ouvert : écrit sa ligne');
SELECT is(operator_sms_secret_for_test(), 'enc:v1:k1:secret-de-A', 'ouvert : l''essai reçoit le sien, scellé');
SELECT is(pg_temp.rows(format($$UPDATE operator_sms_account SET sender_id = 'PIRATE' WHERE operator_id = %L$$,
  pg_temp.id('a13002'))), 0::bigint, 'ouvert : la ligne d''un autre n''est pas modifiable');
SELECT is(pg_temp.code(format($$INSERT INTO operator_sms_account (operator_id, provider, sender_id) VALUES (%L, 'FAKE_A', 'X')$$,
  pg_temp.id('a13002'))), '42501', 'ouvert : insertion chez un autre refusée');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET secret_origin = 'PLATFORM'$$), '42501', 'origine non modifiable');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET operator_id = operator_id$$), '42501', 'clé non modifiable');
SELECT is(pg_temp.code($$DELETE FROM operator_sms_account$$), '42501', 'suppression refusée');
SELECT is(pg_temp.code($$SELECT sms_operator_choice FROM platform_sms_policy$$), '42501', 'réglage : pas de lecture directe');
SELECT is(pg_temp.code($$UPDATE platform_sms_policy SET sms_operator_choice = 'OPERATOR_CHOICE'$$), '42501',
  'réglage : le rôle applicatif ne l''écrit jamais');
RESET ROLE;
SELECT is((SELECT secret_origin FROM operator_sms_account WHERE operator_id = pg_temp.id('a13001')), 'OPERATOR',
  'origine : posée par la base quand le prestataire saisit son secret');
SELECT is((SELECT secret_origin FROM operator_sms_account WHERE operator_id = pg_temp.id('a13002')), 'PLATFORM',
  'origine : la plateforme');

-- 5. Un secret saisi par la plateforme ne suit pas un autre fournisseur ni un autre expéditeur choisis par le prestataire
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a13002')::text, true);
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET provider = 'FAKE_B'$$), 'CL001',
  'secret de la plateforme : changer de fournisseur exige un secret');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET sender_id = 'AUTRE'$$), 'CL001',
  'secret de la plateforme : changer d''expéditeur exige un secret');
SELECT is(pg_temp.rows($$UPDATE operator_sms_account SET provider = 'FAKE_B', secret_sealed = 'enc:v1:k1:le-mien',
  secret_set_at = now()$$), 1::bigint, 'avec son secret : accepté');
RESET ROLE;

-- 6. Retrait : comptes désactivés, contenu gardé ------------------------------------------------------------------------
-- Le réglage de session du prestataire reste posé : la plateforme est reconnue à ses droits, pas à lui.
UPDATE operator_sms_account SET last_test_at = now(), last_test_ok = true, last_test_config_version = config_version, active = true;
SET LOCAL ROLE cashless_platform;
UPDATE platform_sms_policy SET sms_operator_choice = 'PLATFORM_ONLY', updated_at = clock_timestamp();
RESET ROLE;
SELECT is((SELECT count(*)::int FROM operator_sms_account WHERE active), 0, 'retrait : tous les comptes désactivés');
SELECT is((SELECT string_agg(sender_id || '/' || (secret_sealed IS NOT NULL)::text, ',' ORDER BY sender_id)
             FROM operator_sms_account), 'ASMS2/true,BSMS/true', 'retrait : contenu gardé');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET active = true WHERE sender_id = 'ASMS2'$$), 'CL041',
  'fermé : le compte saisi par un prestataire ne redevient jamais actif, même par la plateforme');
SET LOCAL ROLE cashless_platform;
SELECT is(pg_temp.rows($$UPDATE operator_sms_account SET secret_sealed = 'enc:v1:k1:plateforme', secret_set_at = now(),
  config_version = config_version + 1 WHERE sender_id = 'ASMS2'$$), 1::bigint,
  'fermé : la plateforme garde ses droits (elle saisit son secret)');
SELECT is(pg_temp.rows($$UPDATE operator_sms_account SET last_test_at = now(), last_test_ok = true,
  last_test_config_version = config_version, active = true WHERE sender_id = 'ASMS2'$$), 1::bigint,
  'fermé : la plateforme active le compte qu''elle a saisi (droits d''ADR-336 inchangés)');
RESET ROLE;
-- Fermer un réglage déjà fermé ne désactive rien.
UPDATE platform_sms_policy SET sms_operator_choice = 'PLATFORM_ONLY';
SELECT is((SELECT count(*)::int FROM operator_sms_account WHERE active), 1, 'fermé vers fermé : rien n''est désactivé');

SELECT * FROM finish();
ROLLBACK;
