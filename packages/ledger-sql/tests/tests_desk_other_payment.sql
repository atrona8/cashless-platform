-- Achat « Autre » : base de données (migration 0136 ; mission RS, lot WP03, repris de la mission C
-- ;
-- ADR-351, ADR-411 ; FR-102 à FR-108, NFR-001, C-001, C-002, C-005, C-006, SC-002) — pgTAP, à la
-- main.
-- Lancer : PGDATABASE=<base> bash docs/passation-RS/scripts/pgtap.sh
-- tests/tests_desk_other_payment.sql
-- Exécuté en propriétaire (les droits des fonctions nouvelles sont posés par WP05), sauf le cas A6.
-- Couvre : TOPUP_OTHER (CL093 hors PLATFORM et hors ONLINE, CLOSING, garde 5, plafonds CL008/CL009,
-- contre-passation), ensure_other_payment_account, seuils de l'événement, other_payment (CL094,
-- CL095, immuabilité, session), issuance_coverage, non-effet sur LEGACY, parcours de bout en bout.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
-- Cette suite éprouve 0136 seule. Deux ajouts de 0138, éprouvés par tests_receipts_gaps_loss, sont
-- retirés dans sa transaction (annulée) : la photo exigée à la validation (ses achats PHOTO n'en
-- ont pas, et l'événement en attente empêcherait le TRUNCATE) et la clé étrangère de receipt_photo
-- (elle refuserait le TRUNCATE avant le déclencheur).
DROP TRIGGER other_payment_photo_required ON other_payment;
ALTER TABLE receipt_photo DROP CONSTRAINT receipt_photo_other_payment_id_fkey;

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.op() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('136a01')::text, true) $$;

-- Données (propriétaire). Événements : d01 PLATFORM (achats, guichet), d02 LEGACY, d03 PLATFORM en
-- CLOSING, d04 PLATFORM avec plafonds (organisateur d'un pays à plafonds), d05 PLATFORM (autre).
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('136a00'), 'PLATFORM', 'Plateforme 0136', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('136a01'), 'OPERATOR', 'Prestataire 0136', 'SN'),
       (pg_temp.id('136a02'), 'OPERATOR', 'Autre prestataire 0136', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('136b01'), 'ORGANIZER', pg_temp.id('136a01'), 'Organisateur 0136', 'SN'),
       (pg_temp.id('136b02'), 'ORGANIZER', pg_temp.id('136a01'), 'Organisateur plafonds', 'CI');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('136c01'), 'SN', 136001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
  max_wallet_balance, unidentified_max_balance, identified_monthly_limit,
    unidentified_monthly_limit)
VALUES (pg_temp.id('136c02'), 'CI', 136002, '2026-01-01', 'LEGAL_ACCOUNT', 5000, 5000, 7000, 7000);
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
SELECT pg_temp.id(e), pg_temp.id('136a01'), pg_temp.id(o), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id(j), 'ORGANIZER', 'ORGANIZER', 'LIVE', m, clock_timestamp()
  FROM (VALUES ('136d01', '136b01', '136c01', 'PLATFORM'), ('136d02', '136b01', '136c01', 'LEGACY'),
               ('136d03', '136b01', '136c01', 'PLATFORM'), ('136d04', '136b02', '136c02',
                 'PLATFORM'),
               ('136d05', '136b01', '136c01', 'PLATFORM')) AS v(e, o, j, m);
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e))
  FROM unnest(ARRAY['136d01', '136d02', '136d03', '136d04', '136d05']) e;
SELECT open_event_wallet(pg_temp.id(e))
  FROM unnest(ARRAY['136d01', '136d02', '136d03', '136d04', '136d05']) e;

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
SELECT open_psp_accounts(pg_temp.lg(e)) FROM unnest(ARRAY['136d01', '136d02', '136d04']) e;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.bal(p_event text, p_code text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce((SELECT balance FROM account_balance
                       WHERE account_id = pg_temp.acc(p_event, p_code)), 0)::bigint $$;
CREATE FUNCTION pg_temp.ln(p_event text, p_code text, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_event, p_code),
                                             'amount', p_amount) $$;
CREATE FUNCTION pg_temp.lw(p_event text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id, 'amount', p_amount) FROM account a
   WHERE a.ledger_id = pg_temp.lg(p_event) AND a.purpose = 'WALLET_PAID' $$;
CREATE FUNCTION pg_temp.suffix(p_method text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_method WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM' WHEN 'CARD_TPE' THEN
    'TPE'
                       WHEN 'BANK_TRANSFER' THEN 'VIREMENT' WHEN 'OM' THEN 'OM'
                       ELSE 'DIVERS' END $$;
CREATE FUNCTION pg_temp.post(p_event text, p_type text, p_key text, p_lines jsonb,
                             p_source text DEFAULT 'ONLINE', p_reverses uuid DEFAULT NULL)
RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p_event), p_type, p_key, clock_timestamp(), p_source, p_lines,
                          pg_temp.id(p_event), p_reverses)
$$;
CREATE FUNCTION pg_temp.try_post(p_event text, p_type text, p_key text, p_lines jsonb,
                                 p_source text DEFAULT 'ONLINE') RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.post(p_event, p_type, p_key, p_lines, p_source);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
