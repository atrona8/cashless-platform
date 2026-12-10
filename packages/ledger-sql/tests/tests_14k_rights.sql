-- Droits de la fonction de la mission 14k, lot WP03 (migration 0115, post-roles.sql § 21 ; ADR-330) — pgTAP.
-- revoke_platform_admin : EXECUTE au seul rôle cashless_platform, rien à PUBLIC ni aux autres rôles ; inventaire des
-- rôles inchangé (la mission ne crée aucun rôle) ; lecture des administrateurs par les politiques existantes du rôle de
-- la plateforme ; refus sous ce rôle (appelant non administrateur, soi-même, inconnue, déjà retirée) et audit ;
-- cashless_app lit kyc_verification et approval_request sous RLS (lectures de WP04, aucune fonction nécessaire).
-- Le refus du DERNIER administrateur et la concurrence se prouvent dans l'API (platform-admins-14k.spec.ts) : cette
-- suite ne touche pas aux administrateurs des autres suites (exécutions parallèles).
-- A FAIRE RELIRE PAR UNE PERSONNE : la liste attendue ci-dessous est la source de vérité des droits de la fonction.
-- Lancer : pg_prove -d <base> tests/tests_14k_rights.sql (migrations, roles.sql et post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
-- SQLSTATE d'une instruction, NULL si elle passe.
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

-- 1. Droits exacts ------------------------------------------------------------------------------------------------
SELECT is((SELECT coalesce(string_agg(r.rolname, ',' ORDER BY r.rolname), '') FROM pg_roles r
            WHERE r.rolname LIKE 'cashless\_%'
              AND has_function_privilege(r.rolname, 'revoke_platform_admin(uuid,uuid,text,uuid)', 'EXECUTE')),
          'cashless_platform', 'revoke_platform_admin : seul cashless_platform l''exécute');
SELECT ok(NOT has_function_privilege('public', 'revoke_platform_admin(uuid,uuid,text,uuid)', 'EXECUTE'),
          'PUBLIC n''exécute pas revoke_platform_admin');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid = 'revoke_platform_admin(uuid,uuid,text,uuid)'::regprocedure),
          'revoke_platform_admin est SECURITY DEFINER');
-- Rien de plus que la fonction : le rôle de la plateforme n'écrit toujours pas role_assignment ni app_user.
SELECT ok(NOT has_table_privilege('cashless_platform', 'role_assignment', 'UPDATE')
          AND NOT has_table_privilege('cashless_platform', 'role_assignment', 'INSERT')
          AND NOT has_table_privilege('cashless_platform', 'role_assignment', 'DELETE')
          AND NOT has_table_privilege('cashless_platform', 'app_user', 'UPDATE')
          AND has_table_privilege('cashless_platform', 'role_assignment', 'SELECT'),
          'cashless_platform : lit role_assignment, ne l''écrit pas (la fonction écrit)');

-- 2. Inventaire des rôles (14m, WP02 : cashless_notifier ajouté, roles.sql) --------------------------------------------------
SELECT is((SELECT string_agg(rolname, ',' ORDER BY rolname) FROM pg_roles WHERE rolname LIKE 'cashless\_%'),
          'cashless_app,cashless_claimadmin,cashless_edge,cashless_edgeadmin,cashless_keyadmin,'
          || 'cashless_maint,cashless_notifier,cashless_perso,cashless_pin,cashless_platform,cashless_snapcontent,cashless_snapsign,'
          || 'cashless_tagcheck,cashless_tagkeys', 'inventaire des rôles cashless_* (avec cashless_notifier, 14m)');

-- 3. Données (propriétaire) : trois personnes de la plateforme --------------------------------------------------
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
  (pg_temp.id('14c01'), NULL, 'https://idp.test', 'k-1', 'k1@exemple.test', 'K1'),
  (pg_temp.id('14c02'), NULL, 'https://idp.test', 'k-2', 'k2@exemple.test', 'K2'),
  (pg_temp.id('14c03'), NULL, 'https://idp.test', 'k-3', 'k3@exemple.test', 'K3');
INSERT INTO role_assignment (id, user_id, role, scope_type, scope_id) VALUES
  (pg_temp.id('14ca01'), pg_temp.id('14c01'), 'PLATFORM_ADMIN', 'PLATFORM', NULL),
  (pg_temp.id('14ca02'), pg_temp.id('14c02'), 'PLATFORM_ADMIN', 'PLATFORM', NULL),
  (pg_temp.id('14ca03'), pg_temp.id('14c03'), 'PLATFORM_ADMIN', 'PLATFORM', NULL);

-- 4. Sous cashless_platform ------------------------------------------------------------------------------------
SET LOCAL ROLE cashless_platform;
SELECT is((SELECT count(*)::int FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
            WHERE ra.id = ANY (ARRAY[pg_temp.id('14ca01'), pg_temp.id('14ca02'), pg_temp.id('14ca03')])
              AND ra.role = 'PLATFORM_ADMIN' AND ra.revoked_at IS NULL), 3,
          'la liste se lit par les politiques existantes (attributions et personnes de la plateforme)');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c0f'), pg_temp.id('14ca03'))$$), 'CL001',
          'appelant qui n''est pas administrateur : CL001');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(NULL, pg_temp.id('14ca03'))$$), 'CL001', 'appelant NULL : CL001');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c01'), pg_temp.id('14ca01'))$$), 'CL071',
          'retrait de sa propre attribution : CL071');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c01'), pg_temp.id('14ca0f'))$$), 'CL074',
          'attribution inconnue : CL074');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c01'), pg_temp.id('14ca02'), 'origine-test',
          pg_temp.id('14cb01'))$$), NULL, 'contrôle positif : K1 retire K2');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c01'), pg_temp.id('14ca02'))$$), 'CL073',
          'attribution déjà retirée : CL073');
SELECT is(pg_temp.code($$SELECT revoke_platform_admin(pg_temp.id('14c02'), pg_temp.id('14ca03'))$$), 'CL001',
          'K2 (retiré) ne peut plus retirer personne : CL001');
SELECT is(pg_temp.code($$UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('14c01')
          WHERE id = pg_temp.id('14ca03')$$), '42501', 'écriture directe de role_assignment refusée au rôle de la plateforme');
RESET ROLE;

-- 5. Audit (propriétaire) ---------------------------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM audit_log WHERE action = 'PLATFORM_ADMIN_REVOKED'
            AND object_type = 'role_assignment' AND object_id = pg_temp.id('14ca02')::text
            AND actor_id = pg_temp.id('14c01') AND operator_id IS NULL AND request_id = pg_temp.id('14cb01')
            AND origin = 'origine-test'), 1, 'une ligne d''audit PLATFORM_ADMIN_REVOKED, chaîne de la plateforme');
SELECT is((SELECT revoked_by FROM role_assignment WHERE id = pg_temp.id('14ca02')), pg_temp.id('14c01'),
          'revoked_by posé');

-- 6. Lectures de WP04 : cashless_app lit les tables sous RLS, sans fonction -----------------------------------
SELECT ok(has_table_privilege('cashless_app', 'kyc_verification', 'SELECT')
          AND has_table_privilege('cashless_app', 'approval_request', 'SELECT'),
          'cashless_app lit kyc_verification et approval_request (RLS du prestataire)');

SELECT * FROM finish();
ROLLBACK;
