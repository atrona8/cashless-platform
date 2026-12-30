-- Correction ou annulation d'une recharge en espèces (migration 0165, mission RE, lot WP02 ;
-- ADR-475, SPEC §11.2) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent, droits.
-- Tout se joue sous cashless_app, dans l'ordre d'interfaces.md §3 : jeton consommé, begin, bonne
-- recharge, annulation, rattachements, finish, puis le contrôle du COMMIT.
-- Non jouable ici (une seule transaction) : deux corrections simultanées (lot WP04).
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
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('165d01'), 'SN', 165001, '2026-01-01', 'ORGANIZER');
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
CREATE FUNCTION pg_temp.topup(p_key text, p_wallet int, p_amount bigint, p_sess int DEFAULT 1,
  p_media int DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  v := pg_temp.post('TOPUP_CASH', p_key, pg_temp.cash_lines(p_sess, p_wallet, p_amount), p_sess,
                    coalesce(p_media, p_wallet));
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
-- good_media, good_key, good_tx (écriture existante), rev_key, rev_source, attach (false : annulation non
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
      v_sess, coalesce((p ->> 'good_media')::int, v_media));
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

SET ROLE t165_app;

-- 1. Cas acceptés -------------------------------------------------------------------------------
SELECT ok(pg_temp.topup('t1', 1, 100000) IS NOT NULL, 'recharge de 100 000');
SELECT is(pg_temp.code($$SELECT pg_temp.spend('frais1', 1, 1500)$$), 'OK', 'frais et caution pris');
SELECT is(pg_temp.correct('k1', 't1', 10000, '{"media":1}'), 'OK', '100 000 corrigés à 10 000');
SELECT is(pg_temp.bal(1), 8500::bigint, 'solde 8 500, frais et caution inchangés');
SELECT is(pg_temp.cash(), 10000::bigint, 'la caisse contient 10 000');
SELECT results_eq($$SELECT corrected_amount, requested_by, approved_by, approval_jti, reason
    FROM cash_topup_correction WHERE id = (SELECT id FROM corr WHERE key = 'k1')$$,
  $$VALUES (10000::bigint, pg_temp.id('165c01'), pg_temp.id('165c03'), 'jti-k1', 'AMOUNT_ERROR')$$,
  'ligne : caissier, superviseur, jeton, motif');

SELECT ok(pg_temp.topup('t2', 2, 100000) IS NOT NULL, 'recharge de 100 000');
SELECT is(pg_temp.code($$SELECT pg_temp.spend('s2', 2, 7500)$$), 'OK', '1 500 pris, 6 000 dépensés');
SELECT is(pg_temp.correct('k2', 't2', 10000, '{"media":2}'), 'OK', 'corrigée malgré les achats');
SELECT is(pg_temp.bal(2), 2500::bigint, 'solde 2 500');

SELECT ok(pg_temp.topup('t3', 3, 100000) IS NOT NULL, 'recharge de 100 000');
SELECT is(pg_temp.code($$SELECT pg_temp.spend('s3', 3, 21500)$$), 'OK', '20 000 dépensés');
SELECT pg_temp.count_rows() AS n, pg_temp.cash() AS c \gset avant_
SELECT is(pg_temp.correct('k3', 't3', 10000, '{"media":3}'), 'CL007', 'solde négatif : refusée');
SELECT is(pg_temp.count_rows(), (:'avant_n')::text, 'rien n''est écrit');

SELECT ok(pg_temp.topup('t4', 4, 5000) IS NOT NULL, 'recharge de 5 000');
SELECT is(pg_temp.correct('k4', 't4', NULL, '{"media":4,"reason":"CASH_NOT_RECEIVED"}'), 'OK',
  'annulation totale');
SELECT is(pg_temp.bal(4), 0::bigint, 'solde revenu à zéro');
SELECT is(pg_temp.cash(), (:avant_c)::bigint, 'caisse revenue à sa valeur');

SELECT is(pg_temp.correct('k5', 'k1:good', 9000, '{"media":1}'), 'OK', 'correction d''une correction');
SELECT is(pg_temp.bal(1), 7500::bigint, 'solde après la seconde correction');

-- 2. Annulation directe, sans correction --------------------------------------------------------
SELECT ok(pg_temp.topup('d', 5, 5000) IS NOT NULL, 'recharge à attaquer');
SELECT is(pg_temp.code($$SELECT pg_temp.post('REVERSAL', 'direct', pg_temp.mirror(pg_temp.tx('d')),
  1, 5, pg_temp.tx('d'))$$), 'CL001', 'annulation directe : refusée');
SELECT is(pg_temp.code(format($$SELECT pg_temp.post('REVERSAL', 'direct2', pg_temp.mirror(%1$L),
  1, 5, %1$L)$$, pg_temp.tx('k4:good'))), 'CL001', 'annulation directe d''une autre recharge');

-- 3. Écritures forgées --------------------------------------------------------------------------
SELECT throws_ok($$INSERT INTO cash_topup_correction DEFAULT VALUES$$, '42501', NULL,
  'app : aucun INSERT');
SELECT throws_ok($$UPDATE cash_topup_correction SET reason = 'WRONG_MEDIA'$$, '42501', NULL,
  'app : aucun UPDATE');
SELECT throws_ok($$DELETE FROM cash_topup_correction$$, '42501', NULL, 'app : aucun DELETE');
SELECT throws_ok($$TRUNCATE cash_topup_correction$$, '42501', NULL, 'app : aucun TRUNCATE');

-- 4. Montants et motif --------------------------------------------------------------------------
SELECT is(pg_temp.correct('m' || v, 'd', v, '{"media":5}'), 'CL001', 'montant refusé : ' || v)
  FROM unnest(ARRAY[5000, 5001, 0, -1]::bigint[]) v;
SELECT is(pg_temp.correct('motif', 'd', 100, '{"media":5,"reason":"AUTRE"}'), 'CL001',
  'motif hors liste');

-- 5. Session, caissier, terminal ----------------------------------------------------------------
SELECT is(pg_temp.correct(cas, 'd', 100, p::jsonb), 'CL029', 'refusé : ' || cas)
  FROM (VALUES
    ('autre caissier', '{"media":5,"cashier":"165c02","token":{"caller":"165c02"}}'),
    ('autre terminal', '{"media":5,"device":"2","token":{"device":"2"}}'),
    ('autre session', '{"media":5,"sess":2,"device":"2","cashier":"165c02",'
      || '"token":{"device":"2","caller":"165c02"}}')) v(cas, p);
RESET ROLE;
SAVEPOINT closed;
SET LOCAL session_replication_role = replica;
UPDATE cash_session SET status = 'CLOSED', counted_amount = 0, expected_amount = 0,
  closed_by = pg_temp.id('165c03'), closed_at = clock_timestamp()
 WHERE cash_session_id = (SELECT id FROM sess WHERE n = 1);
SET LOCAL session_replication_role = origin;
SET ROLE t165_app;
SELECT is(pg_temp.correct('fermee', 'd', 100, '{"media":5}'), 'CL029', 'refusé : session fermée');
RESET ROLE;
ROLLBACK TO closed;
SET ROLE t165_app;

-- 6. Bracelet -----------------------------------------------------------------------------------
SELECT is(pg_temp.correct('br-autre', 'd', 100, '{"media":6,"good_wallet":5}'), 'CL036',
  'refusé : bracelet d''un autre portefeuille');
SELECT is(pg_temp.correct('br-second', 'd', 100, '{"media":105,"good_wallet":5}'), 'CL036',
  'refusé : autre bracelet que celui de la recharge');
RESET ROLE;
CREATE FUNCTION pg_temp.media_status(p_status text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  SET LOCAL session_replication_role = replica;
  UPDATE media SET status = p_status WHERE id = pg_temp.id('16525');
  SET LOCAL session_replication_role = origin;
END $$;
CREATE FUNCTION pg_temp.as_status(p_status text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  PERFORM pg_temp.media_status(p_status);
  SET ROLE t165_app;
  r := pg_temp.correct('br-' || p_status, 'd', 100, '{"media":5}');
  RESET ROLE;
  PERFORM pg_temp.media_status('ACTIVE');
  RETURN r;
END $$;
SELECT is(pg_temp.as_status(s), 'CL036', 'refusé : bracelet ' || s)
  FROM unnest(ARRAY['SUSPENDED', 'BLACKLISTED', 'REPLACED']) s;
SET ROLE t165_app;

-- 7. Validation du superviseur ------------------------------------------------------------------
SELECT is(pg_temp.correct(cas, 'd', 100, p::jsonb), 'CL091', 'refusé : ' || cas)
  FROM (VALUES
    ('jeton absent', '{"media":5,"jti":"inconnu"}'),
    ('jeton non consommé', '{"media":5,"token":{"used":false}}'),
    ('consommé par un autre', '{"media":5,"token":{"caller":"165c02"}}'),
    ('autre opération', '{"media":5,"token":{"act":"unlockCashier"}}'),
    ('autre empreinte', '{"media":5,"hash":"' || repeat('b', 64) || '"}'),
    ('autre terminal du jeton', '{"media":5,"token":{"device":"2"}}'),
    ('jeton déjà lié à une correction', '{"media":5,"jti":"jti-k1"}')) v(cas, p);
RESET ROLE;
-- Échéance passée : liaison et usage anciens (propriétaire, la délivrance refuse une date passée).
INSERT INTO approval_token_grant (jti, operator_id, approver_id, device_id, act, act_hash,
  issued_at, expires_at)
VALUES ('perime', pg_temp.id('165a01'), pg_temp.id('165c03'), pg_temp.id('165f01'),
  'correctDeskTopup', repeat('a', 64), now() - interval '4 minutes', now() - interval '1 minute');
INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_id, used_at,
  expires_at)
VALUES ('perime', pg_temp.id('165a01'), 'correctDeskTopup', pg_temp.id('165c03'),
  pg_temp.id('165c01'), now() - interval '3 minutes', now() - interval '1 minute');
SET ROLE t165_app;
SELECT is(pg_temp.correct('perime', 'd', 100, '{"media":5,"jti":"perime"}'), 'CL091',
  'refusé : jeton expiré');
-- Superviseur = caissier : il tient la session 3 ; la base n'admet ni la liaison ni l'usage.
SELECT ok(pg_temp.topup('d5', 7, 5000, 3) IS NOT NULL, 'recharge à la caisse du superviseur');
SELECT is(pg_temp.correct('soi', 'd5', 100,
  '{"media":7,"sess":3,"device":"3","cashier":"165c05",'
  '"token":{"device":"3","approver":"165c05","caller":"165c05"}}'), '23514',
  'refusé : superviseur = caissier (contrainte de l''usage)');
SELECT is(pg_temp.correct('soi2', 'd5', 100,
  '{"media":7,"sess":3,"device":"3","cashier":"165c05",'
  '"token":{"device":"3","approver":"165c05","caller":"165c01"}}'), 'CL091',
  'refusé : superviseur = caissier (usage au nom d''un autre)');
-- Superviseur retiré entre la délivrance et l'usage.
SELECT ok(pg_temp.token('retire', '{"approver":"165c04"}') IS NOT NULL, 'jeton d''un superviseur');
RESET ROLE;
UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = pg_temp.id('165c01')
 WHERE user_id = pg_temp.id('165c04');
SET ROLE t165_app;
SELECT is(pg_temp.correct('retire', 'd', 100, '{"media":5,"jti":"retire"}'), 'CL091',
  'refusé : superviseur retiré');

-- 8. Autre partenaire, type, objet inconnu ------------------------------------------------------
SELECT set_config('app.operator_id', pg_temp.id('165a02')::text, true);
SELECT throws_ok(format($$SELECT begin_cash_topup_correction(%L, NULL, 'AMOUNT_ERROR', %L, %L, %L,
  %L, 'x', %L)$$, pg_temp.tx('d'), (SELECT id FROM sess WHERE n = 1), pg_temp.id('165f01'),
  pg_temp.id('16525'), pg_temp.id('165c01'), repeat('a', 64)), 'P0002', NULL,
  'autre partenaire : introuvable');
SELECT is((SELECT count(*)::int FROM cash_topup_correction), 0, 'autre partenaire : rien de lisible');
SELECT throws_ok(format($$SELECT finish_cash_topup_correction(%L, %L, NULL)$$,
  (SELECT id FROM corr WHERE key = 'k1'), pg_temp.tx('d')), 'P0002', NULL,
  'autre partenaire : finish introuvable');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
SELECT ok(pg_temp.spend('vente', 1, 100) IS NOT NULL, 'une vente');
INSERT INTO tx SELECT 'vente', id FROM journal_transaction WHERE idempotency_key = 'vente';
SELECT is(pg_temp.correct('type', 'vente', NULL, '{"media":1}'), 'CL036', 'refusé : une vente');
SELECT is(pg_temp.correct('deux', 't4', NULL, '{"media":4}'), 'CL035', 'refusé : déjà annulée');
SELECT is(pg_temp.correct('deux2', 't1', 500, '{"media":1}'), 'CL035', 'refusé : déjà corrigée');
-- Recharge d'une passerelle au-delà du plafond (« espèces dues ») : caisse ≠ portefeuille.
SELECT is(pg_temp.code($$INSERT INTO tx SELECT 'du', pg_temp.post('TOPUP_CASH', 'du',
  jsonb_build_array(pg_temp.ln((SELECT account_id FROM sess WHERE n = 1), 1000),
    pg_temp.ln(pg_temp.a('C-CONVERSION'), -800), pg_temp.ln(pg_temp.a('C-CONVERSION'), 800),
    pg_temp.ln(pg_temp.w(8), -800), pg_temp.ln(pg_temp.a('L-ESP-A-RENDRE'), -200)), 1, 8)$$), 'OK',
  'recharge avec espèces dues');
SELECT attach_cash_tx((SELECT id FROM sess WHERE n = 1), pg_temp.tx('du'));
SELECT is(pg_temp.correct('du', 'du', NULL, '{"media":8}'), 'CL036', 'refusé : espèces dues');
SELECT ok(pg_temp.post('TOPUP_CASH', 'detache', pg_temp.cash_lines(1, 9, 700), 1, 9) IS NOT NULL,
  'recharge non rattachée');
INSERT INTO tx SELECT 'detache', id FROM journal_transaction WHERE idempotency_key = 'detache';
SELECT is(pg_temp.correct('detache', 'detache', NULL, '{"media":9}'), 'CL029',
  'refusé : recharge non rattachée à la session');

-- 9. Correction incomplète ou différente au COMMIT ----------------------------------------------
SELECT is(pg_temp.code($$SELECT pg_temp.begin('d', 100,
  jsonb_build_object('media', 5, 'jti', pg_temp.token('inc')))$$), 'CL001',
  'ouverte et laissée : refusée au COMMIT');
SELECT ok(pg_temp.topup('ancienne', 5, 100) IS NOT NULL, 'ancienne recharge de même montant');
SELECT is(pg_temp.correct('f:' || cas, 'd', 100, '{"media":5}'::jsonb || p::jsonb), 'CL001',
  'refusé : ' || cas)
  FROM (VALUES
    ('bonne recharge d''avant', '{"good_tx":"ancienne"}'),
    ('autre montant', '{"good":101}'),
    ('autre portefeuille', '{"good_wallet":10}'),
    ('autre bracelet', '{"good_media":105}'),
    ('clé de recharge libre', '{"good_key":"libre-1"}'),
    ('clé d''annulation libre', '{"rev_key":"libre-2"}'),
    ('annulation non en ligne', '{"rev_source":"OFFLINE_SYNC"}'),
    ('annulation non rattachée', '{"attach":false}')) v(cas, p);
SELECT is(pg_temp.code($$SELECT finish_cash_topup_correction(
  pg_temp.begin('d', 100, jsonb_build_object('media', 5, 'jti', pg_temp.token('sansbonne'))),
  pg_temp.tx('t1'), NULL)$$), 'CL001', 'finish sans la bonne recharge');
SELECT throws_ok(format($$SELECT finish_cash_topup_correction(%L, %L, NULL)$$,
  (SELECT id FROM corr WHERE key = 'k4'), pg_temp.tx('d')), 'CL035', NULL, 'finish : une fois');
SELECT throws_ok($$SELECT finish_cash_topup_correction(gen_random_uuid(), pg_temp.tx('d'), NULL)$$,
  'P0002', NULL, 'finish : correction inconnue');

-- 10. SET CONSTRAINTS et points de reprise ------------------------------------------------------
SAVEPOINT immediate;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT throws_ok($$SELECT pg_temp.begin('d', 100,
  jsonb_build_object('media', 5, 'jti', pg_temp.token('imm')))$$, 'CL001', NULL,
  'IMMEDIATE avant begin : begin refusé (échec fermé)');
ROLLBACK TO immediate;
-- finish puis contrôle avancé, le tout annulé par un point de reprise : la correction redevient
-- « en cours » et le COMMIT la refuse.
SAVEPOINT reprise;
INSERT INTO corr SELECT 'sp', pg_temp.begin('d', NULL,
  jsonb_build_object('media', 5, 'jti', pg_temp.token('sp')));
SAVEPOINT finie;
SELECT lives_ok($$
  DO $do$
  DECLARE v_id uuid := (SELECT id FROM corr WHERE key = 'sp'); v_rev uuid;
  BEGIN
    v_rev := pg_temp.post('REVERSAL', 'cash-topup-correction:' || v_id || ':reversal',
      pg_temp.mirror(pg_temp.tx('d')), 1, 5, pg_temp.tx('d'));
    PERFORM attach_cash_tx((SELECT id FROM sess WHERE n = 1), v_rev);
    PERFORM finish_cash_topup_correction(v_id, v_rev, NULL);
    SET CONSTRAINTS ALL IMMEDIATE;
  END $do$
$$, 'complète : le contrôle avancé passe');
ROLLBACK TO finie;
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001',
  'Correction de recharge incomplète',
  'point de reprise après le contrôle avancé : toujours refusée');
ROLLBACK TO reprise;
-- PostgreSQL ne rétablit pas le mode changé par une sous-transaction déjà validée.
SET CONSTRAINTS ALL DEFERRED;
-- Consommation du jeton et begin dans des sous-transactions relâchées : acceptés.
SAVEPOINT sous;
SAVEPOINT usage;
SELECT ok(pg_temp.token('sous') IS NOT NULL, 'jeton consommé en sous-transaction');
RELEASE usage;
SELECT is(pg_temp.correct('sous', 'd', NULL, '{"media":5,"jti":"sous"}'), 'OK',
  'jeton d''une sous-transaction relâchée : accepté');
ROLLBACK TO sous;

-- 11. Statut de l'événement, autorité de débit --------------------------------------------------
RESET ROLE;
CREATE FUNCTION pg_temp.at_status(p_status text, p_amount bigint) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  RESET ROLE;
  SET LOCAL session_replication_role = replica;
  UPDATE event SET status = p_status::event_status WHERE id = pg_temp.id('165e01');
  UPDATE ledger SET status = CASE p_status WHEN 'LIVE' THEN 'OPEN' ELSE 'CLOSING' END
   WHERE id = (SELECT id FROM lg);
  SET LOCAL session_replication_role = origin;
  SET ROLE t165_app;
  -- Sous-transaction toujours annulée : le résultat seul est gardé.
  BEGIN
    r := pg_temp.correct('st', 'd', p_amount, '{"media":5}');
    RAISE EXCEPTION USING ERRCODE = 'CL999';
  EXCEPTION WHEN SQLSTATE 'CL999' THEN NULL;
  END;
  RETURN r;
END $$;
SAVEPOINT statut;
SET ROLE t165_app;
SELECT is(pg_temp.at_status('CLOSING', 100), 'CL004', 'CLOSING : correction refusée');
SELECT is(pg_temp.at_status('CLOSING', NULL), 'OK', 'CLOSING : annulation totale admise');
SELECT is(pg_temp.at_status(s, a), 'CL004', 'refusé au statut ' || s || coalesce(' corrigé', ''))
  FROM unnest(ARRAY['RECONCILING', 'SETTLING', 'CLOSED', 'DRAFT']) s,
       unnest(ARRAY[100, NULL]::bigint[]) a;
SELECT is(pg_temp.at_status('LIVE', 100), 'OK', 'LIVE : correction admise');
RESET ROLE;
UPDATE ledger SET debit_authority = 'EDGE' WHERE id = (SELECT id FROM lg);
SET ROLE t165_app;
SELECT is(pg_temp.correct('edge', 'd', 100, '{"media":5}'), 'CL006',
  'autorité de débit à la passerelle : refusée');
RESET ROLE;
ROLLBACK TO statut;

-- 12. Chaque contrôle de begin seul : ailleurs, un second contrôle rendrait le même code --------
RESET ROLE;
-- begin seul, jeton valide ; rien n'est gardé.
CREATE FUNCTION pg_temp.begin_only(p_wrong text, p_amount bigint, p jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE r text := 'OK';
BEGIN
  SET ROLE t165_app;
  BEGIN
    PERFORM pg_temp.begin(p_wrong, p_amount,
      p || jsonb_build_object('jti', pg_temp.token('seul', p -> 'token')));
    RAISE EXCEPTION USING ERRCODE = 'CL999';
  EXCEPTION WHEN SQLSTATE 'CL999' THEN NULL; WHEN OTHERS THEN r := SQLSTATE;
  END;
  RESET ROLE;
  RETURN r;
END $$;
SAVEPOINT seul;
SELECT is(pg_temp.begin_only('d', 100, '{"media":5}'), 'OK', 'témoin : begin seul accepté');
-- Écritures que les gardes d'aujourd'hui refuseraient : posées comme un héritage.
SET LOCAL session_replication_role = replica;
INSERT INTO tx SELECT 'term', pg_temp.post('TOPUP_CASH', 'term', pg_temp.cash_lines(1, 5, 300), 2, 5);
INSERT INTO tx SELECT 'autrebr', pg_temp.post('TOPUP_CASH', 'autrebr',
  pg_temp.cash_lines(1, 5, 300), 1, 6);
INSERT INTO tx SELECT 'herite', pg_temp.post('TOPUP_CASH', 'herite',
  pg_temp.cash_lines(1, 5, 300), 1, 5);
INSERT INTO tx SELECT 'herite:rev', pg_temp.post('REVERSAL', 'herite:rev',
  pg_temp.mirror(pg_temp.tx('herite')), 1, 5, pg_temp.tx('herite'));
INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
SELECT pg_temp.id('165a01'), id, 'L-WAL-165-5-P', 'CLAIM', 'WALLET_PROMO', pg_temp.id('16515'), 'C'
  FROM lg;
INSERT INTO tx SELECT 'offert', pg_temp.post('TOPUP_CASH', 'offert', pg_temp.cash_lines(1, 5, 300)
  || jsonb_build_array(pg_temp.ln(pg_temp.a('L-ORG-PLACE'), 50),
       pg_temp.ln((SELECT id FROM account WHERE code = 'L-WAL-165-5-P'), -50)), 1, 5);
INSERT INTO cash_session_tx (cash_session_id, tx_id, operator_id)
SELECT (SELECT id FROM sess WHERE n = 1), id, pg_temp.id('165a01') FROM tx
 WHERE key IN ('term', 'autrebr', 'herite', 'offert')
ON CONFLICT DO NOTHING;
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.begin_only('term', 100, '{"media":5}'), 'CL029',
  'recharge faite sur un autre terminal que la session');
SELECT is(pg_temp.begin_only('term', 100, '{"media":5,"device":"2","token":{"device":"2"}}'),
  'CL029', 'session d''un autre terminal que la recharge');
SELECT is(pg_temp.begin_only('autrebr', 100, '{"media":6}'), 'CL036',
  'bracelet de la recharge, mais d''un autre portefeuille');
SELECT is(pg_temp.begin_only('herite', 100, '{"media":5}'), 'CL035',
  'annulée avant 0165, sans correction');
SELECT is(pg_temp.begin_only('offert', 100, '{"media":5}'), 'CL036', 'une part offerte');
-- Jeton consommé dans une transaction antérieure : simulé, tout se joue ici en une transaction.
SAVEPOINT anterieur;
CREATE OR REPLACE FUNCTION row_of_current_transaction(p_xmin xid) RETURNS boolean
LANGUAGE sql VOLATILE SET search_path = public, pg_temp AS 'SELECT false';
SELECT is(pg_temp.begin_only('d', 100, '{"media":5}'), 'CL091',
  'jeton consommé par une transaction antérieure');
ROLLBACK TO anterieur;
SET LOCAL session_replication_role = replica;
UPDATE event SET status = 'CLOSING' WHERE id = pg_temp.id('165e01');
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.begin_only('d', 100, '{"media":5}'), 'CL004', 'CLOSING : begin refuse');
SET LOCAL session_replication_role = replica;
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('165e01');
UPDATE cash_session SET status = 'CLOSED', counted_amount = 0, expected_amount = 0,
  closed_by = pg_temp.id('165c03'), closed_at = clock_timestamp()
 WHERE cash_session_id = (SELECT id FROM sess WHERE n = 1);
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.begin_only('d', 100, '{"media":5}'), 'CL029', 'session fermée : begin refuse');
ROLLBACK TO seul;
SELECT set_config('app.operator_id', pg_temp.id('165a02')::text, true);
SELECT throws_ok(format($$SELECT begin_cash_topup_correction(%L, NULL, 'AMOUNT_ERROR', %L, %L, %L,
  %L, 'x', %L)$$, pg_temp.tx('vente'), (SELECT id FROM sess WHERE n = 1), pg_temp.id('165f01'),
  pg_temp.id('16525'), pg_temp.id('165c01'), repeat('a', 64)), 'P0002', NULL,
  'autre partenaire : le type de l''écriture ne se devine pas');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
