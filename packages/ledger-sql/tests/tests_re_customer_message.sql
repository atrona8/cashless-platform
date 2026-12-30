-- Message, liste et alertes du festivalier après la correction d'une recharge (migrations 0166 et
-- 0167, mission RE, lot WP06 ; ADR-475, ADR-476, SPEC §13.5) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE :
-- droits, données personnelles. Le montage est celui de tests_re_cash_correction.sql.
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

-- Les lignes laissées par d'autres essais ne comptent pas (annulé avec la transaction).
DELETE FROM customer_message;
DELETE FROM customer_push_token;
DELETE FROM customer_notification;
CREATE ROLE t166_notif IN ROLE cashless_notifier;
GRANT SELECT ON corr TO t166_notif;
-- Comptes : 1 et 2 au numéro vérifié, 3 sans numéro ; le portefeuille 4 reste anonyme.
INSERT INTO party (id, kind, operator_id, legal_name)
SELECT pg_temp.id('166c0' || i), 'CUSTOMER', pg_temp.id('165a01'), 'Festivalier ' || i
  FROM generate_series(1, 3) i;
INSERT INTO customer_identity (customer_id, operator_id, phone)
SELECT pg_temp.id('166c0' || i), pg_temp.id('165a01'), '+22177000016' || i
  FROM generate_series(1, 2) i;
SET LOCAL session_replication_role = replica;
UPDATE wallet SET customer_id = pg_temp.id('166c01') WHERE id IN
  (pg_temp.id('16511'), pg_temp.id('16515'), pg_temp.id('16516'));
UPDATE wallet SET customer_id = pg_temp.id('166c02') WHERE id = pg_temp.id('16512');
UPDATE wallet SET customer_id = pg_temp.id('166c03') WHERE id = pg_temp.id('16513');
SET LOCAL session_replication_role = origin;

CREATE FUNCTION pg_temp.enqueue(p text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT enqueue_cash_correction_message(%L)',
    (SELECT id FROM corr WHERE key = p)))
$$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS uuid LANGUAGE sql AS $$
  SELECT m.id FROM customer_message m WHERE m.correction_id = (SELECT id FROM corr WHERE key = p)
$$;
CREATE FUNCTION pg_temp.state(p text) RETURNS text LANGUAGE sql AS $$
  SELECT m.channel || '/' || m.status || '/' || m.attempts || '/' || coalesce(m.failure_code, '-')
    FROM customer_message m WHERE m.id = pg_temp.msg(p)
$$;
CREATE FUNCTION pg_temp.due() RETURNS void LANGUAGE sql AS $$
  UPDATE customer_message SET next_attempt_at = clock_timestamp() - interval '1 second',
         claimed_until = NULL WHERE status = 'PENDING'
$$;

SET ROLE t165_app;
SELECT pg_temp.topup('t' || n, n, 100000) FROM generate_series(1, 6) n;
SELECT is(pg_temp.correct('k1', 't1', 10000, '{"media":1}'), 'OK', 'correction, compte vérifié');
SELECT is(pg_temp.correct('k2', 't2', NULL, '{"media":2}'), 'OK', 'annulation, compte vérifié');
SELECT is(pg_temp.correct('k3', 't3', 10000, '{"media":3}'), 'OK', 'compte sans numéro vérifié');
SELECT is(pg_temp.correct('k4', 't4', 10000, '{"media":4}'), 'OK', 'bracelet anonyme');
SELECT is(pg_temp.enqueue(k), 'OK', 'mise en file ' || k)
  FROM unnest(ARRAY['k1', 'k2', 'k3', 'k4']) k;
SELECT is(pg_temp.enqueue('k1'), 'OK', 'second appel sans erreur');
SELECT is(pg_temp.code($$SELECT enqueue_cash_correction_message(gen_random_uuid())$$), 'P0002',
  'correction inconnue : introuvable');
SELECT throws_ok($$SELECT * FROM customer_message$$, '42501', NULL, 'app : aucune lecture');
SELECT throws_ok($$INSERT INTO customer_message DEFAULT VALUES$$, '42501', NULL,
  'app : aucun INSERT');
SELECT throws_ok($$SELECT * FROM ops_claim_customer_messages('app', 1)$$, '42501', NULL,
  'app : ne prend aucun envoi (le téléphone n''en sort pas)');
