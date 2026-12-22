-- Photo du reçu, achats « Autre » sans ligne de relevé, perte confirmée, droits (migration 0138 et
-- post-roles.sql §28 ; mission RS, lot WP05, repris de la mission C ; ADR-351, ADR-352, ADR-411 ;
-- FR-109, FR-113 à FR-115, NFR-003, NFR-004, C-001, C-003 à C-005) — pgTAP, écrit à la main.
-- Lancer : PGDATABASE=<base> bash docs/passation-RS/scripts/pgtap.sh
-- tests/tests_receipts_gaps_loss.sql
-- ADR-417 : aucun octet de photo en base ; les clés d'objet et empreintes sont factices.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.op(p text DEFAULT '138a01') RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p)::text, true) $$;

-- Données (propriétaire). Deux prestataires ; événements PLATFORM : d01 (prestataire 1), d02
-- (prestataire 2), d03 (prestataire 1, A-TRANSIT laissé à zéro).
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('138a00'), 'PLATFORM', 'Plateforme 0138', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('138a01'), 'OPERATOR', 'Prestataire 0138', 'SN'),
       (pg_temp.id('138a02'), 'OPERATOR', 'Autre prestataire 0138', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('138b01'), 'ORGANIZER', pg_temp.id('138a01'), 'Organisateur 0138', 'SN'),
       (pg_temp.id('138b02'), 'ORGANIZER', pg_temp.id('138a02'), 'Organisateur 0138 bis', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('138c01'), 'SN', 138001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
SELECT pg_temp.id(e), pg_temp.id(op), pg_temp.id(o), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('138c01'), 'ORGANIZER', 'ORGANIZER', 'LIVE', 'PLATFORM', clock_timestamp()
  FROM (VALUES ('138d01', '138a01', '138b01'), ('138d02', '138a02', '138b02'),
               ('138d03', '138a01', '138b01')) AS v(e, op, o);
-- Personnes : e01/e11 caissiers (prestataires 1 et 2), e02 seconde personne.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(op), 'https://idp.test', 's' || u, u || '@test', 'Personne ' || u
  FROM (VALUES ('138e01', '138a01'), ('138e02', '138a01'), ('138e11', '138a02')) v(u, op);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('138e01'), 'CASHIER', 'EVENT', pg_temp.id('138d01'), NULL),
       (pg_temp.id('138e01'), 'CASHIER', 'EVENT', pg_temp.id('138d03'), NULL),
       (pg_temp.id('138e02'), 'SUPERVISOR', 'EVENT', pg_temp.id('138d01'), NULL),
       (pg_temp.id('138e11'), 'CASHIER', 'EVENT', pg_temp.id('138d02'), NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('138f01'), pg_temp.id('138a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('138d01'),
        'C0138-01'),
       (pg_temp.id('138f02'), pg_temp.id('138a02'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('138d02'),
        'C0138-02'),
       (pg_temp.id('138f03'), pg_temp.id('138a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('138d03'),
        'C0138-03');

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.ln(p_event text, p_code text, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_event, p_code),
                                             'amount', p_amount) $$;
CREATE TEMP TABLE sess (e text PRIMARY KEY, cash_session_id uuid);
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e)), open_event_wallet(pg_temp.id(e))
  FROM unnest(ARRAY['138d01', '138d03']) e;
INSERT INTO sess SELECT '138d01', s.cash_session_id
  FROM open_cash_session(pg_temp.id('138f01'), pg_temp.id('138e01')) s;
INSERT INTO sess SELECT '138d03', s.cash_session_id
  FROM open_cash_session(pg_temp.id('138f03'), pg_temp.id('138e01')) s;
SELECT pg_temp.op('138a02');
SELECT open_event_ledger(pg_temp.id('138d02')), open_event_wallet(pg_temp.id('138d02'));
INSERT INTO sess SELECT '138d02', s.cash_session_id
  FROM open_cash_session(pg_temp.id('138f02'), pg_temp.id('138e11')) s;
SELECT pg_temp.op();

-- Achat « Autre » WAVE (écriture puis other_payment) : rend l'identifiant de l'achat.
CREATE TEMP TABLE buy (k text PRIMARY KEY, id uuid, tx uuid, e text);
CREATE FUNCTION pg_temp.buy(p_key text, p_amount bigint, p_proof text DEFAULT NULL,
                            p_event text DEFAULT '138d01') RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_tx uuid; v_id uuid;
BEGIN
  PERFORM ensure_other_payment_account(pg_temp.lg(p_event), 'WAVE');
  v_tx := post_transaction(pg_temp.lg(p_event), 'TOPUP_OTHER', p_key, clock_timestamp(), 'ONLINE',
    jsonb_build_array(pg_temp.ln(p_event, 'A-AUTRE-WAVE', p_amount),
      pg_temp.ln(p_event, 'C-CONVERSION', -p_amount),
      pg_temp.ln(p_event, 'C-CONVERSION', p_amount),
      (SELECT jsonb_build_object('account_id', a.id, 'amount', -p_amount) FROM account a
        WHERE a.ledger_id = pg_temp.lg(p_event) AND a.purpose = 'WALLET_PAID')),
    pg_temp.id(p_event));
  v_id := record_other_payment(gen_random_uuid(),
    v_tx, (SELECT cash_session_id FROM sess WHERE e = p_event), 'WAVE',
    p_amount, p_proof, CASE p_proof WHEN 'REFERENCE_SUFFIX' THEN 'AB12' END, NULL, NULL,
    pg_temp.id(CASE p_event WHEN '138d02' THEN '138e11' ELSE '138e01' END));
  INSERT INTO pg_temp.buy VALUES (p_key, v_id, v_tx, p_event);
  RETURN v_id;