-- Lignes d'un achat « Autre » de a unités par le moyen m (quatre lignes, C-CONVERSION soldé).
CREATE FUNCTION pg_temp.other_lines(p_event text, p_method text, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(pg_temp.ln(p_event, 'A-AUTRE-' || pg_temp.suffix(p_method), p_amount),
    pg_temp.ln(p_event, 'C-CONVERSION', -p_amount), pg_temp.ln(p_event, 'C-CONVERSION', p_amount),
    pg_temp.lw(p_event, -p_amount)) $$;
CREATE FUNCTION pg_temp.top(p_event text, p_key text, p_amount bigint,
                            p_method text DEFAULT 'WAVE', p_source text DEFAULT 'ONLINE')
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM ensure_other_payment_account(pg_temp.lg(p_event),
    CASE p_method WHEN 'OM' THEN 'ORANGE_MONEY' ELSE p_method END);
  RETURN pg_temp.try_post(p_event, 'TOPUP_OTHER', p_key,
                          pg_temp.other_lines(p_event, p_method, p_amount), p_source);
END $$;
CREATE FUNCTION pg_temp.txid(p_event text, p_key text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM journal_transaction
      WHERE ledger_id = pg_temp.lg(p_event) AND idempotency_key = p_key $$;

-- Personnes : e01 caissier, e02 superviseur, e03 caissier (non superviseur), e04 superviseur d'un
-- autre événement, e05 superviseur révoqué, e06 superviseur saisissant son propre achat.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id('136e0' || i), pg_temp.id('136a01'), 'https://idp.test', 's0136e0' || i,
       'e' || i || '@test', 'Personne ' || i FROM generate_series(1, 6) i;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('136e01'), 'CASHIER', 'EVENT', pg_temp.id('136d01'), NULL),
       (pg_temp.id('136e02'), 'SUPERVISOR', 'EVENT', pg_temp.id('136d01'), NULL),
       (pg_temp.id('136e03'), 'CASHIER', 'EVENT', pg_temp.id('136d01'), NULL),
       (pg_temp.id('136e04'), 'SUPERVISOR', 'EVENT', pg_temp.id('136d02'), NULL),
       (pg_temp.id('136e05'), 'SUPERVISOR', 'EVENT', pg_temp.id('136d01'), NULL),
       (pg_temp.id('136e06'), 'SUPERVISOR', 'EVENT', pg_temp.id('136d01'), NULL);
UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = pg_temp.id('136e01')
 WHERE user_id = pg_temp.id('136e05');
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('136f01'), pg_temp.id('136a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('136d01'),
        'C0136-01'),
       (pg_temp.id('136f02'), pg_temp.id('136a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('136d01'),
        'C0136-02');
CREATE TEMP TABLE sess (n int, cash_session_id uuid);
INSERT INTO sess SELECT 1, s.cash_session_id
  FROM open_cash_session(pg_temp.id('136f01'), pg_temp.id('136e01')) s;
INSERT INTO sess SELECT 2, s.cash_session_id
  FROM open_cash_session(pg_temp.id('136f02'), pg_temp.id('136e01')) s;
CREATE FUNCTION pg_temp.sess(p int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT cash_session_id FROM pg_temp.sess WHERE n = p $$;

-- ===== 1. TOPUP_OTHER : accepté, refus CL093 ===================================================
SELECT is(pg_temp.top('136d01', 'to-ok', 8000), 'OK', 'PLATFORM, ONLINE : TOPUP_OTHER accepté');
SELECT is((SELECT count(*)::int FROM posting WHERE transaction_id = pg_temp.txid('136d01',
  'to-ok')),
  4, 'achat « Autre » : quatre lignes');
SELECT is(pg_temp.bal('136d01', 'C-CONVERSION'), 0::bigint, 'C-CONVERSION reste soldé');
SELECT is(pg_temp.bal('136d01', 'A-AUTRE-WAVE'), 8000::bigint, 'A-AUTRE-WAVE débité du montant');
SELECT is(pg_temp.try_post('136d02', 'TOPUP_OTHER', 'to-legacy', jsonb_build_array(
    pg_temp.ln('136d02', 'A-PSP-WAVE', 1000), pg_temp.lw('136d02', -1000))),
  'CL093 Achat « Autre » non admis', 'LEGACY : TOPUP_OTHER refusé (CL093)');
SELECT is((SELECT count(*)::int FROM journal_transaction
            WHERE ledger_id = pg_temp.lg('136d02') AND type = 'TOPUP_OTHER'), 0,
  'LEGACY : aucune écriture laissée par le refus');
SELECT is(pg_temp.top('136d01', 'to-off', 1000, 'WAVE', 'OFFLINE_SYNC'),
  'CL093 Achat « Autre » non admis', 'OFFLINE_SYNC : refusé (CL093)');
SELECT is(pg_temp.top('136d01', 'to-edge', 1000, 'WAVE', 'EDGE_SYNC'),
  'CL093 Achat « Autre » non admis', 'EDGE_SYNC : refusé (CL093)');
SELECT is(pg_temp.top('136d01', 'to-psp', 1000, 'WAVE', 'PSP_WEBHOOK'),
  'CL093 Achat « Autre » non admis', 'PSP_WEBHOOK : refusé (CL093)');
SELECT is(left(pg_temp.top('136d01', 'to-bo', 1000, 'WAVE', 'BACKOFFICE'), 5), 'CL093',
  'BACKOFFICE : refusé (CL093)');
SELECT is(pg_temp.try_post('136d01', 'TOPUP_OTHER', 'to-1paire', jsonb_build_array(
    pg_temp.ln('136d01', 'A-AUTRE-WAVE', 1000), pg_temp.lw('136d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'TOPUP_OTHER sans conversion : refusé (garde 2)');
SELECT is(pg_temp.try_post('136d01', 'TOPUP_OTHER', 'to-sansargent', jsonb_build_array(
    pg_temp.ln('136d01', 'L-ORG-PROMO', 1000), pg_temp.ln('136d01', 'C-CONVERSION', -1000),
    pg_temp.ln('136d01', 'C-CONVERSION', 1000), pg_temp.lw('136d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (UV sans argent reçu)',
  'TOPUP_OTHER sans compte d''argent débité : refusé (garde 2)');
SELECT is(pg_temp.try_post('136d01', 'TOPUP_OTHER', 'to-nonsolde', jsonb_build_array(
    pg_temp.ln('136d01', 'C-CONVERSION', 1000), pg_temp.lw('136d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (C-CONVERSION non soldé)',
  'TOPUP_OTHER non soldé : refusé (garde 1)');
SELECT is(pg_temp.try_post('136d01', 'TOPUP_OTHER', 'to-ecart', jsonb_build_array(
    pg_temp.ln('136d01', 'A-AUTRE-WAVE', 1000), pg_temp.ln('136d01', 'C-CONVERSION', -1000),
    pg_temp.ln('136d01', 'C-CONVERSION', 1000), pg_temp.lw('136d01', -600),
    pg_temp.ln('136d01', 'L-ORG-PROMO', -400))),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'TOPUP_OTHER : UV différentes de l''argent converti refusées');
SELECT is(pg_temp.try_post('136d01', 'PURCHASE', 'pu-conv', jsonb_build_array(
    pg_temp.ln('136d01', 'C-CONVERSION', 100), pg_temp.ln('136d01', 'L-ORG-COM', -100))),
  'CL001 Conversion en UV : écriture incomplète (type PURCHASE interdit sur C-CONVERSION)',
  'PURCHASE sur C-CONVERSION toujours refusé');
-- CLOSING.
UPDATE ledger SET status = 'CLOSING' WHERE id = pg_temp.lg('136d03');
SELECT is(pg_temp.top('136d03', 'to-closing', 1000),
  'CL004 Événement en clôture : TOPUP_OTHER refusé',
  'CLOSING : TOPUP_OTHER refusé (CL004)');
-- REVERSAL : contre-passation d'un TOPUP_OTHER accepté (une seule par original).
CREATE FUNCTION pg_temp.try_rev(p_event text, p_key text, p_orig text, p_method text,
                                p_amount bigint) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.post(p_event, 'REVERSAL', p_key, jsonb_build_array(
    pg_temp.ln(p_event, 'A-AUTRE-' || pg_temp.suffix(p_method), -p_amount),
    pg_temp.ln(p_event, 'C-CONVERSION', p_amount), pg_temp.ln(p_event, 'C-CONVERSION', -p_amount),
    pg_temp.lw(p_event, p_amount)), 'ONLINE', pg_temp.txid(p_event, p_orig));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
SELECT is(pg_temp.top('136d01', 'to-rv', 5000, 'OM'), 'OK', 'achat à contre-passer');
SELECT is(pg_temp.try_rev('136d01', 'rv-ok', 'to-rv', 'OM', 2000), 'OK',
  'REVERSAL partiel d''un TOPUP_OTHER : accepté');
SELECT is(pg_temp.bal('136d01', 'C-CONVERSION'), 0::bigint, 'REVERSAL : C-CONVERSION reste à 0');
SELECT is(pg_temp.bal('136d01', 'A-AUTRE-OM'), 3000::bigint,
  'REVERSAL : l''argent « Autre » ressorti');

-- ===== 2. Plafonds (check_wallet_limits) : TOPUP_OTHER compté avec TOPUP et TOPUP_CASH =========
SELECT open_psp_accounts(pg_temp.lg('136d04'));
SELECT is(pg_temp.top('136d04', 'lim-1', 3000), 'OK', 'plafond de solde : 3000 sur 5000 accepté');
SELECT is(left(pg_temp.top('136d04', 'lim-2', 2500), 5), 'CL008',
  'plafond de solde dépassé par un achat « Autre » : CL008');
SELECT is(pg_temp.bal('136d04', 'A-AUTRE-WAVE'), 3000::bigint, 'le refus CL008 ne laisse rien');
-- Nouvelle version du profil (un profil ne se modifie pas) : plus de plafond de solde, plafond
-- mensuel gardé.
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
  identified_monthly_limit, unidentified_monthly_limit)
VALUES (pg_temp.id('136c03'), 'CI', 136003, '2026-01-01', 'LEGAL_ACCOUNT', 7000, 7000);
UPDATE event SET jurisdiction_id = pg_temp.id('136c03') WHERE id = pg_temp.id('136d04');
SELECT is(pg_temp.top('136d04', 'lim-3', 2000), 'OK', 'plafond mensuel : 5000 sur 7000 accepté');
SELECT is(pg_temp.try_post('136d04', 'TOPUP', 'lim-psp', jsonb_build_array(
    pg_temp.ln('136d04', 'A-PSP-WAVE', 1500), pg_temp.ln('136d04', 'C-CONVERSION', -1500),
    pg_temp.ln('136d04', 'C-CONVERSION', 1500), pg_temp.lw('136d04', -1500))), 'OK',
  'plafond mensuel : TOPUP de 1500 (total 6500) accepté');
SELECT is(left(pg_temp.top('136d04', 'lim-4', 600), 5), 'CL009',
  'plafond mensuel : TOPUP + TOPUP_OTHER au-delà de 7000 : CL009');
-- Marge annoncée (0143) : la même assiette que le refus, sinon un paiement PSP accepté serait refusé.
SELECT is(wallet_topup_headroom((SELECT wallet_id FROM account
             WHERE ledger_id = pg_temp.lg('136d04') AND purpose = 'WALLET_PAID'), clock_timestamp()),
  500::bigint, 'marge de recharge : les achats « Autre » du mois sont déduits (7000 - 6500)');

-- ===== 3. ensure_other_payment_account, account_purpose_guard ====================================
SELECT pg_temp.op();
SELECT is(ensure_other_payment_account(pg_temp.lg('136d01'), 'WAVE'), pg_temp.acc('136d01',
  'A-AUTRE-WAVE'),
  'ensure_other_payment_account : même identifiant au second appel');
SELECT is((SELECT count(DISTINCT ensure_other_payment_account(pg_temp.lg('136d01'), m))::int
             FROM unnest(ARRAY['WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER']) m), 5,
  'cinq moyens, cinq comptes');
SELECT is((SELECT array_agg(code ORDER BY code) FROM account
            WHERE ledger_id = pg_temp.lg('136d01') AND purpose = 'OTHER_PAYMENT'),
  ARRAY['A-AUTRE-DIVERS', 'A-AUTRE-OM', 'A-AUTRE-TPE', 'A-AUTRE-VIREMENT', 'A-AUTRE-WAVE'],
  'codes A-AUTRE-<suffixe>');
SELECT is((SELECT row(family::text, normal_side, allow_negative, hot, is_active,
  owner_party_id)::text
             FROM account WHERE id = pg_temp.acc('136d01', 'A-AUTRE-TPE')),
  row('ASSET', 'D', false, false, true, ledger_desk_holder(pg_temp.lg('136d01')))::text,
  'compte : ASSET, côté D, sans négatif, froid, actif, titulaire = détenteur du guichet');
SELECT is((SELECT count(*)::int FROM account_balance WHERE account_id = pg_temp.acc('136d01',
  'A-AUTRE-DIVERS')),
  1, 'ligne account_balance créée');
SELECT is(pg_temp.code($$SELECT ensure_other_payment_account(pg_temp.lg('136d02'), 'WAVE')$$),
  'CL093',
  'LEGACY : ensure_other_payment_account refusé (CL093)');
SELECT is(pg_temp.code($$SELECT ensure_other_payment_account(pg_temp.lg('136d01'), 'PAYPAL')$$),
  'CL001',
  'moyen inconnu : CL001');
SELECT is(pg_temp.code($$SELECT ensure_other_payment_account(pg_temp.lg('136d01'), NULL)$$),
  'CL001',
  'moyen nul : CL001');
SELECT set_config('app.operator_id', pg_temp.id('136a02')::text, true);
SELECT is(pg_temp.code($$SELECT ensure_other_payment_account(pg_temp.lg('136d01'), 'WAVE')$$),
  'P0002',
  'prestataire étranger : refusé (assert_tenant)');
SELECT pg_temp.op();
UPDATE account SET is_active = false WHERE id = pg_temp.acc('136d01', 'A-AUTRE-DIVERS');
SELECT is(pg_temp.code($$SELECT ensure_other_payment_account(pg_temp.lg('136d01'), 'OTHER')$$),
  'CL029',
  'compte inactif : CL029');
UPDATE account SET is_active = true WHERE id = pg_temp.acc('136d01', 'A-AUTRE-DIVERS');
GRANT EXECUTE ON FUNCTION ensure_other_payment_account(uuid, text) TO cashless_app;
SET LOCAL ROLE cashless_app;
SELECT throws_ok($$INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side)
  VALUES (pg_temp.id('136a01'), pg_temp.lg('136d05'), 'A-AUTRE-X', 'ASSET', 'OTHER_PAYMENT', 'D')$$,
  '42501', NULL, 'cashless_app : INSERT d''un compte OTHER_PAYMENT refusé');
SELECT throws_ok($$UPDATE account SET purpose = 'OTHER_PAYMENT'
  WHERE id = pg_temp.acc('136d01', 'L-ORG-COM')$$, '42501', NULL,
  'cashless_app : UPDATE du but vers OTHER_PAYMENT refusé');
SELECT lives_ok($$SELECT ensure_other_payment_account(pg_temp.lg('136d05'), 'WAVE')$$,
  'cashless_app : la fonction crée le compte (SECURITY DEFINER)');
RESET ROLE;
SELECT pg_temp.op();

-- ===== 4. Seuils de l'événement ==================================================================
SELECT is((SELECT row(other_payment_proof_threshold, other_payment_supervisor_threshold)::text
             FROM event WHERE id = pg_temp.id('136d05')), '(10000,50000)', 'seuils par défaut');
SELECT is(pg_temp.code($$UPDATE event SET other_payment_proof_threshold = -1
  WHERE id = pg_temp.id('136d05')$$), '23514', 'seuil de preuve négatif : 23514');
SELECT is(pg_temp.code($$UPDATE event SET other_payment_supervisor_threshold = -1
  WHERE id = pg_temp.id('136d05')$$), '23514', 'seuil du superviseur négatif : 23514');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conrelid = 'event'::regclass
            AND conname IN ('event_other_payment_proof_threshold_check',
                            'event_other_payment_supervisor_threshold_check')), 2,
  'contraintes nommées');

-- ===== 5. other_payment : CL094, CL095, session, immuabilité =====================================
-- Poste un achat de la clé p_key puis l'enregistre ; rend OK ou « SQLSTATE message ».
CREATE FUNCTION pg_temp.rec(p_key text, p_amount bigint, p_proof text DEFAULT NULL,
    p_suffix text DEFAULT NULL, p_appr uuid DEFAULT NULL, p_session int DEFAULT 1,
    p_method text DEFAULT 'WAVE', p_by uuid DEFAULT NULL, p_event text DEFAULT '136d01')
RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  r := pg_temp.top(p_event, p_key, p_amount, p_method);
  IF r <> 'OK' THEN RETURN r; END IF;
  PERFORM record_other_payment(gen_random_uuid(), pg_temp.txid(p_event, p_key),
    pg_temp.sess(p_session), p_method,
    p_amount, p_proof, p_suffix, p_appr, NULL, coalesce(p_by, pg_temp.id('136e01')));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
-- Sous le seuil de preuve (10 000 inclus) : aucune preuve.
SELECT is(pg_temp.rec('op-10000', 10000), 'OK', '10 000 sans preuve : accepté (seuil strict)');
SELECT is(left(pg_temp.rec('op-10001', 10001), 5), 'CL094', '10 001 sans preuve : CL094');
SELECT is(pg_temp.rec('op-10001s', 10001, 'REFERENCE_SUFFIX', 'ab12'), 'OK',
  '10 001 avec suffixe : accepté');
SELECT is(pg_temp.rec('op-10001p', 10001, 'PHOTO'), 'OK', '10 001 avec photo : accepté');
SELECT is(left(pg_temp.rec('op-sfx-sans', 10001, 'REFERENCE_SUFFIX'), 5), '23514',
  'suffixe de référence exigé avec REFERENCE_SUFFIX');
SELECT is(left(pg_temp.rec('op-sfx-long', 10001, 'REFERENCE_SUFFIX', 'abcde'), 5), '23514',
  'suffixe de 5 caractères refusé');
SELECT is(left(pg_temp.rec('op-sfx-photo', 10001, 'PHOTO', 'ab12'), 5), '23514',
  'suffixe refusé avec PHOTO');
SELECT is(left(pg_temp.rec('op-zero', 0), 5), 'CL001', 'montant nul : refusé');
-- Seuil du superviseur (50 000 inclus).
SELECT is(pg_temp.rec('op-50000', 50000, 'PHOTO'), 'OK',
  '50 000 sans superviseur : accepté (seuil strict)');
SELECT is(left(pg_temp.rec('op-50001', 50001, 'PHOTO'), 5), 'CL095',
  '50 001 sans superviseur : CL095');
SELECT is(left(pg_temp.rec('op-self', 50001, 'PHOTO', NULL, pg_temp.id('136e01')), 5), 'CL095',
  'approbateur = caissier : CL095');
SELECT is(left(pg_temp.rec('op-nosup', 50001, 'PHOTO', NULL, pg_temp.id('136e03')), 5), 'CL095',
  'approbateur sans rôle de superviseur : CL095');
SELECT is(left(pg_temp.rec('op-othev', 50001, 'PHOTO', NULL, pg_temp.id('136e04')), 5), 'CL095',
  'superviseur d''un autre événement : CL095');
SELECT is(left(pg_temp.rec('op-revoq', 50001, 'PHOTO', NULL, pg_temp.id('136e05')), 5), 'CL095',
  'superviseur révoqué : CL095');
SELECT is(pg_temp.rec('op-sup', 50001, 'PHOTO', NULL, pg_temp.id('136e02')), 'OK',
  'superviseur distinct : accepté');
SELECT is((SELECT approved_by FROM other_payment WHERE tx_id = pg_temp.txid('136d01', 'op-sup')),
  pg_temp.id('136e02'), 'approbateur enregistré');
SELECT is(left(pg_temp.rec('op-sup-soi', 50001, 'PHOTO', NULL, pg_temp.id('136e06'), 1, 'WAVE',
  pg_temp.id('136e06')), 5), 'CL095', 'superviseur qui approuve son propre achat : CL095');
SELECT is(left(pg_temp.rec('op-sup-meme', 30000, 'PHOTO', NULL, pg_temp.id('136e01')), 5), 'CL095',
  'sous le seuil, un approbateur fourni est contrôlé aussi (même personne)');
SELECT is(pg_temp.rec('op-sup-bas', 30000, 'PHOTO', NULL, pg_temp.id('136e02')), 'OK',
  'sous le seuil, un superviseur distinct fourni : accepté');
-- Seuils lus à l'écriture.
UPDATE event SET other_payment_proof_threshold = 0, other_payment_supervisor_threshold = 0
 WHERE id = pg_temp.id('136d01');
SELECT is(left(pg_temp.rec('op-s0p', 1), 5), 'CL094',
  'seuil de preuve à 0 : tout exige une preuve');
SELECT is(left(pg_temp.rec('op-s0s', 1, 'PHOTO'), 5), 'CL095',
  'seuil du superviseur à 0 : tout l''exige');
UPDATE event SET other_payment_proof_threshold = 20000, other_payment_supervisor_threshold = 60000
 WHERE id = pg_temp.id('136d01');
SELECT is(pg_temp.rec('op-s20', 15000), 'OK',
  'seuil de preuve à 20 000 : 15 000 accepté sans preuve');
SELECT is(left(pg_temp.rec('op-s20b', 20001), 5), 'CL094',
  'seuil de preuve à 20 000 : 20 001 refusé');
SELECT is(left(pg_temp.rec('op-s60', 60001, 'PHOTO'), 5), 'CL095', 'seuil du superviseur à 60 000');
UPDATE event SET other_payment_proof_threshold = 10000, other_payment_supervisor_threshold = 50000
 WHERE id = pg_temp.id('136d01');
-- Session : OPEN, même grand livre, même terminal.
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('136f03'), pg_temp.id('136a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('136d01'),
  'C0136-03'),
       (pg_temp.id('136f04'), pg_temp.id('136a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('136d01'),
         'C0136-04');
INSERT INTO sess SELECT 3, s.cash_session_id FROM open_cash_session(pg_temp.id('136f03'),
  pg_temp.id('136e01')) s;
INSERT INTO sess SELECT 4, s.cash_session_id FROM open_cash_session(pg_temp.id('136f04'),
  pg_temp.id('136e01')) s;
UPDATE cash_session SET status = 'CLOSING', counted_amount = 0, expected_amount = 0,
       closed_by = pg_temp.id('136e01') WHERE cash_session_id = pg_temp.sess(3);
UPDATE cash_session SET status = 'CLOSED', counted_amount = 0, expected_amount = 0,
       closed_by = pg_temp.id('136e01'), closed_at = clock_timestamp()
 WHERE cash_session_id = pg_temp.sess(4);
SELECT is(left(pg_temp.rec('op-closing', 1000, p_session => 3), 5), 'CL029',
  'session CLOSING : CL029');
SELECT is(left(pg_temp.rec('op-closed', 1000, p_session => 4), 5), 'CL029',
  'session CLOSED : CL029');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-closed'), gen_random_uuid(), pg_temp.id('136e01'))), 'P0002',
  'session inconnue : refusée');
SELECT is(pg_temp.top('136d05', 'ps-autre', 1000), 'OK', 'achat d''un autre événement');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d05', 'ps-autre'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL029',
  'session d''un autre grand livre : CL029');
-- Terminal : la transaction porte un autre terminal que la session.
SELECT is(pg_temp.code(format($f$SELECT post_transaction(%L, 'TOPUP_OTHER', 'op-dev',
  clock_timestamp(),
  'ONLINE', %L::jsonb, %L, NULL, NULL, NULL, NULL, %L)$f$, pg_temp.lg('136d01'),
  pg_temp.other_lines('136d01', 'WAVE', 1000)::text, pg_temp.id('136d01'), pg_temp.id('136f02'))),
    'OK',
  'achat posté avec le terminal 2');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-dev'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL029',
  'terminal de la transaction différent de celui de la session : CL029');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-dev'), pg_temp.sess(2), pg_temp.id('136e01'))), 'OK',
  'même transaction avec la session du bon terminal : acceptée');
-- Transaction : type, montant, moyen, grand livre.
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'tp-psp'), pg_temp.sess(1), pg_temp.id('136e01'))), 'P0002',
  'transaction inconnue : refusée');
SELECT is(pg_temp.try_post('136d01', 'TOPUP', 'tp-psp', jsonb_build_array(
    pg_temp.ln('136d01', 'A-PSP-WAVE', 1000), pg_temp.ln('136d01', 'C-CONVERSION', -1000),
    pg_temp.ln('136d01', 'C-CONVERSION', 1000), pg_temp.lw('136d01', -1000))), 'OK',
      'TOPUP de comparaison');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 1000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'tp-psp'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL001',
  'transaction d''un autre type : CL001');
SELECT is(pg_temp.top('136d01', 'op-mt', 4000), 'OK', 'achat de 4000 par Wave');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 3999, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL001',
  'montant différent de celui de la transaction : CL001');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'ORANGE_MONEY', 4000, NULL,
  NULL, NULL, NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL001',
  'moyen différent de celui de la transaction : CL001');
