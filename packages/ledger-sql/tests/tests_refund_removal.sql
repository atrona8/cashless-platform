-- Retrait des remboursements de solde : gardes de la migration 0104 (mission B, lot WP01 ; ADR-302, ADR-307,
-- ADR-309) — pgTAP, écrit à la main. Exécuté en propriétaire (aucun droit de rôle : lot WP02).
-- Lancer : PGDATABASE=<base> bash docs/passation-B/scripts/pgtap.sh tests/tests_refund_removal.sql
-- Couvre : types retirés refusés (CL001) quelle que soit la source (dont un lot hors ligne : U1), grand livre
-- LOCKED fermé à toute écriture (CL003), listes fermées NOT VALID, cycle SETTLING -> CLOSED, casse en premier.
-- Le refus de la contestation tardive (record_chargeback) est dans tests_psp_topups.sql (même fixture de recharge).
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

INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES (pg_temp.id('104a01'), 'OPERATOR', 'Prestataire A', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('104b01'), 'ORGANIZER', pg_temp.id('104a01'), 'Organisateur A');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('104d01'), 'SN', 1040104, '2026-01-01', 'ORGANIZER');
SELECT set_config('app.operator_id', pg_temp.id('104a01')::text, true);
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement (annulé par ROLLBACK)

-- Événement de A avec son grand livre (comptes A-BANQUE et L-ORG-COM du plan de comptes).
CREATE FUNCTION pg_temp.mkev(p_n text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE e uuid := pg_temp.id('104e' || p_n);
BEGIN
  INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
  VALUES (e, pg_temp.id('104a01'), pg_temp.id('104b01'), 'Événement ' || p_n, 'XOF', 'Africa/Dakar',
          pg_temp.id('104d01'), 'ORGANIZER');
  PERFORM open_event_ledger(e);
  RETURN e;
END $$;
CREATE TEMP TABLE ev AS SELECT pg_temp.mkev('01') AS w, pg_temp.mkev('02') AS s, pg_temp.mkev('03') AS bad,
  pg_temp.mkev('04') AS ord, pg_temp.mkev('05') AS ph;
GRANT SELECT ON ev TO PUBLIC;
CREATE FUNCTION pg_temp.lg(p_event uuid) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = p_event $$;

-- Écriture à deux lignes valides (banque / commission) de l'événement « w », du type et de la source demandés,
-- sur un grand livre dans l'état demandé. Rend le SQLSTATE du refus (NULL si l'écriture passe).
CREATE FUNCTION pg_temp.wr(p_type text, p_source text, p_status text, p_key text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE lg uuid := pg_temp.lg((SELECT w FROM ev));
BEGIN
  UPDATE ledger SET status = p_status, late_claims_until = CASE WHEN p_status = 'LOCKED' THEN now() + interval '1 day' END
   WHERE id = lg;
  BEGIN
    PERFORM post_transaction(lg, p_type, p_key, clock_timestamp(), p_source,
      jsonb_build_array(
        jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = lg AND code = 'A-BANQUE'), 'amount', 100),
        jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = lg AND code = 'L-ORG-COM'), 'amount', -100)),
      (SELECT w FROM ev), NULL, pg_temp.id('104aa1'),
      CASE WHEN p_source = 'BACKOFFICE' THEN pg_temp.id('104aa2') END);
    RAISE EXCEPTION 'passé' USING ERRCODE = 'XX999';          -- annule l'écriture réussie (sous-transaction)
  EXCEPTION WHEN SQLSTATE 'XX999' THEN RETURN NULL; WHEN OTHERS THEN RETURN SQLSTATE;
  END;
END $$;

-- ===== 1. WALLET_REFUND et BREAKAGE_REVERSAL : CL001, toute source, tout statut, aucune ligne écrite ==============
SELECT is(pg_temp.wr(t, src, st, 'r-' || t || src || st), 'CL001',
          t || ' / ' || src || ' / grand livre ' || st || ' : refusé (CL001)')
  FROM unnest(ARRAY['WALLET_REFUND', 'BREAKAGE_REVERSAL']) t
  CROSS JOIN unnest(ARRAY['ONLINE', 'BACKOFFICE', 'OFFLINE_SYNC', 'EDGE_SYNC', 'BATCH', 'PSP_WEBHOOK']) src
  CROSS JOIN unnest(ARRAY['OPEN', 'CLOSING', 'LOCKED']) st;
