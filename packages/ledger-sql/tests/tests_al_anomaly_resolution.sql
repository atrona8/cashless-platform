-- Résolution d'une anomalie (migration 0154, mission AL, lot WP07 ; FR-003 à FR-005, ADR-433) —
-- pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent, droits de la base.
-- Les trois formes, la concurrence et les statuts sont joués par
-- apps/api/test/integration/offline/anomaly-resolution.spec.ts ; ici : droits, contraintes de la
-- table dans les deux sens, immuabilité, cloisonnement et gardes de l'écriture manuelle.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE ROLE t154_app IN ROLE cashless_app;

INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('154a01'), 'OPERATOR', 'Prestataire A 0154', 'SN'),
  (pg_temp.id('154a02'), 'OPERATOR', 'Prestataire B 0154', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
  (pg_temp.id('154b01'), 'ORGANIZER', pg_temp.id('154a01'), 'Organisateur A', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('154d01'), 'SN', 154001, '2026-01-01', 'ORGANIZER');
-- c01, c02 : administrateurs du prestataire A.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id('154a01'), 'https://idp.test', 's' || u, u || '@test', u
  FROM unnest(ARRAY['154c01', '154c02']) u;
INSERT INTO role_assignment (user_id, operator_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), pg_temp.id('154a01'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('154a01'), NULL
  FROM unnest(ARRAY['154c01', '154c02']) u;
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder)
VALUES (pg_temp.id('154e01'), pg_temp.id('154a01'), pg_temp.id('154b01'), 'Événement', 'XOF',
        'Africa/Dakar', pg_temp.id('154d01'), 'ORGANIZER');
INSERT INTO contract (id, operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                      cash_diff_bearer, breakage_organizer_bps)
VALUES (pg_temp.id('154f01'), pg_temp.id('154a01'), 'OPERATOR_ORGANIZER', pg_temp.id('154b01'),
        '2026-01-01', 'ORGANIZER', 'ORGANIZER', 10000);
UPDATE event SET contract_id = pg_temp.id('154f01') WHERE id = pg_temp.id('154e01');

SELECT set_config('app.operator_id', pg_temp.id('154a01')::text, true);
SELECT open_event_ledger(pg_temp.id('154e01'));
SET LOCAL session_replication_role = replica;
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('154e01');
SET LOCAL session_replication_role = origin;

CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id('154e01') $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
CREATE FUNCTION pg_temp.post(p_type text, p_key text, p_debit text, p_credit text, p_amount bigint,
  p_reverses uuid DEFAULT NULL, p_meta jsonb DEFAULT '{}') RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(), p_type, p_key, clock_timestamp(),
    CASE WHEN p_type IN ('PURCHASE', 'REVERSAL') THEN 'OFFLINE_SYNC' ELSE 'BACKOFFICE' END,
    jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc(p_debit), 'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p_credit), 'amount', -p_amount)),
    pg_temp.id('154e01'), p_reverses, pg_temp.id('154c01'), pg_temp.id('154c02'), NULL, NULL, NULL,
    p_meta)
$$;

-- Un manque de 3 000 : part de la vente au compte d'attente.
CREATE TEMP TABLE t AS
  SELECT pg_temp.post('PURCHASE', 'vente:1', 'S-ATTENTE', 'L-ORG-PLACE', 3000) AS sale;
ALTER TABLE t ADD COLUMN anomaly uuid, ADD COLUMN request uuid;
UPDATE t SET anomaly = open_offline_anomaly(pg_temp.lg(), 'OFFLINE_SHORTFALL', NULL, NULL, NULL,
  sale, 3000, 'OPERATOR', NULL, NULL);
UPDATE t SET request = pg_temp.id('154901');
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
SELECT request, pg_temp.id('154a01'), 'ANOMALY_RESOLUTION', anomaly, '{"reason": "écart"}',
       pg_temp.id('154c01') FROM t;
GRANT SELECT ON t TO t154_app;

