-- Corrections de l'audit, base (mission AU, WP02, migration 0134) — pgTAP, écrit à la main.
--   DRIFT-1 (FR-022, ADR-371) : un acteur de la plateforme ne réactive qu'une personne dont tous
--   les rôles actifs, au moins un, sont OPERATOR_ADMIN, AVEC OU SANS app.operator_id.
--   RISK-2 (FR-024) : marque kc_sync_pending et fonctions app_user_mark_kc_sync_pending,
--   app_user_clear_kc_sync, app_user_kc_sync_pending, staff_mirror_missing.
-- Lancer : bash docs/passation-AU/scripts/pgtap.sh tests/tests_au_corrections.sql
-- A FAIRE RELIRE PAR UNE PERSONNE : fonctions DEFINER sur les droits.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT md5('au02/' || p)::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;

INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a1'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('a2'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('b1'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 1');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('d1'), 'SN', 134001, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
  funds_holder)
VALUES (pg_temp.id('e1'), pg_temp.id('a1'), pg_temp.id('b1'), 'Événement', 'XOF', 'Africa/Dakar',
  pg_temp.id('d1'), 'ORGANIZER');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), CASE o WHEN 'a1' THEN pg_temp.id('a1') WHEN 'a2' THEN pg_temp.id('a2') END,
  'https://idp.test', 's134' || u, u || '@test', 'Personne ' || u
  FROM (VALUES ('pa', NULL), ('oa1', 'a1'), ('oa2', 'a1'), ('mixte', 'a1'), ('og', 'a1'),
               ('cas', 'a1'), ('cas2', 'a1'), ('vide', 'a1'), ('oa3', 'a1'), ('autre', 'a2'),
               ('autre2', 'a2'))
       v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('pa'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
 (pg_temp.id('oa1'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('oa2'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('oa3'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('mixte'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('mixte'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b1'), NULL),
 (pg_temp.id('og'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b1'), NULL),
 (pg_temp.id('cas'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('cas2'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('autre'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a2'), NULL),
 (pg_temp.id('autre2'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a2'), NULL);
UPDATE app_user SET status = 'DISABLED', disabled_at = now()
 WHERE id IN (pg_temp.id('oa2'), pg_temp.id('mixte'), pg_temp.id('og'), pg_temp.id('vide'),
              pg_temp.id('autre'));

-- 1. DRIFT-1 : acteur de la plateforme, AVEC et SANS app.operator_id -------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('mixte'), pg_temp.id('pa'))$$), 'CL001',
  'sans prestataire de session : profil mixte refusé (DRIFT-1)');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('og'), pg_temp.id('pa'))$$), 'CL001',
  'sans prestataire de session : ORGANIZER_ADMIN seul refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('vide'), pg_temp.id('pa'))$$), 'CL001',
  'sans prestataire de session : personne sans rôle refusée');
SELECT is(pg_temp.msg($$SELECT user_reactivate(pg_temp.id('mixte'), pg_temp.id('pa'))$$),
  pg_temp.msg($$SELECT user_reactivate(gen_random_uuid(), pg_temp.id('pa'))$$),
  'cible refusée et cible inconnue : même message');
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('mixte'), pg_temp.id('pa'))$$), 'CL001',
  'avec prestataire de session : profil mixte refusé');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('oa1'))$$), NULL,
  'acteur de prestataire : OPERATOR_ADMIN réactive un OPERATOR_ADMIN (inchangé)');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('mixte'), pg_temp.id('oa1'))$$), NULL,
  'acteur de prestataire : réactive aussi un profil mixte de son prestataire (inchangé)');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('autre'), pg_temp.id('pa'))$$), NULL,
  'sans prestataire de session : OPERATOR_ADMIN seul d''un autre prestataire accepté');
RESET ROLE;
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('autre')), 'ACTIVE', 'autre : ACTIVE');
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('og')), 'DISABLED', 'og : DISABLED');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('mixte');

