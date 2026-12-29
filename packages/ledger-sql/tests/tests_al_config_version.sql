-- Version de configuration et règle de frais gardées (mission AL, WP05, migration 0152 ; FR-008) —
-- écrit à la main. Lancer depuis packages/ledger-sql : pg_prove -d <base>
-- tests/tests_al_config_version.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(17);

\ir _platform_party.sql
SET app.operator_id = '00000000-0000-0000-0000-000000152001';
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-000000152001','OPERATOR','Prestataire','SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
 ('00000000-0000-0000-0000-000000152011','ORGANIZER','00000000-0000-0000-0000-000000152001','Organisateur','SN',NULL),
 ('00000000-0000-0000-0000-000000152021','MERCHANT','00000000-0000-0000-0000-000000152001','Commerçant','SN',
  '00000000-0000-0000-0000-000000152011');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
    VALUES
 ('00000000-0000-0000-0000-000000152041','SN',15201,'2026-01-01','ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
    funds_holder)
SELECT ('00000000-0000-0000-0000-00000015206' || n)::uuid, '00000000-0000-0000-0000-000000152001',
       '00000000-0000-0000-0000-000000152011', 'Événement ' || n, 'XOF', 'Africa/Dakar',
       '00000000-0000-0000-0000-000000152041', 'ORGANIZER'
  FROM generate_series(1, 2) n;
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type) VALUES
 ('00000000-0000-0000-0000-000000152071','00000000-0000-0000-0000-000000152001',
  '00000000-0000-0000-0000-000000152061','00000000-0000-0000-0000-000000152021','EXTERNAL');
-- Le second événement a déjà sa version : l'ouverture n'en ajoute pas.
INSERT INTO config_version (operator_id, scope_type, scope_id, valid_from, settings) VALUES
 ('00000000-0000-0000-0000-000000152001','EVENT','00000000-0000-0000-0000-000000152062','2026-01-01','{}');
SELECT open_event_ledger(id) FROM event WHERE id::text LIKE '%15206_';

CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_id = '00000000-0000-0000-0000-000000152061' $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
CREATE FUNCTION pg_temp.ln(p_code text, p_amount bigint, p_rule uuid DEFAULT NULL) RETURNS jsonb
    LANGUAGE sql AS
  $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_code), 'amount', p_amount, 'fee_rule_id',
      p_rule) $$;
-- Écriture puis contrôles différés, comme au COMMIT.
CREATE FUNCTION pg_temp.post(p_type text, p_key text, p_lines jsonb, p_at timestamptz DEFAULT
    clock_timestamp(),
                             p_version uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE tx uuid;
BEGIN
  SET CONSTRAINTS ALL DEFERRED;
  tx := post_transaction(pg_temp.lg(), p_type, p_key, p_at, 'ONLINE', p_lines, NULL, NULL, NULL,
      NULL, p_version);
  SET CONSTRAINTS ALL IMMEDIATE;
  RETURN tx;
END $$;
CREATE FUNCTION pg_temp.version_of(p_key text) RETURNS int LANGUAGE sql AS
  $$ SELECT c.version FROM journal_transaction t JOIN config_version c ON c.id = t.config_version_id
      WHERE t.idempotency_key = p_key $$;

SELECT results_eq(
  $$ SELECT scope_id::text, count(*)::int FROM config_version WHERE scope_id::text LIKE '%15206_'
      GROUP BY scope_id ORDER BY 1 $$,
  $$ VALUES ('00000000-0000-0000-0000-000000152061', 1), ('00000000-0000-0000-0000-000000152062', 1)
      $$,
  'ouverture : une version par événement, aucune ajoutée à celui qui en a une');

-- Une version écrite après l'ouverture, à sa date, est acceptée et prend le pas.
INSERT INTO config_version (operator_id, scope_type, scope_id, valid_from, settings) VALUES
 ('00000000-0000-0000-0000-000000152001','EVENT','00000000-0000-0000-0000-000000152061','2026-06-01','{}');

-- Versions ----------------------------------------------------------------------------------------
SELECT lives_ok($$ SELECT pg_temp.post('PURCHASE', 'v:now',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln('L-ORG-PLACE', -100))) $$,
  'vente sans version donnée : acceptée');