-- Un autre prestataire ne met rien en file pour la correction de A.
SELECT set_config('app.operator_id', pg_temp.id('165a02')::text, true);
SELECT is(pg_temp.enqueue('k1'), 'P0002', 'autre prestataire : introuvable');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
-- Rien ne reste d'une transaction annulée.
SAVEPOINT undone;
SELECT is(pg_temp.correct('k5', 't5', 10000, '{"media":5}'), 'OK', 'correction qui sera annulée');
SELECT is(pg_temp.enqueue('k5'), 'OK', 'mise en file');
ROLLBACK TO undone;
RESET ROLE;

SELECT is((SELECT count(*)::int FROM customer_message), 2,
  'un message par correction au numéro vérifié, rien pour les autres ni après annulation');
SELECT results_eq($$SELECT customer_id, old_amount, new_amount, currency::text
    FROM customer_message WHERE id = pg_temp.msg('k1')$$,
  $$VALUES (pg_temp.id('166c01'), 100000::bigint, 10000::bigint, 'XOF')$$, 'montants de k1');
SELECT ok((SELECT new_amount IS NULL FROM customer_message WHERE id = pg_temp.msg('k2')),
  'annulation : aucun nouveau montant');
SELECT hasnt_column('public', 'customer_message', 'phone', 'aucun numéro recopié');

-- Prise et fin d'envoi, par le seul rôle notifier (qui ne peut pas créer de table temporaire).
CREATE TEMP TABLE job (channel text, recipient_phone text, event_name text, old_amount bigint,
  new_amount bigint, locale text, sms_account jsonb, final_failure boolean);
GRANT SELECT, INSERT ON job TO t166_notif;
SET ROLE t166_notif;
SELECT throws_ok($$SELECT * FROM customer_message$$, '42501', NULL, 'notifier : aucune table');
SELECT throws_ok($$SELECT phone FROM customer_identity$$, '42501', NULL,
  'notifier : aucun numéro hors de la prise');
SELECT throws_ok($$SELECT * FROM ops_claim_customer_messages('', 1)$$, 'CL001', NULL,
  'travailleur invalide');
INSERT INTO job SELECT channel, recipient_phone, event_name, old_amount, new_amount, locale,
  sms_account, final_failure FROM ops_claim_customer_messages('w1', 20);
SELECT results_eq($$SELECT channel, recipient_phone, event_name, old_amount, new_amount, locale,
    sms_account, final_failure FROM job ORDER BY recipient_phone$$,
  $$VALUES ('WHATSAPP', '+221770000161', 'Événement 0165', 100000::bigint, 10000::bigint, 'fr',
            NULL::jsonb, false),
           ('WHATSAPP', '+221770000162', 'Événement 0165', 100000::bigint, NULL, 'fr', NULL,
            false)$$,
  'WhatsApp d''abord, numéro lu à la prise');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_messages('w2', 20)), 0,
  'sous bail : un second travailleur ne reprend rien');
RESET ROLE;

-- WhatsApp non configuré : SMS aussitôt. Refus définitif : SMS. Panne : nouvel essai.
CREATE TEMP TABLE ids AS SELECT pg_temp.msg('k1') AS k1, pg_temp.msg('k2') AS k2;
GRANT SELECT ON ids TO t166_notif;
SET ROLE t166_notif;
SELECT is(ops_finish_customer_message((SELECT k1 FROM ids), 'SKIPPED', 'NOT_CONFIGURED',
    'WHATSAPP'),
  'PENDING', 'WhatsApp non configuré : reste à envoyer');
SELECT is(ops_finish_customer_message((SELECT k2 FROM ids), 'FAILED', 'TIMEOUT', 'WHATSAPP'),
  'PENDING',
  'issue inconnue : reste à envoyer');
RESET ROLE;
SELECT is(pg_temp.state('k1'), 'SMS/PENDING/0/NOT_CONFIGURED', 'k1 passe au SMS');
SELECT is(ops_finish_customer_message(pg_temp.msg('k1'), s, c, 'WHATSAPP'), 'PENDING',
  'issue tardive de WhatsApp (' || s || ') : ne clôt pas le SMS')
  FROM (VALUES ('SKIPPED', 'NO_RECIPIENT'), ('FAILED', 'TIMEOUT')) v(s, c);