-- 2. Marque kc_sync_pending : pose ---------------------------------------------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('oa2'))$$), NULL,
  'acteur de prestataire : marque posée sur une personne ACTIVE du prestataire');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('autre'))$$), 'CL001',
  'hors prestataire : refusée');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('og'))$$), 'CL001',
  'personne désactivée : refusée');
SELECT is(pg_temp.msg($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('autre'))$$),
  pg_temp.msg($$SELECT app_user_mark_kc_sync_pending(gen_random_uuid())$$),
  'hors prestataire et inexistante : même message');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(gen_random_uuid())$$), 'CL001',
  'inexistante : même SQLSTATE');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('autre'))$$), NULL,
  'plateforme sans prestataire de session : OPERATOR_ADMIN seul accepté');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('mixte'))$$), 'CL001',
  'plateforme sans prestataire de session : personne désactivée refusée');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('cas'))$$), 'CL001',
  'plateforme sans prestataire de session : profil non OPERATOR_ADMIN refusé');
SELECT is(pg_temp.code($$SELECT app_user_mark_kc_sync_pending(pg_temp.id('vide'))$$), 'CL001',
  'plateforme sans prestataire de session : personne sans rôle refusée');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM app_user WHERE kc_sync_pending), 2,
  'deux marques posées seulement (oa2 et autre)');

-- 3. Lecture et effacement par cashless_maint ----------------------------------------------------
SET LOCAL ROLE cashless_maint;
SELECT is((SELECT count(*)::int FROM app_user_kc_sync_pending(100)), 2,
  'cashless_maint lit les deux personnes à synchroniser');
SELECT is((SELECT count(*)::int FROM app_user_kc_sync_pending(1)), 1, 'limite respectée');
SELECT is((SELECT user_id FROM app_user_kc_sync_pending(1)),
  least(pg_temp.id('oa2'), pg_temp.id('autre')), 'ordre stable par user_id');
SELECT is(pg_temp.code($$SELECT * FROM app_user_kc_sync_pending(0)$$), 'CL001',
  'limite 0 refusée');
SELECT is(pg_temp.code($$SELECT * FROM app_user_kc_sync_pending(501)$$), 'CL001',
  'limite 501 refusée');
SELECT is(pg_temp.code($$SELECT app_user_clear_kc_sync(pg_temp.id('autre'))$$), NULL,
  'effacement de la marque');
SELECT is(pg_temp.code($$SELECT app_user_clear_kc_sync(pg_temp.id('autre'))$$), NULL,
  'effacement sans effet si déjà effacée');
SELECT is(pg_temp.code($$SELECT app_user_clear_kc_sync(gen_random_uuid())$$), NULL,
  'effacement d''une personne inconnue : sans effet');
RESET ROLE;
SELECT is((SELECT array_agg(id) FROM app_user WHERE kc_sync_pending), ARRAY[pg_temp.id('oa2')],
  'seule la marque de autre est effacée');
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('autre')), 'ACTIVE',
  'l''effacement ne touche que la marque');

-- 4. La désactivation remet la marque à false ----------------------------------------------------
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('oa2');
SELECT is((SELECT kc_sync_pending FROM app_user WHERE id = pg_temp.id('oa2')), false,
  'désactivation : marque remise à false');

-- 5. staff_mirror_missing ------------------------------------------------------------------------
INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
VALUES (pg_temp.id('a1'), pg_temp.id('cas'), repeat('a', 64), now() + interval '1 day',
        pg_temp.id('mixte')),
       (pg_temp.id('a1'), pg_temp.id('cas2'), repeat('b', 64), now() + interval '1 day',
        pg_temp.id('mixte'));
SET LOCAL ROLE cashless_maint;
SELECT is((SELECT array_agg(user_id ORDER BY user_id) FROM staff_mirror_missing(100)),
  (SELECT array_agg(x ORDER BY x) FROM unnest(ARRAY[pg_temp.id('cas'), pg_temp.id('cas2')]) x),
  'staff_mirror_missing : les deux personnes au code émis et sans miroir');