-- U1 (analyse du 02/12) : lot hors ligne portant une opération retirée = source OFFLINE_SYNC (et passerelle : EDGE_SYNC)
SELECT is(pg_temp.wr('WALLET_REFUND', 'OFFLINE_SYNC', 'OPEN', 'u1-a'), 'CL001', 'lot hors ligne : WALLET_REFUND refusé (U1)');
SELECT is(pg_temp.wr('BREAKAGE_REVERSAL', 'OFFLINE_SYNC', 'OPEN', 'u1-b'), 'CL001', 'lot hors ligne : BREAKAGE_REVERSAL refusé (U1)');
SELECT is(pg_temp.wr('CASH_DEPOSIT', 'OFFLINE_SYNC', 'OPEN', 'u1-c'), NULL, 'lot hors ligne : un type conservé passe encore');
SELECT is((SELECT count(*)::int FROM journal_transaction WHERE type IN ('WALLET_REFUND', 'BREAKAGE_REVERSAL')
            AND operator_id = pg_temp.id('104a01')), 0, 'aucune ligne WALLET_REFUND ou BREAKAGE_REVERSAL écrite');
SELECT is((SELECT count(*)::int FROM journal_transaction WHERE ledger_id = pg_temp.lg((SELECT w FROM ev))), 0,
  'aucune écriture laissée par les essais');
SELECT is(pg_temp.wr('CASH_DEPOSIT', 'BATCH', 'OPEN', 'ok-1'), NULL, 'témoin : une écriture conservée passe sur un grand livre ouvert');
SELECT is(pg_temp.wr('CASH_DEPOSIT', 'BATCH', 'CLOSING', 'ok-2'), NULL, 'témoin : et sur un grand livre en clôture');

-- ===== 2. Grand livre LOCKED : toute écriture refusée (CL003), sans exception ===================================
SELECT is(pg_temp.wr(t, src, 'LOCKED', 'l-' || t || src), 'CL003', t || ' / ' || src || ' sur grand livre verrouillé : CL003')
  FROM (VALUES ('ADJUSTMENT', 'BACKOFFICE'), ('CHARGEBACK', 'BACKOFFICE'), ('CASH_DEPOSIT', 'BACKOFFICE'),
               ('CASH_DEPOSIT', 'BATCH'), ('CASH_DEPOSIT', 'OFFLINE_SYNC'), ('TOPUP', 'ONLINE'), ('TOPUP', 'BACKOFFICE'),
               ('TOPUP', 'OFFLINE_SYNC')) v(t, src);
SELECT is((SELECT late_claims_until FROM ledger WHERE id = pg_temp.lg((SELECT w FROM ev))) IS NOT NULL, true,
  'témoin : la fixture a bien posé late_claims_until (aucune exception ne s''y appuie)');
SELECT is(NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'check_late_claim'), true, 'check_late_claim supprimée');
UPDATE ledger SET status = 'OPEN', late_claims_until = NULL WHERE id = pg_temp.lg((SELECT w FROM ev));

-- ===== 4. Listes fermées : NOT VALID, valeurs retirées refusées, valeurs conservées acceptées ====================
SELECT is((SELECT array_agg(conname::text ORDER BY conname) FROM pg_constraint
            WHERE NOT convalidated AND conname IN ('approval_request_action_check', 'anomaly_kind_check',
              'otp_challenge_purpose_check', 'jurisdiction_profile_breakage_destination_check')),
  ARRAY['anomaly_kind_check', 'approval_request_action_check', 'jurisdiction_profile_breakage_destination_check',
        'otp_challenge_purpose_check'], 'les quatre listes fermées sont NOT VALID');
SELECT is(pg_temp.code(format($$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, %L, '{}', %L)$$, pg_temp.id('104a01'), a, pg_temp.id('104aa1'))), '23514', 'approval_request.action ' || a || ' : refusée')
  FROM unnest(ARRAY['WALLET_REFUND', 'LATE_CLAIM', 'LATE_CHARGEBACK']) a;
SELECT is(pg_temp.code(format($$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, 'ADJUSTMENT', '{}', %L)$$, pg_temp.id('104a01'), pg_temp.id('104aa1'))), NULL,
  'approval_request.action ADJUSTMENT (conservée) : acceptée');
SELECT is(pg_temp.code(format($$INSERT INTO anomaly (operator_id, ledger_id, kind, amount) VALUES (%L, %L, %L, 10)$$,
  pg_temp.id('104a01'), pg_temp.lg((SELECT w FROM ev)), k)), '23514', 'anomaly.kind ' || k || ' : refusée')
  FROM unnest(ARRAY['LATE_CHARGEBACK', 'CASH_TOPUP_OVER_LIMIT']) k;