SELECT is(pg_temp.state('k1'), 'SMS/PENDING/0/NOT_CONFIGURED', 'k1 reste à envoyer par SMS');
SELECT is(pg_temp.state('k2'), 'WHATSAPP/PENDING/1/TIMEOUT', 'k2 réessaie WhatsApp');
-- Quatre autres issues inconnues : au cinquième essai, SMS.
CREATE FUNCTION pg_temp.try(p_key text, p_status text, p_code text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE v uuid := pg_temp.msg(p_key);
BEGIN
  PERFORM pg_temp.due();
  PERFORM ops_claim_customer_messages('w1', 20);
  RETURN ops_finish_customer_message(v, p_status, p_code,
    (SELECT channel FROM customer_message WHERE id = v));
END $$;
SELECT is(pg_temp.try('k2', 'FAILED', 'TIMEOUT'), 'PENDING', 'essai ' || i)
  FROM generate_series(2, 4) i;
SELECT is(pg_temp.state('k2'), 'WHATSAPP/PENDING/4/TIMEOUT', 'quatre essais WhatsApp');
SELECT is(pg_temp.try('k2', 'FAILED', 'TIMEOUT'), 'PENDING', 'cinquième');
SELECT is(pg_temp.state('k2'), 'SMS/PENDING/0/TIMEOUT', 'puis SMS');
SELECT is(pg_temp.try('k2', 'FAILED', 'SMS_ERROR'), 'PENDING', 'SMS essai ' || i)
  FROM generate_series(1, 4) i;
SELECT is(pg_temp.try('k2', 'FAILED', 'SMS_ERROR'), 'FAILED', 'cinquième SMS : échec définitif');
SELECT is(pg_temp.state('k2'), 'SMS/FAILED/5/SMS_ERROR', 'état gardé');
SELECT is(ops_finish_customer_message(pg_temp.msg('k2'), 'SENT', NULL, 'SMS'), 'FAILED',
  'livraison terminée : sans effet');
SELECT is(pg_temp.try('k1', 'SENT', NULL), 'SENT', 'k1 envoyé par SMS');
SELECT is(pg_temp.code(format($$SELECT ops_finish_customer_message(%L, 'SENT', 'UNKNOWN', 'SMS')$$,
  pg_temp.msg('k1'))), 'CL001', 'statut et code incohérents');
SELECT is(pg_temp.code($$SELECT ops_finish_customer_message(gen_random_uuid(), 'SENT', NULL, 'SMS')$$),
  'P0002', 'envoi inconnu');

-- Bail expiré au cinquième essai (arrêt du travailleur pendant l'envoi).
UPDATE customer_message SET status = 'PENDING', channel = 'WHATSAPP', attempts = 5,
  finished_at = NULL, claimed_until = clock_timestamp() - interval '1 second'
 WHERE id = pg_temp.msg('k2');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_messages('w1', 20)
            WHERE final_failure), 0, 'WhatsApp épuisé par bail : passe au SMS, sans alerte');
SELECT ok(pg_temp.state('k2') LIKE 'SMS/PENDING/%', 'k2 repris en SMS');
UPDATE customer_message SET attempts = 5, claimed_until = clock_timestamp() - interval '1 second'
 WHERE id = pg_temp.msg('k2');
SELECT results_eq($$SELECT recipient_phone, final_failure FROM
    ops_claim_customer_messages('w1', 20)$$,
  $$VALUES (NULL::text, true)$$, 'SMS épuisé par bail : échec rendu une fois, sans numéro');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_messages('w1', 20)), 0, 'une seule fois');

-- Fermeture du compte : les messages en attente sont annulés, les terminés restent.
SET ROLE t165_app;
SELECT is(pg_temp.correct('k6', 't6', 10000, '{"media":6}'), 'OK', 'autre correction du compte 1');
SELECT is(pg_temp.enqueue('k6'), 'OK', 'mise en file');
RESET ROLE;
DELETE FROM customer_identity WHERE customer_id = pg_temp.id('166c01');
SELECT is(pg_temp.state('k6'), 'WHATSAPP/CANCELLED/0/-', 'en attente : annulé');
SELECT is((SELECT status FROM customer_message WHERE id = pg_temp.msg('k1')), 'SENT',
  'envoyé : inchangé');
SELECT pg_temp.due();
SELECT is((SELECT count(*)::int FROM ops_claim_customer_messages('w1', 20)), 0,
  'rien ne part pour un compte fermé');

-- Purge 30 jours après l'état final.
UPDATE customer_message SET finished_at = clock_timestamp() - interval '31 days'
 WHERE id = pg_temp.msg('k1');
UPDATE customer_message SET finished_at = clock_timestamp() - interval '29 days'
 WHERE id = pg_temp.msg('k6');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_messages('w1', 20)), 0, 'passage');
