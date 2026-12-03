-- Garde de la passerelle locale reportée en V2 (migration 0103 ; mission A passerelle-v2, lot WP01 ; ADR-304 P10,
-- ADR-307, ADR-308 ; FR-001, FR-002, NFR-002, C-001) — pgTAP, écrit à la main.
-- Lancer depuis packages/ledger-sql : pg_prove -d <base> tests/tests_gateway_v2_guard.sql
-- Interrupteur par prestataire : absence de ligne ou enabled = false -> CL070 dans les trois enveloppes ; ouvert pour A,
-- il reste fermé pour B ; aucun rôle cashless_* n'écrit la table (bornes, règle 3 : un droit élargi fait échouer).
-- Mutations vérifiées (note de lane) : garde retirée d'une enveloppe, clé any_enabled à la place de enabled,
-- GRANT INSERT à cashless_app.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(39);

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.a() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('103a01')::text, true) $$;
CREATE FUNCTION pg_temp.b() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('103a02')::text, true) $$;
CREATE FUNCTION pg_temp.gw(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.gateway_id', CASE WHEN p = '' THEN '' ELSE pg_temp.id(p)::text END, true) $$;
CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.fp(p int) RETURNS bytea LANGUAGE sql IMMUTABLE AS
  $$ SELECT sha256(convert_to('cert-' || p, 'UTF8')) $$;
CREATE FUNCTION pg_temp.ak() RETURNS bytea LANGUAGE sql IMMUTABLE AS
  $$ SELECT '\x04'::bytea || decode(repeat('ab', 64), 'hex') $$;
CREATE FUNCTION pg_temp.reg(p_op text, p_event text, p_serial text, p_n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT gateway_id FROM register_edge_gateway(pg_temp.id(p_op), pg_temp.id(p_event), p_serial, 'PRIMARY',
       pg_temp.fp(p_n), pg_temp.ak(), pg_temp.ak(), 'https://gw.lan', 'Awa (outil)') $$;
CREATE FUNCTION pg_temp.auth(p_event text) RETURNS text LANGUAGE sql AS
  $$ SELECT debit_authority || '/' || authority_epoch FROM ledger WHERE scope_id = pg_temp.id(p_event) $$;

-- Données (propriétaire) : deux prestataires, un événement et un grand livre chacun, aucune ligne d'interrupteur.
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('103a01'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('103a02'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('103b01'), 'ORGANIZER', pg_temp.id('103a01'), 'Organisateur A'),
 (pg_temp.id('103b02'), 'ORGANIZER', pg_temp.id('103a02'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('103c01'), 'SN', 1030103, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Evénement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('103c01'), 'ORGANIZER', 'LIVE'::event_status
  FROM (VALUES ('103d01','103a01','103b01'), ('103d02','103a02','103b02'),
               ('103d03','103a01','103b01')) AS v(e, o, g);
SELECT pg_temp.a();
SELECT open_event_ledger(pg_temp.id('103d01'));
SELECT open_event_ledger(pg_temp.id('103d03'));
SELECT pg_temp.b();
SELECT open_event_ledger(pg_temp.id('103d02'));
-- Passerelle posée en propriétaire (inscription déjà faite) pour A, événement d01.
INSERT INTO edge_gateway (id, operator_id, event_id, serial, role, status) VALUES
 (pg_temp.id('103e01'), pg_temp.id('103a01'), pg_temp.id('103d01'), 'V2-P1', 'PRIMARY', 'ACTIVE');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('103f01'), pg_temp.id('103a01'), 'https://idp.test', 's103f01', 'f01@test', 'Personne f01');

-- 1. Structure -------------------------------------------------------------------------------------------------
SELECT has_table('gateway_v2_switch', 'la table de l''interrupteur existe');
SELECT is((SELECT count(*)::int FROM gateway_v2_switch), 0, 'aucune ligne posée par la migration : fermé par défaut');
SELECT is((SELECT count(*)::int FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
            AND p.proname IN ('gateway_v2_enabled', 'gateway_v2_any_enabled')
            AND p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']), 2,
  'les deux fonctions de lecture sont SECURITY DEFINER avec search_path fixé');
SELECT is(gateway_v2_enabled(pg_temp.id('103a01')), false, 'sans ligne : fermé');
SELECT is(gateway_v2_any_enabled(), false, 'sans ligne : aucun interrupteur ouvert');

-- 2. Fermé (aucune ligne) : trois enveloppes refusées par CL070, sans écriture -----------------------------------
SELECT pg_temp.a();
SELECT throws_ok($$SELECT pg_temp.reg('103a01', '103d03', 'V2-NEW', 1)$$, 'CL070', 'Passerelle locale reportée en V2 (ADR-304)',
  'register_edge_gateway fermé : CL070');
SELECT is((SELECT count(*)::int FROM edge_gateway WHERE operator_id = pg_temp.id('103a01') AND serial = 'V2-NEW'), 0,
  'register refusé : aucune passerelle inscrite');
SELECT is((SELECT count(*)::int FROM audit_log WHERE operator_id = pg_temp.id('103a01')
            AND action = 'EDGE_GATEWAY_REGISTERED'), 0, 'register refusé : aucun audit EDGE_GATEWAY_REGISTERED');
SELECT throws_ok($$SELECT edge_grant_authority(pg_temp.lg('103d01'), pg_temp.id('103e01'), pg_temp.id('103f01'))$$,
  'CL070', 'Passerelle locale reportée en V2 (ADR-304)', 'edge_grant_authority fermé : CL070');
SELECT is(pg_temp.auth('103d01'), 'CENTRAL/0', 'grant refusé : autorité CENTRAL, époque inchangée');
SELECT is((SELECT count(*)::int FROM debit_authority_handover WHERE edge_gateway_id = pg_temp.id('103e01')), 0,
  'grant refusé : aucune ligne debit_authority_handover');

-- 3. Ouvert pour A (propriétaire) : l'accord passe, puis l'interrupteur se referme : l'accusé est refusé ---------
INSERT INTO gateway_v2_switch (operator_id, enabled) VALUES (pg_temp.id('103a01'), true)
  ON CONFLICT (operator_id) DO UPDATE SET enabled = true, changed_at = now();
SELECT is(gateway_v2_enabled(pg_temp.id('103a01')), true, 'ouvert pour A');
SELECT is(gateway_v2_enabled(pg_temp.id('103a02')), false, 'ouvert pour A : toujours fermé pour B');
SELECT is(gateway_v2_any_enabled(), true, 'any_enabled vrai dès qu''un prestataire est ouvert');
CREATE TABLE pg_temp.r (k text PRIMARY KEY, v uuid);
INSERT INTO pg_temp.r SELECT 'h1', (edge_grant_authority(pg_temp.lg('103d01'), pg_temp.id('103e01'),
  pg_temp.id('103f01'))).id;
SELECT is(pg_temp.auth('103d01'), 'EDGE/1', 'accord ouvert : l''autorité passe à EDGE (époque 1)');
SELECT is((SELECT status FROM debit_authority_handover WHERE id = (SELECT v FROM pg_temp.r WHERE k = 'h1')),
  'GRANTED', 'accord ouvert : handover GRANTED');
UPDATE gateway_v2_switch SET enabled = false WHERE operator_id = pg_temp.id('103a01');
SELECT pg_temp.gw('103e01');
SELECT throws_ok($$SELECT edge_ack_handover(pg_temp.id('103e01'), (SELECT v FROM pg_temp.r WHERE k = 'h1'), 1, 0)$$,
  'CL070', 'Passerelle locale reportée en V2 (ADR-304)', 'edge_ack_handover avec enabled = false : CL070');
SELECT is((SELECT status FROM debit_authority_handover WHERE id = (SELECT v FROM pg_temp.r WHERE k = 'h1')),
  'GRANTED', 'ack refusé : handover inchangé');
SELECT pg_temp.gw('');
SELECT throws_ok($$SELECT pg_temp.reg('103a01', '103d03', 'V2-NEW', 2)$$, 'CL070', NULL,
  'register avec enabled = false : CL070 (ligne présente, fermée)');

-- 4. Par prestataire : ouvert pour A, B reste refusé ---------------------------------------------------------------
UPDATE gateway_v2_switch SET enabled = true WHERE operator_id = pg_temp.id('103a01');
SELECT lives_ok($$SELECT pg_temp.reg('103a01', '103d03', 'V2-OPEN', 3)$$, 'ouvert pour A : register réussit pour A');
SELECT pg_temp.b();
SELECT throws_ok($$SELECT pg_temp.reg('103a02', '103d02', 'V2-B', 4)$$, 'CL070', NULL,
  'l''interrupteur de A n''ouvre pas B : register de B refusé');
SELECT is((SELECT count(*)::int FROM edge_gateway WHERE operator_id = pg_temp.id('103a02')), 0,
  'B : aucune passerelle inscrite');

-- 5. Droits ----------------------------------------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM pg_roles r CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE',
            'TRUNCATE', 'REFERENCES', 'TRIGGER']) pr
            WHERE r.rolname LIKE 'cashless\_%' AND has_table_privilege(r.rolname, 'gateway_v2_switch', pr)), 0,
  'aucun rôle cashless_* n''a aucun droit sur gateway_v2_switch (borne : un droit ajouté fait échouer)');
SELECT is((SELECT count(*)::int FROM pg_roles r WHERE r.rolname LIKE 'cashless\_%'
            AND has_function_privilege(r.rolname, 'gateway_v2_enabled(uuid)', 'EXECUTE')), 1,
  'gateway_v2_enabled : un seul rôle cashless_* l''exécute');
SELECT ok(has_function_privilege('cashless_app', 'gateway_v2_enabled(uuid)', 'EXECUTE')
          AND NOT has_function_privilege('cashless_app', 'gateway_v2_any_enabled()', 'EXECUTE'),
  'cashless_app : enabled(uuid) oui, any_enabled() non');
SELECT ok(has_function_privilege('cashless_edge', 'gateway_v2_any_enabled()', 'EXECUTE')
          AND NOT has_function_privilege('cashless_edge', 'gateway_v2_enabled(uuid)', 'EXECUTE')
          AND (SELECT count(*)::int FROM pg_roles r WHERE r.rolname LIKE 'cashless\_%'
                AND has_function_privilege(r.rolname, 'gateway_v2_any_enabled()', 'EXECUTE')) = 1,
  'cashless_edge : any_enabled() seul ; aucun autre rôle ne l''exécute');
SELECT ok(NOT has_function_privilege('cashless_app', 'grant_edge_authority(uuid, uuid, uuid)', 'EXECUTE')
          AND NOT has_function_privilege('cashless_app', 'set_debit_authority(uuid, text, uuid)', 'EXECUTE')
          AND NOT has_function_privilege('cashless_edge', 'ack_edge_handover(uuid, integer, bigint)', 'EXECUTE'),
  'les fonctions brutes du kit restent non exécutables par un rôle applicatif');

-- 6. Création d'un grand livre en EDGE (interfaces.md §1.4 bis) : déclencheur BEFORE INSERT sur ledger ------------
-- Interrupteur : A fermé (ligne enabled = false), B sans ligne ; puis ouvert pour A seulement.
UPDATE gateway_v2_switch SET enabled = false WHERE operator_id = pg_temp.id('103a01');
CREATE FUNCTION pg_temp.ins(p_op text, p_scope text, p_auth text, p_gw text) RETURNS void LANGUAGE sql AS
  $$ INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id, debit_authority,
                         authority_epoch, edge_gateway_id)
     VALUES (pg_temp.id(p_op), 'EVENT', pg_temp.id(p_scope), 'XOF', pg_temp.id(CASE p_op WHEN '103a01' THEN '103b01'
             ELSE '103b02' END), pg_temp.id(CASE p_op WHEN '103a01' THEN '103b01' ELSE '103b02' END), p_auth,
             CASE p_auth WHEN 'EDGE' THEN 5 ELSE 0 END, CASE p_gw WHEN '' THEN NULL ELSE pg_temp.id(p_gw) END) $$;
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Evénement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('103c01'), 'ORGANIZER', 'LIVE'::event_status
  FROM (VALUES ('103d11','103a01','103b01'), ('103d12','103a01','103b01'), ('103d13','103a01','103b01'),
               ('103d14','103a01','103b01'), ('103d15','103a02','103b02'), ('103d16','103a02','103b02'),
               ('103d17','103a01','103b01'), ('103d18','103a02','103b02')) AS v(e, o, g);
