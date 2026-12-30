-- Droits de la base de la mission 14m, lot WP02 (migrations 0116 à 0120, post-roles.sql § 22 ; ADR-333 à ADR-336) — pgTAP.
-- Six tables nouvelles (RLS forcée), droits exacts de chaque rôle (cashless_app, cashless_maint, cashless_notifier,
-- cashless_platform ; cashless_app sur le compte SMS depuis ADR-434, bornes dans tests_al_sms_policy.sql), rien à PUBLIC, cashless_notifier sans aucune table ni séquence, fonctions DEFINER au chemin figé,
-- refus et accès sous les rôles réels (SET LOCAL ROLE), compte SMS : essais récents, CHECK, suppression refusée.
-- A FAIRE RELIRE PAR UNE PERSONNE : les listes attendues ci-dessous sont la source de vérité des droits de la mission.
-- Ne jamais attendre cashless_bo_app (rôle de la base de développement, absent d'une base neuve).
-- Lancer : pg_prove -d <base> tests/tests_14m_rights.sql (migrations, roles.sql et post-roles.sql rejoués).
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

-- 1. Tables : RLS forcée, droits de table exacts -----------------------------------------------------------------------
CREATE TEMP TABLE t14m (t regclass PRIMARY KEY);
INSERT INTO t14m VALUES ('sale_reversal_request'), ('event_reminder'), ('staff_notification'), ('notification_delivery'),
  ('operator_sms_account'), ('cashier_activation_code');
SELECT is((SELECT count(*)::int FROM t14m t JOIN pg_class c ON c.oid = t.t WHERE c.relrowsecurity AND c.relforcerowsecurity),
  6, 'six tables : RLS activée et forcée');
SELECT is((SELECT coalesce(string_agg(t.t::text || ':' || coalesce(g.rolname, 'PUBLIC') || ':' || a.privilege_type, ' '
                                      ORDER BY t.t::text, g.rolname, a.privilege_type), '')
             FROM t14m t JOIN pg_class c ON c.oid = t.t
            CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
            LEFT JOIN pg_roles g ON g.oid = a.grantee
           WHERE a.grantee <> c.relowner),
  'operator_sms_account:cashless_platform:INSERT operator_sms_account:cashless_platform:SELECT '
  'sale_reversal_request:cashless_app:SELECT staff_notification:cashless_app:SELECT',
  'droits de table : cashless_app SELECT (demandes, notifications) ; cashless_platform SELECT et INSERT (compte SMS) ; aucun PUBLIC');
SELECT is((SELECT coalesce(string_agg(a.attrelid::regclass::text || '.' || a.attname || ':' || g.rolname, ' '
                                      ORDER BY a.attrelid::regclass::text, a.attname), '')
             FROM pg_attribute a JOIN t14m t ON t.t = a.attrelid
            CROSS JOIN LATERAL aclexplode(a.attacl) x JOIN pg_roles g ON g.oid = x.grantee
           WHERE a.attacl IS NOT NULL AND x.privilege_type = 'UPDATE' AND g.rolname <> 'cashless_platform'
             -- ADR-434 (mission AL) : le prestataire autorisé écrit son compte (liste exacte : tests_al_sms_policy.sql)
             AND NOT (g.rolname = 'cashless_app' AND a.attrelid = 'operator_sms_account'::regclass)), '',
  'droits par colonne : cashless_platform, et cashless_app sur le seul compte SMS (ADR-434)');
SELECT is((SELECT coalesce(string_agg(a.attname, ' ' ORDER BY a.attname), '')
             FROM pg_attribute a WHERE a.attrelid = 'operator_sms_account'::regclass AND a.attnum > 0 AND NOT a.attisdropped
              AND has_column_privilege('cashless_platform', a.attrelid, a.attnum, 'UPDATE')),
  'active config_version last_test_at last_test_config_version last_test_failure_code last_test_ok provider '
  'recent_test_at secret_sealed secret_set_at sender_id updated_at updated_by',
  'compte SMS : cashless_platform modifie ces colonnes, jamais operator_id');
SELECT ok(NOT has_table_privilege('cashless_platform', 'operator_sms_account', 'DELETE')
      AND NOT has_table_privilege('cashless_platform', 'operator_sms_account', 'TRUNCATE'),
  'compte SMS : suppression refusée à cashless_platform');
SELECT is((SELECT coalesce(string_agg(t.t::text || ':' || r.rolname || ':' || p, ' ' ORDER BY t.t::text, r.rolname, p), '')
             FROM t14m t CROSS JOIN pg_roles r CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES']) p
            WHERE r.rolname IN ('cashless_maint', 'cashless_notifier', 'cashless_tagkeys', 'cashless_perso', 'cashless_tagcheck',
                                'cashless_keyadmin', 'cashless_snapcontent', 'cashless_snapsign', 'cashless_edge',
                                'cashless_edgeadmin', 'cashless_pin', 'cashless_claimadmin')
              AND has_table_privilege(r.oid, t.t, p)), '',
  'aucun autre rôle cashless_* n''a de droit sur les six tables');
SELECT is((SELECT coalesce(string_agg(t.t::text || ':' || p, ' ' ORDER BY t.t::text, p), '')
             FROM t14m t CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p
            WHERE has_table_privilege('cashless_app', t.t, p) AND NOT (p = 'SELECT'
              AND t.t::text IN ('sale_reversal_request', 'staff_notification'))), '',
  'cashless_app : aucune écriture directe, aucun droit sur event_reminder, notification_delivery, compte SMS ni code du caissier');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE tablename IN ('sale_reversal_request', 'event_reminder', 'staff_notification',
              'notification_delivery', 'cashier_activation_code') AND policyname <> 'tenant_isolation'), 0,
  'cinq tables : seule la politique tenant_isolation');