END $$;
CREATE FUNCTION pg_temp.op_id(p_key text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM buy WHERE k = p_key $$;
CREATE FUNCTION pg_temp.tx(p_key text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT tx FROM buy WHERE k = p_key $$;
-- Clé d'objet factice (forme d'un UUID v4) et envoi déclaré au besoin.
CREATE FUNCTION pg_temp.k(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT 'receipts/' || substr(h, 1, 8) || '-' || substr(h, 9, 4) || '-4' || substr(h, 14, 3)
         || '-8' || substr(h, 18, 3) || '-' || substr(h, 21, 12)
    FROM (SELECT md5(p) AS h) x $$;
CREATE FUNCTION pg_temp.upload(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM receipt_upload WHERE object_key = pg_temp.k(p)) THEN
    PERFORM begin_receipt_upload(pg_temp.k(p));
  END IF;
  RETURN pg_temp.k(p);
END $$;
-- Rattachement seul (l'envoi p_obj n'est pas déclaré ici).
CREATE FUNCTION pg_temp.link(p_key text, p_obj text, p_size int DEFAULT 4,
                             p_media text DEFAULT 'image/png') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT store_receipt_photo(%L, %L, %L, ''k1'', %L, %s, %L)',
    pg_temp.op_id(p_key), pg_temp.k(p_obj), repeat('c', 64), p_media, p_size, repeat('a', 64))) $$;
CREATE FUNCTION pg_temp.store(p_key text, p_size int DEFAULT 4,
                              p_media text DEFAULT 'image/png') RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.upload(p_key);
  RETURN pg_temp.link(p_key, p_key, p_size, p_media);
END $$;
CREATE FUNCTION pg_temp.due(p_key text) RETURNS timestamptz LANGUAGE sql AS
  $$ SELECT purge_after FROM receipt_photo WHERE other_payment_id = pg_temp.op_id(p_key) $$;
CREATE FUNCTION pg_temp.in_90_days(p timestamptz) RETURNS boolean LANGUAGE sql AS $$
  SELECT p BETWEEN clock_timestamp() + interval '90 days' - interval '1 minute'
               AND clock_timestamp() + interval '90 days' $$;

-- ===== 1. Envoi, rattachement, lecture, refus ===================================================
SELECT is(pg_temp.code($$SELECT begin_receipt_upload('receipts/x')$$), '23514',
  'clé d''objet mal formée : refusée');
SELECT is(pg_temp.code($$SELECT begin_receipt_upload('autre/' || substr(pg_temp.k('z'), 10))$$),
  '23514', 'clé hors du préfixe receipts/ : refusée');
SELECT is(pg_temp.code($$SELECT begin_receipt_upload(pg_temp.k('dup'))$$), 'OK', 'envoi déclaré');
SELECT is(pg_temp.code($$SELECT begin_receipt_upload(pg_temp.k('dup'))$$), '23505',
  'même clé : refusée');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT begin_receipt_upload(pg_temp.k('sans'))$$), 'P0002',
  'sans prestataire de session : envoi refusé');
SELECT pg_temp.op();
SELECT pg_temp.buy('p1', 20000, 'PHOTO');
SELECT is(pg_temp.store('p1'), 'OK', 'photo rattachée');
SELECT ok((SELECT linked_at IS NOT NULL FROM receipt_upload WHERE object_key = pg_temp.k('p1')),
  'envoi marqué rattaché');
SELECT results_eq(
  $$SELECT * FROM read_receipt_photo(pg_temp.op_id('p1'))$$,
  $$SELECT pg_temp.k('p1'), repeat('c', 64), 'k1'::text, 'image/png'::text, NULL::timestamptz,
           false$$, 'lecture : référence de l''objet, empreinte du chiffré, non échue');
SELECT is(pg_temp.due('p1'), NULL::timestamptz, 'sans rapprochement ni perte : aucune échéance');
SELECT pg_temp.upload('p1-bis');
SELECT is(pg_temp.link('p1', 'p1-bis'), 'CL001', 'deuxième photo refusée');
SELECT pg_temp.buy('r1', 20000, 'REFERENCE_SUFFIX');
SELECT is(pg_temp.store('r1'), 'CL001', 'preuve par référence : photo refusée');
SELECT pg_temp.buy('n1', 100);
SELECT is(pg_temp.store('n1'), 'CL001', 'achat sans preuve : photo refusée');
SELECT is(pg_temp.code($$SELECT store_receipt_photo(pg_temp.id('1'), pg_temp.upload('u1'),
  repeat('c', 64), 'k1', 'image/png', 4, repeat('a', 64))$$), 'CL001', 'achat inconnu : refusé');
-- Bornes (l'achat p2 reçoit ensuite la plus grande photo admise).
SELECT pg_temp.buy('p2', 20000, 'PHOTO');
SELECT is(pg_temp.store('p2', 2097153), 'CL001', '2 097 153 octets : refusés');
SELECT is(pg_temp.store('p2', 0), 'CL001', 'taille nulle : refusée');
SELECT is(pg_temp.store('p2', 4, 'image/gif'), 'CL001', 'type image/gif : refusé');
SELECT is(pg_temp.code(format($f$SELECT store_receipt_photo(%L, %L, 'zz', 'k1', 'image/png', 4,
  repeat('a', 64))$f$, pg_temp.op_id('p2'), pg_temp.k('p2'))), '23514',
  'empreinte du chiffré mal formée : refusée');
SELECT is(pg_temp.code(format($f$SELECT store_receipt_photo(%L, %L, repeat('c', 64), 'k1',
  'image/png', 4, 'zz')$f$, pg_temp.op_id('p2'), pg_temp.k('p2'))), '23514',
  'empreinte du clair mal formée : refusée');
-- Envoi : inconnu, déjà rattaché, d'un autre prestataire.
SELECT is(pg_temp.link('p2', 'jamais-declare'), 'CL001', 'envoi inconnu : refusé');
SELECT is(pg_temp.link('p2', 'p1'), 'CL001', 'envoi déjà rattaché : refusé');
SELECT pg_temp.op('138a02');
SELECT pg_temp.upload('etranger');
SELECT pg_temp.op();
SELECT is(pg_temp.link('p2', 'etranger'), 'CL001', 'envoi d''un autre prestataire : refusé');
SELECT is(pg_temp.store('p2', 2097152, 'image/jpeg'), 'OK', '2 097 152 octets en JPEG : acceptés');
-- Autre prestataire.
SELECT pg_temp.buy('x1', 20000, 'PHOTO', '138d01');
SELECT pg_temp.upload('x1');
SELECT pg_temp.op('138a02');
SELECT is((SELECT count(*)::int FROM read_receipt_photo(pg_temp.op_id('p1'))), 0,
  'autre prestataire : aucune ligne lue');
SELECT is(pg_temp.link('x1', 'x1'), 'P0002', 'autre prestataire : rattachement refusé');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT * FROM read_receipt_photo(pg_temp.op_id('p1'))$$), 'P0002',
  'sans prestataire de session : lecture refusée');