SELECT is(pg_temp.code(format($f$INSERT INTO other_payment (operator_id, ledger_id, tx_id,
  cash_session_id,
  other_method, amount, created_by) VALUES (%L, %L, %L, %L, 'WAVE', 4000, %L)$f$,
    pg_temp.id('136a01'),
  pg_temp.lg('136d05'), pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))),
    'CL001',
  'INSERT direct : grand livre différent de celui de la transaction : CL001');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 4000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))), 'OK',
    'enregistrement de 4000');
-- Identifiant choisi par l'API (ADR-417).
SELECT is(pg_temp.top('136d01', 'op-id', 1000), 'OK', 'achat à identifiant choisi');
CREATE FUNCTION pg_temp.rec_id(p_id uuid, p_key text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format($f$SELECT record_other_payment(%L, %L, %L, 'WAVE', 1000, NULL, NULL,
    NULL, NULL, %L)$f$, p_id, pg_temp.txid('136d01', p_key), pg_temp.sess(2),
    pg_temp.id('136e01'))) $$;
SELECT is(pg_temp.rec_id(NULL, 'op-id'), 'CL001', 'identifiant absent : CL001');
SELECT is((SELECT record_other_payment(pg_temp.id('136aaa'), pg_temp.txid('136d01', 'op-id'),
    pg_temp.sess(2), 'WAVE', 1000, NULL, NULL, NULL, NULL, pg_temp.id('136e01'))),
  pg_temp.id('136aaa'), 'l''identifiant de l''achat est celui de l''appelant');
