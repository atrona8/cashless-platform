-- Garde de conversion, dette du guichet, passage en créance (migration 0107 ; mission J, conversion en UV,
-- lot WP02 ; ADR-313 ; FR-002, FR-004, FR-005, FR-006, FR-008, C-001, C-004) — pgTAP, écrit à la main.
-- Lancer : PGDATABASE=<base> bash docs/passation-J/scripts/pgtap.sh tests/tests_conversion_guard.sql
-- Exécuté en propriétaire (les droits des fonctions nouvelles sont posés par WP03).
-- Couvre : TOPUP et TOPUP_CASH en PLATFORM (deux paires, une paire, non soldé, argent non reçu),
-- types interdits sur C-CONVERSION, REVERSAL, LEGACY inchangé, forme de TOPUP_CASH de la passerelle (E6),
-- DESK_DEBT_TO_OPERATOR (modèle, délai, deux personnes), condition DESK_DEBT_OPEN, listes fermées, réglage.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.op() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('107a01')::text, true) $$;

-- Données (propriétaire). La partie plateforme de la suite est la plus ancienne.
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('107a00'), 'PLATFORM', 'Plateforme 0107', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('107a01'), 'OPERATOR', 'Prestataire 0107', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('107b01'), 'ORGANIZER', pg_temp.id('107a01'), 'Organisateur 0107', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('107c01'), 'SN', 107001, '2026-01-01', 'LEGAL_ACCOUNT');
-- Événements : d01 PLATFORM (guichet, recharges), d02 LEGACY, d03 PLATFORM terminé il y a 16 jours,
-- d04 PLATFORM (passage en SETTLING), d05 LEGACY (passage en SETTLING).
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
SELECT pg_temp.id(e), pg_temp.id('107a01'), pg_temp.id('107b01'), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id('107c01'), 'ORGANIZER', 'ORGANIZER', 'LIVE', m, clock_timestamp() + d
  FROM (VALUES ('107d01', 'PLATFORM', interval '0'), ('107d02', 'LEGACY', interval '-20 days'),
               ('107d03', 'PLATFORM', interval '-16 days'), ('107d04', 'PLATFORM', interval '0'),
               ('107d05', 'LEGACY', interval '0')) AS v(e, m, d);
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e))
  FROM unnest(ARRAY['107d01', '107d02', '107d03', '107d04', '107d05']) e;

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.bal(p_event text, p_code text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce((SELECT balance FROM account_balance WHERE account_id = pg_temp.acc(p_event, p_code)), 0)::bigint $$;
CREATE FUNCTION pg_temp.ln(p_event text, p_code text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_event, p_code), 'amount', p_amount) $$;
-- Compte de crédits payés du portefeuille de l'événement (un seul par événement dans la suite).
CREATE FUNCTION pg_temp.wal(p_event text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id) FROM account a
   WHERE a.ledger_id = pg_temp.lg(p_event) AND a.purpose = 'WALLET_PAID' $$;
CREATE FUNCTION pg_temp.lw(p_event text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT pg_temp.wal(p_event) || jsonb_build_object('amount', p_amount) $$;
CREATE FUNCTION pg_temp.post(p_event text, p_type text, p_key text, p_lines jsonb,
                             p_source text DEFAULT 'ONLINE', p_reverses uuid DEFAULT NULL,
                             p_by uuid DEFAULT NULL, p_appr uuid DEFAULT NULL) RETURNS uuid
LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p_event), p_type, p_key, clock_timestamp(), p_source, p_lines,
                          pg_temp.id(p_event), p_reverses, p_by, p_appr)
$$;
CREATE FUNCTION pg_temp.try_post(p_event text, p_type text, p_key text, p_lines jsonb,
                                 p_source text DEFAULT 'ONLINE', p_by uuid DEFAULT NULL,
                                 p_appr uuid DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.post(p_event, p_type, p_key, p_lines, p_source, NULL, p_by, p_appr);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;

-- Portefeuilles (un par événement de recharge), comptes PSP, caisse du guichet de d01.
SELECT open_event_wallet(pg_temp.id(e)) FROM unnest(ARRAY['107d01', '107d02']) e;
SELECT open_psp_accounts(pg_temp.lg(e)) FROM unnest(ARRAY['107d01', '107d02']) e;
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('107e01'), pg_temp.id('107a01'), 'https://idp.test', 's0107e01', 'e@test', 'Caissier');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('107e01'), 'CASHIER', 'EVENT', pg_temp.id('107d01'), NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('107f01'), pg_temp.id('107a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('107d01'),
        'C0107-01');
