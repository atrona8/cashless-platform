-- IBAN toujours sous enveloppe : payout (migration 0093 ; mission durcissements-serveur, lot WP02 ;
-- FR-012) — pgTAP. Les cas refund_request sont retirés avec la table (0105, mission B).
-- Lancer depuis packages/ledger-sql : pg_prove -d <base> tests/tests_iban_sealed.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;

INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('93a001'), 'OPERATOR', 'Prestataire A', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('93b001'), 'ORGANIZER', pg_temp.id('93a001'), 'Organisateur A');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('93d001'), 'SN', 930093, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder)
VALUES (pg_temp.id('93e001'), pg_temp.id('93a001'), pg_temp.id('93b001'), 'Événement A', 'XOF',
        'Africa/Dakar', pg_temp.id('93d001'), 'ORGANIZER');
SELECT set_config('app.operator_id', pg_temp.id('93a001')::text, true);
SELECT open_event_ledger(pg_temp.id('93e001'));
CREATE TEMP TABLE fx AS
  SELECT (SELECT id FROM ledger WHERE scope_id = pg_temp.id('93e001')) AS la;

-- 1. Métadonnées
SELECT is((SELECT convalidated FROM pg_constraint WHERE conname = 'payout_iban_sealed'), false,
  'payout_iban_sealed est NOT VALID');

-- 2. payout : transaction d'initiation en fixture, puis lignes complètes
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key,
                                 request_hash, occurred_at, source, created_by, approved_by)
VALUES (pg_temp.id('93aa01'), pg_temp.id('93a001'), (SELECT la FROM fx), pg_temp.id('93e001'),
        'ADJUSTMENT', 'bo:p1', 'h', now(), 'BACKOFFICE', pg_temp.id('93aaa1'),
        pg_temp.id('93aaa2'));
CREATE FUNCTION pg_temp.po(p_iban text) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status,
                      initiated_by, approved_by, initiated_tx_id, iban)
  VALUES (pg_temp.id('93a001'), (SELECT la FROM fx), pg_temp.id('93b001'), 10, 'BANK_TRANSFER',
          'INITIATED', pg_temp.id('93aaa1'), pg_temp.id('93aaa2'), pg_temp.id('93aa01'), p_iban)
  RETURNING id
$$;
SELECT throws_ok($q$SELECT pg_temp.po('SN08SN0100152000048500003035')$q$, '23514',
  'new row for relation "payout" violates check constraint "payout_iban_sealed"',
  'payout : IBAN en clair refusé');
SELECT throws_ok($q$SELECT pg_temp.po('enc:v2:k1:AAAA')$q$, '23514', NULL,
  'payout : enc:v2: refusé');
SELECT throws_ok($q$SELECT pg_temp.po('ENC:V1:k1:AAAA')$q$, '23514', NULL,
  'payout : ENC:V1: refusé');
SELECT throws_ok($q$SELECT pg_temp.po(' enc:v1:k1:AAAA')$q$, '23514', NULL,
  'payout : espace avant l''enveloppe refusé');
SELECT lives_ok($q$SELECT pg_temp.po('enc:v1:k1:AAAA')$q$, 'payout : enc:v1:k1:AAAA accepté');
SELECT lives_ok($q$INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method,
    status, initiated_by, approved_by, initiated_tx_id, msisdn)
  VALUES (pg_temp.id('93a001'), (SELECT la FROM fx), pg_temp.id('93b001'), 10, 'WAVE',
          'INITIATED', pg_temp.id('93aaa1'), pg_temp.id('93aaa2'), pg_temp.id('93aa01'),
          '+221770000093')$q$,
  'payout : NULL (versement mobile sans IBAN) accepté');

-- 3. Mutation (NFR-004) : sans la contrainte, l'IBAN en clair passe
ALTER TABLE payout DROP CONSTRAINT payout_iban_sealed;
SELECT lives_ok($q$SELECT pg_temp.po('SN08SN0100152000048500003036')$q$,
  'MUTATION : sans payout_iban_sealed, l''IBAN en clair passe');

SELECT * FROM finish();
ROLLBACK;
