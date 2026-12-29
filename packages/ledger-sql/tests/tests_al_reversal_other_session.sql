-- Un achat « Autre » ne s'annule que pendant sa session de caisse (migration 0163, mission AL, lot
-- WP22 ; ADR-447) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent.
-- Fermeture tenue en même temps qu'une annulation (deux sessions réelles) :
-- apps/api/test/integration/cash-sessions/stale-count.spec.ts.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE ROLE t164_app IN ROLE cashless_app;

INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('164a01'), 'OPERATOR', 'Prestataire 0163 caisse', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('164b01'), 'ORGANIZER', pg_temp.id('164a01'), 'Organisateur', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('164c01'), 'SN', 164001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status, ends_at)
VALUES (pg_temp.id('164d01'), pg_temp.id('164a01'), pg_temp.id('164b01'), 'Événement', 'XOF',
        'Africa/Dakar', pg_temp.id('164c01'), 'ORGANIZER', 'LIVE', clock_timestamp());
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id('164a01'), 'https://idp.test', 's' || u, u || '@test', u
  FROM unnest(ARRAY['164e01', '164e02']) u;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('164e01'), 'CASHIER', 'EVENT', pg_temp.id('164d01'), NULL),
       (pg_temp.id('164e02'), 'SUPERVISOR', 'EVENT', pg_temp.id('164d01'), NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('164f01'), pg_temp.id('164a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('164d01'),
        'C0164-01');
SELECT set_config('app.operator_id', pg_temp.id('164a01')::text, true);
SELECT open_event_ledger(pg_temp.id('164d01')), open_event_wallet(pg_temp.id('164d01'));
CREATE TEMP TABLE sess AS SELECT s.cash_session_id AS id, s.ledger_id
  FROM open_cash_session(pg_temp.id('164f01'), pg_temp.id('164e01')) s;
SELECT ensure_other_payment_account((SELECT ledger_id FROM sess), 'WAVE');
CREATE TEMP TABLE buy (k text PRIMARY KEY, tx uuid, session_id uuid);
GRANT SELECT ON sess, buy TO t164_app;

CREATE FUNCTION pg_temp.ln(p_code text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id, 'amount', p_amount) FROM account a
   WHERE a.ledger_id = (SELECT ledger_id FROM sess)
     AND (a.code = p_code OR (p_code = 'WALLET' AND a.purpose = 'WALLET_PAID')) $$;
-- Achat « Autre » WAVE dans la session courante : écriture puis other_payment.
CREATE FUNCTION pg_temp.achat(p_key text, p_amount bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_tx uuid;
BEGIN
  v_tx := post_transaction((SELECT ledger_id FROM sess), 'TOPUP_OTHER', p_key, clock_timestamp(),
    'ONLINE', jsonb_build_array(pg_temp.ln('A-AUTRE-WAVE', p_amount),
      pg_temp.ln('C-CONVERSION', -p_amount), pg_temp.ln('C-CONVERSION', p_amount),
      pg_temp.ln('WALLET', -p_amount)), pg_temp.id('164d01'));
  PERFORM record_other_payment(gen_random_uuid(), v_tx, (SELECT id FROM sess), 'WAVE', p_amount,
    NULL, NULL, NULL, NULL, pg_temp.id('164e01'));
  INSERT INTO buy VALUES (p_key, v_tx, (SELECT id FROM sess));
END $$;
-- Annulation exacte, contrôle du COMMIT compris : « OK » ou le code d'erreur.
CREATE FUNCTION pg_temp.annule(p_key text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM post_transaction((SELECT ledger_id FROM sess), 'REVERSAL', 'rv:' || p_key,
    clock_timestamp(), 'ONLINE', (SELECT jsonb_agg(jsonb_build_object('account_id', account_id,
      'amount', -amount)) FROM posting p JOIN buy b ON b.tx = p.transaction_id WHERE b.k = p_key),
    pg_temp.id('164d01'), (SELECT tx FROM buy WHERE k = p_key));
  SET CONSTRAINTS manual_transaction_reversal_commit_guard IMMEDIATE;
  SET CONSTRAINTS manual_transaction_reversal_commit_guard DEFERRED;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Ferme la session courante, tout déclaré, puis en ouvre une neuve.
CREATE FUNCTION pg_temp.ferme() RETURNS text LANGUAGE plpgsql AS $$
DECLARE s uuid := (SELECT id FROM sess); c int; w bigint; t uuid;
BEGIN
  SELECT expected INTO w FROM cash_session_other_totals(s);
  c := count_cash_session(s, 0, pg_temp.id('164e01'), pg_temp.id('164f01'));
  PERFORM record_other_counts(s, c, pg_temp.id('164e01'),
    jsonb_build_array(jsonb_build_object('other_method', 'WAVE', 'amount', w)));
  PERFORM begin_cash_close(s, pg_temp.id('164e02'));
  t := post_transaction((SELECT ledger_id FROM sess), 'CASH_CLOSE', 'cash-close:' || s,
    clock_timestamp(), 'ONLINE', jsonb_build_array(pg_temp.ln('A-TRANSIT', w),
      pg_temp.ln('A-AUTRE-WAVE', -w)));
  PERFORM finish_cash_close(s, pg_temp.id('164e02'), t);
  UPDATE sess SET id = (SELECT o.cash_session_id
    FROM open_cash_session(pg_temp.id('164f01'), pg_temp.id('164e01')) o);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
-- 1. Pendant OPEN : admise.
SELECT pg_temp.achat('ouverte', 500);
SET ROLE t164_app;
SELECT is(pg_temp.annule('ouverte'), 'OK', 'session ouverte : annulation admise');
RESET ROLE;

-- 2. Pendant CLOSING (begin_cash_close passé, finish_cash_close pas encore) : refusée.
SELECT pg_temp.achat('fermeture', 200);
SAVEPOINT closing;
SELECT record_other_counts(id, count_cash_session(id, 0, pg_temp.id('164e01'),
    pg_temp.id('164f01')), pg_temp.id('164e01'),
  '[{"other_method": "WAVE", "amount": 200}]'::jsonb) FROM sess;
SELECT begin_cash_close(id, pg_temp.id('164e02')) FROM sess;
SELECT is((SELECT status FROM cash_session WHERE cash_session_id = (SELECT id FROM sess)),
  'CLOSING', 'session en fermeture');
SET ROLE t164_app;
SELECT is(pg_temp.annule('fermeture'), 'CL029', 'session en fermeture : annulation refusée');
RESET ROLE;
ROLLBACK TO closing;

-- 3. Scénario du relecteur : session 1 (700 et 200) fermée, annulation, session 2 (900).
SELECT pg_temp.achat('s1', 700);
SELECT is(pg_temp.ferme(), 'OK', 'session 1 fermée');
-- A-AUTRE-WAVE est partagé : les 900 de la session 2 couvriraient l'annulation des 700.
SELECT pg_temp.achat('s2', 900);
SET ROLE t164_app;
SELECT is(pg_temp.annule('s1'), 'CL029', 'session fermée : annulation refusée');
RESET ROLE;
SELECT is(pg_temp.ferme(), 'OK', 'session 2 ferme');
SELECT is((SELECT outstanding FROM desk_debt WHERE ledger_id = (SELECT ledger_id FROM sess)),
  1800::bigint,
  'la dette du guichet compte les achats non annulés');

SELECT * FROM finish();
ROLLBACK;