SELECT open_cash_session(pg_temp.id('107f01'), pg_temp.id('107e01'));

-- ===== 1. TOPUP en PLATFORM ======================================================================
SELECT is(pg_temp.try_post('107d01', 'TOPUP', 'tp-ok', jsonb_build_array(
    pg_temp.ln('107d01', 'A-PSP-WAVE', 1000), pg_temp.ln('107d01', 'C-CONVERSION', -1000),
    pg_temp.ln('107d01', 'C-CONVERSION', 1000), pg_temp.lw('107d01', -1000))), 'OK',
  'PLATFORM : TOPUP à deux paires accepté');
SELECT is(pg_temp.bal('107d01', 'C-CONVERSION'), 0::bigint, 'PLATFORM : C-CONVERSION reste à 0');
SELECT is(pg_temp.try_post('107d01', 'TOPUP', 'tp-1paire', jsonb_build_array(
    pg_temp.ln('107d01', 'A-PSP-WAVE', 1000), pg_temp.lw('107d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'PLATFORM : TOPUP à une paire refusé (UV sans conversion)');
SELECT is(pg_temp.try_post('107d01', 'TOPUP', 'tp-nonsolde', jsonb_build_array(
    pg_temp.ln('107d01', 'C-CONVERSION', 1000), pg_temp.lw('107d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (C-CONVERSION non soldé)',
  'PLATFORM : C-CONVERSION non soldé refusé');
SELECT is(pg_temp.try_post('107d01', 'TOPUP', 'tp-ecart', jsonb_build_array(
    pg_temp.ln('107d01', 'A-PSP-WAVE', 1000), pg_temp.ln('107d01', 'C-CONVERSION', -1000),
    pg_temp.ln('107d01', 'C-CONVERSION', 1000), pg_temp.lw('107d01', -600),
    pg_temp.ln('107d01', 'L-ORG-PROMO', -400))),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'PLATFORM : UV émises d''un montant différent de l''argent converti refusées');
SELECT is(pg_temp.try_post('107d01', 'TOPUP', 'tp-sansargent', jsonb_build_array(
    pg_temp.ln('107d01', 'L-ORG-PROMO', 1000), pg_temp.ln('107d01', 'C-CONVERSION', -1000),
    pg_temp.ln('107d01', 'C-CONVERSION', 1000), pg_temp.lw('107d01', -1000))),
  'CL001 Conversion en UV : écriture incomplète (UV sans argent reçu)',
  'PLATFORM : conversion sans compte d''argent débité refusée (renforcement)');
SELECT is(pg_temp.bal('107d01', 'C-CONVERSION'), 0::bigint, 'les refus ne laissent rien dans C-CONVERSION');

-- ===== 2. TOPUP_CASH sur une caisse ouverte ====================================================
SELECT is(pg_temp.try_post('107d01', 'TOPUP_CASH', 'tc-ok', jsonb_build_array(
    pg_temp.ln('107d01', 'A-CAISSE-C0107-01', 2000), pg_temp.ln('107d01', 'C-CONVERSION', -2000),
    pg_temp.ln('107d01', 'C-CONVERSION', 2000), pg_temp.lw('107d01', -2000))), 'OK',
  'PLATFORM : TOPUP_CASH à deux paires accepté');
SELECT is(pg_temp.try_post('107d01', 'TOPUP_CASH', 'tc-1paire', jsonb_build_array(
    pg_temp.ln('107d01', 'A-CAISSE-C0107-01', 2000), pg_temp.lw('107d01', -2000))),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'PLATFORM : TOPUP_CASH sans conversion refusé');
-- E6 : edge_counter_op (passerelle V2, désactivée) n'est pas adaptée ; sa recharge a cette forme
-- (caisse débitée, portefeuille crédité, une paire) et vient d'une écriture EDGE_SYNC. La fonction
-- elle-même n'est pas appelée ici (passerelle, session mTLS, clés de bracelet à monter : suites
-- tests_edge_counter_ops.sql) ; la garde de post_transaction, qu'elle appelle, la refuse.
SELECT is(pg_temp.try_post('107d01', 'TOPUP_CASH', 'edge-1', jsonb_build_array(
    pg_temp.ln('107d01', 'A-CAISSE-C0107-01', 500), pg_temp.lw('107d01', -500)), 'EDGE_SYNC'),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion)',
  'E6 : la recharge en espèces de la passerelle V2 est refusée en PLATFORM');

-- ===== 3. Types autres que TOPUP, TOPUP_CASH, REVERSAL ================================================
SELECT is(pg_temp.try_post('107d01', 'PURCHASE', 'pu-conv', jsonb_build_array(
    pg_temp.ln('107d01', 'C-CONVERSION', 100), pg_temp.ln('107d01', 'L-ORG-COM', -100))),
  'CL001 Conversion en UV : écriture incomplète (type PURCHASE interdit sur C-CONVERSION)',
  'PURCHASE qui touche C-CONVERSION refusé');
SELECT is(pg_temp.try_post('107d01', 'CASH_DEPOSIT', 'cd-conv', jsonb_build_array(
    pg_temp.ln('107d01', 'C-CONVERSION', 100), pg_temp.ln('107d01', 'L-ORG-COM', -100))),
  'CL001 Conversion en UV : écriture incomplète (type CASH_DEPOSIT interdit sur C-CONVERSION)',
  'CASH_DEPOSIT qui touche C-CONVERSION refusé');
SELECT is(pg_temp.try_post('107d01', 'ADJUSTMENT', 'aj-conv', jsonb_build_array(
    pg_temp.ln('107d01', 'C-CONVERSION', 100), pg_temp.ln('107d01', 'L-ORG-COM', -100)),
    'BACKOFFICE', pg_temp.id('107e01'), pg_temp.id('107e02')),
  'CL001 Conversion en UV : écriture incomplète (type ADJUSTMENT interdit sur C-CONVERSION)',
  'ADJUSTMENT qui touche C-CONVERSION refusé');
SELECT is(pg_temp.try_post('107d01', 'ANOMALY_RESOLUTION', 'ar-conv', jsonb_build_array(
    pg_temp.ln('107d01', 'C-CONVERSION', 100), pg_temp.ln('107d01', 'L-ORG-COM', -100)),
    'BACKOFFICE', pg_temp.id('107e01'), pg_temp.id('107e02')),
  'CL001 Conversion en UV : écriture incomplète (type ANOMALY_RESOLUTION interdit sur C-CONVERSION)',
  'ANOMALY_RESOLUTION qui touche C-CONVERSION refusé');
-- REVERSAL de la recharge par PSP : accepté, C-CONVERSION reste à 0.
SELECT lives_ok(format($f$SELECT post_transaction(%L, 'REVERSAL', 'rv-ok', clock_timestamp(), 'ONLINE',
  %L::jsonb, %L, %L)$f$, pg_temp.lg('107d01'),
  jsonb_build_array(pg_temp.ln('107d01', 'A-PSP-WAVE', -1000), pg_temp.ln('107d01', 'C-CONVERSION', 1000),
                    pg_temp.ln('107d01', 'C-CONVERSION', -1000), pg_temp.lw('107d01', 1000))::text,
  pg_temp.id('107d01'),
  (SELECT id FROM journal_transaction WHERE idempotency_key = 'tp-ok' AND ledger_id = pg_temp.lg('107d01'))),
  'REVERSAL de la recharge : accepté');
SELECT is(pg_temp.bal('107d01', 'C-CONVERSION'), 0::bigint, 'REVERSAL : C-CONVERSION reste à 0');
SELECT is(pg_temp.bal('107d01', 'A-PSP-WAVE'), 0::bigint, 'REVERSAL : l''argent est ressorti');

-- ===== 4. LEGACY inchangé ===========================================================================
SELECT is(pg_temp.try_post('107d02', 'TOPUP', 'lg-tp', jsonb_build_array(
    pg_temp.ln('107d02', 'A-PSP-WAVE', 1000), pg_temp.lw('107d02', -1000))), 'OK',
  'LEGACY : TOPUP à une paire accepté (aucun changement)');
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('107d02')
            AND code = 'C-CONVERSION'), 0, 'LEGACY : pas de C-CONVERSION');

-- ===== 5. DESK_DEBT_TO_OPERATOR =====================================================================
-- Dette du guichet : A-TRANSIT débité par un ajustement (fixture), sur d01, d02, d03, d04 et d05.
SELECT pg_temp.post(e, 'ADJUSTMENT', 'dette-' || e, jsonb_build_array(
         pg_temp.ln(e, 'A-TRANSIT', 1000), pg_temp.ln(e, 'L-OPE-FRAIS', -1000)),
         'BACKOFFICE', NULL, pg_temp.id('107e01'), pg_temp.id('107e02'))
  FROM unnest(ARRAY['107d01', '107d02', '107d03', '107d04', '107d05']) e;
CREATE FUNCTION pg_temp.wo(p_event text, p_key text, p_source text, p_by uuid, p_appr uuid) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.try_post(p_event, 'DESK_DEBT_TO_OPERATOR', p_key, jsonb_build_array(
           pg_temp.ln(p_event, 'L-OPE-PERTES', 400), pg_temp.ln(p_event, 'A-TRANSIT', -400)),
           p_source, p_by, p_appr) $$;
SELECT is(pg_temp.wo('107d02', 'wo-legacy', 'BACKOFFICE', pg_temp.id('107e01'), pg_temp.id('107e02')),
  'CL001 Passage en créance : grand livre hors modèle plateforme',
  'LEGACY : passage en créance refusé');
SELECT ok(pg_temp.wo('107d01', 'wo-avant', 'BACKOFFICE', pg_temp.id('107e01'), pg_temp.id('107e02'))
  LIKE 'CL019 Passage en créance ouvert le %', 'avant le délai : refusé (CL019, date dans le message)');
SELECT is(desk_debt_writeoff_open_at(pg_temp.lg('107d01')) - (SELECT ends_at FROM event
            WHERE id = pg_temp.id('107d01')), interval '15 days', 'délai de 15 jours après la fin');
SELECT is(left(pg_temp.wo('107d03', 'wo-source', 'ONLINE', pg_temp.id('107e01'), pg_temp.id('107e02')), 5),
  '23514', 'hors BACKOFFICE : refusé par la contrainte');
SELECT is(left(pg_temp.wo('107d03', 'wo-seul', 'BACKOFFICE', pg_temp.id('107e01'), NULL), 5),
  '23514', 'une seule personne (approbateur absent) : refusé par la contrainte');
SELECT is(left(pg_temp.wo('107d03', 'wo-memepers', 'BACKOFFICE', pg_temp.id('107e01'),
                          pg_temp.id('107e01')), 5),
  '23514', 'la même personne deux fois : refusé par la contrainte');
SELECT is(pg_temp.wo('107d03', 'wo-ok', 'BACKOFFICE', pg_temp.id('107e01'), pg_temp.id('107e02')), 'OK',
  'après le délai, deux personnes, BACKOFFICE : accepté');
SELECT is(pg_temp.bal('107d03', 'A-TRANSIT'), 600::bigint, 'le passage en créance solde la dette de 400');

-- ===== 6. Condition DESK_DEBT_OPEN =============================================================
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement
UPDATE event SET status = 'RECONCILING' WHERE id IN (pg_temp.id('107d04'), pg_temp.id('107d05'));
CREATE FUNCTION pg_temp.try_status(p_event text, p_to event_status) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    PERFORM set_event_status(pg_temp.id(p_event), p_to, pg_temp.id('107e01'));
    RAISE EXCEPTION 'réussi' USING ERRCODE = 'XX999';     -- annule le passage
  EXCEPTION WHEN SQLSTATE 'XX999' THEN RETURN 'OK'; WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
  END;
END $$;
SELECT is(pg_temp.try_status('107d04', 'SETTLING'), 'CL019 Dette du guichet non soldée : 1000 XOF',
  'PLATFORM : SETTLING refusé avec une dette (CL019, montant et devise)');
SELECT is((SELECT c.met FROM closing_new_conditions(pg_temp.id('107d04'), 'SETTLING') c
            WHERE c.code = 'DESK_DEBT_OPEN'), false, 'closing_new_conditions : DESK_DEBT_OPEN non remplie');
SELECT is((SELECT c.detail FROM event_transition_conditions(pg_temp.id('107d04'), 'SETTLING') c
            WHERE c.code = 'DESK_DEBT_OPEN'), 'Dette du guichet non soldée : 1000 XOF',
  'event_transition_conditions : même détail (copie en lecture)');
SELECT is(pg_temp.try_post('107d04', 'CASH_DEPOSIT', 'dep-trop', jsonb_build_array(
    pg_temp.ln('107d04', 'A-BANQUE', 1500), pg_temp.ln('107d04', 'A-TRANSIT', -1500))),
  'CL007 Solde interdit sur A-TRANSIT (solde -500)', 'dépôt supérieur à la dette : CL007');
SELECT is(pg_temp.try_post('107d04', 'CASH_DEPOSIT', 'dep-ok', jsonb_build_array(
    pg_temp.ln('107d04', 'A-BANQUE', 1000), pg_temp.ln('107d04', 'A-TRANSIT', -1000))), 'OK',
  'dépôt du solde de la dette : accepté');
SELECT is(pg_temp.bal('107d04', 'C-CONVERSION'), 0::bigint, 'le dépôt n''émet aucune UV');
SELECT is((SELECT count(*)::int FROM posting p JOIN account a ON a.id = p.account_id
            WHERE a.ledger_id = pg_temp.lg('107d04') AND a.purpose = 'WALLET_PAID'), 0,
  'le dépôt ne crédite aucun portefeuille');
SELECT is(pg_temp.try_status('107d04', 'SETTLING'), 'OK', 'PLATFORM : SETTLING accepté une fois la dette soldée');
SELECT is((SELECT c.met FROM closing_new_conditions(pg_temp.id('107d04'), 'SETTLING') c
            WHERE c.code = 'DESK_DEBT_OPEN'), true, 'DESK_DEBT_OPEN remplie après le dépôt');
SELECT is(pg_temp.try_status('107d05', 'SETTLING'), 'OK',
  'LEGACY avec A-TRANSIT non nul : la condition ne s''applique pas');
SELECT is((SELECT count(*)::int FROM closing_new_conditions(pg_temp.id('107d05'), 'SETTLING') c
            WHERE c.code = 'DESK_DEBT_OPEN'), 0, 'LEGACY : aucune ligne DESK_DEBT_OPEN');
SELECT is((SELECT count(*)::int FROM closing_new_conditions(pg_temp.id('107d04'), 'RECONCILING') c
            WHERE c.code = 'DESK_DEBT_OPEN'), 0, 'DESK_DEBT_OPEN ne vaut que pour SETTLING');
ALTER TABLE event ENABLE TRIGGER event_status_guard;

-- ===== 7. Listes fermées =============================================================================
SELECT is((SELECT bool_and(pg_get_constraintdef(oid) LIKE '%DESK_DEBT_TO_OPERATOR%')
             FROM pg_constraint WHERE conname IN ('journal_transaction_type_check',
                                                  'journal_transaction_check2')), true,
  'type DESK_DEBT_TO_OPERATOR : liste fermée et types réservés au BACKOFFICE');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conname = 'journal_transaction_type_check'
            AND pg_get_constraintdef(oid) ~ 'WALLET_REFUND' AND pg_get_constraintdef(oid) ~ 'BREAKAGE_REVERSAL'
            AND pg_get_constraintdef(oid) ~ 'MERCHANT_DEBT_TRANSFER'), 1,
  'type : valeurs anciennes conservées');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conname = 'approval_request_action_check'
            AND pg_get_constraintdef(oid) ~ 'DESK_DEBT_WRITEOFF'
            AND pg_get_constraintdef(oid) ~ 'CASH_DEPOSIT' AND pg_get_constraintdef(oid) ~ 'ADJUSTMENT'), 1,
  'action DESK_DEBT_WRITEOFF ajoutée, valeurs anciennes conservées');
