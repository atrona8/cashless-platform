-- Connexion du personnel, mission E, lot WP03 (migration 0129, post-roles.sql § 27) — pgTAP, écrit
-- à la main : codes d'activation du caissier et du vendeur, vendeur sans PIN, essais de PIN du
-- personnel (5 puis 15 minutes), comptes miroirs, session liée au terminal, liaison du jeton
-- d'approbation à l'action, droits exacts.
-- Lancer : pg_prove -d <base> tests/tests_staff_login.sql (migrations, roles.sql et post-roles.sql
-- rejoués).
-- Concurrence (NFR-003) : une session pgTAP ne peut pas en faire tourner deux. La borne « 5 essais
-- au plus » est prouvée par 20 appels successifs de begin_staff_pin_check (exactement 5 'OK') ; la
-- seule exclusion entre deux essais simultanés est le verrou de ligne (FOR UPDATE) de cette
-- fonction, dont l'absence est contrôlée dans la définition (§ 4). Le test parallèle réel (20
-- requêtes) est celui de l'API (WP07/WP08).
-- A FAIRE RELIRE PAR UNE PERSONNE : compteurs de PIN, sessions, liaison d'approbation.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT md5('wp03/' || p)::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.a() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true) $$;
CREATE FUNCTION pg_temp.b() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('a2')::text, true) $$;
CREATE FUNCTION pg_temp.none() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', '', true) $$;
CREATE FUNCTION pg_temp.close_event(p uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('app.event_status_change', 'on', true);
  UPDATE event SET status = 'CLOSED' WHERE id = p;
  PERFORM set_config('app.event_status_change', '', true);
END $$;
CREATE FUNCTION pg_temp.ph(p text) RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDAzMQ$' || encode(convert_to(p, 'UTF8'),
    'base64') $$;

-- Fixture : prestataires a1 et a2 ; organisateurs o1 (a1) et ob (a2) ; événements e1, e2, e3 (a1)
-- et eb (a2) ; commerçant m1 (parent o1) ; point de vente pos1 ; terminaux d1, d2 (e1), d3 (e2),
-- d4 (e3), db (eb).
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a1'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('a2'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('o1'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 1'),
 (pg_temp.id('ob'), 'ORGANIZER', pg_temp.id('a2'), 'Organisateur B'),
 (pg_temp.id('o2'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 2');
INSERT INTO party (id, kind, operator_id, parent_id, legal_name) VALUES
 (pg_temp.id('m1'), 'MERCHANT', pg_temp.id('a1'), pg_temp.id('o1'), 'Commerçant 1'),
 (pg_temp.id('mb'), 'MERCHANT', pg_temp.id('a2'), pg_temp.id('ob'), 'Commerçant B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('j1'), 'SN', 129001, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
  funds_holder)
SELECT pg_temp.id(e), pg_temp.id(op), pg_temp.id(o), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('j1'), 'ORGANIZER'
  FROM (VALUES ('e1', 'a1', 'o1'), ('e2', 'a1', 'o1'), ('e3', 'a1', 'o1'),
               ('e4', 'a1', 'o2'), ('e5', 'a1', 'o1'), ('eb', 'a2', 'ob')) v(e, op, o);
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
VALUES (pg_temp.id('pp1'), pg_temp.id('a1'), pg_temp.id('e1'), pg_temp.id('m1'), 'INTERNAL',
        pg_temp.id('o1')),
       (pg_temp.id('ppb'), pg_temp.id('a2'), pg_temp.id('eb'), pg_temp.id('mb'), 'INTERNAL',
        pg_temp.id('ob'));
INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES
 (pg_temp.id('pos1'), pg_temp.id('a1'), pg_temp.id('pp1'), 'Bar 1'),
 (pg_temp.id('posb'), pg_temp.id('a2'), pg_temp.id('ppb'), 'Bar B');
INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial) VALUES
 (pg_temp.id('d1'), pg_temp.id('a1'), 'POS', 'CATALOG_POS', pg_temp.id('e1'), pg_temp.id('pos1'),
  'W03-D1'),
 (pg_temp.id('d2'), pg_temp.id('a1'), 'POS', 'CATALOG_POS', pg_temp.id('e1'), pg_temp.id('pos1'),
  'W03-D2'),
 (pg_temp.id('d3'), pg_temp.id('a1'), 'POS', 'CATALOG_POS', pg_temp.id('e2'), NULL, 'W03-D3'),
 (pg_temp.id('d4'), pg_temp.id('a1'), 'POS', 'CATALOG_POS', pg_temp.id('e3'), NULL, 'W03-D4'),
 (pg_temp.id('db'), pg_temp.id('a2'), 'POS', 'CATALOG_POS', pg_temp.id('eb'), pg_temp.id('posb'),
  'W03-DB');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's129' || u, u || '@test',
       'Personne ' || u
  FROM (VALUES ('oa', 'a1'), ('og', 'o1x'), ('cas', 'a1'), ('cas2', 'a1'), ('cas4', 'a1'),
               ('sup', 'a1'), ('sup2', 'a1'), ('sup3', 'a1'),
               ('supe2', 'a1'), ('supo', 'a1'), ('supc', 'a1'), ('supr', 'a1'), ('supd', 'a1'),
               ('x', 'a1'), ('dis', 'a1'), ('ma', 'a1'),
               ('c3', 'a1'), ('bx', 'a2'), ('bs', 'a2'), ('ob', 'a2')) v(u, o)
 WHERE o <> 'o1x';
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('og'), pg_temp.id('a1'), 'https://idp.test', 's129og', 'og@test', 'og');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('oa'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('ob'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a2'), NULL),
 (pg_temp.id('og'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('o1'), NULL),
 (pg_temp.id('ma'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('m1'), NULL),
 (pg_temp.id('cas'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('cas2'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('cas4'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('dis'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('sup'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('sup2'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('sup3'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('supe2'), 'SUPERVISOR', 'EVENT', pg_temp.id('e2'), pg_temp.id('og')),
 (pg_temp.id('supo'), 'SUPERVISOR', 'EVENT', pg_temp.id('e4'), NULL),
 (pg_temp.id('supc'), 'SUPERVISOR', 'EVENT', pg_temp.id('e5'), pg_temp.id('og')),
 (pg_temp.id('supr'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('supd'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og')),
 (pg_temp.id('c3'), 'CASHIER', 'EVENT', pg_temp.id('e3'), pg_temp.id('og')),
 (pg_temp.id('bx'), 'CASHIER', 'EVENT', pg_temp.id('eb'), NULL),
 (pg_temp.id('bs'), 'SUPERVISOR', 'EVENT', pg_temp.id('eb'), NULL);
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('dis');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('supd');
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('og')
 WHERE user_id = pg_temp.id('supr');
-- Événement clos (e5) : la clôture retire les rôles ; le rôle de supc est rétabli à la main pour
-- prouver que le contrôle d'état de l'événement de vendor_unlock tient seul.
SELECT pg_temp.close_event(pg_temp.id('e5'));
SELECT set_config('session_replication_role', 'replica', true);
UPDATE role_assignment SET revoked_at = NULL, revoked_by = NULL
 WHERE user_id = pg_temp.id('supc');
SELECT set_config('session_replication_role', 'origin', true);

-- 1. Droits exacts ------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.tables() RETURNS text[] LANGUAGE sql AS $$
  SELECT ARRAY['vendor_activation_code', 'staff_pin_lock', 'staff_mirror_account', 'staff_session',
               'approval_token_grant']
$$;
SELECT is((SELECT count(*)::int FROM unnest(pg_temp.tables()) t(n)
             CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
                                     'REFERENCES', 'TRIGGER']) p(priv)
            WHERE has_table_privilege('cashless_app', t.n, p.priv)), 0,
  'cashless_app : aucun droit direct sur les cinq tables (ADR-361, ADR-362)');
SELECT is((SELECT count(*)::int FROM pg_class c
             CROSS JOIN aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
            WHERE c.relname = ANY (pg_temp.tables()) AND c.relnamespace = 'public'::regnamespace
              AND a.grantee <> c.relowner), 0,
  'les cinq tables : aucun droit pour PUBLIC ni pour un autre rôle que le propriétaire');
SELECT is((SELECT count(*)::int FROM pg_class c
            WHERE c.relname = ANY (pg_temp.tables())
            AND c.relrowsecurity AND c.relforcerowsecurity),
  5, 'les cinq tables : RLS activée et forcée');
SELECT is((SELECT count(*)::int FROM pg_policies
            WHERE tablename = ANY (pg_temp.tables()) AND policyname = 'tenant_isolation'), 5,
  'les cinq tables : politique tenant_isolation');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE tablename = ANY (pg_temp.tables())), 5,
  'les cinq tables : aucune autre politique');
SELECT is((SELECT count(*)::int FROM pg_attribute
            WHERE attrelid = 'staff_mirror_account'::regclass AND attnum > 0
              AND NOT attisdropped AND (attname ILIKE '%pin%hash%' OR attname ILIKE '%secret%'
                                        OR attname ILIKE '%password%')), 0,
  'staff_mirror_account : aucune colonne d''empreinte de PIN ni de secret (invariant 10)');
SELECT is((SELECT string_agg(p.proname || ':' || coalesce(r.rolname, 'PUBLIC'), ' '
                             ORDER BY p.proname, r.rolname)
             FROM pg_proc p CROSS JOIN aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             LEFT JOIN pg_roles r ON r.oid = a.grantee
            WHERE p.pronamespace = 'public'::regnamespace AND a.grantee <> p.proowner
              AND a.privilege_type = 'EXECUTE'
              AND p.proname IN ('cashier_code_attempt', 'cashier_code_consume', 'vendor_code_issue',
                'vendor_code_attempt', 'vendor_activate', 'vendor_change_pin', 'vendor_unlock',
                'begin_staff_pin_check', 'staff_pin_check_ok', 'staff_unlock',
                'staff_mirror_upsert', 'staff_mirror_subject', 'staff_mirror_reconcile',
                'staff_mirror_mark_synced',
                'identify_staff_mirror', 'staff_session_open', 'staff_session_check',
                'staff_session_revoke_user', 'approval_token_grant_create',
                'approval_token_grant_check', 'staff_code_person_ok', 'staff_role_on_device',
                'event_closed_revoke_staff_sessions', 'role_revoked_revoke_staff_sessions',
                'approval_token_grant_append_only')),
  'approval_token_grant_check:cashless_app approval_token_grant_create:cashless_app '
  'begin_staff_pin_check:cashless_app cashier_code_attempt:cashless_app '
  'cashier_code_consume:cashless_app identify_staff_mirror:cashless_app '
  'staff_mirror_mark_synced:cashless_maint staff_mirror_reconcile:cashless_maint '
  'staff_mirror_subject:cashless_app '
  'staff_mirror_upsert:cashless_app staff_pin_check_ok:cashless_app '
  'staff_session_check:cashless_app staff_session_open:cashless_app '
  'staff_session_revoke_user:cashless_app staff_unlock:cashless_app '
  'vendor_activate:cashless_pin vendor_change_pin:cashless_pin vendor_code_attempt:cashless_app '
  'vendor_code_issue:cashless_app vendor_unlock:cashless_app',
  'EXECUTE : A (cashless_app), P (cashless_pin seul : vendor_activate, vendor_change_pin), '
  'M (cashless_maint seul : rapprochement) ; appui et déclencheurs : personne');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.proname IN ('cashier_code_attempt', 'cashier_code_consume', 'vendor_code_issue',
                'vendor_code_attempt', 'vendor_activate', 'vendor_change_pin', 'vendor_unlock',
                'begin_staff_pin_check', 'staff_pin_check_ok', 'staff_unlock',
                'staff_mirror_upsert', 'staff_mirror_subject', 'staff_mirror_reconcile',
                'staff_mirror_mark_synced',
                'identify_staff_mirror', 'staff_session_open', 'staff_session_check',
                'staff_session_revoke_user', 'approval_token_grant_create',
                'approval_token_grant_check', 'staff_code_person_ok', 'staff_role_on_device',
                'event_closed_revoke_staff_sessions', 'role_revoked_revoke_staff_sessions')
              AND p.prosecdef
              AND p.proconfig @> ARRAY['search_path=public, pg_temp']), 24,
  'les 24 fonctions DEFINER de la mission : search_path = public, pg_temp figé');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.proname IN ('begin_staff_pin_check', 'cashier_code_attempt',
                                'vendor_code_attempt')
              AND p.prosrc ILIKE '%FOR UPDATE%'), 3,
  'les trois fonctions d''essai comptent sous verrou de ligne (FOR UPDATE)');

-- Droits réels sous cashless_app (rôle de l'API).
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT count(*) FROM staff_session$$), '42501',
  'cashless_app : lecture de staff_session refusée');
SELECT is(pg_temp.code($$SELECT count(*) FROM approval_token_grant$$), '42501',
  'cashless_app : lecture de approval_token_grant refusée');
SELECT is(pg_temp.code(format($$INSERT INTO staff_pin_lock (user_id, operator_id)
  VALUES (%L, %L)$$, pg_temp.id('cas'), pg_temp.id('a1'))), '42501',
  'cashless_app : INSERT direct dans staff_pin_lock refusé');
SELECT is(pg_temp.code($$UPDATE staff_session SET revoked_at = NULL$$), '42501',
  'cashless_app : UPDATE direct de staff_session refusé');
SELECT is(pg_temp.code($$DELETE FROM approval_token_grant$$), '42501',
  'cashless_app : DELETE direct de approval_token_grant refusé');
SELECT is(pg_temp.code($$UPDATE staff_mirror_account SET desired_enabled = true$$), '42501',
  'cashless_app : UPDATE direct de staff_mirror_account refusé');
SELECT is(pg_temp.code($$SELECT count(*) FROM vendor_activation_code$$), '42501',
  'cashless_app : lecture de vendor_activation_code refusée');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, 'x')$$, pg_temp.id('a1'),
  pg_temp.id('a1'))), '42501', 'cashless_app : vendor_activate refusée (cashless_pin seul)');
SELECT is(pg_temp.code($$SELECT staff_mirror_reconcile()$$), '42501',
  'cashless_app : staff_mirror_reconcile refusée (cashless_maint seul)');
SELECT is(pg_temp.code($$SELECT staff_code_person_ok(NULL, NULL)$$), '42501',
  'cashless_app : fonction d''appui refusée');
RESET ROLE;
SET LOCAL ROLE cashless_pin;
SELECT is(pg_temp.code($$SELECT staff_session_check('x', NULL)$$), '42501',
  'cashless_pin : staff_session_check refusée');
RESET ROLE;
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code($$SELECT staff_session_open('x', NULL, NULL, NULL)$$), '42501',
  'cashless_maint : staff_session_open refusée');