SELECT pg_temp.op();
SELECT is(pg_temp.link('x1', 'x1'), 'OK', 'photo de x1 rattachée par son prestataire');

-- Contrôle différé : une photo existe à la validation quand la preuve est une photo.
CREATE FUNCTION pg_temp.validate(p_key text, p_photo boolean) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.buy(p_key, 20000, 'PHOTO');
  IF p_photo THEN PERFORM pg_temp.store(p_key); END IF;
  SET CONSTRAINTS other_payment_photo_required IMMEDIATE;
  SET CONSTRAINTS other_payment_photo_required DEFERRED;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.validate('v0', false), 'CL094', 'PHOTO sans photo à la validation : refusé');
SELECT is(pg_temp.validate('v1', true), 'OK', 'PHOTO avec photo : validé');

-- Immuabilité.
SELECT is(pg_temp.code($$UPDATE receipt_photo SET kid = 'k2'$$), 'CL001', 'kid immuable');
SELECT is(pg_temp.code($$UPDATE receipt_photo SET object_key = pg_temp.k('p1-bis')
  WHERE other_payment_id = pg_temp.op_id('p1')$$), 'CL001', 'objet non remplaçable');
SELECT is(pg_temp.code($$UPDATE receipt_photo SET cipher_sha256 = repeat('d', 64)$$), 'CL001',
  'empreinte du chiffré immuable');
SELECT is(pg_temp.code($$DELETE FROM receipt_photo$$), 'CL001', 'aucun DELETE');
SELECT is(pg_temp.code($$TRUNCATE receipt_photo$$), 'CL001', 'aucun TRUNCATE');

-- ===== 2. Rapprochement, échéance, vue ==========================================================
-- Importe une ligne sur A-AUTRE-WAVE et la rapproche de p_tx (import et rapprochement annulés
-- ensemble en cas de refus).
CREATE FUNCTION pg_temp.match_tx(p_tx uuid, p_ref text, p_amount bigint,
                                 p_event text DEFAULT '138d01') RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_line bigint;
  v_by uuid := pg_temp.id(CASE p_event WHEN '138d02' THEN '138e11' ELSE '138e02' END);
BEGIN
  PERFORM import_statement_lines(jsonb_build_object('ledger_id', pg_temp.lg(p_event),
      'account_id', pg_temp.acc(p_event, 'A-AUTRE-WAVE'), 'source', 'WAVE',
      'file_sha256', md5(p_ref) || md5(p_ref), 'statement_date', '2026-01-10',
      'closing_balance', 0, 'currency', 'XOF', 'imported_by', v_by),
    jsonb_build_array(jsonb_build_object('external_ref', p_ref, 'value_date', '2026-01-10',
      'amount', p_amount, 'currency', 'XOF')));
  SELECT id INTO v_line FROM external_statement_line WHERE external_ref = p_ref;
  PERFORM match_statement_line(v_line, p_tx, NULL, v_by);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- La ligne d'un achat : son montant par défaut.
CREATE FUNCTION pg_temp.match(p_key text, p_ref text, p_amount bigint DEFAULT NULL) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.match_tx(b.tx, p_ref, coalesce(p_amount, o.amount), b.e)
    FROM buy b JOIN other_payment o ON o.id = b.id WHERE b.k = p_key $$;
CREATE FUNCTION pg_temp.gap(p_key text) RETURNS int LANGUAGE sql AS
  $$ SELECT count(*)::int FROM other_payment_gap WHERE other_payment_id = pg_temp.op_id(p_key) $$;
SELECT is(pg_temp.gap('p1'), 1, 'achat seul : en écart (session encore ouverte comprise)');
SELECT results_eq($$SELECT ledger_id, tx_id, other_method, amount, cash_session_id
    FROM other_payment_gap WHERE other_payment_id = pg_temp.op_id('p1')$$,
  $$SELECT pg_temp.lg('138d01'), pg_temp.tx('p1'), 'WAVE'::text, 20000::bigint,
           (SELECT cash_session_id FROM sess WHERE e = '138d01')$$, 'colonnes de la vue');