-- 1. Gardes de l'écriture manuelle, au COMMIT au plus tard -------------------------------------
SAVEPOINT s1;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT is(pg_temp.code(
  $$SELECT pg_temp.post('ADJUSTMENT', 'x:1', 'L-ORG-PERTES', 'S-ATTENTE', 100)$$),
  'CL001', 'ADJUSTMENT sans résolution : refusé');
SELECT is(pg_temp.code($$SELECT pg_temp.post('ANOMALY_RESOLUTION', 'x:2', 'L-ORG-PERTES',
  'S-ATTENTE', 3000)$$), 'CL001', 'ANOMALY_RESOLUTION sans résolution : refusé');
ROLLBACK TO s1;
SAVEPOINT s2;
SELECT ok(pg_temp.post('ADJUSTMENT', 'x:3', 'L-ORG-PERTES', 'S-ATTENTE', 100) IS NOT NULL,
  'la garde attend la fin de la transaction');
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001', NULL,
  'et refuse la transaction entière à la validation');
ROLLBACK TO s2;

-- 2. Droits --------------------------------------------------------------------------------------
SELECT ok(has_table_privilege('cashless_app', 'anomaly_resolution', 'SELECT'), 'app : lit');
SELECT ok(NOT has_table_privilege('cashless_app', 'anomaly_resolution', p), 'app : pas de ' || p)
  FROM unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p;
SELECT ok(NOT has_function_privilege('cashless_app', f, 'EXECUTE'), 'app : pas d''EXECUTE ' || f)
  FROM unnest(ARRAY['anomaly_resolution_compute(uuid,boolean,uuid,boolean)',
    'anomaly_resolution_context()', 'manual_transaction_guard()',
    'manual_transaction_reversal_guard()', 'manual_transaction_reversal_commit()',
    'anomaly_resolution_lock(uuid)', 'media_blocked_before_sale(uuid,timestamptz)',
    'set_edge_setting(text,bigint,text)']) f;
SELECT ok(has_table_privilege('cashless_app', 'offline_operation_fact', 'SELECT'),
          'app : lit les faits');
SELECT ok(NOT has_table_privilege('cashless_app', 'offline_operation_fact', p),
          'app : pas de ' || p || ' sur les faits')
  FROM unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p;
SELECT is((SELECT value::text FROM edge_platform_setting
            WHERE key = 'anomaly_settlement_max.XOF'), '50000', 'plafond par règlement posé');
SELECT ok(NOT has_function_privilege(r, 'record_anomaly_resolution(uuid,uuid,uuid)', 'EXECUTE'),
          r || ' : pas de record_anomaly_resolution')
  FROM unnest(ARRAY['cashless_platform', 'cashless_maint', 'cashless_edge']) r;

-- 3. Une résolution, par le seul chemin ----------------------------------------------------------
SELECT is(pg_temp.code($$SELECT record_anomaly_resolution((SELECT anomaly FROM t),
  (SELECT request FROM t), NULL)$$), 'CL023', 'demande non approuvée : refusée');
SELECT decide_approval_request((SELECT request FROM t), pg_temp.id('154c02'), true, NULL);
SELECT is(pg_temp.code($$SELECT record_anomaly_resolution((SELECT anomaly FROM t),
  (SELECT request FROM t), NULL)$$), 'CL001', 'manque sans écriture : refusé');
SELECT lives_ok($$SELECT record_anomaly_resolution(t.anomaly, t.request, pg_temp.post(
  'ANOMALY_RESOLUTION', 'anomaly-resolution:' || t.anomaly, 'L-ORG-PERTES', 'S-ATTENTE', 3000, NULL,
  jsonb_build_object('anomaly_id', t.anomaly, 'approval_request_id', t.request))) FROM t$$,
  'manque résolu');