RESET ROLE;

-- 2. Code d'activation du caissier ---------------------------------------------------------------
SELECT pg_temp.a();
SELECT cashier_activation_code_issue(pg_temp.id('cas'), repeat('a', 64), pg_temp.id('og'));
CREATE FUNCTION pg_temp.cid(p text) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM cashier_activation_code WHERE user_id = pg_temp.id(p) AND used_at IS NULL
     AND cancelled_at IS NULL
$$;
SELECT is((SELECT code_hmac FROM cashier_code_attempt(pg_temp.id('cas'))), repeat('a', 64),
  'essai 1 : l''empreinte du code ouvert est rendue');
SELECT is((SELECT attempts FROM cashier_activation_code WHERE id = pg_temp.cid('cas')), 1,
  'l''essai est compté dans la même transaction que la lecture de l''empreinte');
SELECT is((SELECT count(*)::int FROM cashier_code_attempt(pg_temp.id('cas2'))
            WHERE code_id IS NOT NULL), 0, 'le code est cherché PAR PERSONNE : cas2 n''a rien');
SELECT is((SELECT count(*)::int FROM cashier_code_attempt(pg_temp.id('cas'))), 1,
  'essai 2');
SELECT cashier_code_attempt(pg_temp.id('cas'));
SELECT cashier_code_attempt(pg_temp.id('cas'));
SELECT is((SELECT code_hmac FROM cashier_code_attempt(pg_temp.id('cas'))), repeat('a', 64),
  'essai 5 : encore rendu (le bon code au 5e essai passe)');
SELECT is(pg_temp.code(format($$SELECT cashier_code_attempt(%L)$$, pg_temp.id('cas'))), 'CL087',
  '6e essai : CL087, même avec le bon code');
SELECT is((SELECT attempts FROM cashier_activation_code WHERE id = pg_temp.cid('cas')), 5,
  'le compteur ne dépasse jamais 5');
SELECT is(pg_temp.code(format($$UPDATE cashier_activation_code SET attempts = 6 WHERE id = %L$$,
  pg_temp.cid('cas'))), '23514', 'CHECK : attempts <= 5 posé en base');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('cas'),
  pg_temp.cid('cas'), pg_temp.id('cas'))), NULL, 'consommation du code essayé 5 fois : permise');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('cas'),
  (SELECT id FROM cashier_activation_code WHERE user_id = pg_temp.id('cas')), pg_temp.id('cas'))),
  'CL087', 'usage unique : seconde consommation refusée (CL087)');
SELECT is((SELECT count(*)::int FROM cashier_code_attempt(pg_temp.id('cas'))
            WHERE code_id IS NOT NULL), 0, 'code consommé : plus rien à essayer');
-- Renvoi : annulé, expiré, jamais essayé.
SELECT cashier_activation_code_issue(pg_temp.id('cas2'), repeat('b', 64), pg_temp.id('og'));
SELECT count(*) FROM cashier_code_attempt(pg_temp.id('cas2'));
SELECT set_config('t.old', pg_temp.cid('cas2')::text, true);
SELECT cashier_activation_code_issue(pg_temp.id('cas2'), repeat('c', 64), pg_temp.id('og'));
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('cas2'),
  current_setting('t.old')::uuid, pg_temp.id('cas2'))),
  'CL087', 'code annulé par un renvoi : CL087');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('cas2'),
  pg_temp.cid('cas2'), pg_temp.id('cas2'))), 'CL087',
  'code jamais essayé (attempts = 0) : consommation refusée');
SELECT is((SELECT code_hmac FROM cashier_code_attempt(pg_temp.id('cas2'))), repeat('c', 64),
  'le nouveau code est celui rendu');
UPDATE cashier_activation_code SET expires_at = clock_timestamp() - interval '1 second'
 WHERE id = pg_temp.cid('cas2');