SELECT policies_are('public', 'operator_sms_account', ARRAY['tenant_isolation', 'platform_read', 'platform_read_bound',
  'platform_insert', 'platform_insert_bound', 'platform_update', 'platform_update_bound',
  'app_sms_choice_read', 'app_sms_choice_insert', 'app_sms_choice_update'],
  'compte SMS : tenant_isolation, six politiques de la plateforme et trois du rôle applicatif (ADR-434 ; aucune suppression)');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE tablename = 'operator_sms_account' AND policyname LIKE 'platform\_%'
              AND roles <> '{cashless_platform}'), 0, 'compte SMS : politiques platform_* réservées à cashless_platform');

-- 2. Fonctions : DEFINER, chemin figé, EXECUTE exact -------------------------------------------------------------------
CREATE TEMP TABLE f14m (sig regprocedure PRIMARY KEY, grantee text);
INSERT INTO f14m VALUES
 ('sale_reversal_request_create(uuid,uuid,uuid,text,text)', 'cashless_app'),
 ('sale_reversal_request_decide(uuid,uuid,boolean,text)', 'cashless_app'),
 ('record_reversal_request_attribution(uuid,uuid)', 'cashless_app'),
 ('assert_reversible(uuid,text,uuid,uuid,text,uuid,uuid)', 'cashless_app'),
 ('staff_notification_mark_read(uuid,uuid)', 'cashless_app'),
 ('cashier_activation_code_issue(uuid,text,uuid)', 'cashless_app'),
 ('ops_issue_closing_reminders(timestamptz)', 'cashless_maint'),
 ('ops_claim_deliveries(text,integer)', 'cashless_notifier'),
 ('ops_finish_delivery(uuid,text,text)', 'cashless_notifier'),
 ('ops_closing_conditions_met(uuid,event_status)', NULL),
 ('ops_notify_recipients(event,text,text,integer,text,text,uuid,timestamptz)', NULL),
 ('sale_reversal_event_supervisor(uuid,uuid,uuid)', NULL),
 ('sale_reversal_request_guard()', NULL), ('sale_reversal_request_validated_has_tx()', NULL),
 ('sale_reversal_request_event_closed()', NULL), ('operator_sms_account_rate_guard()', NULL),
 ('unblock_wallet(uuid,uuid)', 'cashless_app');
SELECT is((SELECT count(*)::int FROM f14m f JOIN pg_proc p ON p.oid = f.sig
            WHERE p.prosecdef AND p.proconfig = ARRAY['search_path=public, pg_temp']), 17,
  'dix-sept fonctions : SECURITY DEFINER, search_path = public, pg_temp');
SELECT is((SELECT count(*)::int FROM f14m f JOIN pg_proc p ON p.oid = f.sig
            CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee = 0), 0,
  'dix-sept fonctions : aucun EXECUTE à PUBLIC');