-- Une correction ouverte n'admet que l'annulation qu'elle désigne.
SET ROLE t165_app;
SAVEPOINT designee;
SELECT ok(pg_temp.begin('d', NULL,
  jsonb_build_object('media', 5, 'jti', pg_temp.token('designee'))) IS NOT NULL, 'ouverte');
SELECT ok(pg_temp.post('REVERSAL', 'autre-annulation', pg_temp.mirror(pg_temp.tx('d')), 1, 5,
  pg_temp.tx('d')) IS NOT NULL, 'annulation écrite, non désignée');
SELECT throws_ok('SET CONSTRAINTS manual_transaction_reversal_commit_guard IMMEDIATE', 'CL001',
  'Contre-passation : cette écriture ne se contre-passe pas', 'annulation non désignée : refusée');
ROLLBACK TO designee;
-- Clé et rattachement justes, mais l'annulation est celle d'une vente.
RESET ROLE;
SAVEPOINT origine;
INSERT INTO corr SELECT 'origine', pg_temp.begin('d', NULL,
  jsonb_build_object('media', 5, 'jti', pg_temp.token('origine')));
INSERT INTO tx SELECT 'origine:rev', pg_temp.post('REVERSAL',
  'cash-topup-correction:' || (SELECT id FROM corr WHERE key = 'origine') || ':reversal',
  pg_temp.mirror(pg_temp.tx('vente')), 1, 1, pg_temp.tx('vente'));