-- SPEC « Comptes Autre » (ADR-351) : une ligne de même montant et de même sens, et une seule.
SELECT is(pg_temp.match('p1', 'ref-p1-a', -1), 'CL047', 'ligne de -1 : refusée');
SELECT is(pg_temp.match('p1', 'ref-p1-b', 1), 'CL047', 'ligne de +1 : refusée');
SELECT is(pg_temp.match('p1', 'ref-p1-c', 19999), 'CL047', 'ligne d''une unité de moins : refusée');
SELECT is(pg_temp.match('p1', 'ref-p1-d', -20000), 'CL047', 'montant opposé : refusé');
SELECT is(pg_temp.gap('p1'), 1, 'après les refus : toujours en écart');
SELECT is(pg_temp.due('p1'), NULL::timestamptz, 'après les refus : aucune échéance');
SELECT is(pg_temp.match('p1', 'ref-p1'), 'OK', 'ligne de relevé rapprochée sur l''achat');
SELECT is(pg_temp.match('p1', 'ref-p1-bis'), 'CL047', 'seconde ligne pour le même achat : refusée');
SELECT ok(pg_temp.in_90_days(pg_temp.due('p1')), 'rapprochement : échéance à 90 jours');
SELECT is(pg_temp.gap('p1'), 0, 'rapproché : absent des écarts');
SELECT is(pg_temp.due('p2'), NULL::timestamptz, 'les autres photos restent sans échéance');
SELECT is(pg_temp.match('n1', 'ref-n1'), 'OK', 'achat sans photo : rapprochement inchangé');
-- Contre-passation.
SELECT pg_temp.buy('rv', 300);
SELECT is(pg_temp.gap('rv'), 1, 'avant contre-passation : en écart');
SELECT post_transaction(pg_temp.lg('138d01'), 'REVERSAL', 'rv-rv', clock_timestamp(), 'ONLINE',
  (SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount))
     FROM posting WHERE transaction_id = pg_temp.tx('rv')), pg_temp.id('138d01'), pg_temp.tx('rv'));
SELECT is(pg_temp.gap('rv'), 0, 'contre-passé : absent des écarts');
-- Les autres types de transaction se rapprochent comme avant (ici la contre-passation, autre
-- montant que celui de l'achat).
SELECT is(pg_temp.match_tx((SELECT id FROM journal_transaction WHERE idempotency_key = 'rv-rv'),
  'ref-rv-rv', -1), 'OK', 'autre type de transaction : rapprochement inchangé');
-- Contre-passation partielle : admise (attendu de la caisse, WP03 et WP04).
SELECT pg_temp.buy('pa', 300);
CREATE FUNCTION pg_temp.reverse(p_key text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM post_transaction(pg_temp.lg('138d01'), 'REVERSAL', 'rv-' || p_key, clock_timestamp(),
    'ONLINE', (SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount))
                 FROM posting WHERE transaction_id = pg_temp.tx(p_key)),
    pg_temp.id('138d01'), pg_temp.tx(p_key));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Décision du porteur du 22/12/2026 (ADR-416) : photo d'un achat contre-passé gardée sans échéance.
SELECT pg_temp.buy('rvp', 20000, 'PHOTO');
SELECT is(pg_temp.store('rvp'), 'OK', 'photo de l''achat à contre-passer');
SELECT is(pg_temp.reverse('rvp'), 'OK', 'achat avec photo contre-passé');
SELECT is(pg_temp.due('rvp'), NULL::timestamptz, 'ADR-416 : contre-passé, aucune échéance posée');
-- Cloisonnement de la vue (invocateur cashless_app, RLS des trois tables).
SELECT pg_temp.op('138a02');
SELECT pg_temp.buy('o2', 20000, 'PHOTO', '138d02');
SELECT is(pg_temp.store('o2'), 'OK', 'photo du second prestataire');
GRANT SELECT ON buy TO cashless_app;
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM other_payment_gap),
  1, 'prestataire 2 : son seul achat en écart');
SELECT pg_temp.op();
SELECT is((SELECT count(*)::int FROM other_payment_gap
            WHERE ledger_id NOT IN (SELECT id FROM ledger)), 0, 'prestataire 1 : ses seuls achats');
SELECT is((SELECT count(*)::int FROM other_payment_gap WHERE amount = 20000), 4,
  'prestataire 1 : p2, r1, x1, v1 (celui du prestataire 2 exclu)');
RESET ROLE;

-- ===== 3. Perte confirmée =======================================================================
CREATE FUNCTION pg_temp.adj(p_key text, p_lines jsonb, p_event text DEFAULT '138d01')
RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p_event), 'ADJUSTMENT', p_key, clock_timestamp(),
    'BACKOFFICE', p_lines, NULL, NULL, pg_temp.id('138e01'), pg_temp.id('138e02')) $$;
-- L'écriture de perte : payeur +a, A-TRANSIT -a.
CREATE FUNCTION pg_temp.loss_adj(p_key text, p_amount bigint, p_payer text DEFAULT 'L-ORG-PERTES',
                                 p_event text DEFAULT '138d01') RETURNS uuid LANGUAGE sql AS $$
  SELECT pg_temp.adj(p_key, jsonb_build_array(pg_temp.ln(p_event, p_payer, p_amount),
    pg_temp.ln(p_event, 'A-TRANSIT', -p_amount)), p_event) $$;
CREATE FUNCTION pg_temp.lose(p_key text, p_tx uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT record_other_payment_loss(%L, %L)', pg_temp.op_id(p_key),
                             p_tx)) $$;
SELECT is(pg_temp.code($$SELECT pg_temp.loss_adj('trop-tot', 100, 'L-ORG-PERTES', '138d03')$$),
  'CL007', 'perte au-delà de A-TRANSIT : refusée à l''écriture de l''ADJUSTMENT');
-- A-TRANSIT de d01 approvisionné (fixture).
SELECT pg_temp.adj('dette', jsonb_build_array(pg_temp.ln('138d01', 'A-TRANSIT', 500000),
  pg_temp.ln('138d01', 'L-OPE-FRAIS', -500000)));
