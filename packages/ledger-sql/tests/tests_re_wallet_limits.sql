-- Plafonds sur le net des recharges annulées (migration 0165, mission RE, lot WP02 ; SPEC §6.3,
-- §11.2, ADR-475) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : plafonds.
-- Seuls comptent hors plafond : une recharge annulée, et celle que vise une correction en cours de
-- la transaction courante, laquelle ne survit pas au COMMIT.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE ROLE t165_app IN ROLE cashless_app;

-- Deux partenaires. Un événement LIVE chez A.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('165a01'), 'OPERATOR', 'Partenaire A 0165', 'SN'),
  (pg_temp.id('165a02'), 'OPERATOR', 'Partenaire B 0165', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
  (pg_temp.id('165b01'), 'ORGANIZER', pg_temp.id('165a01'), 'Organisateur A', 'SN');
-- Plafonds : solde 100 000, recharges du mois 150 000.
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
  max_wallet_balance, unidentified_max_balance, identified_monthly_limit,
  unidentified_monthly_limit)
VALUES (pg_temp.id('165d01'), 'SN', 165002, '2026-01-01', 'ORGANIZER', 100000, 100000, 150000,
  150000);
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder)
VALUES (pg_temp.id('165e01'), pg_temp.id('165a01'), pg_temp.id('165b01'), 'Événement 0165', 'XOF',
        'Africa/Dakar', pg_temp.id('165d01'), 'ORGANIZER');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
SELECT open_event_ledger(pg_temp.id('165e01'));
SET LOCAL session_replication_role = replica;
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('165e01');
SET LOCAL session_replication_role = origin;
CREATE TEMP TABLE lg AS SELECT id FROM ledger WHERE scope_id = pg_temp.id('165e01');

-- Personnes : 1 et 2 caissiers, 3 superviseur, 4 superviseur retiré plus tard, 5 superviseur qui
-- tient aussi une caisse.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id('165c0' || i), pg_temp.id('165a01'), 'https://idp.test', 's165c' || i,
       'c' || i || '@test', 'Personne ' || i FROM generate_series(1, 5) i;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id('165c0' || i), r, 'EVENT', pg_temp.id('165e01'), NULL
  FROM (VALUES (1, 'CASHIER'), (2, 'CASHIER'), (3, 'SUPERVISOR'), (4, 'SUPERVISOR'),
               (5, 'SUPERVISOR')) v(i, r);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
SELECT pg_temp.id('165f0' || i), pg_temp.id('165a01'), 'TOPUP', 'TOPUP_DESK',
       pg_temp.id('165e01'), 'C165-0' || i FROM generate_series(1, 3) i;
CREATE TEMP TABLE sess (n int PRIMARY KEY, id uuid, account_id uuid);
INSERT INTO sess SELECT v.n, s.cash_session_id, s.cash_account_id
  FROM (VALUES (1, '165f01', '165c01'), (2, '165f02', '165c02'), (3, '165f03', '165c05')) v(n, d, c)
  CROSS JOIN LATERAL open_cash_session(pg_temp.id(v.d), pg_temp.id(v.c)) s;
INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side)
SELECT pg_temp.id('165a01'), id, 'L-ESP-A-RENDRE', 'CLAIM', 'CUSTOMER_CASH_DUE', 'C' FROM lg;

-- Portefeuilles et bracelets 1 à 40 ; le bracelet 100+n est un second bracelet du portefeuille n.
CREATE FUNCTION pg_temp.wallet(n int) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO wallet (id, operator_id, ledger_id)
  SELECT pg_temp.id('1651' || n), pg_temp.id('165a01'), id FROM lg;
  INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
  SELECT pg_temp.id('165a01'), id, 'L-WAL-165-' || n, 'CLAIM', 'WALLET_PAID',
         pg_temp.id('1651' || n), 'C' FROM lg;
  INSERT INTO media (id, operator_id, kind, token_hash, wallet_id, status)
  SELECT pg_temp.id('1652' || m), pg_temp.id('165a01'), 'QR',
         decode(md5('165-' || m) || md5('165-' || m), 'hex'), pg_temp.id('1651' || n), 'ACTIVE'
    FROM unnest(ARRAY[n, 100 + n]) m;
END $$;
SET LOCAL session_replication_role = replica;
SELECT pg_temp.wallet(i) FROM generate_series(1, 40) i;
SET LOCAL session_replication_role = origin;