SELECT is((SELECT count(*)::int FROM cashier_code_attempt(pg_temp.id('cas2'))
            WHERE code_id IS NOT NULL), 0, 'code expiré : rien à essayer');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('cas2'),
  (SELECT id FROM cashier_activation_code WHERE user_id = pg_temp.id('cas2') AND used_at IS NULL
      AND cancelled_at IS NULL), pg_temp.id('cas2'))),
  'CL087', 'code expiré : consommation refusée');
-- Sans oracle : personne inconnue, d'un autre prestataire, sans rôle, désactivée, superviseur.
SELECT is((SELECT row(code_id, code_hmac)::text FROM cashier_code_attempt(gen_random_uuid())),
  '(,)', 'personne inconnue : une ligne (NULL, NULL)');
SELECT is((SELECT row(code_id, code_hmac)::text FROM cashier_code_attempt(pg_temp.id('bx'))),
  '(,)', 'personne d''un autre prestataire : la même ligne');
SELECT is((SELECT row(code_id, code_hmac)::text FROM cashier_code_attempt(pg_temp.id('x'))),
  '(,)', 'personne sans rôle CASHIER ni SUPERVISOR : la même ligne');
SELECT is((SELECT row(code_id, code_hmac)::text FROM cashier_code_attempt(pg_temp.id('dis'))),
  '(,)', 'personne désactivée : la même ligne');
INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
VALUES (pg_temp.id('a1'), pg_temp.id('sup'), repeat('d', 64), clock_timestamp() + interval '1 hour',
        pg_temp.id('og'));
SELECT is((SELECT code_hmac FROM cashier_code_attempt(pg_temp.id('sup'))), repeat('d', 64),
  'E9 : un SUPERVISOR a un code d''activation comme un CASHIER');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('sup'),
  pg_temp.cid('sup'), pg_temp.id('bx'))), 'CL087',
  'consommation par un auteur d''un autre prestataire : CL087');
SELECT pg_temp.b();
SELECT is((SELECT row(code_id, code_hmac)::text FROM cashier_code_attempt(pg_temp.id('sup'))),
  '(,)', 'session du prestataire B : une personne de A ne se voit pas, ligne NULL');
SELECT is(pg_temp.code(format($$SELECT cashier_code_consume(%L, %L, %L)$$, pg_temp.id('sup'),
  pg_temp.cid('sup'), pg_temp.id('bs'))), 'CL087',
  'session de B : une personne de A ne se consomme pas');
SELECT pg_temp.none();
SELECT is(pg_temp.code(format($$SELECT cashier_code_attempt(%L)$$, pg_temp.id('cas'))),
  'P0002', 'sans prestataire de session : refus (no_data_found)');
SELECT pg_temp.a();

-- E9 : émission du code pour un SUPERVISOR par la fonction de 0120 redéfinie dans 0129.
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$,
  pg_temp.id('sup2'), repeat('e', 64), pg_temp.id('og'))), NULL,
  'E9 : code émis pour un SUPERVISOR par l''ORGANIZER_ADMIN de son événement');
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$,
  pg_temp.id('supo'), repeat('e', 64), pg_temp.id('og'))), 'CL041',
  'E9 : SUPERVISOR d''un événement d''un autre organisateur : CL041');
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$,
  pg_temp.id('ma'), repeat('e', 64), pg_temp.id('og'))), 'CL041',
  'E9 : ni CASHIER ni SUPERVISOR (MERCHANT_ADMIN) : CL041');
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$,
  pg_temp.id('sup2'), repeat('e', 64), pg_temp.id('sup'))), 'CL041',
  'E9 : un SUPERVISOR n''émet pas de code (auteur = ORGANIZER_ADMIN seul)');

-- 3. Vendeurs ------------------------------------------------------------------------------------
SELECT set_config('t.v1', create_vendor(pg_temp.id('m1'), 'Awa', NULL, pg_temp.id('ma'))::text,
  true);
SELECT set_config('t.v2', create_vendor(pg_temp.id('m1'), 'Bo', pg_temp.ph('1234'),
  pg_temp.id('ma'))::text, true);
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v1')::uuid), NULL,
  'create_vendor : p_pin_hash NULL accepté (SELF_CHOSEN, vendeur à activer)');
SELECT is(pg_temp.code(format($$SELECT create_vendor(%L, 'Cy', 'pas-un-hash', %L)$$,
  pg_temp.id('m1'), pg_temp.id('ma'))), 'CL001', 'create_vendor : empreinte non PHC refusée');
SELECT is((SELECT pin_set FROM vendor_public WHERE id = current_setting('t.v1')::uuid), false,
  'vendor_public.pin_set faux pour un vendeur à activer');
SELECT is((SELECT pin_set FROM vendor_public WHERE id = current_setting('t.v2')::uuid), true,
  'vendor_public.pin_set vrai pour un vendeur avec PIN');
-- Vendeur sans PIN : PIN faux (essai compté, empreinte factice, jamais de session).
SELECT is((SELECT count(*)::int FROM begin_vendor_pin_check(current_setting('t.v1')::uuid,
  pg_temp.id('d1'))), 1, 'vendeur sans PIN : une ligne rendue comme pour un PIN faux');
SELECT is((SELECT failed_attempts FROM vendor WHERE id = current_setting('t.v1')::uuid), 1,
  'vendeur sans PIN : l''essai est compté');
SELECT ok((SELECT pin_hash FROM begin_vendor_pin_check(current_setting('t.v1')::uuid,
  pg_temp.id('d1'))) LIKE '$argon2id$v=19$%',
  'vendeur sans PIN : empreinte factice au format PHC');
SELECT is(pg_temp.code(format($$SELECT open_vendor_session(%L, %L)$$,
  (SELECT id FROM vendor_pin_check WHERE vendor_id = current_setting('t.v1')::uuid LIMIT 1),
  pg_temp.id('d1'))), 'CL033', 'vendeur sans PIN : jamais de session (CL033)');
UPDATE vendor SET failed_attempts = 0 WHERE id = current_setting('t.v1')::uuid;
-- Code du vendeur : émission, un seul ouvert, essais, activation.
SELECT is(pg_temp.code(format($$SELECT vendor_code_issue(%L, %L, %L)$$,
  current_setting('t.v1')::uuid, repeat('a', 64), pg_temp.id('oa'))), 'P0002',
  'vendor_code_issue : l''OPERATOR_ADMIN ne gère plus les vendeurs (renforcement)');
SELECT is(pg_temp.code(format($$SELECT vendor_code_issue(%L, %L, %L)$$,
  current_setting('t.v1')::uuid, repeat('a', 64), pg_temp.id('x'))), 'P0002',
  'vendor_code_issue : personne sans droit : P0002');
SELECT is(pg_temp.code(format($$SELECT vendor_code_issue(%L, %L, %L)$$,
  current_setting('t.v1')::uuid, repeat('a', 64), pg_temp.id('bs'))), 'P0002',
  'vendor_code_issue : auteur d''un autre prestataire : P0002');
SELECT is(pg_temp.code(format($$SELECT vendor_code_issue(%L, 'court', %L)$$,
  current_setting('t.v1')::uuid, pg_temp.id('ma'))),
  'CL001', 'empreinte du code mal formée : CL001');
SELECT isnt(vendor_code_issue(current_setting('t.v1')::uuid, repeat('a', 64), pg_temp.id('ma')),
  NULL, 'vendor_code_issue par le MERCHANT_ADMIN : échéance rendue');
SELECT set_config('t.vc1', (SELECT id::text FROM vendor_activation_code
  WHERE vendor_id = current_setting('t.v1')::uuid AND used_at IS NULL AND cancelled_at IS NULL),
  true);
SELECT vendor_code_issue(current_setting('t.v1')::uuid, repeat('b', 64), pg_temp.id('og'));
SELECT is((SELECT count(*)::int FROM vendor_activation_code
            WHERE vendor_id = current_setting('t.v1')::uuid AND used_at IS NULL
              AND cancelled_at IS NULL),
  1, 'un seul code ouvert par vendeur (renvoi : annulation)');
SELECT is((SELECT count(*)::int FROM vendor_activation_code
  WHERE id = current_setting('t.vc1')::uuid
              AND cancelled_at IS NOT NULL), 1, 'l''ancien code est annulé');
SELECT ok((SELECT expires_at - created_at BETWEEN interval '71 hours 59 minutes'
                                              AND interval '72 hours 1 minute'
             FROM vendor_activation_code
            WHERE vendor_id = current_setting('t.v1')::uuid AND used_at IS NULL
              AND cancelled_at IS NULL), 'validité 72 h');
SELECT set_config('t.vc2', (SELECT id::text FROM vendor_activation_code
  WHERE vendor_id = current_setting('t.v1')::uuid AND used_at IS NULL AND cancelled_at IS NULL),
  true);
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v1')::uuid,
  current_setting('t.vc2')::uuid, pg_temp.ph('654321'))), 'CL090',
  'activation d''un code jamais essayé : CL090');
SELECT is((SELECT code_hmac FROM vendor_code_attempt(current_setting('t.v1')::uuid)),
  repeat('b', 64), 'vendor_code_attempt : empreinte rendue, essai compté');
SELECT is((SELECT attempts FROM vendor_activation_code WHERE id = current_setting('t.vc2')::uuid),
  1, 'essai du vendeur compté');