SELECT is((SELECT record_other_payment(pg_temp.id('136abb'), pg_temp.txid('136d01', 'op-id'),
    pg_temp.sess(2), 'WAVE', 1000, NULL, NULL, NULL, NULL, pg_temp.id('136e01'))),
  pg_temp.id('136aaa'), 'rejeu avec un autre identifiant : rend l''existant');
SELECT is(pg_temp.top('136d01', 'op-id2', 1000), 'OK', 'second achat');
SELECT is(pg_temp.rec_id(pg_temp.id('136aaa'), 'op-id2'), 'CL001',
  'identifiant déjà pris par une autre transaction : CL001');
-- Rejeu.
SELECT is((SELECT record_other_payment(gen_random_uuid(), pg_temp.txid('136d01', 'op-mt'),
    pg_temp.sess(1), 'WAVE',
  4000,
    NULL, NULL, NULL, NULL, pg_temp.id('136e01'))),
  (SELECT id FROM other_payment WHERE tx_id = pg_temp.txid('136d01', 'op-mt')),
  'rejeu identique : rend l''identifiant existant');
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 4000, 'PHOTO', NULL,
  NULL, NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))), 'CL001',
  'rejeu avec une preuve différente : CL001');
SELECT is((SELECT count(*)::int FROM other_payment WHERE tx_id = pg_temp.txid('136d01', 'op-mt')),
  1,
  'une seule ligne par transaction');