SELECT is((SELECT count(*)::int FROM pg_constraint WHERE conname = 'anomaly_kind_check'
            AND pg_get_constraintdef(oid) ~ 'ISSUANCE_COVERAGE_GAP'
            AND pg_get_constraintdef(oid) ~ 'PSP_TOPUP_NOT_CREDITED' AND pg_get_constraintdef(oid) ~ 'CASH_DIFF'), 1,
  'anomalie ISSUANCE_COVERAGE_GAP ajoutée, valeurs anciennes conservées');
SELECT is((SELECT bool_and(NOT convalidated) FROM pg_constraint
            WHERE conname IN ('journal_transaction_type_check', 'journal_transaction_check2',
                              'approval_request_action_check', 'anomaly_kind_check')), true,
  'contraintes réécrites : NOT VALID (convalidated = false)');
SELECT lives_ok(format($f$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, 'DESK_DEBT_WRITEOFF', '{}', %L)$f$, pg_temp.id('107a01'), pg_temp.id('107e01')),
  'approval_request : action DESK_DEBT_WRITEOFF acceptée');
SELECT lives_ok(format($f$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, 'CASH_DEPOSIT', '{}', %L)$f$, pg_temp.id('107a01'), pg_temp.id('107e01')),
  'approval_request : action ancienne toujours acceptée');