SELECT vendor_code_attempt(current_setting('t.v1')::uuid);
SELECT vendor_code_attempt(current_setting('t.v1')::uuid);
SELECT vendor_code_attempt(current_setting('t.v1')::uuid);
SELECT is((SELECT code_hmac FROM vendor_code_attempt(current_setting('t.v1')::uuid)),
  repeat('b', 64), 'essai 5 du vendeur : rendu');
SELECT is(pg_temp.code(format($$SELECT vendor_code_attempt(%L)$$, current_setting('t.v1')::uuid)),
  'CL090', '6e essai du code du vendeur : CL090');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, 'pas-phc')$$,
  current_setting('t.v1')::uuid, current_setting('t.vc2')::uuid)), 'CL090',
  'activation avec une empreinte non PHC : CL090');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v2')::uuid,
  current_setting('t.vc2')::uuid, pg_temp.ph('654321'))), 'CL090',
  'activation d''un autre vendeur avec ce code : CL090');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v1')::uuid,
  current_setting('t.vc2')::uuid, pg_temp.ph('654321'))),
  NULL, 'vendor_activate : le PIN est posé');
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v1')::uuid),
  pg_temp.ph('654321'), 'pin_hash posé (empreinte, jamais le PIN)');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v1')::uuid,
  current_setting('t.vc2')::uuid, pg_temp.ph('111111'))), 'CL090',
  'usage unique : second appel refusé');
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v1')::uuid),
  pg_temp.ph('654321'), 'et le PIN n''a pas changé');
SELECT is((SELECT count(*)::int FROM vendor_code_attempt(current_setting('t.v1')::uuid)
            WHERE code_id IS NOT NULL), 0, 'code consommé : rien à essayer');
SELECT vendor_code_issue(current_setting('t.v2')::uuid, repeat('e', 64), pg_temp.id('ma'));
SELECT vendor_code_attempt(current_setting('t.v2')::uuid);
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v2')::uuid,
  (SELECT id FROM vendor_activation_code WHERE vendor_id = current_setting('t.v2')::uuid
      AND used_at IS NULL AND cancelled_at IS NULL), pg_temp.ph('222222'))), 'CL090',
  'un vendeur qui a déjà un PIN ne se réactive pas par code (pin_hash non NULL)');
SELECT is((SELECT row(code_id, code_hmac)::text FROM vendor_code_attempt(gen_random_uuid())),
  '(,)', 'vendeur inconnu : ligne (NULL, NULL)');
SELECT pg_temp.b();
SELECT is((SELECT row(code_id, code_hmac)::text
             FROM vendor_code_attempt(current_setting('t.v2')::uuid)), '(,)',
  'vendeur d''un autre prestataire : la même ligne, aucun essai compté');
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v2')::uuid,
  current_setting('t.vc2')::uuid, pg_temp.ph('333333'))), 'CL090',
  'vendor_activate sous le prestataire B : CL090');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('ob'))), 'P0002', 'vendor_unlock : vendeur d''un autre prestataire : P0002');
SELECT is(pg_temp.code(format($$SELECT vendor_change_pin(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.ph('999999'))), 'P0002', 'vendor_change_pin : vendeur d''un autre prestataire : P0002');
SELECT pg_temp.a();
-- Changement de PIN : sessions fermées.
SELECT set_config('t.chk', (SELECT check_id::text
  FROM begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d2'))), true);
SELECT set_config('t.sess', (SELECT vendor_session_id::text
  FROM open_vendor_session(current_setting('t.chk')::uuid, pg_temp.id('d2'))), true);
SELECT is(pg_temp.code(format($$SELECT vendor_change_pin(%L, 'pas-phc')$$,
  current_setting('t.v2')::uuid)), 'CL001', 'vendor_change_pin : empreinte non PHC : CL001');
SELECT vendor_change_pin(current_setting('t.v2')::uuid, pg_temp.ph('777777'));
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v2')::uuid),
  pg_temp.ph('777777'), 'vendor_change_pin : empreinte remplacée');
SELECT is((SELECT closed_reason FROM vendor_session WHERE id = current_setting('t.sess')::uuid),
  'PIN_CHANGED', 'vendor_change_pin : session fermée (PIN_CHANGED)');
SELECT is(pg_temp.code(format($$SELECT vendor_change_pin(%L, %L)$$, current_setting('t.v1')::uuid,
  NULL)), 'CL001', 'vendor_change_pin : empreinte NULL : CL001');
UPDATE vendor SET pin_hash = NULL WHERE id = current_setting('t.v1')::uuid;
SELECT is(pg_temp.code(format($$SELECT vendor_change_pin(%L, %L)$$, current_setting('t.v1')::uuid,
  pg_temp.ph('888888'))), 'P0002', 'vendor_change_pin : vendeur sans PIN : refusé');
UPDATE vendor SET pin_hash = pg_temp.ph('654321') WHERE id = current_setting('t.v1')::uuid;
-- set_vendor_pin avec NULL : réinitialisation SELF_CHOSEN (blocage levé, sessions fermées).
SELECT is(pg_temp.code(format($$SELECT set_vendor_pin(%L, NULL, %L)$$,
  current_setting('t.v2')::uuid, pg_temp.id('x'))), 'P0002',
  'set_vendor_pin NULL : auteur hors périmètre : P0002');
SELECT is(pg_temp.code(format($$SELECT set_vendor_pin(%L, NULL, NULL)$$,
  current_setting('t.v2')::uuid)), 'P0002', 'set_vendor_pin NULL : sans auteur : P0002');
SELECT is(pg_temp.code(format($$SELECT set_vendor_pin(%L, 'pas-phc', %L)$$,
  current_setting('t.v2')::uuid, pg_temp.id('ma'))), 'CL001',
  'set_vendor_pin : empreinte non PHC toujours refusée : CL001');
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v2')::uuid),
  pg_temp.ph('777777'), 'set_vendor_pin refusé : pin_hash intact');
SELECT set_config('t.chk', (SELECT check_id::text
  FROM begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d2'))), true);
SELECT set_config('t.sess', (SELECT vendor_session_id::text
  FROM open_vendor_session(current_setting('t.chk')::uuid, pg_temp.id('d2'))), true);
UPDATE vendor SET failed_attempts = 5, locked_at = now()
 WHERE id = current_setting('t.v2')::uuid;
SELECT pg_temp.b();
SELECT is(pg_temp.code(format($$SELECT set_vendor_pin(%L, NULL, %L)$$,
  current_setting('t.v2')::uuid, pg_temp.id('ma'))), 'P0002',
  'set_vendor_pin NULL : autre prestataire : P0002');
SELECT pg_temp.a();
SELECT is(pg_temp.code(format($$SELECT set_vendor_pin(%L, NULL, %L)$$,
  current_setting('t.v2')::uuid, pg_temp.id('ma'))), NULL,
  'set_vendor_pin NULL : accepté pour le MERCHANT_ADMIN');
SELECT is((SELECT pin_hash IS NULL AND failed_attempts = 0 AND locked_at IS NULL
             FROM vendor WHERE id = current_setting('t.v2')::uuid), true,
  'set_vendor_pin NULL : pin_hash vidé, compteur à 0, blocage levé');
SELECT is((SELECT closed_reason FROM vendor_session WHERE id = current_setting('t.sess')::uuid),
  'PIN_CHANGED', 'set_vendor_pin NULL : session ouverte fermée');
SELECT vendor_code_issue(current_setting('t.v2')::uuid, repeat('f', 64), pg_temp.id('ma'));
SELECT vendor_code_attempt(current_setting('t.v2')::uuid);
SELECT is(pg_temp.code(format($$SELECT vendor_activate(%L, %L, %L)$$, current_setting('t.v2')::uuid,
  (SELECT id FROM vendor_activation_code WHERE vendor_id = current_setting('t.v2')::uuid
      AND used_at IS NULL AND cancelled_at IS NULL), pg_temp.ph('555555'))), NULL,
  'vendor_activate possible après la réinitialisation');
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v2')::uuid),
  pg_temp.ph('555555'), 'PIN choisi posé après réinitialisation');
SELECT set_vendor_pin(current_setting('t.v2')::uuid, pg_temp.ph('777777'), pg_temp.id('ma'));
SELECT is((SELECT pin_hash FROM vendor WHERE id = current_setting('t.v2')::uuid),
  pg_temp.ph('777777'), 'set_vendor_pin non NULL : empreinte posée comme avant');
-- Déblocage : pin_hash intact, auteur revérifié.
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'));
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'));
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'));
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'));
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'));
SELECT isnt((SELECT locked_at FROM vendor WHERE id = current_setting('t.v2')::uuid), NULL,
  'cinq essais : le vendeur est bloqué');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('oa'))), 'P0002', 'vendor_unlock : OPERATOR_ADMIN refusé');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('cas'))), 'P0002', 'vendor_unlock : un caissier ne débloque pas un vendeur');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('supo'))), 'P0002', 'vendor_unlock : superviseur d''un autre organisateur refusé');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('supc'))), 'P0002', 'vendor_unlock : superviseur d''un événement clos refusé');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('supr'))), 'P0002', 'vendor_unlock : superviseur au rôle retiré refusé');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('supd'))), 'P0002', 'vendor_unlock : superviseur désactivé refusé');