-- Immuabilité.
SELECT is(pg_temp.code($$UPDATE other_payment SET amount = amount + 1
  WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$), 'CL001', 'UPDATE du montant : CL001');
SELECT is(pg_temp.code($$UPDATE other_payment SET approved_by = pg_temp.id('136e02')
  WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$), 'CL001', 'UPDATE de l''approbateur : CL001');
SELECT is(pg_temp.code($$DELETE FROM other_payment WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$),
  'CL001',
  'DELETE : CL001');
SELECT is(pg_temp.code($$TRUNCATE other_payment$$), 'CL001', 'TRUNCATE : CL001');
SELECT is(pg_temp.code($$UPDATE other_payment SET loss_tx_id = pg_temp.txid('136d01', 'op-mt'),
  amount = amount WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$), 'OK',
  'loss_tx_id posé une première fois : accepté');
SELECT is(pg_temp.code($$UPDATE other_payment SET loss_tx_id = pg_temp.txid('136d01', 'to-ok')
  WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$), 'CL001', 'seconde pose de loss_tx_id : CL001');
SELECT is(pg_temp.code($$UPDATE other_payment SET loss_tx_id = NULL
  WHERE tx_id = pg_temp.txid('136d01', 'op-mt')$$), 'CL001', 'retrait de loss_tx_id : CL001');