SELECT is((SELECT coalesce(string_agg(f.sig::text || ':' || coalesce(g.rolname, 'PUBLIC'), ' ' ORDER BY f.sig::text), '')
             FROM f14m f JOIN pg_proc p ON p.oid = f.sig
            CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
            LEFT JOIN pg_roles g ON g.oid = a.grantee
           WHERE a.grantee <> p.proowner AND g.rolname IS DISTINCT FROM f.grantee), '',
  'aucune entrée d''ACL hors propriétaire et rôle attendu');
SELECT is((SELECT count(*)::int FROM f14m f CROSS JOIN pg_roles r
            WHERE r.rolname LIKE 'cashless\_%' AND has_function_privilege(r.oid, f.sig, 'EXECUTE')
              AND r.rolname IS DISTINCT FROM f.grantee), 0,
  'chaque fonction n''est exécutable que par le rôle attendu ; les internes et gardes, par personne');
SELECT is((SELECT count(*)::int FROM f14m WHERE grantee IS NOT NULL), 10, 'dix EXECUTE de la mission (neuf nouveaux, plus unblock_wallet existant)');
SELECT is((SELECT count(*)::int FROM pg_proc WHERE proname = 'assert_reversible'), 1,
  'assert_reversible : une seule signature (à sept paramètres, p_request par défaut)');

-- 3. cashless_notifier : aucun droit de table ni de séquence, deux fonctions seulement -----------------------------------
SELECT is((SELECT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolbypassrls AND NOT rolinherit
             FROM pg_roles WHERE rolname = 'cashless_notifier'), true, 'cashless_notifier : LOGIN, sans privilège de rôle, NOINHERIT');
SELECT is((SELECT count(*)::int FROM pg_class c CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES',
              'TRIGGER']) p
            WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm')
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
                               AND d.deptype = 'e')
              AND has_table_privilege('cashless_notifier', c.oid, p)), 0, 'cashless_notifier : aucun droit sur aucune table ni vue');
SELECT is((SELECT count(*)::int FROM pg_sequence s
            WHERE s.seqrelid::regclass::text NOT LIKE '\_\_%'   -- séquences de pgTAP (créées dans la transaction)
              AND has_sequence_privilege('cashless_notifier', s.seqrelid, 'USAGE, SELECT, UPDATE')), 0,
  'cashless_notifier : aucun droit sur aucune séquence');
SELECT is((SELECT coalesce(string_agg(p.oid::regprocedure::text, ' ' ORDER BY p.oid::regprocedure::text), '')
             FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
              AND has_function_privilege('cashless_notifier', p.oid, 'EXECUTE')
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
                               AND d.deptype = 'e')),
  -- mission RE, WP06 (0166, 0167 ; ADR-475, ADR-476) : messages et alertes aux festivaliers
  'ops_claim_customer_messages(text,integer) ops_claim_customer_pushes(text,integer) '
    || 'ops_claim_deliveries(text,integer) ops_finish_customer_message(uuid,text,text,text) '
    || 'ops_finish_customer_push(uuid,text,text,text) ops_finish_delivery(uuid,text,text)',
  'cashless_notifier : EXECUTE de six fonctions, rien d''autre');
SELECT ok(NOT has_database_privilege('cashless_notifier', current_database(), 'TEMPORARY'),
  'cashless_notifier : pas de table temporaire');
SELECT ok((SELECT rolconfig @> ARRAY['statement_timeout=30s', 'lock_timeout=5s', 'idle_in_transaction_session_timeout=10s']
             FROM pg_roles WHERE rolname = 'cashless_notifier'), 'cashless_notifier : durées bornées');