SELECT is(pg_temp.code(format($f$INSERT INTO approval_request (operator_id, action, payload, requested_by)
  VALUES (%L, 'INCONNUE', '{}', %L)$f$, pg_temp.id('107a01'), pg_temp.id('107e01'))), '23514',
  'approval_request : valeur inconnue refusée');
SELECT lives_ok(format($f$INSERT INTO anomaly (operator_id, ledger_id, kind, amount)
  VALUES (%L, %L, 'ISSUANCE_COVERAGE_GAP', 1)$f$, pg_temp.id('107a01'), pg_temp.lg('107d01')),
  'anomaly : ISSUANCE_COVERAGE_GAP acceptée');
SELECT lives_ok(format($f$INSERT INTO anomaly (operator_id, ledger_id, kind, amount)
  VALUES (%L, %L, 'CASH_DIFF', 1)$f$, pg_temp.id('107a01'), pg_temp.lg('107d01')),
  'anomaly : valeur ancienne toujours acceptée');

-- ===== 8. Réglage du délai ===========================================================================
SELECT is((SELECT value FROM edge_platform_setting WHERE key = 'desk_debt_writeoff_delay_days'), 15::bigint,
  'réglage : valeur par défaut 15');
SELECT lives_ok($$SELECT set_edge_setting('desk_debt_writeoff_delay_days', 20, 'test 0107')$$,
  'set_edge_setting : clé desk_debt_writeoff_delay_days acceptée');
SELECT is(desk_debt_writeoff_open_at(pg_temp.lg('107d03')) - (SELECT ends_at FROM event
            WHERE id = pg_temp.id('107d03')), interval '20 days', 'le nouveau délai est lu');
SELECT is(pg_temp.msg($$SELECT set_edge_setting('desk_debt_writeoff_delay_days.XOF', 20, 'x')$$),
  'CL001 Réglage : clé inconnue', 'la clé n''admet pas de devise');
SELECT is(pg_temp.msg($$SELECT set_edge_setting('autre_cle', 20, 'x')$$), 'CL001 Réglage : clé inconnue',
  'une clé inconnue reste refusée');
SELECT is(pg_temp.msg($$SELECT desk_debt_writeoff_open_at(pg_temp.id('107ffff'))$$),
  'P0002 Objet introuvable', 'grand livre inconnu : introuvable (assert_tenant, 0109)');
SELECT is((SELECT prosecdef FROM pg_proc WHERE proname = 'desk_debt_writeoff_open_at'), true,
  'desk_debt_writeoff_open_at : SECURITY DEFINER (0109)');

SELECT * FROM finish();
ROLLBACK;