SET LOCAL session_replication_role = replica;
INSERT INTO cash_session_tx (cash_session_id, tx_id, operator_id)
SELECT (SELECT id FROM sess WHERE n = 1), pg_temp.tx('origine:rev'), pg_temp.id('165a01');
SET LOCAL session_replication_role = origin;
SELECT finish_cash_topup_correction((SELECT id FROM corr WHERE key = 'origine'),
  pg_temp.tx('origine:rev'), NULL);
SELECT throws_ok('SET CONSTRAINTS cash_topup_correction_commit_guard IMMEDIATE', 'CL001',
  'Correction de recharge : annulation absente ou différente', 'annulation d''une vente : refusée');
ROLLBACK TO origine;
SET CONSTRAINTS ALL DEFERRED;
RESET ROLE;

-- 13. Ajout seul, identifiant de transaction, droits --------------------------------------------
SELECT throws_ok($$UPDATE cash_topup_correction SET reason = 'WRONG_MEDIA'$$, 'CL001', NULL,
  'propriétaire : ligne complète non modifiable');
SELECT throws_ok($$DELETE FROM cash_topup_correction$$, 'CL001', NULL, 'propriétaire : ni effacée');
-- CASCADE : les tables de 0166 et 0167 la référencent ; sans lui la clé étrangère refuse avant le déclencheur.
SELECT throws_ok($$TRUNCATE cash_topup_correction CASCADE$$, 'CL001', NULL, 'propriétaire : ni vidée');
SELECT ok(NOT row_of_current_transaction((SELECT xmin FROM event_status_transition LIMIT 1)),
  'une ligne validée avant n''est pas de la transaction');
SELECT ok(row_of_current_transaction((SELECT xmin FROM party WHERE id = pg_temp.id('165a01'))),
  'une ligne de la transaction en est');
SELECT is((SELECT string_agg(privilege_type, ',' ORDER BY privilege_type)
             FROM information_schema.role_table_grants
            WHERE table_name = 'cash_topup_correction' AND grantee LIKE 'cashless\_%'),
  'SELECT', 'seul droit sur la table : SELECT');
SELECT is((SELECT string_agg(r.rolname || ':' || p.proname, ',' ORDER BY r.rolname, p.proname)
  FROM pg_roles r, pg_proc p
 WHERE r.rolname LIKE 'cashless\_%' AND p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('begin_cash_topup_correction', 'finish_cash_topup_correction',
     'cash_topup_shape', 'cash_topup_correction_append_only', 'cash_topup_correction_commit',
     'cash_topup_pending_credit', 'wallet_month_cancelled_topups', 'row_of_current_transaction')
   AND has_function_privilege(r.oid, p.oid, 'EXECUTE')),
  'cashless_app:begin_cash_topup_correction,cashless_app:finish_cash_topup_correction',
  'seules begin et finish sont exécutables, par cashless_app seul');

SELECT * FROM finish();
ROLLBACK;