-- 4. Données (propriétaire) --------------------------------------------------------------------------------------------
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('14da01'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('14da02'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('14db01'), 'ORGANIZER', pg_temp.id('14da01'), 'Organisateur A');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('14dc01'), 'SN', 140701, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
VALUES (pg_temp.id('14de01'), pg_temp.id('14da01'), pg_temp.id('14db01'), 'Événement A', 'XOF', 'Africa/Dakar',
        pg_temp.id('14dc01'), 'ORGANIZER', 'LIVE');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
 (pg_temp.id('14df01'), pg_temp.id('14da01'), 'https://idp.test', 'm1', 'm1@exemple.test', 'Administrateur A'),
 (pg_temp.id('14df02'), pg_temp.id('14da01'), 'https://idp.test', 'm2', 'm2@exemple.test', 'Caissier A');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('14df01'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14db01'), NULL),
 (pg_temp.id('14df02'), 'CASHIER', 'EVENT', pg_temp.id('14de01'), NULL);
INSERT INTO staff_notification (id, operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no)
VALUES (pg_temp.id('14d001'), pg_temp.id('14da01'), pg_temp.id('14df01'), 'CLOSING_REMINDER', pg_temp.id('14de01'), 'CLOSING', 1);
INSERT INTO notification_delivery (id, operator_id, notification_id, channel)
VALUES (pg_temp.id('14d101'), pg_temp.id('14da01'), pg_temp.id('14d001'), 'EMAIL');
INSERT INTO event_reminder (operator_id, event_id, expected_step, trigger, next_due_at)
VALUES (pg_temp.id('14da01'), pg_temp.id('14de01'), 'CLOSING', 'LIVE_OVERDUE', now());
INSERT INTO operator_sms_account (operator_id, provider, sender_id) VALUES (pg_temp.id('14da01'), 'FAKE_A', 'CASHLESS');
INSERT INTO operator_sms_account (operator_id, provider, sender_id) VALUES (pg_temp.id('14da02'), 'FAKE_A', 'AUTRE');

-- 5. cashless_app : lit les demandes et notifications de son prestataire, rien d'autre ------------------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('14da01')::text, true);
SELECT is((SELECT count(*)::int FROM staff_notification), 1, 'cashless_app : lit les notifications de son prestataire');
SELECT is((SELECT count(*)::int FROM sale_reversal_request), 0, 'cashless_app : lit les demandes (aucune ici)');
SELECT is(pg_temp.code($$SELECT count(*) FROM notification_delivery$$), '42501', 'cashless_app : notification_delivery refusée');
SELECT is(pg_temp.code($$SELECT count(*) FROM event_reminder$$), '42501', 'cashless_app : event_reminder refusée');
-- ADR-434 (mission AL) : droit par colonne du rôle applicatif, sans aucune ligne tant que la plateforme n'a pas ouvert.
SELECT is((SELECT count(operator_id)::int FROM operator_sms_account), 0,
  'cashless_app : compte SMS invisible tant que la plateforme n''autorise pas');
SELECT is(pg_temp.code($$SELECT secret_sealed FROM operator_sms_account$$), '42501', 'cashless_app : secret SMS refusé');
SELECT is(pg_temp.code($$SELECT count(*) FROM cashier_activation_code$$), '42501', 'cashless_app : code du caissier refusé');
SELECT is(pg_temp.code($$UPDATE staff_notification SET read_at = now()$$), '42501', 'cashless_app : marquage direct refusé');
SELECT is(pg_temp.code($$DELETE FROM staff_notification$$), '42501', 'cashless_app : suppression directe refusée');
SELECT set_config('app.operator_id', pg_temp.id('14da02')::text, true);
SELECT is((SELECT count(*)::int FROM staff_notification), 0, 'cashless_app : RLS, B ne voit pas les notifications de A');
SELECT set_config('app.operator_id', pg_temp.id('14da01')::text, true);
SELECT is(staff_notification_mark_read(pg_temp.id('14df02'), pg_temp.id('14d001')), false,
  'marquage lu : une autre personne que le destinataire reçoit faux');
SELECT is(staff_notification_mark_read(pg_temp.id('14df01'), pg_temp.id('14d001')), true, 'marquage lu : le destinataire');
SELECT set_config('app.operator_id', pg_temp.id('14da02')::text, true);
SELECT is(pg_temp.code(format($$SELECT staff_notification_mark_read(%L, %L)$$, pg_temp.id('14df01'), pg_temp.id('14d001'))), 'P0002',
  'marquage lu : notification d''un autre prestataire (assert_tenant)');
SELECT set_config('app.operator_id', pg_temp.id('14da01')::text, true);
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, 'zz', %L)$$, pg_temp.id('14df02'), pg_temp.id('14df01'))),
  'CL001', 'code du caissier : empreinte invalide');