SELECT is(pg_temp.version_of('v:now'), 2, 'vente : version en vigueur à sa date');
SELECT pg_temp.post('PURCHASE', 'v:old',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln('L-ORG-PLACE', -100)), '1960-01-01');
SELECT is(pg_temp.version_of('v:old'), 1, 'opération antérieure à toute version : la première');
SELECT pg_temp.post('CASH_DEPOSIT', 'v:other',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln('L-ORG-PLACE', -100)));
SELECT is((SELECT config_version_id FROM journal_transaction WHERE idempotency_key = 'v:other'),
    NULL,
  'un autre type n''est pas concerné');

-- Sans aucune version (grand livre monté avant son événement) : refus, pour chacun des quatre
-- types.
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES ('00000000-0000-0000-0000-0000001520f0','00000000-0000-0000-0000-000000152001','EVENT',
        '00000000-0000-0000-0000-000000152069','XOF', pg_temp.plt(), pg_temp.plt());
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
    funds_holder)
VALUES ('00000000-0000-0000-0000-000000152069','00000000-0000-0000-0000-000000152001',
        '00000000-0000-0000-0000-000000152011','Sans version','XOF','Africa/Dakar',
        '00000000-0000-0000-0000-000000152041','ORGANIZER');
SELECT throws_ok(format($$ INSERT INTO journal_transaction (operator_id, ledger_id, type,
    idempotency_key,
    request_hash, occurred_at, source)
  VALUES ('00000000-0000-0000-0000-000000152001','00000000-0000-0000-0000-0000001520f0', %L, %L,
      'h', now(),
          'ONLINE') $$, t, 'none:' || t), 'CL001',
              'Vente ou recharge sans version de configuration',
  t || ' sans version : refusé')
  FROM unnest(ARRAY['TOPUP','TOPUP_CASH','TOPUP_OTHER','PURCHASE']) t;

-- Règle de frais ----------------------------------------------------------------------------------
INSERT INTO fee_rule (id, operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
    basis, rate_bps,
                      trigger, valid_from) VALUES
 ('00000000-0000-0000-0000-000000152091','00000000-0000-0000-0000-000000152001','PARTICIPATION',
  '00000000-0000-0000-0000-000000152071','MERCHANT','ORG_COM','SALE_AMOUNT',1000,'REALTIME','2026-01-01');

SELECT throws_ok($$ SELECT pg_temp.post('PURCHASE', 'f:none',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln('L-ORG-COM', -100))) $$,
  'CL001', 'Ligne de frais sans règle de frais (PURCHASE, ORG_COM)',
      'commission sans règle : refusée');
SELECT lives_ok($$ SELECT pg_temp.post('PURCHASE', 'f:rule',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100),
                    pg_temp.ln('L-ORG-COM', -100, '00000000-0000-0000-0000-000000152091'))) $$,
  'commission avec sa règle : acceptée');
SELECT throws_ok(format($$ SELECT pg_temp.post(%L, %L,
    jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln(%L, -100))) $$, t, 'f:' || t || c,
        c),
  'CL001', format('Ligne de frais sans règle de frais (%s, %s)', t, p), t || ' sur ' || c ||
      ' sans règle : refusé')
  FROM (VALUES ('TOPUP','L-ORG-FFEST','ORG_FFEST'), ('TOPUP','L-ORG-FPSP','ORG_FPSP'),
               ('ACTIVATION_FEE','L-ORG-FFEST','ORG_FFEST'),
                   ('OPERATOR_FEE','L-ORG-FPREST','ORG_FPREST'),
               ('PLATFORM_FEE','L-PLT-REDEV','PLT_REDEV')) v(t, c, p);
SELECT lives_ok($$ SELECT pg_temp.post('PITCH_FEE', 'f:pitch',
  jsonb_build_array(pg_temp.ln('L-ORG-PROMO', 100), pg_temp.ln('L-ORG-PLACE', -100))) $$,
  'droits de place : sans règle, ils viennent de la participation');

SELECT * FROM finish();
ROLLBACK;