SELECT is((SELECT locked_at IS NOT NULL FROM vendor WHERE id = current_setting('t.v2')::uuid), true,
  'les refus de superviseurs ne débloquent rien');
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('supe2'))), NULL,
  'vendor_unlock par un SUPERVISOR d''un événement de l''organisateur');
SELECT is((SELECT locked_at IS NULL AND failed_attempts = 0 AND pin_hash = pg_temp.ph('777777')
             FROM vendor WHERE id = current_setting('t.v2')::uuid), true,
  'vendor_unlock par le superviseur : compteur à zéro, pin_hash INTACT');
SELECT begin_vendor_pin_check(current_setting('t.v2')::uuid, pg_temp.id('d1'))
  FROM generate_series(1, 5);
SELECT is(pg_temp.code(format($$SELECT vendor_unlock(%L, %L)$$, current_setting('t.v2')::uuid,
  pg_temp.id('ma'))), NULL, 'vendor_unlock par le MERCHANT_ADMIN');
SELECT is((SELECT locked_at IS NULL AND failed_attempts = 0 AND pin_hash = pg_temp.ph('777777')
             FROM vendor WHERE id = current_setting('t.v2')::uuid), true,
  'vendor_unlock : compteur et blocage à zéro, pin_hash INTACT');

-- 4. Essais de PIN du personnel ------------------------------------------------------------------
SELECT is(begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1')), 'OK', 'essai 1');
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), 1,
  'l''essai est compté dès l''appel (avant toute vérification du PIN)');
SELECT begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1'));
SELECT begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1'));
SELECT begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1'));
SELECT is((SELECT locked_until FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), NULL,
  '4 essais : pas de blocage');
SELECT is(begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1')), 'OK',
  'essai 5 : encore vérifié (le bon PIN au 5e essai passe)');
SELECT is((SELECT locked_until - clock_timestamp() BETWEEN interval '14 minutes 59 seconds'
                                                        AND interval '15 minutes'
             FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), true,
  'le 5e essai pose le blocage de 15 minutes d''avance');
SELECT is(pg_temp.code(format($$SELECT begin_staff_pin_check(%L, %L)$$, pg_temp.id('cas'),
  pg_temp.id('d1'))), 'CL088', '6e essai : CL088');
SELECT is(pg_temp.code(format($$SELECT begin_staff_pin_check(%L, %L)$$, pg_temp.id('cas'),
  pg_temp.id('d2'))), 'CL088', 'blocage PAR PERSONNE : un autre terminal est aussi bloqué');
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), 5,
  'le compteur ne dépasse pas 5');
SELECT is(pg_temp.code(format($$UPDATE staff_pin_lock SET failed_attempts = 6 WHERE user_id = %L$$,
  pg_temp.id('cas'))), '23514', 'CHECK : failed_attempts <= 5');
SELECT is(pg_temp.code(format($$UPDATE staff_pin_lock SET locked_until = NULL WHERE user_id = %L$$,
  pg_temp.id('cas'))), '23514', 'CHECK : 5 essais <=> blocage');
-- Échéance : un essai après 15 minutes repart de zéro.
UPDATE staff_pin_lock SET locked_until = clock_timestamp() - interval '1 second'
 WHERE user_id = pg_temp.id('cas');
SELECT is(begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1')), 'OK',
  'après l''échéance : l''essai est de nouveau possible');
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), 1,
  'après l''échéance : repart de zéro (1 essai)');
-- PIN bon : remise à zéro.
SELECT begin_staff_pin_check(pg_temp.id('cas'), pg_temp.id('d1'));
SELECT staff_pin_check_ok(pg_temp.id('cas'));
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas')), 0,
  'staff_pin_check_ok : compteur à zéro');
-- 20 essais : exactement 5 'OK' puis CL088.
CREATE FUNCTION pg_temp.twenty() RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; n_ok int := 0; n_lock int := 0; i int;
BEGIN
  FOR i IN 1..20 LOOP
    BEGIN
      r := begin_staff_pin_check(pg_temp.id('cas2'), pg_temp.id('d1'));
      IF r = 'OK' THEN n_ok := n_ok + 1; END IF;
    EXCEPTION WHEN SQLSTATE 'CL088' THEN n_lock := n_lock + 1;
    END;
  END LOOP;
  RETURN n_ok || '/' || n_lock;
END $$;
SELECT is(pg_temp.twenty(), '5/15',
  '20 essais : 5 vérifiés au plus, 15 refusés (aucun dépassement de 5)');
-- REFUSED sans distinction et sans rien compter.
SELECT is(begin_staff_pin_check(pg_temp.id('x'), pg_temp.id('d1')), 'REFUSED',
  'personne sans rôle : REFUSED');
SELECT is(begin_staff_pin_check(gen_random_uuid(), pg_temp.id('d1')), 'REFUSED',
  'personne inconnue : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('bx'), pg_temp.id('d1')), 'REFUSED',
  'personne d''un autre prestataire : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('dis'), pg_temp.id('d1')), 'REFUSED',
  'personne désactivée : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('cas4'), pg_temp.id('d3')), 'REFUSED',
  'caissier sans rôle sur l''événement du terminal : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('cas4'), pg_temp.id('db')), 'REFUSED',
  'terminal d''un autre prestataire : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('cas4'), gen_random_uuid()), 'REFUSED',
  'terminal inconnu : REFUSED');
SELECT is(begin_staff_pin_check(pg_temp.id('og'), pg_temp.id('d1')), 'REFUSED',
  'ORGANIZER_ADMIN : REFUSED (jamais de PIN de terminal, OP-N336)');
SELECT is((SELECT count(*)::int FROM staff_pin_lock
            WHERE user_id IN (pg_temp.id('x'), pg_temp.id('dis'), pg_temp.id('bx'),
                              pg_temp.id('og'))), 0, 'un refus ne compte aucun essai');
SELECT is(begin_staff_pin_check(pg_temp.id('sup'), pg_temp.id('d1')), 'OK',
  'un SUPERVISOR de l''événement est vérifié (valideur)');
SELECT pg_temp.b();
SELECT is(begin_staff_pin_check(pg_temp.id('cas4'), pg_temp.id('d1')), 'REFUSED',
  'sous le prestataire B : personne et terminal de A : REFUSED (refus 1 de WP02)');
SELECT is(begin_staff_pin_check(pg_temp.id('bx'), pg_temp.id('db')), 'OK',
  'sous B : sa propre personne et son terminal passent');
SELECT staff_pin_check_ok(pg_temp.id('cas2'));
SELECT pg_temp.a();
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), 5,
  'staff_pin_check_ok sous B ne remet pas à zéro une personne de A');
SELECT pg_temp.none();
SELECT is(pg_temp.code(format($$SELECT begin_staff_pin_check(%L, %L)$$, pg_temp.id('cas4'),
  pg_temp.id('d1'))), 'P0002', 'sans prestataire de session : refus');
SELECT pg_temp.a();
-- Déblocage.
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('cas2'))), 'CL001', 'staff_unlock : jamais par la personne bloquée');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('cas4'))), 'CL001', 'staff_unlock : un autre caissier ne débloque pas');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('oa'))), 'CL001', 'staff_unlock : l''OPERATOR_ADMIN ne gère pas un caissier');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('bs'))), 'CL001', 'staff_unlock : auteur d''un autre prestataire');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, gen_random_uuid(),
  pg_temp.id('og'))), 'CL001', 'staff_unlock : personne inconnue : même refus');
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), 5,
  'les refus ne débloquent rien');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('supe2'))), 'CL001', 'staff_unlock : superviseur d''un autre événement refusé');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('supo'))), 'CL001', 'staff_unlock : superviseur d''un autre organisateur refusé');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('supr'))), 'CL001', 'staff_unlock : superviseur au rôle retiré refusé');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('supd'))), 'CL001', 'staff_unlock : superviseur désactivé refusé');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('sup'),
  pg_temp.id('sup'))), 'CL001', 'staff_unlock : superviseur = personne bloquée refusé');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('sup'),
  pg_temp.id('sup2'))), 'CL001', 'staff_unlock : un superviseur ne débloque pas un superviseur');
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), 5,
  'les refus de superviseurs ne débloquent rien');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('sup'))), NULL, 'staff_unlock par le SUPERVISOR de l''événement du caissier');
SELECT is((SELECT failed_attempts || '/' || coalesce(locked_until::text, 'NULL')
             FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), '0/NULL',
  'staff_unlock par le superviseur : compteur et blocage à zéro');
SELECT begin_staff_pin_check(pg_temp.id('cas2'), pg_temp.id('d1')) FROM generate_series(1, 5);
SELECT is((SELECT failed_attempts FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), 5,
  'caissier de nouveau bloqué');
SELECT is(pg_temp.code(format($$SELECT staff_unlock(%L, %L)$$, pg_temp.id('cas2'),
  pg_temp.id('og'))), NULL, 'staff_unlock par l''ORGANIZER_ADMIN de l''événement');
SELECT is((SELECT failed_attempts || '/' || coalesce(locked_until::text, 'NULL')
             FROM staff_pin_lock WHERE user_id = pg_temp.id('cas2')), '0/NULL',
  'staff_unlock : compteur et blocage à zéro');
SELECT is(begin_staff_pin_check(pg_temp.id('cas2'), pg_temp.id('d1')), 'OK',
  'après le déblocage : essai possible');