SELECT is(pg_temp.code(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$, pg_temp.id('14df02'), repeat('a', 64),
  pg_temp.id('14df02'))), 'CL041', 'code du caissier : auteur sans ORGANIZER_ADMIN');
SELECT lives_ok(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$, pg_temp.id('14df02'), repeat('a', 64),
  pg_temp.id('14df01')), 'code du caissier : émission par l''ORGANIZER_ADMIN de l''organisateur');
RESET ROLE;
SELECT lives_ok(format($$SELECT cashier_activation_code_issue(%L, %L, %L)$$, pg_temp.id('14df02'), repeat('b', 64),
  pg_temp.id('14df01')), 'code du caissier : second code (le premier est annulé)') FROM (SELECT set_config('app.operator_id',
  pg_temp.id('14da01')::text, true)) s;
SELECT is((SELECT count(*)::int FROM cashier_activation_code WHERE user_id = pg_temp.id('14df02') AND cancelled_at IS NULL
             AND used_at IS NULL), 1, 'code du caissier : un seul code ouvert par caissier');
SELECT is((SELECT count(*)::int FROM cashier_activation_code WHERE user_id = pg_temp.id('14df02')), 2, 'code du caissier : l''ancien est gardé, annulé');
SELECT is(pg_temp.code(format($$INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
  VALUES (%L, %L, repeat('c', 64), now() + interval '1 day', %L)$$, pg_temp.id('14da01'), pg_temp.id('14df02'), pg_temp.id('14df01'))),
  '23505', 'code du caissier : un second code ouvert est refusé par l''index unique');
SELECT is(pg_temp.code(format($$INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
  VALUES (%L, %L, 'en clair', now(), %L)$$, pg_temp.id('14da01'), pg_temp.id('14df02'), pg_temp.id('14df01'))),
  '23514', 'code du caissier : seule une empreinte de 64 caractères hexadécimaux est acceptée (jamais le code)');

-- 6. cashless_maint : EXECUTE de la tâche des rappels, aucune table ------------------------------------------------------
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code($$SELECT count(*) FROM event_reminder$$), '42501', 'cashless_maint : event_reminder refusée');
SELECT is(pg_temp.code($$SELECT count(*) FROM staff_notification$$), '42501', 'cashless_maint : staff_notification refusée');
SELECT is(pg_temp.code($$SELECT ops_issue_closing_reminders(now())$$), NULL, 'cashless_maint : ops_issue_closing_reminders exécutable');
SELECT is(pg_temp.code($$SELECT * FROM ops_claim_deliveries('w', 1)$$), '42501', 'cashless_maint : ops_claim_deliveries refusée');
RESET ROLE;

-- 7. cashless_notifier : deux fonctions, aucune table ---------------------------------------------------------------------
SET LOCAL ROLE cashless_notifier;
SELECT is(pg_temp.code($$SELECT count(*) FROM notification_delivery$$), '42501', 'cashless_notifier : notification_delivery refusée');
SELECT is(pg_temp.code($$SELECT count(*) FROM operator_sms_account$$), '42501', 'cashless_notifier : compte SMS refusé en lecture directe');
SELECT is(pg_temp.code($$SELECT count(*) FROM operator_email_settings$$), '42501', 'cashless_notifier : réglages d''e-mail refusés en lecture directe');
SELECT is(pg_temp.code($$CREATE TEMP TABLE probe (x int)$$), '42501', 'cashless_notifier : aucune table temporaire');
SELECT is(pg_temp.code($$SELECT ops_issue_closing_reminders(now())$$), '42501', 'cashless_notifier : ops_issue_closing_reminders refusée');
SELECT is(pg_temp.code($$SELECT set_event_status('00000000-0000-0000-0000-000000000000', 'CLOSING', NULL)$$), '42501',
  'cashless_notifier : aucune autre fonction (set_event_status refusée)');
SELECT is(pg_temp.code($$SELECT * FROM ops_claim_deliveries('w', 0)$$), 'CL001', 'cashless_notifier : ops_claim_deliveries, limite invalide : CL001');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery('00000000-0000-0000-0000-000000000000', 'SENT', 'SMTP_ERROR')$$), 'CL001',
  'cashless_notifier : ops_finish_delivery, SENT avec un code d''échec : CL001');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery('00000000-0000-0000-0000-000000000000', 'SENT', NULL)$$), 'P0002',
  'cashless_notifier : ops_finish_delivery, livraison inconnue : P0002');
