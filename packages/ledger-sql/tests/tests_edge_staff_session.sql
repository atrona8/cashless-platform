-- Réplication de la liaison session du personnel / terminal (migration 0130 ; mission E, lot WP11 ;
-- interfaces.md E1, E11 ; ADR-361, OP-N334) — pgTAP, sous le propriétaire.
-- Lancer depuis packages/ledger-sql : pgtap.sh tests/tests_edge_staff_session.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN ISOLATION LEVEL REPEATABLE READ;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
SET CONSTRAINTS ALL IMMEDIATE;

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.ctx(p_op text, p_gw text DEFAULT NULL) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p_op)::text, true),
            set_config('app.gateway_id', coalesce(pg_temp.id(p_gw)::text, ''), true) $$;
CREATE FUNCTION pg_temp.page(p_op text, p_gw text, p_ac bigint) RETURNS jsonb
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.ctx(p_op, p_gw);
  RETURN edge_replication_page(pg_temp.id(p_gw), 0, p_ac, 200);
END $$;
CREATE FUNCTION pg_temp.ledger_of(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.jtis(p jsonb) RETURNS text LANGUAGE sql AS
  $$ SELECT coalesce(string_agg(s ->> 'jti', ',' ORDER BY s ->> 'jti'), '')
       FROM jsonb_array_elements(p -> 'reference' -> 'staff_sessions') s $$;

INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('b0a001'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('b0a002'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO gateway_v2_switch (operator_id, enabled)
  VALUES (pg_temp.id('b0a001'), true), (pg_temp.id('b0a002'), true);
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('b0b001'), 'ORGANIZER', pg_temp.id('b0a001'), 'Organisateur A'),
 (pg_temp.id('b0b011'), 'ORGANIZER', pg_temp.id('b0a002'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
  max_wallet_balance, unidentified_max_balance, identified_monthly_limit, unidentified_monthly_limit)
VALUES (pg_temp.id('b0c001'), 'SN', 630130, '2026-01-01', 'ORGANIZER', 1000000, 200000, 900000, 150000);

CREATE FUNCTION pg_temp.mk_event(p_op text, p_org text, p_event text, p_gw text, p_serial text,
                                 p_device text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.ctx(p_op);
  INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                     funds_holder, status)
  VALUES (pg_temp.id(p_event), pg_temp.id(p_op), pg_temp.id(p_org), 'Evt ' || p_event, 'XOF',
          'Africa/Dakar', pg_temp.id('b0c001'), 'ORGANIZER', 'LIVE');
  PERFORM open_event_ledger(pg_temp.id(p_event));
  INSERT INTO edge_gateway (id, operator_id, event_id, serial, role, agreement_public_key,
                            registered_at)
  VALUES (pg_temp.id(p_gw), pg_temp.id(p_op), pg_temp.id(p_event), p_serial, 'PRIMARY',
          decode('04' || repeat('11', 64), 'hex'), now() - interval '1 day');
  INSERT INTO device (id, operator_id, kind, event_id, serial, public_key, cert_sha256,
                      agreement_public_key, app_mode)
  VALUES (pg_temp.id(p_device), pg_temp.id(p_op), 'POS', pg_temp.id(p_event), 'T-' || p_serial,
          decode('3059' || repeat('aa', 40), 'hex'), sha256(convert_to(p_serial, 'UTF8')),
          decode('04' || repeat('22', 64), 'hex'), 'CATALOG_POS');
END $$;
SELECT pg_temp.mk_event('b0a001', 'b0b001', 'b0d001', 'b0e001', 'G1', 'b0aa01');
SELECT pg_temp.mk_event('b0a001', 'b0b001', 'b0d002', 'b0e002', 'G2', 'b0aa02');
SELECT pg_temp.mk_event('b0a002', 'b0b011', 'b0d011', 'b0e011', 'G3', 'b0aa11');

SELECT pg_temp.ctx('b0a001');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
 (pg_temp.id('b0f001'), pg_temp.id('b0a001'), 'iss', 'sub-c1', 'ws1@x.test', 'Caissier 1'),
 (pg_temp.id('b0f002'), pg_temp.id('b0a001'), 'iss', 'sub-c2', 'ws2@x.test', 'Caissier 2');
SELECT pg_temp.ctx('b0a002');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
 (pg_temp.id('b0f011'), pg_temp.id('b0a002'), 'iss', 'sub-c3', 'ws3@x.test', 'Caissier 3');

-- Une session ouverte par terminal (propriétaire : les écritures directes sont un montage de test).
SELECT pg_temp.ctx('b0a001');
INSERT INTO staff_session (id, jti, operator_id, user_id, device_id, expires_at) VALUES
 (pg_temp.id('b0501'), 'jti-g1', pg_temp.id('b0a001'), pg_temp.id('b0f001'), pg_temp.id('b0aa01'),
  now() + interval '6 hours'),
 (pg_temp.id('b0502'), 'jti-g2', pg_temp.id('b0a001'), pg_temp.id('b0f002'), pg_temp.id('b0aa02'),
  now() + interval '6 hours');
SELECT pg_temp.ctx('b0a002');
INSERT INTO staff_session (id, jti, operator_id, user_id, device_id, expires_at) VALUES
 (pg_temp.id('b0511'), 'jti-g3', pg_temp.id('b0a002'), pg_temp.id('b0f011'), pg_temp.id('b0aa11'),
  now() + interval '6 hours');

-- 1. Journal ---------------------------------------------------------------------------------------
SELECT pg_temp.ctx('b0a001');
SELECT is((SELECT count(*)::int FROM edge_reference_change
            WHERE entity_kind = 'STAFF_SESSION' AND ledger_id = pg_temp.ledger_of('b0d001')
              AND entity_id = pg_temp.id('b0501')), 1,
  'E11 : l''ouverture émet STAFF_SESSION portant staff_session.id dans le grand livre du terminal');
SELECT is((SELECT count(*)::int FROM edge_reference_change
            WHERE entity_kind = 'STAFF_SESSION' AND ledger_id = pg_temp.ledger_of('b0d001')
              AND entity_id = pg_temp.id('b0502')), 0,
  'la session du terminal de l''événement 2 n''est pas dans le journal de l''événement 1');
SELECT throws_ok($$INSERT INTO edge_reference_change (ledger_id, change_seq, operator_id, entity_kind,
  entity_id) VALUES (gen_random_uuid(), 1, gen_random_uuid(), 'STAFF_SESSIONS', gen_random_uuid())$$,
  NULL, NULL, 'le genre est borné par le CHECK (un genre inconnu est refusé)');

-- 2. Page : liaison servie, cloisonnement ------------------------------------------------------------
CREATE TEMP TABLE p1 AS SELECT pg_temp.page('b0a001', 'b0e001', 0) AS p;
CREATE TEMP TABLE p2 AS SELECT pg_temp.page('b0a001', 'b0e002', 0) AS p;
CREATE TEMP TABLE p3 AS SELECT pg_temp.page('b0a002', 'b0e011', 0) AS p;
SELECT is((SELECT pg_temp.jtis(p) FROM p1), 'jti-g1', 'G1 reçoit la liaison de son terminal seule');
SELECT is((SELECT pg_temp.jtis(p) FROM p2), 'jti-g2', 'G2 (même prestataire, autre événement) : la sienne');
SELECT is((SELECT pg_temp.jtis(p) FROM p3), 'jti-g3', 'G3 (autre prestataire) : la sienne');
SELECT is((SELECT (p -> 'reference' -> 'staff_sessions' -> 0) ?& ARRAY['jti', 'user_id', 'device_id',
            'expires_at', 'revoked_at'] FROM p1), true, 'la liaison porte jti, user_id, device_id, expires_at, revoked_at');
SELECT is((SELECT (SELECT count(*)::int FROM jsonb_object_keys(p -> 'reference' -> 'staff_sessions' -> 0))
             FROM p1), 5, 'aucune autre clé servie (ni raison de révocation ni prestataire)');
SELECT is((SELECT (p -> 'reference' -> 'staff_sessions' -> 0 ->> 'device_id') FROM p1),
  pg_temp.id('b0aa01')::text, 'la liaison désigne le terminal de G1');
SELECT is((SELECT (p -> 'reference' -> 'staff_sessions' -> 0 -> 'revoked_at') FROM p1), 'null'::jsonb,
  'session ouverte : revoked_at nul');
-- Une passerelle ne lit pas la page d'une autre (frontière inchangée).
SELECT pg_temp.ctx('b0a001', 'b0e002');
SELECT throws_ok($$SELECT edge_replication_page(pg_temp.id('b0e001'), 0, 0, 10)$$, '42501', NULL,
  'G2 demande la page de G1 : 42501');
SELECT pg_temp.ctx('b0a002', 'b0e011');
SELECT throws_ok($$SELECT edge_replication_page(pg_temp.id('b0e001'), 0, 0, 10)$$, NULL, NULL,
  'le prestataire B demande la page de G1 : refusé');

-- 3. Révocation : la ligne est réémise, avec revoked_at ------------------------------------------------
SELECT pg_temp.ctx('b0a001');
CREATE TEMP TABLE cur AS SELECT (p -> 'reference' ->> 'to_change_seq')::bigint AS seq FROM p1;
UPDATE staff_session SET revoked_at = now(), revoked_reason = 'USER_DISABLED'
 WHERE id = pg_temp.id('b0501');
CREATE TEMP TABLE p1b AS SELECT pg_temp.page('b0a001', 'b0e001', (SELECT seq FROM cur)) AS p;
SELECT is((SELECT pg_temp.jtis(p) FROM p1b), 'jti-g1', 'la révocation réémet la ligne à la page suivante');
SELECT isnt((SELECT p -> 'reference' -> 'staff_sessions' -> 0 ->> 'revoked_at' FROM p1b), NULL,
  'la ligne réémise porte revoked_at');
SELECT is((SELECT (p -> 'reference' -> 'staff_sessions' -> 0) ? 'revoked_reason' FROM p1b), false,
  'la raison de révocation n''est pas servie');
-- Une mise à jour sans changement de revoked_at n'émet rien.
CREATE TEMP TABLE cur2 AS SELECT (p -> 'reference' ->> 'to_change_seq')::bigint AS seq FROM p1b;
UPDATE staff_session SET revoked_at = revoked_at WHERE id = pg_temp.id('b0501');
SELECT is((SELECT pg_temp.jtis(pg_temp.page('b0a001', 'b0e001', (SELECT seq FROM cur2)))), '',
  'revoked_at inchangé : aucune réémission');

-- 4. Reprise : sessions ouvertes non expirées seulement ---------------------------------------------------
INSERT INTO staff_session (id, jti, operator_id, user_id, device_id, issued_at, expires_at)
VALUES (pg_temp.id('b0503'), 'jti-g1-old', pg_temp.id('b0a001'), pg_temp.id('b0f002'),
        pg_temp.id('b0aa01'), now() - interval '3 hours', now() - interval '1 hour');
SET CONSTRAINTS ALL IMMEDIATE;
CREATE TEMP TABLE cur3 AS SELECT max(change_seq) AS seq FROM edge_reference_change
 WHERE ledger_id = pg_temp.ledger_of('b0d001');
SELECT edge_ref_backfill(pg_temp.ledger_of('b0d001'));
SELECT is((SELECT count(*)::int FROM edge_reference_change
            WHERE ledger_id = pg_temp.ledger_of('b0d001') AND change_seq > (SELECT seq FROM cur3)
              AND entity_kind = 'STAFF_SESSION' AND entity_id = pg_temp.id('b0503')), 0,
  'reprise : une session expirée n''est pas versée');
SELECT is((SELECT count(*)::int FROM edge_reference_change
            WHERE ledger_id = pg_temp.ledger_of('b0d001') AND change_seq > (SELECT seq FROM cur3)
              AND entity_kind = 'STAFF_SESSION' AND entity_id = pg_temp.id('b0501')), 0,
  'reprise : une session révoquée n''est pas versée');
SELECT edge_ref_backfill(pg_temp.ledger_of('b0d002'));
SELECT is((SELECT count(*)::int FROM edge_reference_change
            WHERE ledger_id = pg_temp.ledger_of('b0d002') AND entity_kind = 'STAFF_SESSION'
              AND entity_id = pg_temp.id('b0502')), 2,
  'contrôle positif : la session ouverte de l''événement 2 est versée de nouveau par la reprise');

-- Défense en profondeur : une ligne du journal de G1 désignant la session d'un autre événement, puis d'un autre
-- prestataire, n'est pas servie (bornage par événement et par prestataire dans la page elle-même).
SELECT pg_temp.ctx('b0a001');
SELECT set_config('app.edge_journal_write', 'on', true);
INSERT INTO edge_reference_change (ledger_id, change_seq, operator_id, entity_kind, entity_id)
SELECT pg_temp.ledger_of('b0d001'), 1000 + n, pg_temp.id('b0a001'), 'STAFF_SESSION', i
  FROM (VALUES (1, pg_temp.id('b0502')), (2, pg_temp.id('b0511'))) v(n, i);
SELECT set_config('app.edge_journal_write', '', true);
SELECT is((SELECT pg_temp.jtis(pg_temp.page('b0a001', 'b0e001', 0))), 'jti-g1,jti-g1-old',
  'journal de G1 désignant une session d''un autre événement ou prestataire : non servie (seules les deux sessions de G1)');

-- 5. Droits : la fonction de déclenchement n'est accordée à personne --------------------------------------
SELECT is((SELECT count(*)::int FROM pg_roles r
            WHERE r.rolname LIKE 'cashless\_%'
              AND has_function_privilege(r.rolname, 'edge_ref_staff_session_trigger()', 'EXECUTE')), 0,
  'edge_ref_staff_session_trigger : EXECUTE à aucun rôle cashless_*');
SELECT * FROM finish();
ROLLBACK;