SELECT is((SELECT operator_id FROM staff_mirror_missing(100) LIMIT 1), pg_temp.id('a1'),
  'staff_mirror_missing : operator_id rendu');
SELECT is((SELECT count(*)::int FROM staff_mirror_missing(1)), 1, 'staff_mirror_missing : limite');
SELECT is(pg_temp.code($$SELECT * FROM staff_mirror_missing(501)$$), 'CL001',
  'staff_mirror_missing : limite 501 refusée');
SELECT is(pg_temp.code($$SELECT * FROM staff_mirror_missing(0)$$), 'CL001',
  'staff_mirror_missing : limite 0 refusée');
RESET ROLE;
INSERT INTO staff_mirror_account (user_id, operator_id, realm, kc_subject, desired_enabled)
VALUES (pg_temp.id('cas'), pg_temp.id('a1'), 'cashless-terminal', 'kc-cas', true);
SET LOCAL ROLE cashless_maint;
SELECT is((SELECT array_agg(user_id) FROM staff_mirror_missing(100)), ARRAY[pg_temp.id('cas2')],
  'staff_mirror_missing : celle qui a un miroir n''est plus rendue');
RESET ROLE;
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('oa1')
 WHERE user_id = pg_temp.id('cas2');
SET LOCAL ROLE cashless_maint;
SELECT is((SELECT count(*)::int FROM staff_mirror_missing(100)), 0,
  'staff_mirror_missing : rôle retiré, plus rendue');
RESET ROLE;

-- 5 bis. staff_mirror_register_missing et audit de l'effacement ----------------------------------
-- cas2 retrouve un rôle actif (nouvelle attribution : le retrait est définitif).
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('cas2'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og'));
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('sanscode'), pg_temp.id('a1'), 'https://idp.test', 's134sc', 'sc@test', 'SC');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('sanscode'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og'));
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code($$SELECT staff_mirror_register_missing(pg_temp.id('cas2'), 'kc-cas2')$$),
  NULL, 'register_missing : personne rendue par staff_mirror_missing, acceptée');
SELECT is(pg_temp.msg($$SELECT staff_mirror_register_missing(pg_temp.id('cas2'), 'kc-x')$$),
  'Compte miroir refusé', 'register_missing : miroir déjà présent, refusé');
SELECT is(pg_temp.code($$SELECT staff_mirror_register_missing(pg_temp.id('cas'), 'kc-x')$$),
  'CL001', 'register_missing : miroir déjà présent (cas), CL001');
SELECT is(pg_temp.msg($$SELECT staff_mirror_register_missing(pg_temp.id('sanscode'), 'kc-x')$$),
  'Compte miroir refusé', 'register_missing : sans code émis, même message');
SELECT is(pg_temp.msg($$SELECT staff_mirror_register_missing(pg_temp.id('oa1'), 'kc-x')$$),
  'Compte miroir refusé', 'register_missing : sans rôle de personnel, même message');
SELECT is(pg_temp.msg($$SELECT staff_mirror_register_missing(gen_random_uuid(), 'kc-x')$$),
  'Compte miroir refusé', 'register_missing : inexistante, même message');
SELECT is(pg_temp.code($$SELECT staff_mirror_register_missing(pg_temp.id('sanscode'), '')$$),
  'CL001', 'register_missing : sujet vide refusé');
RESET ROLE;
SELECT is((SELECT kc_subject || '/' || realm || '/' || pin_set::text
             FROM staff_mirror_account WHERE user_id = pg_temp.id('cas2')),
  'kc-cas2/cashless-terminal/false', 'register_missing : miroir créé');
SELECT is(coalesce(current_setting('app.operator_id', true), ''), '',
  'register_missing : app.operator_id rendu tel quel');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT staff_mirror_register_missing(pg_temp.id('sanscode'), 'k')$$),
  '42501', 'cashless_app : register_missing refusé');