SELECT is(pg_temp.code(format($$INSERT INTO anomaly (operator_id, ledger_id, kind, amount) VALUES (%L, %L, 'CASH_DIFF', 10)$$,
  pg_temp.id('104a01'), pg_temp.lg((SELECT w FROM ev)))), NULL, 'anomaly.kind CASH_DIFF (conservée) : acceptée');
SELECT is(pg_temp.code(format($$INSERT INTO otp_challenge (operator_id, phone, channel, code_hash, client_ref, expires_at,
  purpose, subject_id) VALUES (%L, '+221770000001', 'SMS', %L, 'x', now() + interval '5 minutes', 'REFUND_HOLDER', %L)$$,
  pg_temp.id('104a01'), decode(repeat('ab', 32), 'hex'), pg_temp.id('104aa1'))), '23514', 'otp_challenge.purpose REFUND_HOLDER : refusée');
SELECT is(pg_temp.code(format($$INSERT INTO otp_challenge (operator_id, phone, channel, code_hash, client_ref, expires_at)
  VALUES (%L, '+221770000001', 'SMS', %L, 'x', now() + interval '5 minutes')$$,
  pg_temp.id('104a01'), decode(repeat('ab', 32), 'hex'))), NULL, 'otp_challenge.purpose LOGIN (conservée) : acceptée');
SELECT is(pg_temp.code($$INSERT INTO jurisdiction_profile (country_code, version, valid_from, breakage_destination)
  VALUES ('SN', 1040105, '2026-01-01', 'NONE')$$), '23514', 'breakage_destination NONE : refusée');
SELECT is(pg_temp.code($$INSERT INTO jurisdiction_profile (country_code, version, valid_from, breakage_destination)
  VALUES ('SN', 1040106, '2026-01-01', 'LEGAL_ACCOUNT')$$), NULL, 'breakage_destination LEGAL_ACCOUNT (conservée) : acceptée');
-- event_jurisdiction_bounds ne refuse pas une échéance de remboursement nulle (colonne gardée, plus lue)
SELECT is(pg_temp.code(format($$UPDATE event SET refund_deadline = NULL, ends_at = now() WHERE id = %L$$, (SELECT w FROM ev))),
  NULL, 'event_jurisdiction_bounds : une échéance de remboursement nulle n''est pas refusée');

-- ===== 5. Cycle de l'événement : SETTLING -> CLOSED, six étapes, la casse d'abord ===============================
-- 6. Borne : aucune transition ne cite plus REFUND_WINDOW
SELECT is((SELECT count(*)::int FROM event_status_transition WHERE from_status = 'REFUND_WINDOW' OR to_status = 'REFUND_WINDOW'), 0,
  'aucune ligne de event_status_transition ne cite REFUND_WINDOW');
SELECT is((SELECT count(*)::int FROM event_status_transition WHERE from_status = 'SETTLING' AND to_status = 'CLOSED'), 1,
  'SETTLING -> CLOSED prévu');
SELECT is((SELECT count(*)::int FROM event_status_transition), 5, 'cinq transitions : DRAFT, LIVE, CLOSING, RECONCILING, SETTLING');
SELECT is((SELECT count(*)::int FROM pg_enum WHERE enumtypid = 'event_status'::regtype AND enumlabel = 'REFUND_WINDOW'), 1,
  'la valeur REFUND_WINDOW reste dans l''enum (historique, C-001)');

CREATE FUNCTION pg_temp.setst(p_event uuid, p_st event_status) RETURNS void LANGUAGE sql AS
  $$ UPDATE event SET status = p_st WHERE id = p_event $$;