SELECT is(pg_temp.msg('k1'), NULL::uuid, '31 jours : purgé');
SELECT ok(pg_temp.msg('k6') IS NOT NULL, '29 jours : gardé');

-- Droits exacts.
SELECT is((SELECT count(*)::int FROM information_schema.role_table_grants
    WHERE table_name = 'customer_message' AND grantee LIKE 'cashless\_%'), 0,
  'aucun rôle applicatif n''a de droit sur la table');
SELECT is((SELECT string_agg(r.rolname || ':' || p.proname, ',' ORDER BY r.rolname, p.proname)
  FROM pg_roles r, pg_proc p
 WHERE r.rolname LIKE 'cashless\_%' AND p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('enqueue_cash_correction_message', 'ops_claim_customer_messages',
     'ops_finish_customer_message', 'customer_message_on_identity_delete')
   AND has_function_privilege(r.oid, p.oid, 'EXECUTE')),
  'cashless_app:enqueue_cash_correction_message,'
    || 'cashless_notifier:ops_claim_customer_messages,'
    || 'cashless_notifier:ops_finish_customer_message',
  'exécution : mise en file par l''API, prise et fin par le notifier');

-- Liste, jetons et alertes (0167) ---------------------------------------------------------------
-- Portefeuilles 7 à 9 : comptes 4 (numéro vérifié) et 3 (sans numéro) ; compte 5 chez B.
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
  (pg_temp.id('166c04'), 'CUSTOMER', pg_temp.id('165a01'), 'Festivalier 4'),
  (pg_temp.id('166c05'), 'CUSTOMER', pg_temp.id('165a02'), 'Festivalier B');
INSERT INTO customer_identity (customer_id, operator_id, phone)
VALUES (pg_temp.id('166c04'), pg_temp.id('165a01'), '+221770000164');
SET LOCAL session_replication_role = replica;
UPDATE wallet SET customer_id = pg_temp.id('166c04') WHERE id IN
  (pg_temp.id('16517'), pg_temp.id('16518'));
UPDATE wallet SET customer_id = pg_temp.id('166c03') WHERE id = pg_temp.id('16519');
SET LOCAL session_replication_role = origin;
DELETE FROM customer_message;
DELETE FROM customer_push_token;
DELETE FROM customer_notification;
CREATE FUNCTION pg_temp.register(p_customer text, p_inst text, p_token text,
  p_platform text DEFAULT 'ANDROID') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT register_customer_push_token(%L, %L, %L, %L)',
    pg_temp.id(p_customer), p_inst, p_platform, p_token))
$$;
CREATE FUNCTION pg_temp.tokens(p_customer text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(installation_id || '=' || token, ',' ORDER BY installation_id), '')
    FROM customer_push_token WHERE customer_id = pg_temp.id(p_customer)
$$;

SET ROLE t165_app;
SELECT is(pg_temp.register('166c04', 'i1', 'tok-1'), 'OK', 'jeton enregistré');
SELECT is(pg_temp.register('166c04', 'i2', 'tok-2', 'IOS'), 'OK', 'second téléphone');
SELECT is(pg_temp.register('166c03', 'i3', 'tok-3'), 'OK', 'compte sans numéro');
SELECT is(pg_temp.register('166c05', 'i1', 'x'), 'P0002', 'compte d''un autre prestataire');
SELECT is(pg_temp.register('166c04', 'i 1', 'tok'), 'CL001', 'installation invalide');
SELECT is(pg_temp.register('166c04', 'i1', 'jeton avec espace'), 'CL001', 'jeton invalide');
SELECT is(pg_temp.register('166c04', 'i1', repeat('a', 2049)), 'CL001', 'jeton trop long');
SELECT is(pg_temp.register('166c04', 'i1', 'tok', 'WEB'), 'CL001', 'plateforme inconnue');
SELECT throws_ok($$SELECT token FROM customer_push_token$$, '42501', NULL,
  'app : ne relit jamais un jeton');
SELECT throws_ok($$SELECT * FROM customer_push_delivery$$, '42501', NULL, 'app : aucune alerte');
SELECT throws_ok($$SELECT * FROM ops_claim_customer_pushes('app', 1)$$, '42501', NULL,
  'app : ne prend aucune alerte');
SELECT throws_ok($$UPDATE customer_notification SET read_at = now()$$, '42501', NULL,
  'app : aucun UPDATE de la liste');