CREATE TEMP TABLE adj AS
  SELECT 'full' AS k, pg_temp.loss_adj('a-full', 20000) AS tx
  UNION ALL SELECT 'partial', pg_temp.loss_adj('a-partial', 50, 'L-OPE-PERTES')
  UNION ALL SELECT 'other', pg_temp.loss_adj('a-other', 100)
  UNION ALL SELECT 'spare', pg_temp.loss_adj('a-spare', 100)
  UNION ALL SELECT 'over', pg_temp.loss_adj('a-over', 20001)
  UNION ALL SELECT 'nopayer', pg_temp.adj('a-nopayer', jsonb_build_array(
      pg_temp.ln('138d01', 'L-ORG-COM', 100), pg_temp.ln('138d01', 'A-TRANSIT', -100)))
  UNION ALL SELECT 'notransit', pg_temp.adj('a-notransit', jsonb_build_array(
      pg_temp.ln('138d01', 'L-ORG-PERTES', 100), pg_temp.ln('138d01', 'L-ORG-COM', -100)))
  UNION ALL SELECT 'unrelated', pg_temp.adj('a-unrelated', jsonb_build_array(
      pg_temp.ln('138d01', 'L-ORG-COM', 100), pg_temp.ln('138d01', 'L-OPE-FRAIS', -100)))
  UNION ALL SELECT 'four', pg_temp.adj('a-four', jsonb_build_array(
      pg_temp.ln('138d01', 'L-ORG-PERTES', 100), pg_temp.ln('138d01', 'A-TRANSIT', -100),
      pg_temp.ln('138d01', 'L-ORG-COM', 100), pg_temp.ln('138d01', 'L-OPE-FRAIS', -100)))
  UNION ALL SELECT 'inverse', pg_temp.adj('a-inverse', jsonb_build_array(
      pg_temp.ln('138d01', 'A-TRANSIT', 100), pg_temp.ln('138d01', 'L-ORG-PERTES', -100)));
CREATE FUNCTION pg_temp.a(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT tx FROM adj WHERE k = p $$;
SELECT pg_temp.buy('l1', 20000, 'PHOTO');
SELECT is(pg_temp.store('l1'), 'OK', 'photo de l1');
SELECT pg_temp.buy(k, 100) FROM unnest(ARRAY['l2', 'l4', 'l3']) k;
-- Une perte exige la session fermée (0145, ADR-426) : tout est déclaré, aucun manque. Puis une
-- session neuve pour les achats suivants.
CREATE FUNCTION pg_temp.close_and_reopen() RETURNS void LANGUAGE plpgsql AS $$
DECLARE s uuid := (SELECT cash_session_id FROM sess WHERE e = '138d01'); c int; w bigint; t uuid;
BEGIN
  SELECT expected INTO w FROM cash_session_other_totals(s);
  c := count_cash_session(s, 0, pg_temp.id('138e01'), pg_temp.id('138f01'));
  PERFORM record_other_counts(s, c, pg_temp.id('138e01'),
    jsonb_build_array(jsonb_build_object('other_method', 'WAVE', 'amount', w)));
  PERFORM begin_cash_close(s, pg_temp.id('138e02'));
  t := post_transaction(pg_temp.lg('138d01'), 'CASH_CLOSE', 'cash-close:' || s, clock_timestamp(),
    'ONLINE', jsonb_build_array(pg_temp.ln('138d01', 'A-TRANSIT', w),
      pg_temp.ln('138d01', 'A-AUTRE-WAVE', -w)));
  PERFORM finish_cash_close(s, pg_temp.id('138e02'), t);
  UPDATE sess SET cash_session_id = (SELECT o.cash_session_id
    FROM open_cash_session(pg_temp.id('138f01'), pg_temp.id('138e01')) o) WHERE e = '138d01';
END $$;
SELECT is(pg_temp.lose('l1', pg_temp.a('full')), 'CL082', 'session ouverte : perte refusée');
SELECT pg_temp.close_and_reopen();
SELECT is(pg_temp.lose('l1', NULL), 'CL001', 'sans écriture : refusé');
SELECT is(pg_temp.lose('l1', pg_temp.tx('p1')), 'CL001', 'transaction d''achat : refusée');
-- Lignes conformes, seul le type diffère.
SELECT is(pg_temp.lose('l1', (SELECT post_transaction(pg_temp.lg('138d01'), 'ANOMALY_RESOLUTION',
    'a-type', clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
      pg_temp.ln('138d01', 'L-ORG-PERTES', 100), pg_temp.ln('138d01', 'A-TRANSIT', -100)),
    NULL, NULL, pg_temp.id('138e01'), pg_temp.id('138e02')))), 'CL001',
  'écriture d''un autre type : refusée');
SELECT is(pg_temp.lose('l1', (SELECT pg_temp.adj('a-d03', jsonb_build_array(
    pg_temp.ln('138d03', 'A-TRANSIT', 100), pg_temp.ln('138d03', 'L-OPE-FRAIS', -100)), '138d03'))),
  'CL001', 'ajustement d''un autre grand livre : refusé');
SELECT is(pg_temp.lose('l1', (SELECT pg_temp.loss_adj('a-d03-loss', 100, 'L-ORG-PERTES',
    '138d03'))), 'CL001', 'perte écrite sur un autre grand livre : refusée');
SELECT is(pg_temp.lose('l1', pg_temp.a(k)), 'CL001', 'lignes refusées : ' || k)
  FROM unnest(ARRAY['nopayer', 'notransit', 'unrelated', 'four', 'inverse', 'over']) k;
SELECT is((SELECT loss_tx_id FROM other_payment WHERE id = pg_temp.op_id('l1')), NULL::uuid,
  'aucun refus ne pose la perte');
SELECT is(pg_temp.gap('l1'), 1, 'avant la perte : en écart');
SELECT is(pg_temp.lose('l1', pg_temp.a('full')), 'OK', 'perte du montant plein acceptée');
SELECT is((SELECT loss_tx_id FROM other_payment WHERE id = pg_temp.op_id('l1')), pg_temp.a('full'),
  'loss_tx_id posé');