SELECT throws_ok($$SELECT pg_temp.ins('103a01', '103d11', 'EDGE', '')$$, 'CL070',
  'Passerelle locale reportée en V2 (ADR-304)', 'ledger EDGE, propriétaire, fermé : CL070');
SELECT throws_ok($$SELECT pg_temp.ins('103a01', '103d11', 'CENTRAL', '103e01')$$, 'CL070', NULL,
  'ledger CENTRAL avec edge_gateway_id, fermé : CL070');
SELECT throws_ok($$SELECT pg_temp.ins('103a02', '103d15', 'EDGE', '')$$, 'CL070', NULL,
  'ledger EDGE, prestataire sans ligne : CL070');
SELECT lives_ok($$SELECT pg_temp.ins('103a01', '103d12', 'CENTRAL', '')$$, 'ledger CENTRAL inchangé : accepté');
SET LOCAL ROLE cashless_app;
SELECT pg_temp.a();
SELECT throws_ok($$INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id,
    debit_authority, authority_epoch) VALUES (pg_temp.id('103a01'), 'EVENT', pg_temp.id('103d13'), 'XOF',
    pg_temp.id('103b01'), pg_temp.id('103b01'), 'EDGE', 5)$$, 'CL070', 'Passerelle locale reportée en V2 (ADR-304)',
  'ledger EDGE par cashless_app, fermé : CL070');