SELECT is(pg_temp.code($$UPDATE other_payment SET loss_tx_id = pg_temp.txid('136d01', 'to-ok'),
  amount = 1 WHERE tx_id = pg_temp.txid('136d01', 'op-10000')$$), 'CL001',
  'loss_tx_id avec un autre champ modifié : CL001');
-- La session est celle de l'auteur (SPEC §3.3, §5.3, FR-102).
SELECT is(left(pg_temp.rec('op-autre-caissier', 1000, p_by => pg_temp.id('136e03')), 5), 'CL029',
  'achat d''un caissier dans la session d''un autre : CL029');
CREATE FUNCTION pg_temp.own(p_session uuid, p_actor uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT lock_own_cash_session(%L, %L)', p_session, p_actor)) $$;
SELECT is(pg_temp.own(pg_temp.sess(1), pg_temp.id('136e01')), 'OK',
  'lock_own_cash_session : sa propre session ouverte');
SELECT is(pg_temp.own(pg_temp.sess(1), pg_temp.id('136e03')), 'CL029',
  'lock_own_cash_session : session d''un autre, CL029');
SELECT is(pg_temp.own(pg_temp.sess(1), NULL), 'CL029', 'lock_own_cash_session : sans personne');
SELECT is(pg_temp.own(pg_temp.sess(3), pg_temp.id('136e01')), 'CL029',
  'lock_own_cash_session : session CLOSING, CL029');
SELECT is(pg_temp.own(gen_random_uuid(), pg_temp.id('136e01')), 'P0002',
  'lock_own_cash_session : session inconnue');
SELECT set_config('app.operator_id', pg_temp.id('136a02')::text, true);
SELECT is(pg_temp.own(pg_temp.sess(1), pg_temp.id('136e01')), 'P0002',
  'lock_own_cash_session : prestataire étranger');
SELECT pg_temp.op();
-- Cloisonnement.
SELECT set_config('app.operator_id', pg_temp.id('136a02')::text, true);
GRANT SELECT ON other_payment TO cashless_app;       -- le propriétaire de test est superutilisateur
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM other_payment), 0,
  'RLS : un autre prestataire ne lit aucune ligne');