-- 5. Comptes miroirs ------------------------------------------------------------------------------
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-cas', true, false)$$,
  pg_temp.id('cas'))), NULL, 'staff_mirror_upsert : caissier');
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-sup', true, true)$$,
  pg_temp.id('sup3'))), NULL, 'staff_mirror_upsert : superviseur (E9)');
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-og', true, false)$$,
  pg_temp.id('og'))), 'CL001', 'jamais de miroir pour un ORGANIZER_ADMIN (OP-N336)');
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-x', true, false)$$,
  pg_temp.id('x'))), 'CL001', 'personne sans rôle : refusé');
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-bx', true, false)$$,
  pg_temp.id('bx'))), 'CL001', 'personne d''un autre prestataire : refusé');
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-cas', true, false)$$,
  pg_temp.id('cas2'))), '23505', 'un sujet Keycloak = une seule personne (UNIQUE realm, sujet)');
SELECT is((SELECT desired_enabled || '/' || coalesce(synced_enabled::text, 'NULL') || '/' || pin_set
             FROM staff_mirror_account WHERE user_id = pg_temp.id('cas')), 'true/true/false',
  'miroir : état voulu posé par la base, état confirmé = celui fourni');
SELECT is(staff_mirror_subject(pg_temp.id('cas')), 'sub-cas',
  'staff_mirror_subject : sujet du miroir du prestataire de la session (ADR-365)');
SELECT is(staff_mirror_subject(pg_temp.id('x')), NULL,
  'staff_mirror_subject : personne sans miroir -> NULL');
SELECT is(staff_mirror_subject(gen_random_uuid()), NULL,
  'staff_mirror_subject : personne inconnue -> NULL (même résultat, aucun oracle)');
SELECT pg_temp.b();
SELECT is(staff_mirror_subject(pg_temp.id('cas')), NULL,
  'staff_mirror_subject : miroir d''un autre prestataire -> NULL');
SELECT pg_temp.none();
SELECT is(staff_mirror_subject(pg_temp.id('cas')), NULL,
  'staff_mirror_subject : sans session de prestataire -> NULL');
SELECT pg_temp.a();
SELECT is((SELECT count(*)::int FROM staff_mirror_reconcile()), 0,
  'rapprochement : rien à faire quand voulu = confirmé');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('cas');
SELECT is((SELECT user_id::text || '/' || desired_enabled FROM staff_mirror_reconcile()),
  pg_temp.id('cas')::text || '/false',
  'personne désactivée : le rapprochement la rend avec desired_enabled = false');
SELECT staff_mirror_mark_synced(pg_temp.id('cas'), false);
SELECT is((SELECT count(*)::int FROM staff_mirror_reconcile()), 0,
  'staff_mirror_mark_synced : plus rendue une fois confirmée');
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('og')
 WHERE user_id = pg_temp.id('sup3') AND role = 'SUPERVISOR';
SELECT is((SELECT user_id::text || '/' || desired_enabled FROM staff_mirror_reconcile()),
  pg_temp.id('sup3')::text || '/false', 'rôle retiré : desired_enabled = false');
SELECT staff_mirror_mark_synced(pg_temp.id('sup3'), false);
SELECT is((SELECT count(*)::int FROM identify_staff_mirror(
  'https://kc.test/realms/cashless-terminal', 'sub-sup')), 1,
  'identify_staff_mirror : sujet du royaume des terminaux');
SELECT is((SELECT count(*)::int FROM identify_staff_mirror(
  'https://kc.test/realms/cashless', 'sub-sup')), 0,
  'identify_staff_mirror : l''émetteur du royaume cashless ne s''identifie pas ici');
SELECT is((SELECT count(*)::int FROM identify_staff_mirror(
  'https://kc.test/realms/cashless-terminal', 'inconnu')), 0, 'sujet inconnu : aucune ligne');
-- Rôle de sup2 pour la suite (valideur).
SELECT is(pg_temp.code(format($$SELECT staff_mirror_upsert(%L, 'sub-sup2', true, true)$$,
  pg_temp.id('sup2'))), NULL, 'miroir de sup2');

-- 6. Session du caissier liée au terminal --------------------------------------------------------
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-dis', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('dis'), pg_temp.id('d1'))), 'CL001',
  'personne désactivée : pas de session');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-cas', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('cas'), pg_temp.id('d1'))), 'CL001',
  'caissier désactivé plus haut : pas de session');
SELECT set_config('t.s1', staff_session_open('j-cas2-1', pg_temp.id('cas2'), pg_temp.id('d1'),
  clock_timestamp() + interval '2 hours')::text, true);
SELECT isnt(current_setting('t.s1'), '', 'staff_session_open : identifiant rendu');
SELECT is(staff_session_check('j-cas2-1', pg_temp.id('d1')), pg_temp.id('cas2'),
  'staff_session_check : le caissier du terminal de la session');
SELECT is(staff_session_check('j-cas2-1', pg_temp.id('d2')), NULL,
  'jeton présenté depuis un autre terminal : NULL');
SELECT is(staff_session_check('inconnu', pg_temp.id('d1')), NULL, 'jeton inconnu : NULL');
SELECT is(staff_session_check(NULL, pg_temp.id('d1')), NULL, 'jeton absent : NULL');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-sup', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('sup2'), pg_temp.id('d1'))), 'CL001',
  'E9 : staff_session_open reste réservée au CASHIER (un SUPERVISOR n''ouvre pas de session)');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-13h', %L, %L,
  clock_timestamp() + interval '13 hours')$$, pg_temp.id('cas4'), pg_temp.id('d1'))), 'CL001',
  'session de plus de 12 h : refusée');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-past', %L, %L,
  clock_timestamp() - interval '1 hour')$$, pg_temp.id('cas4'), pg_temp.id('d1'))), 'CL001',
  'échéance passée : refusée');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-d3', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('cas4'), pg_temp.id('d3'))), 'CL001',
  'terminal d''un autre événement : refusée');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-bx', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('bx'), pg_temp.id('db'))), 'CL001',
  'session de A : la personne et le terminal de B sont refusés');
SELECT is(pg_temp.code(format($$SELECT staff_session_open('j-cas2-1', %L, %L,
  clock_timestamp() + interval '1 hour')$$, pg_temp.id('cas4'), pg_temp.id('d1'))), '23505',
  'un jeton (jti) = une seule session');
-- Une ouverte par couple : la précédente passe à REPLACED.
SELECT staff_session_open('j-cas2-2', pg_temp.id('cas2'), pg_temp.id('d1'),
  clock_timestamp() + interval '2 hours');
SELECT is(staff_session_check('j-cas2-1', pg_temp.id('d1')), NULL,
  'la session remplacée n''est plus acceptée');
SELECT is((SELECT revoked_reason FROM staff_session WHERE jti = 'j-cas2-1'), 'REPLACED',
  'raison REPLACED');
SELECT is(staff_session_check('j-cas2-2', pg_temp.id('d1')), pg_temp.id('cas2'),
  'la nouvelle est acceptée');
SELECT is(pg_temp.code($$UPDATE staff_session SET expires_at = issued_at + interval '13 hours'$$),
  '23514', 'CHECK : 12 h au plus (en base)');
-- Expirée, personne désactivée, autre prestataire.
SELECT staff_session_open('j-cas4', pg_temp.id('cas4'), pg_temp.id('d2'),
  clock_timestamp() + interval '1 hour');
UPDATE staff_session SET issued_at = clock_timestamp() - interval '3 hours',
       expires_at = clock_timestamp() - interval '1 hour' WHERE jti = 'j-cas4';
SELECT is(staff_session_check('j-cas4', pg_temp.id('d2')), NULL, 'session expirée : NULL');
SELECT pg_temp.b();
SELECT is(staff_session_check('j-cas2-2', pg_temp.id('d1')), NULL,
  'session de A présentée sous le prestataire B : NULL');
SELECT is(staff_session_revoke_user(pg_temp.id('cas2'), 'ACCESS_RESENT'), 0,
  'révocation sous B d''une personne de A : 0 session touchée');
SELECT pg_temp.a();
SELECT is(staff_session_check('j-cas2-2', pg_temp.id('d1')), pg_temp.id('cas2'),
  'la session de A est restée ouverte');
SELECT is(pg_temp.code(format($$SELECT staff_session_revoke_user(%L, 'REPLACED')$$,
  pg_temp.id('cas2'))), 'CL001', 'raison REPLACED réservée à la base');
SELECT is(pg_temp.code(format($$SELECT staff_session_revoke_user(%L, 'AUTRE')$$,
  pg_temp.id('cas2'))), 'CL001', 'raison inconnue : CL001');
SELECT is(staff_session_revoke_user(pg_temp.id('cas2'), 'ACCESS_RESENT'), 1,
  'staff_session_revoke_user : nombre de sessions révoquées');
SELECT is(staff_session_check('j-cas2-2', pg_temp.id('d1')), NULL, 'session révoquée : NULL');
SELECT is((SELECT revoked_reason FROM staff_session WHERE jti = 'j-cas2-2'), 'ACCESS_RESENT',
  'raison enregistrée');
SELECT staff_session_open('j-cas2-3', pg_temp.id('cas2'), pg_temp.id('d1'),
  clock_timestamp() + interval '1 hour');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('cas2');