CREATE FUNCTION pg_temp.go(p_event uuid, p_to event_status) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_event_status(p_event, p_to, pg_temp.id('104aa1'));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.step(p_event uuid, p_step text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM record_closing_step(p_event, p_step, 'NOT_APPLICABLE', '{}', '{}', pg_temp.id('104aa1'));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;

SELECT pg_temp.setst((SELECT s FROM ev), 'SETTLING');
SELECT is(pg_temp.go((SELECT s FROM ev), 'REFUND_WINDOW'), 'CL018', 'SETTLING -> REFUND_WINDOW : CL018');
SELECT is(pg_temp.go((SELECT s FROM ev), 'CLOSED'), 'CL019', 'SETTLING -> CLOSED sans étape : CL019');
SELECT is((SELECT count(*)::int FROM event_transition_conditions((SELECT s FROM ev), 'CLOSED')
            WHERE code = 'REFUND_DEADLINE_REACHED'), 0, 'plus de condition REFUND_DEADLINE_REACHED');
SELECT is((SELECT met FROM event_transition_conditions((SELECT s FROM ev), 'CLOSED') WHERE code = 'CLOSING_STEPS_DONE'),
  false, 'CLOSING_STEPS_DONE non remplie sans étape');
-- ordre : la casse d'abord ; une étape ne passe pas devant la précédente
SELECT is(pg_temp.step((SELECT s FROM ev), 'DEPOSIT_FORFEIT'), 'CL019', 'DEPOSIT_FORFEIT avant BREAKAGE : CL019');
SELECT is(pg_temp.step((SELECT s FROM ev), 'PITCH_FEES'), 'CL019', 'PITCH_FEES avant BREAKAGE : CL019');
SELECT is(pg_temp.step((SELECT s FROM ev), 'OPERATOR_FEE_REGULARIZATION'), 'CL047', 'OPERATOR_FEE_REGULARIZATION : CL047');
SELECT is(pg_temp.step((SELECT s FROM ev), 'BREAKAGE'), 'OK', 'BREAKAGE en première étape : acceptée');
SELECT is(pg_temp.go((SELECT s FROM ev), 'CLOSED'), 'CL019', 'SETTLING -> CLOSED avec une étape sur six : CL019');
SELECT is(pg_temp.step((SELECT s FROM ev), 'DEPOSIT_FORFEIT'), 'OK', 'DEPOSIT_FORFEIT : acceptée');
SELECT is(pg_temp.step((SELECT s FROM ev), 'PROMO_EXPIRY'), 'OK', 'PROMO_EXPIRY : acceptée');
SELECT is(pg_temp.step((SELECT s FROM ev), 'PITCH_FEES'), 'OK', 'PITCH_FEES : acceptée');
SELECT is(pg_temp.step((SELECT s FROM ev), 'OPERATOR_FEE'), 'OK', 'OPERATOR_FEE : acceptée');
SELECT is(pg_temp.go((SELECT s FROM ev), 'CLOSED'), 'CL019', 'SETTLING -> CLOSED avec cinq étapes sur six : CL019');
SELECT is(pg_temp.step((SELECT s FROM ev), 'PLATFORM_FEE'), 'OK', 'PLATFORM_FEE : acceptée');
SELECT is((SELECT met FROM event_transition_conditions((SELECT s FROM ev), 'CLOSED') WHERE code = 'CLOSING_STEPS_DONE'),
  true, 'six étapes faites : CLOSING_STEPS_DONE remplie');
SELECT is(pg_temp.go((SELECT s FROM ev), 'CLOSED'), 'OK', 'SETTLING -> CLOSED avec six étapes et positions soldées : accepté');
SELECT is((SELECT status::text FROM event WHERE id = (SELECT s FROM ev)), 'CLOSED', 'événement CLOSED');
SELECT is((SELECT status FROM ledger WHERE id = pg_temp.lg((SELECT s FROM ev))), 'LOCKED', 'grand livre LOCKED à la clôture');
SELECT is((SELECT late_claims_until FROM ledger WHERE id = pg_temp.lg((SELECT s FROM ev))), NULL,
  'late_claims_until nul après lock_settled_ledger');
-- étape hors SETTLING : CL019 (une étape à chaque phase antérieure)
SELECT is(pg_temp.step((SELECT ph FROM ev), 'BREAKAGE') || '/' || (SELECT string_agg(r, ',') FROM (
  SELECT pg_temp.setst((SELECT ph FROM ev), st) AS x, pg_temp.step((SELECT ph FROM ev), 'BREAKAGE') AS r
    FROM unnest(ARRAY['LIVE', 'CLOSING', 'RECONCILING', 'REFUND_WINDOW', 'CLOSED']::event_status[]) st) q),
  'CL019/CL019,CL019,CL019,CL019,CL019', 'étape de clôture hors SETTLING : CL019 à chaque statut');
SELECT pg_temp.setst((SELECT ph FROM ev), 'SETTLING');
SELECT is(pg_temp.step((SELECT ph FROM ev), 'BREAKAGE'), 'OK', 'témoin : la même étape passe en SETTLING');

SELECT * FROM finish();
ROLLBACK;