SELECT pg_temp.op();
SELECT is((SELECT count(*)::int FROM other_payment) > 0, true,
  'RLS : le prestataire lit ses lignes');
SELECT set_config('app.operator_id', pg_temp.id('136a02')::text, true);
RESET ROLE;
SELECT is(pg_temp.code(format($f$SELECT record_other_payment(gen_random_uuid(),
  %L, %L, 'WAVE', 4000, NULL, NULL, NULL,
  NULL, %L)$f$,
  pg_temp.txid('136d01', 'op-mt'), pg_temp.sess(1), pg_temp.id('136e01'))), 'P0002',
  'record_other_payment : prestataire étranger refusé');
SELECT pg_temp.op();

-- ===== 6. issuance_coverage ======================================================================
SELECT is(pg_temp.top('136d05', 'ic-1', 8000), 'OK', 'couverture : achat de 8000');
SELECT is(pg_temp.try_rev('136d05', 'ic-rv', 'ic-1', 'WAVE', 3000), 'OK',
  'couverture : contre-passation de 3000');
SELECT is((SELECT row(converted, issued, wallets_paid, gap, credited_other, other_out)::text
             FROM issuance_coverage WHERE ledger_id = pg_temp.lg('136d05')) ,
               '(6000,6000,6000,0,0,0)',
  'couverture : 1000 + 8000 - 3000, converti = émis = payé, écart 0, hors crédits autres');