SELECT throws_ok($$INSERT INTO customer_notification DEFAULT VALUES$$, '42501', NULL,
  'app : aucun INSERT dans la liste');

SELECT pg_temp.topup('n' || n, n, 100000) FROM generate_series(7, 9) n;
SELECT is(pg_temp.correct('n7', 'n7', 10000, '{"media":7}'), 'OK', 'correction');
SELECT is(pg_temp.enqueue('n7'), 'OK', 'mise en file');
SELECT is(pg_temp.enqueue('n7'), 'OK', 'second appel');
SELECT is(pg_temp.correct('n9', 'n9', NULL, '{"media":9}'), 'OK', 'annulation, sans numéro');
SELECT is(pg_temp.enqueue('n9'), 'OK', 'mise en file');
SAVEPOINT undone2;
SELECT is(pg_temp.correct('n8', 'n8', 10000, '{"media":8}'), 'OK', 'correction annulée ensuite');
SELECT is(pg_temp.enqueue('n8'), 'OK', 'mise en file');
ROLLBACK TO undone2;
RESET ROLE;

SELECT results_eq($$SELECT customer_id, kind, old_amount, new_amount, currency::text,
    event_id, read_at IS NULL FROM customer_notification ORDER BY customer_id$$,
  $$VALUES (pg_temp.id('166c03'), 'CASH_TOPUP_CANCELLED', 100000::bigint, NULL::bigint, 'XOF',
            pg_temp.id('165e01'), true),
           (pg_temp.id('166c04'), 'CASH_TOPUP_CORRECTED', 100000::bigint, 10000::bigint, 'XOF',
            pg_temp.id('165e01'), true)$$,
  'une ligne par correction, avec ou sans numéro vérifié');
SELECT is((SELECT count(*)::int FROM customer_message), 1, 'message : numéro vérifié seulement');
SELECT is((SELECT count(*)::int FROM customer_push_delivery), 3, 'une alerte par téléphone');

-- Marquage lu : le compte destinataire seulement.
CREATE TEMP TABLE note AS SELECT customer_id, id FROM customer_notification;
GRANT SELECT ON note TO t165_app;
SET ROLE t165_app;
SELECT is(customer_notification_mark_read(pg_temp.id('166c03'),
  (SELECT id FROM note WHERE customer_id = pg_temp.id('166c04'))), false,
  'ligne d''un autre compte : refusée');
SELECT is(customer_notification_mark_read(pg_temp.id('166c04'),
  (SELECT id FROM note WHERE customer_id = pg_temp.id('166c04'))), true, 'la sienne');
SELECT set_config('app.operator_id', pg_temp.id('165a02')::text, true);
SELECT is(customer_notification_mark_read(pg_temp.id('166c04'),
  (SELECT id FROM note WHERE customer_id = pg_temp.id('166c04'))), false, 'autre prestataire');
SELECT is((SELECT count(*)::int FROM customer_notification), 0, 'autre prestataire : rien à lire');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
-- Le retrait d'un jeton d'un autre compte ne fait rien.
SELECT delete_customer_push_token(pg_temp.id('166c03'), 'i1');
RESET ROLE;
SELECT is(pg_temp.tokens('166c04'), 'i1=tok-1,i2=tok-2', 'jetons intacts');

SET ROLE t166_notif;
SELECT throws_ok($$SELECT * FROM customer_push_token$$, '42501', NULL, 'notifier : aucune table');
RESET ROLE;
CREATE TEMP TABLE push (delivery_id uuid, platform text, token text, locale text,
  final_failure boolean);
GRANT SELECT, INSERT ON push TO t166_notif;
SET ROLE t166_notif;
INSERT INTO push SELECT * FROM ops_claim_customer_pushes('w1', 20);
SELECT results_eq($$SELECT platform, token, final_failure FROM push ORDER BY token$$,
  $$VALUES ('ANDROID', 'tok-1', false), ('IOS', 'tok-2', false), ('ANDROID', 'tok-3', false)$$,
  'le jeton sort de la prise seulement');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_pushes('w2', 20)), 0, 'sous bail');
SELECT is(ops_finish_customer_push((SELECT delivery_id FROM push WHERE token = 'tok-1'), 'SENT',
  NULL), 'SENT', 'envoyée');
SELECT is(ops_finish_customer_push((SELECT delivery_id FROM push WHERE token = 'tok-2'), 'STALE',
  NULL, 'tok-2'), 'SKIPPED', 'jeton périmé');