SELECT ok(pg_temp.in_90_days(pg_temp.due('l1')), 'perte : échéance à 90 jours');
SELECT is(pg_temp.gap('l1'), 0, 'en perte : absent des écarts');
SELECT is(pg_temp.lose('l1', pg_temp.a('spare')), 'CL082', 'deuxième perte : refusée');
SELECT is(pg_temp.reverse('l1'), 'CL082', 'contre-passation après la perte : refusée');
CREATE TEMP TABLE due1 AS SELECT pg_temp.due('l1') AS d;
-- ADR-420 point 3 (ADR-411) : l'argent arrivé après la perte reste une ligne non rapprochée.
SELECT is(pg_temp.match('l1', 'ref-l1'), 'CL082', 'rapprochement après la perte : refusé');
SELECT is((SELECT count(*)::int FROM external_statement_line
            WHERE matched_tx_id = pg_temp.tx('l1')), 0, 'aucune ligne rapprochée de l''achat perdu');
SELECT is(pg_temp.due('l1'), (SELECT d FROM due1), 'refus : échéance inchangée');
SELECT is(pg_temp.code($$UPDATE receipt_photo SET purge_after = purge_after + interval '1 day'
  WHERE other_payment_id = pg_temp.op_id('l1')$$), 'CL001', 'échéance posée : immuable');
SELECT is(pg_temp.lose('l2', pg_temp.a('partial')), 'OK',
  'montant partiel, payeur plateforme (L-OPE-PERTES) : accepté');
SELECT is(pg_temp.reverse('l2'), 'CL082', 'contre-passation après une perte partielle : refusée');
SELECT is(pg_temp.lose('l4', pg_temp.a('partial')), 'CL001',
  'une écriture ne vaut que pour un achat');
SELECT is(pg_temp.lose('p1', pg_temp.a('other')), 'CL082', 'achat rapproché : refusé');
SELECT is(pg_temp.lose('rv', pg_temp.a('other')), 'CL082', 'achat contre-passé : refusé');
SELECT pg_temp.op('138a02');
SELECT is(pg_temp.lose('l3', pg_temp.a('other')), 'P0002', 'autre prestataire : refusé');
SELECT pg_temp.op();
SELECT is(pg_temp.code($$SELECT record_other_payment_loss(pg_temp.id('1'), pg_temp.a('other'))$$),
  'P0002', 'achat inconnu : introuvable');
SELECT is(pg_temp.lose('l3', pg_temp.a('other')), 'OK', 'écriture libre : acceptée');
SELECT lives_ok(format($f$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, 'OTHER_PAYMENT_LOSS', '{}', %L)$f$, pg_temp.id('138a01'), pg_temp.id('138e01')),
  'approval_request : action OTHER_PAYMENT_LOSS acceptée');

-- ADR-416 (OP-N325) : seuls un achat jamais rapproché et un achat contre-passé laissent
-- l'échéance de la photo vide ; rapproché ou en perte, elle existe toujours.
CREATE TEMP TABLE photo_fate AS
SELECT p.purge_after IS NULL AS sans, o.loss_tx_id IS NOT NULL AS perte,
       EXISTS (SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = o.tx_id) AS rappr,
       EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = o.tx_id) AS contre
  FROM receipt_photo p JOIN other_payment o ON o.id = p.other_payment_id;
SELECT ok((SELECT count(*) FILTER (WHERE perte) > 0 AND count(*) FILTER (WHERE rappr) > 0
                  AND count(*) FILTER (WHERE sans AND contre) > 0
                  AND count(*) FILTER (WHERE sans AND NOT contre) > 0 FROM photo_fate),
  'les quatre cas sont représentés');
SELECT is((SELECT count(*)::int FROM photo_fate WHERE sans AND (perte OR rappr)), 0,
  'ADR-416 : rapproché ou en perte, l''échéance existe');
SELECT is((SELECT count(*)::int FROM photo_fate WHERE NOT sans AND NOT perte AND NOT rappr), 0,
  'ADR-416 : ni rapproché ni en perte, aucune échéance');

-- ===== 4. Droits ================================================================================
CREATE TEMP TABLE rels AS SELECT unnest(ARRAY['other_payment', 'receipt_photo', 'receipt_upload',
  'cash_session_other_count', 'other_payment_gap']) AS t;
SELECT is((SELECT count(*)::int FROM pg_roles r, rels,
             unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
            WHERE r.rolname LIKE 'cashless\_%' AND has_table_privilege(r.rolname, t, p)), 0,
  'aucun rôle applicatif n''a de droit d''écriture sur les cinq relations');
SELECT is((SELECT count(*)::int FROM pg_roles r, rels, pg_attribute a,
             unnest(ARRAY['INSERT', 'UPDATE']) p
            WHERE r.rolname LIKE 'cashless\_%' AND a.attnum > 0 AND NOT a.attisdropped
              AND a.attrelid = t::regclass
              AND has_column_privilege(r.rolname, a.attrelid, a.attnum, p)), 0,
  'aucun droit d''écriture par colonne non plus');
SELECT is((SELECT count(*)::int FROM pg_roles r WHERE r.rolname LIKE 'cashless\_%'
              AND has_column_privilege(r.rolname, 'receipt_photo', 'object_key', 'SELECT')), 0,
  'object_key : lu par aucun rôle applicatif');
SELECT is((SELECT count(*)::int FROM pg_roles r WHERE r.rolname LIKE 'cashless\_%'
              AND has_any_column_privilege(r.rolname, 'receipt_upload', 'SELECT')), 0,
  'receipt_upload : lu par aucun rôle applicatif');
SELECT is((SELECT array_agg(r.rolname::text || ':' || t ORDER BY r.rolname, t::text COLLATE "C")
             FROM pg_roles r,
             unnest(ARRAY['other_payment', 'cash_session_other_count', 'other_payment_gap']) t
            WHERE r.rolname LIKE 'cashless\_%' AND has_table_privilege(r.rolname, t, 'SELECT')),
  ARRAY['cashless_app:cash_session_other_count', 'cashless_app:other_payment',
        'cashless_app:other_payment_gap'], 'lecture : cashless_app seul');