RESET ROLE;

-- 8. cashless_platform : compte SMS (lecture, insertion, mise à jour par colonnes), rien d'autre -----------------------------
SET LOCAL ROLE cashless_platform;
SELECT is((SELECT count(*)::int FROM operator_sms_account), 2, 'cashless_platform : voit le compte SMS de chaque prestataire');
SELECT lives_ok($$INSERT INTO operator_sms_account (operator_id, provider, sender_id)
  SELECT id, 'FAKE_B', 'ACME' FROM party WHERE kind = 'OPERATOR' AND legal_name = 'Prestataire A'
  AND NOT EXISTS (SELECT 1 FROM operator_sms_account WHERE operator_id = party.id) $$, 'cashless_platform : insertion (aucune ligne ici, déjà posée)');
SELECT lives_ok($$UPDATE operator_sms_account SET sender_id = 'CASHLESS2', config_version = config_version + 1
  WHERE sender_id = 'CASHLESS'$$, 'cashless_platform : mise à jour du compte');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET operator_id = operator_id$$), '42501', 'cashless_platform : operator_id jamais modifiable');
SELECT is(pg_temp.code($$DELETE FROM operator_sms_account$$), '42501', 'cashless_platform : suppression du compte refusée');
SELECT is(pg_temp.code($$SELECT count(*) FROM staff_notification$$), '42501', 'cashless_platform : notifications refusées');
SELECT is(pg_temp.code($$SELECT count(*) FROM sale_reversal_request$$), '42501', 'cashless_platform : demandes d''annulation refusées');
SELECT is(pg_temp.code($$SELECT count(*) FROM cashier_activation_code$$), '42501', 'cashless_platform : codes du caissier refusés');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET active = true WHERE sender_id = 'CASHLESS2'$$), '23514',
  'compte SMS : actif sans secret ni essai réussi sur la version courante refusé (CHECK)');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET secret_sealed = 'en clair', secret_set_at = now() WHERE sender_id = 'CASHLESS2'$$),
  '23514', 'compte SMS : un secret en clair est refusé, seul enc:v1:… est accepté');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET sender_id = 'trop long pour un sender'$$), '23514',
  'compte SMS : identifiant d''expéditeur invalide refusé');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET provider = 'AUTRE'$$), '23514', 'compte SMS : fournisseur hors liste refusé');
SELECT lives_ok($$UPDATE operator_sms_account SET secret_sealed = 'enc:v1:abc', secret_set_at = now(), last_test_at = now(),
  last_test_ok = true, last_test_config_version = config_version, active = true WHERE sender_id = 'CASHLESS2'$$,
  'compte SMS : actif avec secret scellé et essai réussi sur la version courante');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET config_version = config_version + 1 WHERE sender_id = 'CASHLESS2'$$), '23514',
  'compte SMS : changer la version sans nouvel essai ne laisse pas le compte actif (CHECK)');
SELECT lives_ok($$UPDATE operator_sms_account SET recent_test_at = ARRAY[clock_timestamp()] WHERE sender_id = 'CASHLESS2'$$,
  'compte SMS : un essai récent enregistré');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET recent_test_at = '{}' WHERE sender_id = 'CASHLESS2'$$), 'CL077',
  'compte SMS : effacer un essai récent (limite 5 en 10 minutes tenue en base) : CL077');
SELECT is(pg_temp.code($$UPDATE operator_sms_account SET recent_test_at = ARRAY[now(), now(), now(), now(), now(), now()]
  WHERE sender_id = 'CASHLESS2'$$), 'CL077', 'compte SMS : plus de cinq essais récents refusés (le déclencheur d''abord : CL077)');
RESET ROLE;

-- 9. PUBLIC et plateforme : aucune fonction de la mission ----------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM f14m f WHERE has_function_privilege('public', f.sig, 'EXECUTE')), 0,
  'PUBLIC : aucune fonction de la mission');
SELECT is((SELECT count(*)::int FROM f14m f WHERE has_function_privilege('cashless_platform', f.sig, 'EXECUTE')), 0,
  'cashless_platform : aucune fonction de la mission');

SELECT * FROM finish();
ROLLBACK;