RESET ROLE;
-- Audit de l'effacement : une ligne par marque effectivement effacée, aucune sinon.
SELECT app_user_mark_kc_sync_pending(pg_temp.id('oa1'));
SET LOCAL ROLE cashless_maint;
SELECT app_user_clear_kc_sync(pg_temp.id('oa1'));
SELECT app_user_clear_kc_sync(pg_temp.id('oa1'));
SELECT app_user_clear_kc_sync(pg_temp.id('oa3'));
RESET ROLE;
SELECT is((SELECT count(*)::int FROM audit_log WHERE action = 'USER_KC_SYNC_RECOVERED'
            AND object_id = pg_temp.id('oa1')::text), 1,
  'effacement : une seule ligne d''audit USER_KC_SYNC_RECOVERED');
SELECT is((SELECT count(*)::int FROM audit_log WHERE action = 'USER_KC_SYNC_RECOVERED'
            AND object_id = pg_temp.id('oa3')::text), 0, 'effacement sans marque : aucune ligne');
SELECT is((SELECT actor_id IS NULL AND origin = 'maintenance' FROM audit_log
            WHERE action = 'USER_KC_SYNC_RECOVERED' AND object_id = pg_temp.id('oa1')::text),
  true, 'ligne d''audit : acteur NULL, origine maintenance');

-- 6. Droits --------------------------------------------------------------------------------------
SELECT is(has_function_privilege('cashless_app', 'app_user_clear_kc_sync(uuid)', 'EXECUTE'), false,
  'cashless_app : pas d''EXECUTE sur app_user_clear_kc_sync');
SELECT is(has_function_privilege('cashless_app', 'app_user_kc_sync_pending(integer)', 'EXECUTE'),
  false, 'cashless_app : pas d''EXECUTE sur app_user_kc_sync_pending');
SELECT is(has_function_privilege('cashless_app', 'staff_mirror_missing(integer)', 'EXECUTE'), false,
  'cashless_app : pas d''EXECUTE sur staff_mirror_missing');
SELECT is(has_function_privilege('cashless_maint', 'app_user_mark_kc_sync_pending(uuid)',
  'EXECUTE'), false, 'cashless_maint : pas d''EXECUTE sur app_user_mark_kc_sync_pending');
SELECT is(has_function_privilege('cashless_app', 'app_user_mark_kc_sync_pending(uuid)',
  'EXECUTE'), true, 'cashless_app : EXECUTE sur app_user_mark_kc_sync_pending');
SELECT is(has_function_privilege('public', 'app_user_mark_kc_sync_pending(uuid)', 'EXECUTE'),
  false, 'PUBLIC : pas d''EXECUTE sur app_user_mark_kc_sync_pending');
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SELECT is(pg_temp.code($$UPDATE app_user SET kc_sync_pending = true
  WHERE id = pg_temp.id('oa1')$$), 'CL001', 'UPDATE direct de kc_sync_pending : refusé');
SELECT is(pg_temp.code($$INSERT INTO app_user (operator_id, issuer, subject, email, display_name,
  kc_sync_pending) VALUES (pg_temp.id('a1'), 'https://idp.test', 'direct', 'd@test', 'D', true)$$),
  'CL001', 'INSERT direct avec la marque posée : refusé');
SELECT is(pg_temp.code($$UPDATE app_user SET display_name = 'Autre nom'
  WHERE id = pg_temp.id('oa1')$$), NULL, 'les autres colonnes restent modifiables (inchangé)');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('app_user_mark_kc_sync_pending', 'app_user_clear_kc_sync',
                                'app_user_kc_sync_pending', 'staff_mirror_missing')
              AND p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']), 4,
  'les quatre fonctions : SECURITY DEFINER et search_path fixé');

SELECT * FROM finish();
ROLLBACK;