SELECT is((SELECT count(*)::int FROM rels, unnest(ARRAY['party', 'journal_transaction']) u(x),
             LATERAL (VALUES (t), (x)) v(n)
            WHERE has_any_column_privilege('cashless_maint', n, 'SELECT')), 0,
  'cashless_maint : ne lit ni prestataire, ni achat, ni montant, ni clé par les tables');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT object_key FROM receipt_photo$$), '42501',
  'cashless_app : SELECT object_key refusé');
SELECT is(pg_temp.code($$SELECT other_payment_id, purge_after, cipher_sha256 FROM receipt_photo$$),
  'OK', 'cashless_app : les autres colonnes sont lisibles');
SELECT is((SELECT count(*)::int FROM read_receipt_photo(pg_temp.op_id('p1'))), 1,
  'cashless_app : lecture par la fonction');
SELECT is(pg_temp.code(s), '42501', 'cashless_app : refusé : ' || s)
  FROM unnest(ARRAY[
    'INSERT INTO other_payment DEFAULT VALUES', 'UPDATE other_payment SET amount = 1',
    'DELETE FROM other_payment', 'INSERT INTO receipt_photo DEFAULT VALUES',
    'UPDATE receipt_photo SET purge_after = now()', 'DELETE FROM receipt_photo',
    'SELECT * FROM receipt_upload', 'INSERT INTO receipt_upload DEFAULT VALUES',
    'UPDATE receipt_upload SET claimed_at = now()', 'DELETE FROM receipt_upload',
    'INSERT INTO cash_session_other_count DEFAULT VALUES',
    'UPDATE cash_session_other_count SET declared_amount = 1',
    'DELETE FROM cash_session_other_count',
    'UPDATE other_payment_gap SET amount = 1',
    'SELECT claim_receipt_deletions(10)', 'SELECT confirm_receipt_deletion(''x'')']) s;
RESET ROLE;

-- ===== 5. Effacement : réserver, supprimer (S3), confirmer ======================================
SELECT is(pg_temp.match('o2', 'ref-o2'), 'OK', 'achat du second prestataire rapproché')
  FROM pg_temp.op('138a02');
SELECT pg_temp.op();
-- Orphelins (jamais rattachés) : 23 h 59 et 24 h. Âges et échéances posés par le propriétaire,
-- dans la transaction de test seulement. Les autres envois de la suite sont récents.
SELECT pg_temp.upload('orph-jeune'), pg_temp.upload('orph-vieux');
UPDATE receipt_upload SET created_at = clock_timestamp() - interval '23 hours 59 minutes'
 WHERE object_key = pg_temp.k('orph-jeune');
UPDATE receipt_upload SET created_at = clock_timestamp() - interval '24 hours'
 WHERE object_key = pg_temp.k('orph-vieux');
-- Envois rattachés vieux de deux jours : sans échéance (p2, contre-passé rvp) ou non échus.
UPDATE receipt_upload SET created_at = clock_timestamp() - interval '48 hours'
 WHERE object_key IN (pg_temp.k('p2'), pg_temp.k('rvp'), pg_temp.k('l1'));
CREATE FUNCTION pg_temp.claim(p_limit int DEFAULT 100) RETURNS text[] LANGUAGE plpgsql AS $$
DECLARE r text[];
BEGIN
  SELECT coalesce(array_agg(c ORDER BY c COLLATE "C"), '{}') INTO r
    FROM claim_receipt_deletions(p_limit) c;
  RETURN r;
END $$;
CREATE FUNCTION pg_temp.keys(VARIADIC p text[]) RETURNS text[] LANGUAGE sql AS
  $$ SELECT array_agg(pg_temp.k(x) ORDER BY pg_temp.k(x) COLLATE "C") FROM unnest(p) x $$;
SELECT set_config('app.operator_id', '', true);
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code(format('SELECT claim_receipt_deletions(%s)', l)), 'CL001',
  'taille de lot refusée : ' || l) FROM unnest(ARRAY['NULL', '0', '1001']) l;
SELECT is(pg_temp.claim(), pg_temp.keys('orph-vieux'),
  'orphelin rendu à 24 h et pas avant ; photos non échues ou sans échéance jamais');
SELECT is(pg_temp.claim(), '{}'::text[], 'clé réservée : pas rendue à nouveau aussitôt');
RESET ROLE;
SELECT pg_temp.op();
SELECT pg_temp.buy('e1', 20000, 'PHOTO');
SELECT is(pg_temp.link('e1', 'orph-vieux'), 'CL001', 'envoi réservé : rattachement refusé');
SELECT is(pg_temp.store('e1'), 'OK', 'e1 reçoit un autre envoi');
-- Échéances : p1 et o2 échues (deux prestataires), l1 dans une heure.
ALTER TABLE receipt_photo DISABLE TRIGGER receipt_photo_immutable;
UPDATE receipt_photo SET purge_after = clock_timestamp() - interval '2 days'
 WHERE other_payment_id = pg_temp.op_id('p1');
UPDATE receipt_photo SET purge_after = clock_timestamp() - interval '1 second'
 WHERE other_payment_id = pg_temp.op_id('o2');
UPDATE receipt_photo SET purge_after = clock_timestamp() + interval '1 hour'
 WHERE other_payment_id = pg_temp.op_id('l1');
ALTER TABLE receipt_photo ENABLE TRIGGER receipt_photo_immutable;
SELECT results_eq($$SELECT object_key, purged_at, expired
    FROM read_receipt_photo(pg_temp.op_id('p1'))$$,
  $$VALUES (NULL::text, NULL::timestamptz, true)$$,
  'photo échue : object_key NULL avant même la suppression');
SELECT results_eq($$SELECT object_key, expired FROM read_receipt_photo(pg_temp.op_id('l1'))$$,
  $$VALUES (pg_temp.k('l1'), false)$$, 'une heure avant l''échéance : encore lisible');