SELECT throws_ok($$INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id,
    edge_gateway_id) VALUES (pg_temp.id('103a01'), 'EVENT', pg_temp.id('103d13'), 'XOF',
    pg_temp.id('103b01'), pg_temp.id('103b01'), pg_temp.id('103e01'))$$, 'CL070', NULL,
  'ledger avec edge_gateway_id par cashless_app, fermé : CL070');
SELECT lives_ok($$INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
    VALUES (pg_temp.id('103a01'), 'EVENT', pg_temp.id('103d13'), 'XOF', pg_temp.id('103b01'), pg_temp.id('103b01'))$$,
  'ledger CENTRAL par cashless_app : accepté');
RESET ROLE;
UPDATE gateway_v2_switch SET enabled = true WHERE operator_id = pg_temp.id('103a01');
SELECT lives_ok($$SELECT pg_temp.ins('103a01', '103d14', 'EDGE', '')$$, 'ledger EDGE, ouvert pour A : accepté');
SELECT throws_ok($$SELECT pg_temp.ins('103a02', '103d16', 'EDGE', '')$$, 'CL070', NULL,
  'ledger EDGE : l''interrupteur de A n''ouvre pas B');
SELECT ok(NOT has_function_privilege('cashless_app', 'ledger_insert_central_only()', 'EXECUTE')
          AND (SELECT count(*)::int FROM pg_roles r WHERE r.rolname LIKE 'cashless\_%'
                AND has_function_privilege(r.rolname, 'ledger_insert_central_only()', 'EXECUTE')) = 0,
  'ledger_insert_central_only : aucun rôle cashless_* ne l''exécute');
SELECT is((SELECT count(*)::int FROM pg_trigger t WHERE t.tgrelid = 'ledger'::regclass AND NOT t.tgisinternal
            AND t.tgname = 'ledger_insert_central_only' AND t.tgenabled = 'O'), 1,
  'le déclencheur est posé et actif sur ledger');
SELECT is((SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
             FROM pg_proc p WHERE p.proname = 'ledger_insert_central_only'), true,
  'ledger_insert_central_only : SECURITY DEFINER, search_path fixé');

SELECT * FROM finish();
ROLLBACK;