SELECT lives_ok('SET CONSTRAINTS ALL IMMEDIATE', 'la résolution satisfait la garde');
SET CONSTRAINTS ALL DEFERRED;
SELECT is((SELECT status FROM anomaly WHERE id = (SELECT anomaly FROM t)), 'RESOLVED',
  'anomalie fermée');

SELECT is(pg_temp.code($$SELECT pg_temp.post('REVERSAL', 'x:4', 'S-ATTENTE', 'L-ORG-PERTES', 3000,
  (SELECT transaction_id FROM anomaly_resolution WHERE anomaly_id = (SELECT anomaly FROM t)))$$),
  'CL001', 'contre-passation d''une écriture manuelle : refusée');
SELECT is(pg_temp.code('UPDATE anomaly_resolution SET amount = 1'), 'P0001', 'immuable : UPDATE');
SELECT is(pg_temp.code('DELETE FROM anomaly_resolution'), 'P0001', 'immuable : DELETE');
-- CASCADE : la clé étrangère de la compensation (0162) refuserait le TRUNCATE nu avant le
-- déclencheur, qui est ce qu'on prouve ici.
SELECT is(pg_temp.code('TRUNCATE anomaly_resolution CASCADE'), 'P0001', 'immuable : TRUNCATE');

-- 4. Contrainte « écriture absente », dans les deux sens ------------------------------------------
CREATE FUNCTION pg_temp.row(p_form text, p_party text, p_tx boolean, p_fault boolean DEFAULT false)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE r anomaly_resolution%ROWTYPE; v_constraint text;
BEGIN
  SELECT * INTO r FROM anomaly_resolution LIMIT 1;
  r.id := gen_random_uuid(); r.form := p_form; r.debited_party := p_party;
  r.software_fault := p_fault; r.shortfall_tx_id := NULL; r.seq := 1;
  r.anomaly_id := r.anomaly_id; r.transaction_id := CASE WHEN p_tx THEN r.transaction_id END;
  r.device_id := gen_random_uuid();
  INSERT INTO anomaly_resolution SELECT r.*;
  RETURN 'OK';
EXCEPTION
  WHEN check_violation THEN
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    RETURN v_constraint;
  -- La ligne a passé toutes les contraintes CHECK ; elle bute ensuite sur une clé.
  WHEN unique_violation OR foreign_key_violation THEN RETURN 'CHECK OK';
END $$;
SELECT is(pg_temp.row('INDEMNITY', 'MERCHANT', false), 'CHECK OK',
  'perte au commerçant : aucune écriture admise');
SELECT is(pg_temp.row('INDEMNITY', 'MERCHANT', true), 'anomaly_resolution_transaction_presence',
  'perte au commerçant : une écriture est refusée');
SELECT is(pg_temp.row(f, p, false), 'anomaly_resolution_transaction_presence',
          f || ' ' || p || ' sans écriture : refusée')
  FROM (VALUES ('INDEMNITY', 'OPERATOR'), ('INDEMNITY', 'ORGANIZER'), ('LATE_SALE', 'OPERATOR'),
               ('LATE_SALE', 'ORGANIZER')) v(f, p);
SELECT is(pg_temp.row('LATE_SALE', 'MERCHANT', true), 'anomaly_resolution_merchant_only',
  'MERCHANT : indemnisation seulement');

-- 5. Cloisonnement -------------------------------------------------------------------------------
SET ROLE t154_app;
SELECT set_config('app.operator_id', pg_temp.id('154a02')::text, true);
SELECT is((SELECT count(*)::int FROM anomaly_resolution), 0, 'autre prestataire : rien n''est lu');
SELECT is(pg_temp.code($$SELECT anomaly_resolution_plan((SELECT anomaly FROM t))$$), 'CL066',
  'autre prestataire : anomalie introuvable au plan');
SELECT is(pg_temp.code($$SELECT record_anomaly_resolution((SELECT anomaly FROM t),
  (SELECT request FROM t), NULL)$$), 'CL066', 'autre prestataire : introuvable à l''écriture');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