SELECT is(ops_finish_customer_push((SELECT delivery_id FROM push WHERE token = 'tok-3'), 'FAILED',
  'TIMEOUT'), 'PENDING', 'issue inconnue : renvoi');
RESET ROLE;
SELECT is(pg_temp.tokens('166c04'), 'i1=tok-1', 'jeton périmé retiré');
UPDATE customer_push_delivery SET attempts = 5,
  claimed_until = clock_timestamp() - interval '1 second' WHERE status = 'PENDING';
SELECT results_eq($$SELECT token, final_failure FROM ops_claim_customer_pushes('w1', 20)$$,
  $$VALUES (NULL::text, true)$$, 'cinquième bail expiré : échec rendu une fois, sans jeton');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_pushes('w1', 20)), 0, 'une seule fois');

-- Un jeton à un seul compte, tous prestataires confondus ; cinq téléphones au plus.
SET ROLE t165_app;
SELECT set_config('app.operator_id', pg_temp.id('165a02')::text, true);
SELECT is(pg_temp.register('166c05', 'ib', 'tok-1'), 'OK', 'même réponse qu''un jeton neuf');
SELECT set_config('app.operator_id', pg_temp.id('165a01')::text, true);
RESET ROLE;
SELECT is(pg_temp.tokens('166c04') || '|' || pg_temp.tokens('166c05'), '|ib=tok-1',
  'le jeton change de compte');
SET ROLE t165_app;
SELECT is(pg_temp.register('166c04', 'p' || n, 'multi-' || n), 'OK', 'téléphone ' || n)
  FROM generate_series(1, 6) n;
SELECT is(pg_temp.register('166c04', 'p6', 'multi-6bis'), 'OK', 'jeton renouvelé');
RESET ROLE;
SELECT is(pg_temp.tokens('166c04'), 'p2=multi-2,p3=multi-3,p4=multi-4,p5=multi-5,p6=multi-6bis',
  'cinq au plus : le plus ancien part');
SET ROLE t165_app;
SELECT delete_customer_push_token(pg_temp.id('166c04'), 'p2');
RESET ROLE;
SELECT is(pg_temp.tokens('166c04'), 'p3=multi-3,p4=multi-4,p5=multi-5,p6=multi-6bis',
  'retrait à la demande');

-- Fermeture du compte : jetons retirés.
DELETE FROM customer_identity WHERE customer_id = pg_temp.id('166c04');
SELECT is(pg_temp.tokens('166c04'), '', 'compte fermé : aucun jeton');

-- Purge de la liste à 12 mois.
UPDATE customer_notification SET created_at = clock_timestamp() - interval '12 months 1 day'
 WHERE customer_id = pg_temp.id('166c04');
UPDATE customer_notification SET created_at = clock_timestamp() - interval '11 months'
 WHERE customer_id = pg_temp.id('166c03');
SELECT is((SELECT count(*)::int FROM ops_claim_customer_pushes('w1', 20)), 0, 'passage');
SELECT is((SELECT string_agg(customer_id::text, ',') FROM customer_notification),
  pg_temp.id('166c03')::text, 'purgée après 12 mois, gardée avant');

SELECT is((SELECT string_agg(table_name || ':' || grantee || ':' || privilege_type, ','
             ORDER BY table_name, grantee) FROM information_schema.role_table_grants
    WHERE table_name IN ('customer_notification', 'customer_push_token', 'customer_push_delivery')
      AND grantee LIKE 'cashless\_%'),
  'customer_notification:cashless_app:SELECT', 'seul droit de table : lire la liste');
SELECT is((SELECT string_agg(r.rolname || ':' || p.proname, ',' ORDER BY r.rolname, p.proname)
  FROM pg_roles r, pg_proc p
 WHERE r.rolname LIKE 'cashless\_%' AND p.pronamespace = 'public'::regnamespace
   AND p.proname IN ('customer_notification_mark_read', 'register_customer_push_token',
     'delete_customer_push_token', 'ops_claim_customer_pushes', 'ops_finish_customer_push')
   AND has_function_privilege(r.oid, p.oid, 'EXECUTE')),
  'cashless_app:customer_notification_mark_read,cashless_app:delete_customer_push_token,'
    || 'cashless_app:register_customer_push_token,cashless_notifier:ops_claim_customer_pushes,'
    || 'cashless_notifier:ops_finish_customer_push', 'exécution exacte');

SELECT * FROM finish();
ROLLBACK;