SELECT set_config('app.operator_id', '', true);
SET LOCAL ROLE cashless_maint;
SELECT is(cardinality(pg_temp.claim(1)), 1, 'taille de lot respectée');
RESET ROLE;
UPDATE receipt_upload SET claimed_at = NULL
 WHERE object_key IN (pg_temp.k('p1'), pg_temp.k('o2'));
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.claim(), pg_temp.keys('p1', 'o2'),
  'photos échues des deux prestataires, sans prestataire de session ; rien d''autre');
RESET ROLE;
UPDATE receipt_upload SET claimed_at = clock_timestamp() - interval '15 minutes'
 WHERE object_key = pg_temp.k('p1');
UPDATE receipt_upload SET claimed_at = clock_timestamp() - interval '14 minutes'
 WHERE object_key IN (pg_temp.k('o2'), pg_temp.k('orph-vieux'));
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.claim(), pg_temp.keys('p1'),
  'non confirmée : rendue après 15 minutes, pas après 14');
SELECT is(pg_temp.code(format('SELECT confirm_receipt_deletion(%L)', pg_temp.k('l1'))), 'CL001',
  'confirmation d''une clé non réservée : refusée');
SELECT is(pg_temp.code($$SELECT confirm_receipt_deletion('receipts/inconnue')$$), 'CL001',
  'confirmation d''une clé inconnue : refusée');
SELECT is(pg_temp.code(format('SELECT confirm_receipt_deletion(%L)', pg_temp.k('p1'))), 'OK',
  'suppression confirmée');
SELECT is(pg_temp.code(format('SELECT confirm_receipt_deletion(%L)', pg_temp.k('orph-vieux'))),
  'OK', 'orphelin confirmé (aucune photo)');
RESET ROLE;
CREATE TEMP TABLE done AS SELECT deleted_at, purged_at FROM receipt_upload u
  JOIN receipt_photo p USING (object_key) WHERE u.object_key = pg_temp.k('p1');
SELECT ok((SELECT deleted_at IS NOT NULL AND purged_at IS NOT NULL FROM done),
  'confirmation : deleted_at et purged_at posés');
SELECT ok((SELECT count(*) = 0 FROM receipt_photo p
            WHERE p.purged_at IS NOT NULL AND p.object_key <> pg_temp.k('p1')),
  'aucune autre photo datée effacée');
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code(format('SELECT confirm_receipt_deletion(%L)', pg_temp.k('p1'))), 'OK',
  'confirmation rejouée');
RESET ROLE;
SELECT results_eq($$SELECT deleted_at, purged_at FROM receipt_upload u
    JOIN receipt_photo p USING (object_key) WHERE u.object_key = pg_temp.k('p1')$$,
  $$SELECT * FROM done$$, 'rejeu : les dates ne bougent pas');
UPDATE receipt_upload SET claimed_at = clock_timestamp() - interval '1 day'
 WHERE object_key IN (pg_temp.k('p1'), pg_temp.k('orph-vieux'));
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.claim(), '{}'::text[], 'clé confirmée : plus jamais rendue');
RESET ROLE;
SELECT pg_temp.op();
SELECT pg_temp.buy('e2', 20000, 'PHOTO');
SELECT is(pg_temp.link('e2', 'orph-vieux'), 'CL001', 'envoi effacé : rattachement refusé');
SELECT pg_temp.store('e2');
SELECT results_eq($$SELECT object_key, purged_at IS NOT NULL, expired
    FROM read_receipt_photo(pg_temp.op_id('p1'))$$, $$VALUES (NULL::text, true, true)$$,
  'après suppression : object_key NULL, purged_at rendu');
-- Une photo datée effacée ne rend pas sa clé, même sans échéance.
UPDATE receipt_photo SET purged_at = clock_timestamp()
 WHERE other_payment_id = pg_temp.op_id('e2');
SELECT is((SELECT object_key FROM read_receipt_photo(pg_temp.op_id('e2'))), NULL::text,
  'photo effacée : object_key NULL');
SELECT is(pg_temp.due('rvp'), NULL::timestamptz,
  'ADR-416 : achat contre-passé, photo toujours sans échéance ni réservation');

-- Une clé dont la suppression échoue sans cesse ne prend pas la place des clés jamais essayées.
SELECT pg_temp.upload('orph-echec'), pg_temp.upload('orph-neuf');
UPDATE receipt_upload SET created_at = clock_timestamp() - interval '30 days',
       claimed_at = clock_timestamp() - interval '1 hour'
 WHERE object_key = pg_temp.k('orph-echec');
UPDATE receipt_upload SET created_at = clock_timestamp() - interval '30 hours'
 WHERE object_key = pg_temp.k('orph-neuf');
SELECT set_config('app.operator_id', '', true);
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.claim(1), pg_temp.keys('orph-neuf'), 'clé jamais essayée rendue d''abord');
SELECT is(pg_temp.claim(1), pg_temp.keys('orph-echec'), 'puis la clé en échec');
RESET ROLE;
SELECT pg_temp.op();

-- Limite héritée (post-roles § 12c) : un propriétaire soumis à la RLS forcée ne voit aucune ligne ;
-- les deux fonctions échouent au lieu de ne rien rendre. Rôle annulé par le ROLLBACK.
CREATE ROLE t138_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT CREATE, USAGE ON SCHEMA public TO t138_owner;
ALTER TABLE receipt_upload OWNER TO t138_owner;
ALTER TABLE receipt_photo OWNER TO t138_owner;
ALTER FUNCTION claim_receipt_deletions(int) OWNER TO t138_owner;
ALTER FUNCTION confirm_receipt_deletion(text) OWNER TO t138_owner;
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code($$SELECT claim_receipt_deletions(10)$$), '42501',
  'réservation, propriétaire soumis à la RLS : échec visible');
SELECT is(pg_temp.code($$SELECT confirm_receipt_deletion('x')$$), '42501',
  'confirmation, propriétaire soumis à la RLS : échec visible');

SELECT * FROM finish();
ROLLBACK;