CREATE TEMP TABLE acc AS
  SELECT a.code, a.id, a.wallet_id FROM account a JOIN lg ON lg.id = a.ledger_id;
CREATE TEMP TABLE tx (key text PRIMARY KEY, id uuid);
CREATE TEMP TABLE corr (key text PRIMARY KEY, id uuid);
GRANT SELECT ON lg, sess, acc TO t165_app;
GRANT SELECT, INSERT ON tx, corr TO t165_app;

CREATE FUNCTION pg_temp.tx(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM pg_temp.tx WHERE key = p $$;
CREATE FUNCTION pg_temp.ln(p_account uuid, p_amount bigint) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_build_object('account_id', p_account, 'amount', p_amount) $$;
CREATE FUNCTION pg_temp.a(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM acc WHERE code = p_code $$;
CREATE FUNCTION pg_temp.w(n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT pg_temp.a('L-WAL-165-' || n) $$;
CREATE FUNCTION pg_temp.post(p_type text, p_key text, p_lines jsonb, p_device int, p_media int,
  p_reverses uuid DEFAULT NULL, p_source text DEFAULT 'ONLINE') RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction((SELECT id FROM lg), p_type, p_key, clock_timestamp(), p_source, p_lines,
    pg_temp.id('165e01'), p_reverses, NULL, NULL, NULL, pg_temp.id('165f0' || p_device),
    pg_temp.id('1652' || p_media))
$$;
CREATE FUNCTION pg_temp.cash_lines(p_sess int, p_wallet int, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(
    pg_temp.ln((SELECT account_id FROM sess WHERE n = p_sess), p_amount),
    pg_temp.ln(pg_temp.a('C-CONVERSION'), -p_amount),
    pg_temp.ln(pg_temp.a('C-CONVERSION'), p_amount), pg_temp.ln(pg_temp.w(p_wallet), -p_amount))
$$;
-- Recharge au guichet p_sess (terminal de même numéro), rattachée.
CREATE FUNCTION pg_temp.topup(p_key text, p_wallet int, p_amount bigint, p_sess int DEFAULT 1)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  v := pg_temp.post('TOPUP_CASH', p_key, pg_temp.cash_lines(p_sess, p_wallet, p_amount), p_sess,
                    p_wallet);
  PERFORM attach_cash_tx((SELECT id FROM sess WHERE n = p_sess), v);
  INSERT INTO tx VALUES (p_key, v);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.spend(p_key text, p_wallet int, p_amount bigint) RETURNS uuid
LANGUAGE sql AS $$
  SELECT pg_temp.post('PURCHASE', p_key, jsonb_build_array(pg_temp.ln(pg_temp.w(p_wallet), p_amount),
    pg_temp.ln(pg_temp.a('L-ORG-PLACE'), -p_amount)), 1, p_wallet)
$$;
CREATE FUNCTION pg_temp.mirror(p_tx uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_agg(pg_temp.ln(account_id, -amount) ORDER BY line_no) FROM posting
   WHERE transaction_id = p_tx
$$;
-- Jeton d'approbation consommé, comme l'API : liaison (délivrance) puis usage.
CREATE FUNCTION pg_temp.token(p_jti text, p jsonb DEFAULT '{}') RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_approver uuid := pg_temp.id(coalesce(p ->> 'approver', '165c03'));
  v_act text := coalesce(p ->> 'act', 'correctDeskTopup');
  v_caller uuid := pg_temp.id(coalesce(p ->> 'caller', '165c01'));
BEGIN
  PERFORM approval_token_grant_create(p_jti, v_approver,
    pg_temp.id('165f0' || coalesce(p ->> 'device', '1')), NULL, v_act, repeat('a', 64),
    clock_timestamp() + interval '4 minutes');
  IF coalesce((p ->> 'used')::boolean, true) THEN
    INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_id,
                                    expires_at)
    VALUES (p_jti, pg_temp.id('165a01'), v_act, v_approver, v_caller,
            clock_timestamp() + interval '4 minutes');
  END IF;
  RETURN p_jti;
END $$;
-- begin avec les valeurs d'une demande valide, remplacées par p.
CREATE FUNCTION pg_temp.begin(p_wrong text, p_amount bigint, p jsonb DEFAULT '{}')
RETURNS uuid LANGUAGE sql AS $$
  SELECT begin_cash_topup_correction(pg_temp.tx(p_wrong), p_amount,
    coalesce(p ->> 'reason', 'AMOUNT_ERROR'),
    (SELECT id FROM sess WHERE n = coalesce((p ->> 'sess')::int, 1)),
    pg_temp.id('165f0' || coalesce(p ->> 'device', '1')),
    pg_temp.id('1652' || (p ->> 'media')), pg_temp.id(coalesce(p ->> 'cashier', '165c01')),
    p ->> 'jti', coalesce(p ->> 'hash', repeat('a', 64)))
$$;
-- Parcours complet de l'API puis contrôle du COMMIT. « OK » : tout reste ; sinon rien n'est gardé.
-- p : media (obligatoire), et pour saboter : good (montant de la bonne recharge), good_wallet,
-- good_key, good_tx (écriture existante), rev_key, rev_source, attach (false : annulation non
-- rattachée), plus les champs de begin et de token.
CREATE FUNCTION pg_temp.correct(p_name text, p_wrong text, p_amount bigint, p jsonb)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid; v_good uuid; v_rev uuid; v_media int := (p ->> 'media')::int;
  v_sess int := coalesce((p ->> 'sess')::int, 1); v_wallet int := (p ->> 'media')::int;
  v_jti text := coalesce(p ->> 'jti', 'jti-' || p_name);
BEGIN
  IF p ->> 'jti' IS NULL THEN PERFORM pg_temp.token(v_jti, p -> 'token'); END IF;
  v_id := pg_temp.begin(p_wrong, p_amount, p || jsonb_build_object('jti', v_jti));
  IF p ->> 'good_tx' IS NOT NULL THEN
    v_good := pg_temp.tx(p ->> 'good_tx');
  ELSIF p_amount IS NOT NULL THEN
    v_good := pg_temp.topup(coalesce(p ->> 'good_key', 'cash-topup-correction:' || v_id || ':topup'),
      coalesce((p ->> 'good_wallet')::int, v_wallet), coalesce((p ->> 'good')::bigint, p_amount),
      v_sess);
    INSERT INTO tx VALUES (p_name || ':good', v_good);
  END IF;
  v_rev := pg_temp.post('REVERSAL',
    coalesce(p ->> 'rev_key', 'cash-topup-correction:' || v_id || ':reversal'),
    pg_temp.mirror(pg_temp.tx(p_wrong)), v_sess, v_media, pg_temp.tx(p_wrong),
    coalesce(p ->> 'rev_source', 'ONLINE'));
  IF coalesce((p ->> 'attach')::boolean, true) THEN
    PERFORM attach_cash_tx((SELECT id FROM sess WHERE n = v_sess), v_rev);
  END IF;
  PERFORM finish_cash_topup_correction(v_id, v_rev, v_good);
  SET CONSTRAINTS ALL IMMEDIATE;
  SET CONSTRAINTS ALL DEFERRED;
  INSERT INTO corr VALUES (p_name, v_id);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p; SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED; RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.bal(n int) RETURNS bigint LANGUAGE sql AS
  $$ SELECT -coalesce(sum(amount), 0)::bigint FROM posting WHERE account_id = pg_temp.w(n) $$;
CREATE FUNCTION pg_temp.cash(n int DEFAULT 1) RETURNS bigint LANGUAGE sql AS $$
  SELECT coalesce(sum(amount), 0)::bigint FROM posting
   WHERE account_id = (SELECT account_id FROM sess WHERE sess.n = $1) $$;
CREATE FUNCTION pg_temp.count_rows() RETURNS text LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM journal_transaction) || '/' || (SELECT count(*) FROM posting) || '/'
    || (SELECT count(*) FROM cash_topup_correction) || '/' || (SELECT count(*) FROM cash_session_tx)
$$;

CREATE FUNCTION pg_temp.other_lines(p_wallet int, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(
    pg_temp.ln((SELECT id FROM account WHERE ledger_id = (SELECT id FROM lg)
                  AND code = 'A-AUTRE-WAVE'), p_amount),
    pg_temp.ln(pg_temp.a('C-CONVERSION'), -p_amount),
    pg_temp.ln(pg_temp.a('C-CONVERSION'), p_amount), pg_temp.ln(pg_temp.w(p_wallet), -p_amount))
$$;

CREATE FUNCTION pg_temp.try_topup(p_key text, p_wallet int, p_amount bigint) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT pg_temp.topup(%L, %s, %s)', p_key, p_wallet, p_amount))
$$;
-- Marge de recharge, lue puis relâchée.
CREATE FUNCTION pg_temp.room(n int) RETURNS bigint LANGUAGE sql AS $$
  SELECT wallet_topup_headroom(pg_temp.id('1651' || n), clock_timestamp()) $$;
CREATE FUNCTION pg_temp.open(p_wrong text, p_amount bigint, p_media int) RETURNS uuid
LANGUAGE sql AS $$
  SELECT pg_temp.begin(p_wrong, p_amount,
    jsonb_build_object('media', p_media, 'jti', pg_temp.token('j-' || p_wrong || p_media)))
$$;

SET ROLE t165_app;

-- 1. Correction d'une recharge au plafond : la bonne recharge passe --------------------------------
SELECT is(pg_temp.try_topup('a', 1, 100000), 'OK', 'recharge au plafond de solde');
SELECT is(pg_temp.try_topup('a2', 1, 1), 'CL008', 'témoin : une recharge de plus est refusée');
SELECT is(pg_temp.correct('ka', 'a', 90000, '{"media":1}'), 'OK',
  'corrigée à 90 000 : ni le solde ni le mois ne comptent les 100 000');
SELECT is(pg_temp.room(1), 10000::bigint, 'marge après correction');
SELECT is(pg_temp.try_topup('a3', 1, 10001), 'CL008', 'plafond de solde sur le net');
SELECT is(pg_temp.try_topup('a4', 1, 10000), 'OK', 'jusqu''au plafond');

-- 2. Mois : la recharge annulée ne compte plus -----------------------------------------------------
SELECT is(pg_temp.try_topup('b', 2, 100000), 'OK', 'recharge de 100 000');
SELECT is(pg_temp.correct('kb', 'b', NULL, '{"media":2}'), 'OK', 'annulée');
SELECT is(pg_temp.room(2), 100000::bigint, 'marge entière');
SELECT is(pg_temp.try_topup('b2', 2, 100000), 'OK', 'mois : 100 000 comptés, pas 200 000');
SELECT ok(pg_temp.spend('sb', 2, 100000) IS NOT NULL, 'dépensés');
SELECT is(pg_temp.try_topup('b3', 2, 50001), 'CL009', 'mois : la recharge gardée compte toujours');
SELECT is(pg_temp.room(2), 50000::bigint, 'marge du mois');
SELECT is(pg_temp.try_topup('b4', 2, 50000), 'OK', 'mois : 150 000 net');

-- 3. Correction ouverte puis abandonnée ------------------------------------------------------------
SELECT is(pg_temp.try_topup('c', 3, 100000), 'OK', 'recharge au plafond');
-- Ouverte, recharge au-delà du plafond brut, jamais complétée : le COMMIT refuse tout.
SAVEPOINT abandon;
SELECT ok(pg_temp.open('c', NULL, 3) IS NOT NULL, 'correction ouverte');
SELECT is(pg_temp.room(3), 100000::bigint, 'dans la transaction, la recharge visée est ignorée');
SELECT ok(pg_temp.topup('c2', 3, 100000) IS NOT NULL, 'recharge admise tant qu''elle est en cours');
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001', NULL,
  'et la transaction entière est refusée à la validation');
ROLLBACK TO abandon;
SELECT is(pg_temp.try_topup('c3', 3, 1), 'CL008', 'après annulation : plafond intact');
-- begin annulé par un point de reprise : plus rien n'est ignoré.
SAVEPOINT avant_begin;
SELECT ok(pg_temp.open('c', NULL, 3) IS NOT NULL, 'correction ouverte');
ROLLBACK TO avant_begin;
SELECT is(pg_temp.try_topup('c4', 3, 1), 'CL008', 'begin annulé : plafond de solde appliqué');
SELECT is(pg_temp.room(3), 0::bigint, 'begin annulé : marge nulle');
-- begin et recharge dans une sous-transaction relâchée : toujours refusé au COMMIT.
SAVEPOINT relachee;
SAVEPOINT interne;
SELECT ok(pg_temp.open('c', NULL, 3) IS NOT NULL, 'ouverte en sous-transaction');
SELECT ok(pg_temp.topup('c5', 3, 100000) IS NOT NULL, 'recharge');
RELEASE interne;
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001', NULL, 'relâchée : toujours refusée');
ROLLBACK TO relachee;
-- La correction d'un portefeuille n'ouvre rien aux autres.
SELECT is(pg_temp.try_topup('e', 4, 100000), 'OK', 'autre portefeuille au plafond');
SAVEPOINT autre;
SELECT ok(pg_temp.open('c', NULL, 3) IS NOT NULL, 'correction ouverte sur le troisième');
SELECT is(pg_temp.try_topup('e2', 4, 1), 'CL008', 'le quatrième reste plafonné');
ROLLBACK TO autre;
-- Pendant la correction, le plafond se juge sur le net : pas plus que sans la recharge visée.
SAVEPOINT net;
SELECT ok(pg_temp.open('c', 90000, 3) IS NOT NULL, 'correction à 90 000 ouverte');
SELECT ok(pg_temp.topup('c6', 3, 90000) IS NOT NULL, 'bonne recharge');
SELECT is(pg_temp.try_topup('c7', 3, 10001), 'CL008', 'aucune recharge de plus au-delà du net');
ROLLBACK TO net;

-- Annulation écrite avant finish : le solde a déjà baissé, la recharge visée ne se déduit plus.
SAVEPOINT annulee_avant;
SELECT ok(pg_temp.open('c', NULL, 3) IS NOT NULL, 'annulation ouverte');
INSERT INTO tx SELECT 'c:rev', pg_temp.post('REVERSAL', 'cash-topup-correction:' || k.id
    || ':reversal', pg_temp.mirror(pg_temp.tx('c')), 1, 3, pg_temp.tx('c'))
  FROM cash_topup_correction k WHERE k.wrong_tx_id = pg_temp.tx('c');
SELECT attach_cash_tx((SELECT id FROM sess WHERE n = 1), pg_temp.tx('c:rev'));
SELECT is(pg_temp.room(3), 100000::bigint, 'annulée avant finish : marge simple, pas double');
SELECT throws_ok($$SELECT pg_temp.topup('c8', 3, 100001)$$, 'CL008', NULL,
  'annulée avant finish : plafond de solde tenu');
SELECT finish_cash_topup_correction(k.id, pg_temp.tx('c:rev'), NULL)
  FROM cash_topup_correction k WHERE k.wrong_tx_id = pg_temp.tx('c');
SELECT lives_ok('SET CONSTRAINTS ALL IMMEDIATE', 'et la correction reste valable');
ROLLBACK TO annulee_avant;
SET CONSTRAINTS ALL DEFERRED;

-- 4. Achat « Autre » annulé : même règle -----------------------------------------------------------
SELECT ensure_other_payment_account((SELECT id FROM lg), 'WAVE');
INSERT INTO tx SELECT 'o', pg_temp.post('TOPUP_OTHER', 'o', pg_temp.other_lines(5, 100000), 1, 5);
SELECT is(pg_temp.code($$SELECT pg_temp.post('REVERSAL', 'o-rev', pg_temp.mirror(pg_temp.tx('o')),
  1, 5, pg_temp.tx('o'))$$), 'OK', 'achat « Autre » annulé');
SELECT is(pg_temp.try_topup('o2', 5, 100000), 'OK', 'il ne compte plus dans le mois');

-- 5. Les deux lignes 0165 de la marge de recharge, chacune seule -----------------------------------
-- Solde : correction en cours d'une recharge de 40 000 ; le mois (150 000) ne borne pas.
SELECT is(pg_temp.try_topup('h', 30, 40000), 'OK', 'recharge de 40 000');
SAVEPOINT marge_solde;
SELECT ok(pg_temp.open('h', NULL, 30) IS NOT NULL, 'correction ouverte');
SELECT is(pg_temp.room(30), 100000::bigint,
  'marge, ligne du solde : la recharge visée ne compte pas dans le solde');
ROLLBACK TO marge_solde;
-- Mois : 100 000 annulés ; aucune correction en cours, le solde seul laisserait 100 000.
SELECT is(pg_temp.try_topup('i', 31, 100000), 'OK', 'recharge de 100 000');
SELECT is(pg_temp.correct('ki', 'i', NULL, '{"media":31}'), 'OK', 'annulée');
SELECT is(pg_temp.room(31), 100000::bigint,
  'marge, ligne du mois : la recharge annulée ne compte plus dans le mois');

SELECT * FROM finish();
ROLLBACK;