SELECT is(staff_session_check('j-cas2-3', pg_temp.id('d1')), NULL,
  'personne désactivée : la session n''est plus acceptée');
-- Retrait du rôle CASHIER : sessions révoquées (ROLE_REVOKED).
SELECT staff_session_open('j-cas4b', pg_temp.id('cas4'), pg_temp.id('d2'),
  clock_timestamp() + interval '1 hour');
SELECT is(staff_session_check('j-cas4b', pg_temp.id('d2')), pg_temp.id('cas4'), 'cas4 connecté');
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('og')
 WHERE user_id = pg_temp.id('cas4') AND role = 'CASHIER';
SELECT is((SELECT revoked_reason FROM staff_session WHERE jti = 'j-cas4b'), 'ROLE_REVOKED',
  'retrait du rôle CASHIER : session révoquée (ROLE_REVOKED)');
SELECT is(staff_session_check('j-cas4b', pg_temp.id('d2')), NULL, 'et refusée aussitôt');
-- Clôture de l'événement : EVENT_CLOSED.
SELECT staff_session_open('j-c3', pg_temp.id('c3'), pg_temp.id('d4'),
  clock_timestamp() + interval '1 hour');
SELECT is(staff_session_check('j-c3', pg_temp.id('d4')), pg_temp.id('c3'), 'c3 connecté');
SELECT pg_temp.close_event(pg_temp.id('e3'));
SELECT is((SELECT revoked_reason FROM staff_session WHERE jti = 'j-c3'), 'EVENT_CLOSED',
  'clôture de l''événement : session révoquée (EVENT_CLOSED)');
SELECT is(staff_session_check('j-c3', pg_temp.id('d4')), NULL, 'et refusée aussitôt');

-- 7. Liaison du jeton d'approbation ---------------------------------------------------------------
CREATE FUNCTION pg_temp.hh(p text) RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
CREATE FUNCTION pg_temp.grant_(p_jti text, p_appr text, p_dev text, p_caller text, p_act text,
  p_body text, p_ttl interval) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format($q$SELECT approval_token_grant_create(%L, %L, %L, %s, %L, %L,
    clock_timestamp() + %L::interval)$q$, p_jti, pg_temp.id(p_appr), pg_temp.id(p_dev),
    CASE WHEN p_caller IS NULL THEN 'NULL' ELSE quote_literal(pg_temp.id(p_caller)) END, p_act,
    pg_temp.hh(p_body), p_ttl))
$$;
CREATE FUNCTION pg_temp.use_(p_jti text, p_act text, p_appr text, p_caller text)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_id,
    expires_at)
  VALUES (p_jti, pg_temp.id('a1'), p_act, pg_temp.id(p_appr), pg_temp.id(p_caller),
          clock_timestamp() + interval '1 hour')
$$;
SELECT is(pg_temp.grant_('g1', 'sup', 'd1', 'cas2', 'closeEvent', 'corps-1', '3 minutes'), NULL,
  'approval_token_grant_create : un SUPERVISOR de l''événement valide, appelant = caissier');
SELECT is(pg_temp.grant_('g1', 'sup2', 'd1', 'cas2', 'closeEvent', 'corps-1', '3 minutes'), 'CL091',
  'un jeton (jti) ne se lie qu''une fois');
SELECT is(pg_temp.grant_('g2', 'sup2', 'd1', 'sup2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'valideur = appelant : CL091');
SELECT is(pg_temp.grant_('g3', 'og', 'd1', 'cas2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'ORGANIZER_ADMIN sur terminal : CL091 (valideur SUPERVISOR seul, OP-N336)');
SELECT is(pg_temp.grant_('g4', 'cas4', 'd1', 'cas2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'un CASHIER ne valide pas : CL091');
SELECT is(pg_temp.grant_('g5', 'bs', 'd1', 'cas2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'valideur d''un autre prestataire : CL091');
SELECT is(pg_temp.grant_('g6', 'sup2', 'db', 'cas2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'terminal d''un autre prestataire : CL091');
SELECT is(pg_temp.grant_('g7', 'sup2', 'd3', 'cas2', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'valideur sans rôle sur l''événement du terminal : CL091');
SELECT is(pg_temp.grant_('g8', 'sup2', 'd1', 'cas2', 'closeEvent', 'c', '6 minutes'), 'CL091',
  'plus de 5 minutes : CL091');
SELECT is(pg_temp.grant_('g9', 'sup2', 'd1', 'cas2', 'closeEvent', 'c', '-1 minute'), 'CL091',
  'déjà expiré : CL091');
SELECT is(pg_temp.grant_('g10', 'sup2', 'd1', 'bx', 'closeEvent', 'c', '3 minutes'), 'CL091',
  'appelant d''un autre prestataire : CL091');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_create('g11', %L, %L, NULL, '', %L,
  clock_timestamp() + interval '1 minute')$$, pg_temp.id('sup2'), pg_temp.id('d1'),
  pg_temp.hh('c'))), 'CL091', 'opération vide : CL091');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_create('g12', %L, %L, NULL, 'a',
  'pas-un-hash', clock_timestamp() + interval '1 minute')$$, pg_temp.id('sup2'),
  pg_temp.id('d1'))), 'CL091', 'empreinte du corps mal formée : CL091');
SELECT is(pg_temp.grant_('g13', 'sup2', 'd1', NULL, 'closeEvent', 'corps-13', '3 minutes'), NULL,
  'appelant NULL permis (aucune personne connectée sur le terminal)');
-- Vérification.
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g1', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('corps-1'))), 'CL091',
  'avant l''insertion dans approval_token_use : CL091 (la vérification suit l''usage unique)');
SELECT pg_temp.use_('g1', 'closeEvent', 'sup', 'cas2');
SELECT is(approval_token_grant_check('g1', 'closeEvent', pg_temp.hh('corps-1'), NULL),
  pg_temp.id('sup'), 'liaison valide : le valideur est rendu');
SELECT is(approval_token_grant_check('g1', 'closeEvent', pg_temp.hh('corps-1'), pg_temp.id('d1')),
  pg_temp.id('sup'), 'terminal appelant = terminal de la liaison : valide');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g1', 'closeEvent', %L, %L)$$,
  pg_temp.hh('corps-1'), pg_temp.id('d2'))), 'CL091',
  'autre terminal que celui de la liaison : CL091 (ADR-362, borne du terminal)');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g1', 'autreAction', %L, NULL)$$,
  pg_temp.hh('corps-1'))), 'CL091', 'autre action : CL091');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g1', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('autre-corps'))), 'CL091', 'autre corps : CL091');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('inconnu', 'closeEvent', %L,
  NULL)$$,
  pg_temp.hh('corps-1'))), 'CL091', 'jeton sans liaison : CL091');
SELECT is(pg_temp.code($$SELECT approval_token_grant_check('g1', NULL, NULL, NULL)$$), 'CL091',
  'paramètres absents : CL091');
SELECT is(pg_temp.msg(format($$SELECT approval_token_grant_check('g1', 'autreAction', %L, NULL)$$,
  pg_temp.hh('corps-1'))), pg_temp.msg(format($$SELECT approval_token_grant_check('inconnu',
  'closeEvent', %L, NULL)$$, pg_temp.hh('corps-1'))), 'même message pour toutes les causes');
-- Ligne d'usage d'une autre opération, ou d'un autre valideur.
SELECT pg_temp.grant_('g14', 'sup2', 'd1', 'cas2', 'closeEvent', 'corps-14', '3 minutes');
SELECT pg_temp.use_('g14', 'refundSale', 'sup2', 'cas2');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g14', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('corps-14'))), 'CL091', 'approval_token_use.operation_id différent de act : CL091');
-- Rôle du valideur retiré avant l'usage : revérifié.
SELECT pg_temp.grant_('g15', 'sup2', 'd1', 'cas2', 'closeEvent', 'corps-15', '3 minutes');
SELECT pg_temp.use_('g15', 'closeEvent', 'sup2', 'cas2');
SELECT is(approval_token_grant_check('g15', 'closeEvent', pg_temp.hh('corps-15'), NULL),
  pg_temp.id('sup2'), 'avant le retrait : valide');
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('og')
 WHERE user_id = pg_temp.id('sup2') AND role = 'SUPERVISOR';
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g15', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('corps-15'))), 'CL091', 'rôle SUPERVISOR retiré : la liaison n''est plus acceptée');
-- Expiration.
SELECT pg_temp.grant_('g16', 'sup', 'd1', 'cas2', 'closeEvent', 'corps-16', '1 second');
SELECT pg_temp.use_('g16', 'closeEvent', 'sup', 'cas2');
SELECT pg_sleep(1.3);
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g16', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('corps-16'))), 'CL091', 'liaison expirée : CL091');
-- Autre prestataire.
SELECT pg_temp.b();
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g1', 'closeEvent', %L, NULL)$$,
  pg_temp.hh('corps-1'))), 'CL091', 'sous le prestataire B : la liaison de A est invisible');
SELECT pg_temp.a();
-- Ajout seul.
SELECT is(pg_temp.code($$UPDATE approval_token_grant SET act = 'x'$$), 'CL001',
  'approval_token_grant : UPDATE interdit, propriétaire compris (ADR-362)');
SELECT is(pg_temp.code($$DELETE FROM approval_token_grant$$), 'CL001',
  'approval_token_grant : DELETE interdit, propriétaire compris');