SELECT is((SELECT array_agg(a.attname ORDER BY a.attnum) FROM pg_attribute a
            WHERE a.attrelid = 'issuance_coverage'::regclass AND a.attnum > 0),
  ARRAY['ledger_id', 'currency', 'converted', 'issued', 'wallets_paid', 'gap', 'credited_other',
        'spent', 'breakage', 'other_out']::name[],
          'issuance_coverage : colonnes inchangées, même ordre');

-- ===== 7. LEGACY inchangé et liste des types ===================================================
SELECT is(pg_temp.try_post('136d02', 'TOPUP', 'lg-tp', jsonb_build_array(
    pg_temp.ln('136d02', 'A-PSP-WAVE', 1000), pg_temp.lw('136d02', -1000))), 'OK',
  'LEGACY : TOPUP à une paire accepté (aucun changement)');
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('136d02')
            AND (code = 'C-CONVERSION' OR purpose = 'OTHER_PAYMENT')), 0,
  'LEGACY : ni C-CONVERSION ni compte « Autre »');
SELECT is(pg_temp.try_post('136d02', 'PURCHASE', 'lg-pu', jsonb_build_array(
    pg_temp.lw('136d02', 400), pg_temp.ln('136d02', 'L-ORG-COM', -400))), 'OK',
  'LEGACY : PURCHASE accepté (aucun changement)');
SELECT is(left(pg_temp.try_post('136d02', 'TOPUP', 'lg-limit', jsonb_build_array(
    pg_temp.ln('136d02', 'A-PSP-WAVE', 500), pg_temp.lw('136d02', -500))), 2), 'OK',
  'LEGACY : second TOPUP accepté');
SELECT is((SELECT pg_get_constraintdef(oid) FROM pg_constraint
            WHERE conname = 'journal_transaction_type_check') ~
              'TOPUP_OTHER''::text\]\)\)\) NOT VALID$', true,
  'journal_transaction_type_check : TOPUP_OTHER en dernière position');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conname = 'journal_transaction_type_check'
            AND pg_get_constraintdef(oid) ~ 'DESK_DEBT_TO_OPERATOR' AND pg_get_constraintdef(oid) ~
              'WALLET_REFUND'
            AND NOT convalidated), 1, 'type : valeurs anciennes conservées, NOT VALID');
SELECT is((SELECT pg_get_constraintdef(oid) FROM pg_constraint
            WHERE conname = 'journal_transaction_check2') ~ 'TOPUP_OTHER', false,
  'TOPUP_OTHER n''est pas un type réservé au back-office');
-- search_path des fonctions redéfinies ou nouvelles.
SELECT is((SELECT bool_and(p.proconfig @> ARRAY['search_path=public, pg_temp']) FROM pg_proc p
            WHERE p.proname IN ('post_transaction', 'check_wallet_limits', 'account_purpose_guard',
              'ensure_other_payment_account', 'record_other_payment', 'other_payment_guard',
              'other_payment_immutable')), true, 'search_path = public, pg_temp partout');
SELECT is((SELECT count(*)::int FROM pg_proc p WHERE p.proname IN ('ensure_other_payment_account',
              'record_other_payment', 'other_payment_guard', 'other_payment_immutable')
            AND has_function_privilege('public', p.oid, 'EXECUTE')), 0,
  'aucune fonction nouvelle n''est exécutable par PUBLIC');

-- ===== 8. Parcours de bout en bout ===============================================================
SELECT is((SELECT converted - issued FROM issuance_coverage WHERE ledger_id = pg_temp.lg('136d01')),
  0::bigint,
  'bout en bout : couverture de d01 sans écart après les achats « Autre »');
SELECT is((SELECT gap FROM issuance_coverage WHERE ledger_id = pg_temp.lg('136d01')), 0::bigint,
  'bout en bout : écart de couverture nul');
SELECT is((SELECT count(*)::int FROM other_payment op JOIN journal_transaction t ON t.id = op.tx_id
            WHERE t.type = 'TOPUP_OTHER' AND op.cash_session_id = pg_temp.sess(1)), 8,
  'bout en bout : huit achats rattachés à la session par other_payment');
SELECT * FROM finish();
ROLLBACK;