SELECT is((SELECT count(*)::int FROM pg_attribute
            WHERE attrelid = 'approval_token_grant'::regclass AND attnum > 0 AND NOT attisdropped
              AND attname IN ('jti', 'approver_id', 'device_id', 'caller_user_id', 'act',
                              'act_hash', 'issued_at', 'expires_at', 'operator_id')), 9,
  'approval_token_grant : colonnes de data-model §1.5');

-- Appelant terminal sans session (ADR-367) : seulement unlockVendor et unlockCashier. ------------
INSERT INTO vendor_session (id, operator_id, vendor_id, device_id, expires_at)
VALUES (pg_temp.id('s367'), pg_temp.id('a1'), current_setting('t.v2')::uuid, pg_temp.id('d3'),
        now() + interval '12 hours');
CREATE FUNCTION pg_temp.use_dev(p_jti text, p_act text, p_dev text, p_sess boolean, p_op text)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_device_id,
    caller_vendor_session_id, expires_at)
  VALUES (p_jti, pg_temp.id(p_op), p_act, pg_temp.id('sup'), pg_temp.id(p_dev),
          CASE WHEN p_sess THEN pg_temp.id('s367') END, clock_timestamp() + interval '1 hour')
$$;
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-1', 'unlockVendor', 'd1', false, 'a1')$$),
  NULL, 'terminal sans session : unlockVendor accepté (ADR-367)');
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-2', 'unlockCashier', 'd1', false, 'a1')$$),
  NULL, 'terminal sans session : unlockCashier accepté (ADR-367)');
-- Borne : toute autre opération sans session reste refusée (la liste ne s'élargit pas).
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-3', 'reversePayment', 'd1', false, 'a1')$$),
  '23514', 'terminal sans session : reversePayment refusé (borne ADR-367)');
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-4', 'releaseMedia', 'd1', false, 'a1')$$),
  '23514', 'terminal sans session : releaseMedia refusé (borne ADR-367)');
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-5', 'closeEvent', 'd1', false, 'a1')$$),
  '23514', 'terminal sans session : closeEvent refusé (borne ADR-367)');
SELECT is((SELECT array_agg(o ORDER BY o) FROM (VALUES ('unlockVendor'), ('unlockCashier'),
    ('reversePayment'), ('releaseMedia'), ('closeEvent'), ('refundSale'), ('activateCashier'),
    ('createApprovalToken'), ('x'), ('')) v(o)
  WHERE pg_temp.code(format($$SELECT pg_temp.use_dev('t367-b-' || %L, %L, 'd1', false, 'a1')$$,
    o, o)) IS NULL), ARRAY['unlockCashier', 'unlockVendor'],
  'terminal sans session : exactement unlockVendor et unlockCashier acceptés (borne ADR-367)');
-- Terminal d'un autre prestataire : refusé (clé composite terminal x prestataire).
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-6', 'unlockVendor', 'db', false, 'a1')$$),
  '23503', 'terminal sans session : terminal d''un autre prestataire refusé (clé composite)');
-- Inchangés : appelant personne, terminal avec session.
SELECT is(pg_temp.code($$SELECT pg_temp.use_('t367-7', 'unlockVendor', 'sup', 'cas2')$$), NULL,
  'appelant personne : inchangé');
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-8', 'reversePayment', 'd3', true, 'a1')$$),
  NULL, 'terminal avec session : inchangé (reversePayment accepté)');
SELECT is(pg_temp.code($$SELECT pg_temp.use_dev('t367-9', 'reversePayment', 'd1', true, 'a1')$$),
  '23503', 'terminal avec session d''un autre terminal : refusé (clé composite)');
SELECT is(pg_temp.code($$INSERT INTO approval_token_use (jti, operator_id, operation_id,
    approver_id, caller_id, caller_device_id, expires_at)
  VALUES ('t367-10', pg_temp.id('a1'), 'unlockVendor', pg_temp.id('sup'), pg_temp.id('cas2'),
    pg_temp.id('d1'), clock_timestamp() + interval '1 hour')$$), '23514',
  'personne et terminal ensemble : refusé');
SELECT is(pg_temp.code($$INSERT INTO approval_token_use (jti, operator_id, operation_id,
    approver_id, expires_at)
  VALUES ('t367-11', pg_temp.id('a1'), 'unlockVendor', pg_temp.id('sup'),
    clock_timestamp() + interval '1 hour')$$), '23514', 'aucun appelant : refusé');
-- La liaison au terminal reste la preuve (approval_token_grant_check, 4e argument).
SELECT is(pg_temp.grant_('g367', 'sup', 'd1', NULL, 'unlockVendor', 'corps-367', '3 minutes'),
  NULL, 'liaison sans personne connectée (déblocage par terminal) : acceptée');
SELECT pg_temp.use_dev('g367', 'unlockVendor', 'd1', false, 'a1');
SELECT is(approval_token_grant_check('g367', 'unlockVendor', pg_temp.hh('corps-367'),
  pg_temp.id('d1')), pg_temp.id('sup'), 'déblocage sans session : terminal de la liaison, valide');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g367', 'unlockVendor', %L, %L)$$,
  pg_temp.hh('corps-367'), pg_temp.id('d2'))), 'CL091',
  'déblocage sans session : autre terminal que celui de la liaison : CL091');
-- Ligne d'usage d'un terminal autre que celui de la liaison : CL091 même sans 4e argument.
SELECT pg_temp.grant_('g368', 'sup', 'd1', NULL, 'unlockVendor', 'corps-368', '3 minutes');
SELECT pg_temp.use_dev('g368', 'unlockVendor', 'd2', false, 'a1');
SELECT is(pg_temp.code(format($$SELECT approval_token_grant_check('g368', 'unlockVendor', %L,
  NULL)$$, pg_temp.hh('corps-368'))), 'CL091',
  'usage par un terminal autre que celui de la liaison : CL091, sans dépendre du 4e argument');

-- 7 bis. staff_login_state (ADR-369) : lecture seule, prestataire de la session seul. -------------
DELETE FROM staff_mirror_account WHERE user_id IN (pg_temp.id('x'), pg_temp.id('dis'),
  pg_temp.id('bx'));
DELETE FROM staff_pin_lock WHERE user_id IN (pg_temp.id('x'), pg_temp.id('dis'), pg_temp.id('bx'));
INSERT INTO staff_mirror_account (user_id, operator_id, realm, kc_subject, desired_enabled,
  pin_set) VALUES
 (pg_temp.id('x'), pg_temp.id('a1'), 'cashless-terminal', 'kc-369-x', true, true),
 (pg_temp.id('bx'), pg_temp.id('a2'), 'cashless-terminal', 'kc-369-bx', true, true);
INSERT INTO staff_pin_lock (user_id, operator_id, failed_attempts, locked_until) VALUES
 (pg_temp.id('x'), pg_temp.id('a1'), 5, clock_timestamp() + interval '10 minutes'),
 (pg_temp.id('dis'), pg_temp.id('a1'), 5, clock_timestamp() - interval '1 minute'),
 (pg_temp.id('bx'), pg_temp.id('a2'), 5, clock_timestamp() + interval '10 minutes');
SELECT pg_temp.a();
SELECT is((SELECT count(*)::int FROM staff_login_state(ARRAY[pg_temp.id('x'), pg_temp.id('dis'),
  pg_temp.id('bx')])), 2,
  'staff_login_state : une ligne par personne du prestataire de la session');
SELECT is((SELECT pin_set FROM staff_login_state(ARRAY[pg_temp.id('x')])), true,
  'staff_login_state : pin_set rendu');
SELECT is((SELECT locked_until > clock_timestamp() FROM staff_login_state(ARRAY[pg_temp.id('x')])),
  true, 'staff_login_state : locked_until rendu tant que le blocage court');
SELECT is((SELECT locked_until FROM staff_login_state(ARRAY[pg_temp.id('dis')])), NULL,
  'staff_login_state : blocage échu, locked_until NULL');
SELECT is((SELECT pin_set FROM staff_login_state(ARRAY[pg_temp.id('dis')])), false,
  'staff_login_state : sans miroir, pin_set faux');
SELECT is((SELECT count(*)::int FROM staff_login_state(ARRAY[pg_temp.id('bx')])), 0,
  'staff_login_state : personne d''un autre prestataire, aucune ligne');
SELECT pg_temp.b();
SELECT is((SELECT count(*)::int FROM staff_login_state(ARRAY[pg_temp.id('x')])), 0,
  'staff_login_state : sous le prestataire B, personne de A : aucune ligne');
SELECT pg_temp.none();
SELECT is((SELECT count(*)::int FROM staff_login_state(ARRAY[pg_temp.id('x'), pg_temp.id('bx')])),
  0, 'staff_login_state : session sans app.operator_id, aucune ligne');
SELECT pg_temp.a();

-- 8. Aucun nom de rôle ni code interdit dans la migration -----------------------------------------
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('cashier_code_attempt',
                'begin_staff_pin_check', 'staff_session_open',
                                'approval_token_grant_create', 'vendor_activate')
              AND p.prosrc ~ 'CL0(6[5-9]|7[0-9]|8[0-5])'), 0,
  'aucune fonction de la mission ne lève CL065 à CL085');

SELECT * FROM finish();
ROLLBACK;
