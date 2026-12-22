-- Vues de la plateforme, couverture de l'émission, versement unique, droits (migration 0108 ;
-- mission J,
-- conversion en UV, lot WP03 ; ADR-313 ; FR-007, FR-008, FR-009, NFR-001, SC-002, SC-003) — pgTAP,
-- écrit à la main.
-- Lancer : PGDATABASE=<base> bash docs/passation-J/scripts/pgtap.sh
-- tests/tests_platform_views_payout.sql
-- Exécuté en propriétaire, sauf les blocs `SET LOCAL ROLE cashless_app` (cloisonnement, droits,
-- RLS).
-- Couvre : scénario PLATFORM (E4 : deux achats PSP, deux achats en espèces, une vente, une contre-
-- passation,
-- clôture de caisse, dépôt, casse) avec couverture nulle à chaque étape ; bornes P3 et P4 ; dette
-- du guichet ;
-- create_payout_batch en PLATFORM (bénéficiaires, somme exacte, lignes par compte de droit,
-- justificatif,
-- règlement) et un cas témoin LEGACY ; cloisonnement des vues ; déclencheur
-- event_funds_model_frozen sous
-- le rôle applicatif (relecture de WP01).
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
CREATE FUNCTION pg_temp.op(p text DEFAULT '108a01') RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p)::text, true) $$;

-- Données (propriétaire). La partie plateforme de la suite est la plus ancienne.
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('108a00'), 'PLATFORM', 'Plateforme 0108', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('108a01'), 'OPERATOR', 'Prestataire A 0108', 'SN'),
  (pg_temp.id('108a02'), 'OPERATOR', 'Prestataire B 0108', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
  (pg_temp.id('108b01'), 'ORGANIZER', pg_temp.id('108a01'), 'Organisateur A', 'SN', NULL),
  (pg_temp.id('108b02'), 'ORGANIZER', pg_temp.id('108a02'), 'Organisateur B', 'SN', NULL),
  (pg_temp.id('108c01'), 'MERCHANT', pg_temp.id('108a01'), 'Commerçant 1', 'SN', pg_temp.id('108b01')),
  (pg_temp.id('108c02'), 'MERCHANT', pg_temp.id('108a01'), 'Commerçant 2', 'SN', pg_temp.id('108b01'));
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('108d00'), 'SN', 108001, '2026-01-01', 'ORGANIZER'),
       (pg_temp.id('108d01'), 'SN', 108002, '2026-01-01', 'LEGAL_ACCOUNT');
-- Événements : e01 PLATFORM (scénario), e02 PLATFORM d'un autre prestataire, e03 LEGACY (témoin),
-- e04 PLATFORM (versement), e05 PLATFORM terminé il y a 16 jours (dette), e06 PLATFORM (écart
-- provoqué),
-- e07 PLATFORM sans grand livre (changement de modèle permis).
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id(CASE WHEN e = '108e04' THEN '108d01' ELSE '108d00' END), 'ORGANIZER', 'ORGANIZER',
       'LIVE', m, clock_timestamp() + d
  FROM (VALUES ('108e01', '108a01', '108b01', 'PLATFORM', interval '0'),
               ('108e02', '108a02', '108b02', 'PLATFORM', interval '0'),
               ('108e03', '108a01', '108b01', 'LEGACY', interval '0'),
               ('108e04', '108a01', '108b01', 'PLATFORM', interval '0'),
               ('108e05', '108a01', '108b01', 'PLATFORM', interval '-16 days'),
               ('108e06', '108a01', '108b01', 'PLATFORM', interval '0'),
               ('108e07', '108a01', '108b01', 'PLATFORM', interval '0'),
               ('108e08', '108a01', '108b01', 'PLATFORM', interval '0')) AS v(e, o, g, m, d);
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
SELECT pg_temp.id(p), pg_temp.id('108a01'), pg_temp.id(e), pg_temp.id(c), 'EXTERNAL', pg_temp.id(c)
  FROM (VALUES ('108f01', '108e01', '108c01'), ('108f02', '108e04', '108c01'),
               ('108f03', '108e04', '108c02'), ('108f04', '108e03', '108c01'),
               ('108f05', '108e08', '108c01')) AS v(p, e, c);
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e)) FROM unnest(ARRAY['108e01', '108e03', '108e04', '108e05', '108e06', '108e08']) e;
SELECT open_participation_account(pg_temp.id(p)) FROM unnest(ARRAY['108f01', '108f02', '108f03', '108f04', '108f05']) p;
SELECT pg_temp.op('108a02');
SELECT open_event_ledger(pg_temp.id('108e02'));
SELECT pg_temp.op();

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
-- Solde signé d'un compte (débit positif)
CREATE FUNCTION pg_temp.bal(p_event text, p_code text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce(sum(p.amount), 0)::bigint FROM posting p
      WHERE p.account_id = pg_temp.acc(p_event, p_code) $$;
CREATE FUNCTION pg_temp.ln(p_event text, p_code text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_event, p_code), 'amount', p_amount) $$;
CREATE FUNCTION pg_temp.lw(p_event text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id, 'amount', p_amount) FROM account a
   WHERE a.ledger_id = pg_temp.lg(p_event) AND a.purpose = 'WALLET_PAID' $$;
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
-- Ajustement à deux personnes (fixtures de droits et de dette).
CREATE FUNCTION pg_temp.adj(p_event text, p_key text, p_lines jsonb) RETURNS uuid LANGUAGE sql AS $$
  SELECT pg_temp.post(p_event, 'ADJUSTMENT', p_key, p_lines, 'BACKOFFICE', NULL,
                      pg_temp.id('108e91'), pg_temp.id('108e92')) $$;
-- Couverture : écart nul et portefeuilles payés bornés par l'émission.
CREATE FUNCTION pg_temp.cov(p_event text) RETURNS boolean LANGUAGE sql AS $$
  SELECT gap = 0 AND wallets_paid <= issued FROM issuance_coverage WHERE ledger_id = pg_temp.lg(p_event) $$;

SELECT open_event_wallet(pg_temp.id(e)) FROM unnest(ARRAY['108e01', '108e03', '108e06']) e;
SELECT open_psp_accounts(pg_temp.lg(e)) FROM unnest(ARRAY['108e01', '108e03', '108e04', '108e06']) e;
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('108e91'), pg_temp.id('108a01'), 'https://idp.test', 's0108e91', 'e91@test', 'Personne 1'),
       (pg_temp.id('108e92'), pg_temp.id('108a01'), 'https://idp.test', 's0108e92', 'e92@test', 'Personne 2');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('108e91'), 'CASHIER', 'EVENT', pg_temp.id('108e01'), NULL),
       (pg_temp.id('108e92'), 'SUPERVISOR', 'EVENT', pg_temp.id('108e01'), NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('108f91'), pg_temp.id('108a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('108e01'), 'C0108-01');
SELECT open_cash_session(pg_temp.id('108f91'), pg_temp.id('108e91'));

-- ===== 1. Vues : forme
-- ===============================================================================
SELECT columns_are('public', 'platform_cash_position', ARRAY['currency', 'ledger_id', 'event_id',
  'operator_id', 'account_code', 'balance'], 'platform_cash_position : colonnes de interfaces.md §1.6');
SELECT columns_are('public', 'desk_debt', ARRAY['ledger_id', 'event_id', 'desk_holder_id', 'in_cash_desks',
  'in_transit', 'deposited', 'written_off', 'outstanding', 'in_other_accounts'],
  'desk_debt : colonnes de interfaces.md §1.6 (+ in_other_accounts, 0137, ADR-351, ADR-411)');
SELECT columns_are('public', 'issuance_coverage', ARRAY['ledger_id', 'currency', 'converted', 'issued',
  'wallets_paid', 'gap', 'credited_other', 'spent', 'breakage', 'other_out'],
  'issuance_coverage : colonnes (credited_other : relecture de WP02 ; spent, breakage, other_out : 0110)');
SELECT columns_are('public', 'operator_payout_justification', ARRAY['ledger_id', 'payout_id', 'party_id',
  'party_kind', 'account_code', 'amount'], 'operator_payout_justification : colonnes de interfaces.md §1.6');
SELECT is((SELECT count(*)::int FROM pg_class WHERE relname IN ('platform_cash_position', 'desk_debt',
            'issuance_coverage', 'operator_payout_justification')
            AND reloptions @> ARRAY['security_invoker=true']), 4, 'les quatre vues sont security_invoker');
SELECT is((SELECT count(*)::int FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e03')), 0,
  'LEGACY : aucune ligne de couverture');
SELECT is((SELECT count(*)::int FROM desk_debt WHERE ledger_id = pg_temp.lg('108e03')), 0,
  'LEGACY : aucune ligne de dette du guichet');

-- ===== 2. Scénario PLATFORM (E4) : couverture nulle à chaque étape
-- ==================================
SELECT ok(pg_temp.cov('108e01'), 'étape 0 : grand livre vide, écart nul');
SELECT is(pg_temp.try_post('108e01', 'TOPUP', 'tp-1', jsonb_build_array(
    pg_temp.ln('108e01', 'A-PSP-WAVE', 1000), pg_temp.ln('108e01', 'C-CONVERSION', -1000),
    pg_temp.ln('108e01', 'C-CONVERSION', 1000), pg_temp.lw('108e01', -1000))), 'OK', 'achat PSP 1');
SELECT ok(pg_temp.cov('108e01'), 'étape 1 : après l''achat PSP 1, écart nul');
SELECT is(pg_temp.try_post('108e01', 'TOPUP', 'tp-2', jsonb_build_array(
    pg_temp.ln('108e01', 'A-PSP-OM', 2000), pg_temp.ln('108e01', 'C-CONVERSION', -2000),
    pg_temp.ln('108e01', 'C-CONVERSION', 2000), pg_temp.lw('108e01', -2000))), 'OK', 'achat PSP 2');
SELECT ok(pg_temp.cov('108e01'), 'étape 2 : après l''achat PSP 2, écart nul');
SELECT is(pg_temp.try_post('108e01', 'TOPUP_CASH', 'tc-1', jsonb_build_array(
    pg_temp.ln('108e01', 'A-CAISSE-C0108-01', 1500), pg_temp.ln('108e01', 'C-CONVERSION', -1500),
    pg_temp.ln('108e01', 'C-CONVERSION', 1500), pg_temp.lw('108e01', -1500))), 'OK', 'achat en espèces 1');
SELECT is(pg_temp.try_post('108e01', 'TOPUP_CASH', 'tc-2', jsonb_build_array(
    pg_temp.ln('108e01', 'A-CAISSE-C0108-01', 500), pg_temp.ln('108e01', 'C-CONVERSION', -500),
    pg_temp.ln('108e01', 'C-CONVERSION', 500), pg_temp.lw('108e01', -500))), 'OK', 'achat en espèces 2');
SELECT ok(pg_temp.cov('108e01'), 'étape 3 : après les deux achats en espèces, écart nul');
SELECT is((SELECT converted FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 5000::bigint,
  'converti : 5000');
SELECT is((SELECT issued FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 5000::bigint,
  'émis : 5000');
-- Une vente : le portefeuille est débité, le droit du commerçant crédité.
SELECT is(pg_temp.try_post('108e01', 'PURCHASE', 'pu-1', jsonb_build_array(
    pg_temp.lw('108e01', 900), pg_temp.ln('108e01', 'L-MCH-' || pg_temp.id('108f01'), -900))), 'OK',
  'vente de 900');
SELECT ok(pg_temp.cov('108e01'), 'étape 4 : après la vente, écart nul et portefeuilles <= émission');
SELECT is((SELECT wallets_paid FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 4100::bigint,
  'portefeuilles payés : 5000 - 900');
-- Contre-passation de l'achat PSP 1 (conversion et émission s'annulent ensemble).
SELECT lives_ok(format($f$SELECT post_transaction(%L, 'REVERSAL', 'rv-1', clock_timestamp(), 'ONLINE',
  %L::jsonb, %L, %L)$f$, pg_temp.lg('108e01'),
  jsonb_build_array(pg_temp.ln('108e01', 'A-PSP-WAVE', -1000), pg_temp.ln('108e01', 'C-CONVERSION', 1000),
                    pg_temp.ln('108e01', 'C-CONVERSION', -1000), pg_temp.lw('108e01', 1000))::text,
  pg_temp.id('108e01'),
  (SELECT id FROM journal_transaction WHERE idempotency_key = 'tp-1' AND ledger_id = pg_temp.lg('108e01'))),
  'contre-passation de l''achat PSP 1');
SELECT ok(pg_temp.cov('108e01'), 'étape 5 : après la contre-passation, écart nul');
SELECT is((SELECT converted FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 4000::bigint,
  'converti après contre-passation : 4000 (net)');
SELECT is((SELECT issued FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 4000::bigint,
  'émis après contre-passation : 4000 (net)');
-- Fermeture de caisse : l'argent passe de la caisse au transit.
CREATE FUNCTION pg_temp.sess() RETURNS uuid LANGUAGE sql AS
  $$ SELECT cash_session_id FROM cash_session WHERE device_id = pg_temp.id('108f91') $$;
SELECT count_cash_session(pg_temp.sess(), 2000, pg_temp.id('108e91'), pg_temp.id('108f91'));
SELECT begin_cash_close(pg_temp.sess(), pg_temp.id('108e92'));
SELECT lives_ok(format($f$SELECT post_transaction(%L, 'CASH_CLOSE', %L, clock_timestamp(), 'ONLINE',
  %L::jsonb, %L, NULL, NULL, NULL, NULL, %L)$f$, pg_temp.lg('108e01'), 'cash-close:' || pg_temp.sess(),
  jsonb_build_array(pg_temp.ln('108e01', 'A-TRANSIT', 2000),
                    pg_temp.ln('108e01', 'A-CAISSE-C0108-01', -2000))::text,
  pg_temp.id('108e01'), pg_temp.id('108f91')), 'fermeture de caisse');
SELECT is(finish_cash_close(pg_temp.sess(), pg_temp.id('108e92'),
  (SELECT id FROM journal_transaction WHERE idempotency_key = 'cash-close:' || pg_temp.sess() AND ledger_id = pg_temp.lg('108e01'))),
  NULL::uuid, 'caisse fermée sans écart');
SELECT ok(pg_temp.cov('108e01'), 'étape 6 : après la fermeture de caisse, écart nul');
SELECT is((SELECT outstanding FROM desk_debt WHERE ledger_id = pg_temp.lg('108e01')), 2000::bigint,
  'dette du guichet avant dépôt : 2000 (transit)');
-- Dépôt à la banque : aucune UV émise (borne P3).
SELECT is(pg_temp.try_post('108e01', 'CASH_DEPOSIT', 'cd-1', jsonb_build_array(
    pg_temp.ln('108e01', 'A-BANQUE', 2000), pg_temp.ln('108e01', 'A-TRANSIT', -2000))), 'OK', 'dépôt');
SELECT ok(pg_temp.cov('108e01'), 'étape 7 : après le dépôt, écart nul');
SELECT is((SELECT issued FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 4000::bigint,
  'P3 : le dépôt n''émet aucune UV (émis inchangé)');
SELECT is((SELECT converted FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 4000::bigint,
  'P3 : le dépôt ne convertit rien (converti inchangé)');
-- Casse : une partie des UV non dépensées sort du portefeuille vers le droit de l'organisateur.
SELECT is(pg_temp.try_post('108e01', 'BREAKAGE', 'br-1', jsonb_build_array(
    pg_temp.lw('108e01', 300), pg_temp.ln('108e01', 'L-ORG-CASSE', -300))), 'OK', 'casse de 300');
SELECT ok(pg_temp.cov('108e01'), 'étape 8 : après la casse, écart nul et portefeuilles <= émission');
-- Étapes de règlement : redevance de la plateforme, frais du prestataire (droits entre eux).
SELECT lives_ok($$SELECT pg_temp.adj('108e01', 'reg-1', jsonb_build_array(
    pg_temp.ln('108e01', 'L-ORG-CASSE', 100), pg_temp.ln('108e01', 'L-PLT-REDEV', -100)))$$,
  'règlement : redevance de la plateforme');
SELECT ok(pg_temp.cov('108e01'), 'étape 9 : après les étapes de règlement, écart nul');
SELECT is((SELECT gap FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'couverture finale : écart nul');
SELECT is((SELECT credited_other FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'credited_other : nul tant qu''aucun type autre que TOPUP ne crédite un portefeuille');
SELECT is(pg_temp.bal('108e01', 'C-CONVERSION'), 0::bigint, 'C-CONVERSION soldé à la fin');
SELECT is((SELECT balance FROM platform_cash_position WHERE ledger_id = pg_temp.lg('108e01')
            AND account_code = 'A-BANQUE'), 2000::bigint, 'position de la plateforme : A-BANQUE = 2000');
SELECT is((SELECT balance FROM platform_cash_position WHERE ledger_id = pg_temp.lg('108e01')
            AND account_code = 'A-PSP-OM'), 2000::bigint, 'position de la plateforme : A-PSP-OM = 2000');
SELECT is((SELECT count(*)::int FROM platform_cash_position WHERE ledger_id = pg_temp.lg('108e01')
            AND account_code IN ('A-TRANSIT', 'A-CAISSE-C0108-01')), 0,
  'les comptes du détenteur du guichet ne sont pas dans la position de la plateforme');
SELECT is((SELECT currency FROM platform_cash_position WHERE ledger_id = pg_temp.lg('108e01')
            AND account_code = 'A-BANQUE'), 'XOF', 'position : la devise est celle du grand livre');

-- ===== 3. Garde 5 (0110) : aucun crédit de portefeuille payé hors achat d'UV ; formule de la spec
-- ===========================
SELECT is((SELECT spent FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 900::bigint,
  '0110 : dépensé = 900 (la vente)');
SELECT is((SELECT breakage FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 300::bigint,
  '0110 : casse = 300');
SELECT is((SELECT converted - wallets_paid - spent - breakage - other_out FROM issuance_coverage
            WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'FR-008 : converti - en circulation - dépensé - casse - autres sorties = 0');
SELECT is(pg_temp.try_post('108e01', 'ADJUSTMENT', 'adj-uv', jsonb_build_array(
    pg_temp.ln('108e01', 'L-ORG-PROMO', 400), pg_temp.lw('108e01', -400)), 'BACKOFFICE',
    pg_temp.id('108e91'), pg_temp.id('108e92')),
  'CL001 Conversion en UV : écriture incomplète (UV sans conversion, type ADJUSTMENT)',
  'I2 : ADJUSTMENT à deux personnes qui crédite des UV sans conversion : refusé');
SELECT lives_ok($$SELECT pg_temp.adj('108e01', 'adj-debit', jsonb_build_array(
    pg_temp.lw('108e01', 50), pg_temp.ln('108e01', 'L-ORG-PROMO', -50)))$$,
  'un ADJUSTMENT qui débite un portefeuille reste permis');
SELECT ok(pg_temp.cov('108e01'), 'après le débit par ajustement, écart nul (autre sortie)');
SELECT is((SELECT other_out FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 50::bigint,
  '0110 : autres sorties = 50');
-- Caution prélevée sur le solde puis rendue (mode FROM_BALANCE) : retour permis, borné.
SELECT is(pg_temp.try_post('108e01', 'DEPOSIT_TAKEN', 'dep-t', jsonb_build_array(
    pg_temp.lw('108e01', 200), pg_temp.ln('108e01', 'L-ORG-CAUTION', -200))), 'OK', 'caution de 200 prélevée sur le solde');
SELECT is(pg_temp.try_post('108e01', 'DEPOSIT_TAKEN', 'dep-cash', jsonb_build_array(
    pg_temp.ln('108e01', 'A-PSP-WAVE', 300), pg_temp.ln('108e01', 'L-ORG-CAUTION', -300))), 'OK',
  'caution de 300 payée en argent, hors solde (mode SEPARATE)');
SELECT is(pg_temp.try_post('108e01', 'DEPOSIT_REFUNDED', 'dep-x', jsonb_build_array(
    pg_temp.ln('108e01', 'L-ORG-CAUTION', 300), pg_temp.lw('108e01', -300))),
  'CL001 Conversion en UV : écriture incomplète (caution rendue au-delà de la caution prélevée)',
  'caution payée en argent rendue en UV sur le solde (300 > 200 prélevés) : refusée');
SELECT is(pg_temp.try_post('108e01', 'DEPOSIT_REFUNDED', 'dep-r', jsonb_build_array(
    pg_temp.ln('108e01', 'L-ORG-CAUTION', 200), pg_temp.lw('108e01', -200))), 'OK', 'caution de 200 rendue sur le solde');
SELECT ok(pg_temp.cov('108e01'), 'après la caution prise et rendue, écart nul');
-- Contre-passation de la vente : bornée par ce que la vente a débité (900).
CREATE FUNCTION pg_temp.rev(p_key text, p_amount bigint) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM post_transaction(pg_temp.lg('108e01'), 'REVERSAL', p_key, clock_timestamp(), 'ONLINE',
    jsonb_build_array(pg_temp.lw('108e01', -p_amount),
                      pg_temp.ln('108e01', 'L-MCH-' || pg_temp.id('108f01'), p_amount)),
    pg_temp.id('108e01'),
    (SELECT id FROM journal_transaction WHERE idempotency_key = 'pu-1' AND ledger_id = pg_temp.lg('108e01')));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
SELECT is(pg_temp.rev('rv-pu-x', 1400),
  'CL001 Conversion en UV : écriture incomplète (contre-passation au-delà de l''original)',
  'I2 : contre-passation de la vente qui rend 1400 (au-delà des 900 débités) : refusée');
SELECT is(pg_temp.rev('rv-pu-1', 900), 'OK', 'contre-passation exacte de la vente (900) : acceptée');
SELECT ok(pg_temp.cov('108e01'), 'après la contre-passation de la vente, écart nul');
SELECT is((SELECT spent FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'vente entièrement contre-passée : dépensé = 0');
SELECT is((SELECT credited_other FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'credited_other : nul (aucun crédit hors achat d''UV)');

-- ===== 4. Bornes P4 : un seul grand livre par transaction ; couverture contrôlée
-- ===================
SELECT is(left(pg_temp.try_post('108e01', 'ADJUSTMENT', 'x-ledger', jsonb_build_array(
    pg_temp.ln('108e01', 'L-ORG-COM', 100), pg_temp.ln('108e02', 'L-ORG-COM', -100)), 'BACKOFFICE',
    pg_temp.id('108e91'), pg_temp.id('108e92')), 5), 'CL001',
  'P4 : une ligne visant un compte d''un autre grand livre est refusée');
SELECT is(pg_temp.bal('108e02', 'L-ORG-COM'), 0::bigint, 'P4 : rien n''est écrit dans l''autre grand livre');
-- Écart provoqué en superutilisateur (propriétaire des tables) : un achat sans conversion, hors
-- post_transaction.
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                 occurred_at, source)
VALUES (pg_temp.id('108a99'), pg_temp.id('108a01'), pg_temp.lg('108e06'), pg_temp.id('108e06'), 'TOPUP',
        'faute-1', 'h', clock_timestamp(), 'ONLINE');
INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
SELECT pg_temp.id('108a01'), pg_temp.lg('108e06'), pg_temp.id('108a99'), v.n, v.a, v.m
  FROM (VALUES (1, pg_temp.acc('108e06', 'A-PSP-WAVE'), 700::bigint),
               (2, (SELECT id FROM account WHERE ledger_id = pg_temp.lg('108e06') AND purpose = 'WALLET_PAID'),
                -700::bigint)) AS v(n, a, m);
SELECT is((SELECT gap FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e06')), -700::bigint,
  'écart provoqué : émis sans conversion = -700');
SELECT is(check_issuance_coverage(pg_temp.lg('108e06')), -700::bigint, 'check_issuance_coverage rend l''écart');
SELECT is((SELECT count(*)::int FROM anomaly WHERE ledger_id = pg_temp.lg('108e06')
            AND kind = 'ISSUANCE_COVERAGE_GAP' AND status = 'OPEN'), 1, 'une anomalie ouverte');
SELECT is(check_issuance_coverage(pg_temp.lg('108e06')), -700::bigint, 'second appel du jour : même écart');
SELECT is((SELECT count(*)::int FROM anomaly WHERE ledger_id = pg_temp.lg('108e06')
            AND kind = 'ISSUANCE_COVERAGE_GAP'), 1, 'une seule anomalie par grand livre et par jour');
SELECT is((SELECT amount FROM anomaly WHERE ledger_id = pg_temp.lg('108e06')), 700::bigint,
  'anomalie : montant de l''écart (absolu)');
SELECT is((SELECT detail ->> 'key' FROM anomaly WHERE ledger_id = pg_temp.lg('108e06')),
  'coverage:' || pg_temp.lg('108e06') || ':' || ((clock_timestamp() AT TIME ZONE 'UTC')::date),
  'anomalie : clé idempotente par grand livre et jour UTC');
SELECT is(check_issuance_coverage(pg_temp.lg('108e01')), 0::bigint, 'grand livre couvert : écart nul');
SELECT is((SELECT count(*)::int FROM anomaly WHERE ledger_id = pg_temp.lg('108e01')), 0,
  'grand livre couvert : aucune anomalie');
SELECT is(check_issuance_coverage(pg_temp.lg('108e03')), 0::bigint, 'LEGACY : rien à contrôler');
SELECT is(left(pg_temp.msg(format($q$SELECT check_issuance_coverage(%L)$q$, pg_temp.lg('108e02'))), 8),
  'P0002 Ob', 'check_issuance_coverage : le grand livre d''un autre prestataire est refusé (assert_tenant)');

-- ===== 5. desk_debt : encaissé, arrêté, déposé, passé en créance, reste
-- ===============================
SELECT is((SELECT in_cash_desks FROM desk_debt WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'e01 : caisse vidée par la fermeture');
SELECT is((SELECT deposited FROM desk_debt WHERE ledger_id = pg_temp.lg('108e01')), 2000::bigint,
  'e01 : déposé 2000');
SELECT is((SELECT outstanding FROM desk_debt WHERE ledger_id = pg_temp.lg('108e01')), 0::bigint,
  'e01 : dette soldée par le dépôt');
SELECT is((SELECT desk_holder_id FROM desk_debt WHERE ledger_id = pg_temp.lg('108e01')),
  pg_temp.id('108b01'), 'e01 : le détenteur du guichet est l''organisateur (titulaire de A-TRANSIT)');
SELECT lives_ok($$SELECT pg_temp.adj('108e05', 'dette-1', jsonb_build_array(
    pg_temp.ln('108e05', 'A-TRANSIT', 1000), pg_temp.ln('108e05', 'L-OPE-FRAIS', -1000)))$$,
  'e05 : une dette de 1000 au transit (fixture)');
SELECT is((SELECT row(in_cash_desks, in_transit, deposited, written_off, outstanding)::text FROM desk_debt
            WHERE ledger_id = pg_temp.lg('108e05')), '(0,1000,0,0,1000)'::text,
  'e05 : encaissé 0, arrêté 1000, déposé 0, passé en créance 0, reste 1000');
SELECT is(pg_temp.try_post('108e05', 'DESK_DEBT_TO_OPERATOR', 'wo-1', jsonb_build_array(
    pg_temp.ln('108e05', 'L-OPE-PERTES', 400), pg_temp.ln('108e05', 'A-TRANSIT', -400)),
    'BACKOFFICE', pg_temp.id('108e91'), pg_temp.id('108e92')), 'OK',
  'e05 : passage en créance de 400 (délai écoulé, deux personnes)');
SELECT is((SELECT row(in_transit, deposited, written_off, outstanding)::text FROM desk_debt
            WHERE ledger_id = pg_temp.lg('108e05')), '(600,0,400,600)'::text,
  'e05 : après le passage en créance, reste 600');
SELECT is(pg_temp.try_post('108e05', 'CASH_DEPOSIT', 'dep-5', jsonb_build_array(
    pg_temp.ln('108e05', 'A-BANQUE', 600), pg_temp.ln('108e05', 'A-TRANSIT', -600))), 'OK', 'e05 : dépôt');
SELECT is((SELECT row(in_transit, deposited, written_off, outstanding)::text FROM desk_debt
            WHERE ledger_id = pg_temp.lg('108e05')), '(0,600,400,0)'::text,
  'e05 : après le dépôt, déposé 600, passé en créance 400, reste 0');
SELECT is(check_issuance_coverage(pg_temp.lg('108e05')), 0::bigint,
  'P3 : ni le passage en créance ni le dépôt n''émettent d''UV (e05 couvert)');
-- Droit négatif du prestataire (créance restante) : e05 n'a que ce droit, le versement est refusé.
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
SELECT pg_temp.id('108ab' || n), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e04'), '{}',
       pg_temp.id('108e91') FROM generate_series(1, 9) n;
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
VALUES (pg_temp.id('108abe'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e05'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108abf'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e03'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108abd'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e03'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108abc'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e08'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108abb'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e08'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108aba'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e08'), '{}', pg_temp.id('108e91')),
       (pg_temp.id('108ab0'), pg_temp.id('108a01'), 'PAYOUT', pg_temp.lg('108e04'), '{}', pg_temp.id('108e91'));
UPDATE approval_request SET status = 'APPROVED', decided_by = pg_temp.id('108e92'), decided_at = now()
 WHERE id::text LIKE '00000000-0000-0000-0000-000000108ab%';
CREATE FUNCTION pg_temp.pl(p_ben jsonb, p_party uuid, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('beneficiary', p_ben, 'beneficiary_id', p_party, 'amount', p_amount,
                            'method', 'BANK_TRANSFER', 'iban', 'enc:v1:k1:AAAAAAAAAAAAAAAA') $$;
CREATE FUNCTION pg_temp.batch(p_event text, p_req text, p_lines jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT create_payout_batch(pg_temp.lg(p_event), pg_temp.id(p_req), p_lines, pg_temp.id('108e91'),
                             pg_temp.id('108e92')) $$;
CREATE FUNCTION pg_temp.try_batch(p_event text, p_req text, p_lines jsonb) RETURNS text LANGUAGE plpgsql AS $$
BEGIN PERFORM pg_temp.batch(p_event, p_req, p_lines); RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
-- ===== 6. Versement unique en PLATFORM (e04)
-- =========================================================
-- Droits : commerçants 5000 et 3000 ; organisateur 2000 - 150 ; prestataire 700 ; plateforme 300 et
-- 400.
CREATE FUNCTION pg_temp.fund(p_code text, p_amount bigint, p_key text) RETURNS void LANGUAGE sql AS $$
  SELECT pg_temp.adj('108e04', p_key, jsonb_build_array(pg_temp.ln('108e04', 'S-ATTENTE', p_amount),
                                                       pg_temp.ln('108e04', p_code, -p_amount))) $$;
SELECT pg_temp.fund('L-MCH-' || pg_temp.id('108f02'), 5000, 'f:m1');
SELECT pg_temp.fund('L-MCH-' || pg_temp.id('108f03'), 3000, 'f:m2');
SELECT pg_temp.fund('L-ORG-PLACE', 2000, 'f:org');
SELECT pg_temp.fund('L-OPE-CASSE', 700, 'f:ope');
SELECT pg_temp.fund('L-PLT-REDEV', 300, 'f:plt');
SELECT pg_temp.fund('L-PLT-VERS', 400, 'f:pltv');
SELECT pg_temp.fund('L-LEGAL-CASSE', 600, 'f:legal');
SELECT pg_temp.adj('108e04', 'f:promo', jsonb_build_array(pg_temp.ln('108e04', 'L-ORG-PROMO', 150),
                                                          pg_temp.ln('108e04', 'S-ATTENTE', -150)));
SELECT pg_temp.adj('108e04', 'f:bank', jsonb_build_array(pg_temp.ln('108e04', 'A-BANQUE', 20000),
                                                         pg_temp.ln('108e04', 'S-ATTENTE', -20000)));
CREATE FUNCTION pg_temp.net(p_event text, p_party uuid) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce((SELECT net_claim FROM party_position WHERE ledger_id = pg_temp.lg(p_event)
                       AND owner_party_id = p_party), 0)::bigint $$;
SELECT is(pg_temp.net('108e04', pg_temp.id('108b01')), 1850::bigint, 'droit net de l''organisateur : 1850');
-- Bénéficiaires refusés en PLATFORM.
SELECT is(pg_temp.try_batch('108e04', '108ab1', jsonb_build_array(
    pg_temp.pl(jsonb_build_object('participation_id', pg_temp.id('108f02')), pg_temp.id('108c01'), 5000))),
  'CL001 Versement : en modèle plateforme, seul le prestataire ou la plateforme est payé',
  'PLATFORM : un versement à un commerçant est refusé');
SELECT is(pg_temp.try_batch('108e04', '108ab2', jsonb_build_array(
    pg_temp.pl('"ORGANIZER"', pg_temp.id('108b01'), 1850))),
  'CL001 Versement : en modèle plateforme, seul le prestataire ou la plateforme est payé',
  'PLATFORM : un versement à l''organisateur est refusé');
SELECT is(pg_temp.try_batch('108e04', '108ab3', jsonb_build_array(
    pg_temp.pl('"OPERATOR"', pg_temp.id('108a01'), 1000),
    pg_temp.pl('"ORGANIZER"', pg_temp.id('108b01'), 1850))),
  'CL098 Versement unique : préparé par le système en modèle plateforme',
  'PLATFORM : un lot qui mêle le prestataire et l''organisateur est refusé en entier');
-- 0140 (SPEC §11.4, ADR-413, ADR-411) : en PLATFORM, le lot ne paie plus le prestataire (CL098) ;
-- le système prépare le versement unique et un PLATFORM_ADMIN le valide.
SELECT is(left(pg_temp.try_batch('108e04', '108ab6', jsonb_build_array(
    pg_temp.pl('"OPERATOR"', pg_temp.id('108a01'), 10550))), 5), 'CL098',
  'PLATFORM : requestPayoutBatch refusé pour le versement unique');
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('108e04')), 0,
  'aucun versement écrit par les refus');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), NULL, 'https://idp.test', 's0' || u, u || '@test', u
  FROM unnest(ARRAY['108e93', '108e94', '108e95']) u;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL
  FROM unnest(ARRAY['108e93', '108e94', '108e95']) u;
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures (annulé par ROLLBACK)
UPDATE event SET status = 'SETTLING', ends_at = clock_timestamp() - interval '30 days'
 WHERE id IN (pg_temp.id('108e04'), pg_temp.id('108e05'));
INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
SELECT operator_id, id, x, 'NOT_APPLICABLE', gen_random_uuid() FROM event,
  unnest(ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
               'OPERATOR_FEE', 'PLATFORM_FEE']) x
 WHERE id IN (pg_temp.id('108e04'), pg_temp.id('108e05'))
 ON CONFLICT DO NOTHING;
SELECT ok(ops_prepare_due_payouts(NULL) >= 1, 'préparation par le système');
SELECT is((SELECT amount FROM payout WHERE ledger_id = pg_temp.lg('108e05')), 600::bigint,
  'créance passée (400) retenue : versement préparé de 600, la somme signée des droits');
SELECT is((SELECT status FROM validate_payout((SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('108e04')), pg_temp.id('108e93'))), 'INITIATED',
  'montant exact : validé');
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('108e04')), 1,
  'un seul versement, au prestataire');
SELECT is((SELECT beneficiary_id FROM payout WHERE ledger_id = pg_temp.lg('108e04')), pg_temp.id('108a01'),
  'le bénéficiaire enregistré est le prestataire');
SELECT is((SELECT amount FROM payout WHERE ledger_id = pg_temp.lg('108e04')), 10550::bigint, 'montant : 10550');
CREATE FUNCTION pg_temp.initiated_lines() RETURNS TABLE (code text, amount bigint) LANGUAGE sql AS $$
  SELECT a.code, p.amount FROM payout po JOIN posting p ON p.transaction_id = po.initiated_tx_id
    JOIN account a ON a.id = p.account_id WHERE po.ledger_id = pg_temp.lg('108e04') $$;
SELECT is((SELECT count(*)::int FROM pg_temp.initiated_lines()), 6, 'PAYOUT_INITIATED : 5 droits et 1 crédit');
SELECT is((SELECT sum(amount)::bigint FROM pg_temp.initiated_lines() WHERE code <> 'L-VERS-ENCOURS'),
  10550::bigint, 'les lignes de droits soldent exactement la somme demandée');
SELECT is((SELECT amount FROM pg_temp.initiated_lines() WHERE code = 'L-VERS-ENCOURS'), -10550::bigint,
  'crédit total sur L-VERS-ENCOURS');
SELECT is((SELECT array_agg(code || '=' || amount ORDER BY code) FROM pg_temp.initiated_lines()
            WHERE code <> 'L-VERS-ENCOURS'), ARRAY['L-MCH-' || pg_temp.id('108f02') || '=5000',
  'L-MCH-' || pg_temp.id('108f03') || '=3000', 'L-OPE-CASSE=700', 'L-ORG-PLACE=2000', 'L-ORG-PROMO=-150'],
  'une ligne par compte de droit (le compte à solde débiteur est ramené à 0)');
SELECT is((SELECT count(*)::int FROM party_position WHERE ledger_id = pg_temp.lg('108e04')
            AND owner_party_id <> pg_temp.id('108a00') AND net_claim <> 0), 0,
  'après l''initiation : droit net nul pour les commerçants, l''organisateur et le prestataire');
SELECT is(pg_temp.net('108e04', pg_temp.id('108a00')), 700::bigint,
  'la redevance et le droit de versement de la plateforme restent à part (300 + 400)');
SELECT is((SELECT row(count(*), sum(amount), count(DISTINCT account_code))::text
             FROM operator_payout_justification WHERE ledger_id = pg_temp.lg('108e04')),
  '(5,10550,5)'::text, 'justificatif : une ligne par compte de droit, 10550 au total');
SELECT is((SELECT string_agg(k || ':' || n, ',' ORDER BY k) FROM (
            SELECT party_kind::text AS k, count(*)::text AS n FROM operator_payout_justification
             WHERE ledger_id = pg_temp.lg('108e04') GROUP BY party_kind) x),
  'MERCHANT:2,OPERATOR:1,ORGANIZER:2', 'justificatif : chaque partie, avec sa nature');
SELECT is((SELECT count(*)::int FROM operator_payout_justification
            WHERE ledger_id = pg_temp.lg('108e04') AND party_id = pg_temp.id('108a00')), 0,
  'justificatif : la plateforme n''y figure pas');
-- Règlement à deux personnes (ADR-397) : après validation du résultat, droits nuls hors plateforme.
CREATE FUNCTION pg_temp.settle(p_payout uuid, p_ref text) RETURNS text LANGUAGE sql AS $$
  SELECT enter_payout_result(p_payout, 'CONFIRMED', p_ref, NULL, pg_temp.id('108e94'));
  SELECT (validate_payout_result(p_payout, 1, pg_temp.id('108e95'))).status
$$;
SELECT is(pg_temp.settle((SELECT id FROM payout WHERE ledger_id = pg_temp.lg('108e04')), 'REF-108'),
  'CONFIRMED', 'versement confirmé');
SELECT is((SELECT count(*)::int FROM party_position WHERE ledger_id = pg_temp.lg('108e04')
            AND owner_party_id <> pg_temp.id('108a00') AND net_claim <> 0), 0,
  'après le règlement : droit net nul pour tous les commerçants, l''organisateur et le prestataire');
SELECT is(pg_temp.bal('108e04', 'L-VERS-ENCOURS'), 0::bigint, 'après le règlement : aucun versement en cours');
SELECT is(pg_temp.bal('108e04', 'A-BANQUE'), 9450::bigint, 'l''argent est sorti de A-BANQUE (20000 - 10550)');
SELECT is(ops_prepare_due_payouts(NULL), 0, 'plus aucun droit à solder : rien n''est préparé');
-- La plateforme : comportement actuel (droit de la plateforme, L-PLT-VERS).
SELECT is(left(pg_temp.try_batch('108e04', '108ab8', jsonb_build_array(
    pg_temp.pl('"PLATFORM"', pg_temp.id('108a00'), 800))), 4), 'CL05', 'plateforme : au-delà de son droit, CL055');
SELECT is(pg_temp.try_batch('108e04', '108ab9', jsonb_build_array(
    pg_temp.pl('"PLATFORM"', pg_temp.id('108a00'), 700))), 'OK', 'plateforme : son droit (300 + 400), accepté');
SELECT is(pg_temp.try_batch('108e04', '108ab9', jsonb_build_array(
    pg_temp.pl('"PLATFORM"', pg_temp.id('108a00'), 700))), 'OK', 'rejeu du lot : accepté');
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('108e04')
            AND beneficiary_id = pg_temp.id('108a00')), 1, 'rejeu : rien d''écrit');
SELECT is((SELECT count(*)::int FROM operator_payout_justification
            WHERE ledger_id = pg_temp.lg('108e04')), 5,
  'le versement de la plateforme n''ajoute rien au justificatif du prestataire');

-- Le compte légal est admis en PLATFORM (borne : son droit net, 600) ; le bénéficiaire est le prestataire.
SELECT is(left(pg_temp.try_batch('108e04', '108ab0', jsonb_build_array(
    pg_temp.pl('"LEGAL"', pg_temp.id('108a01'), 700))), 4), 'CL05', 'PLATFORM : LEGAL au-delà du droit légal : CL055');
SELECT is(pg_temp.try_batch('108e04', '108ab0', jsonb_build_array(
    pg_temp.pl('"LEGAL"', pg_temp.id('108a01'), 600))), 'OK', 'PLATFORM : un versement légal est accepté');
SELECT is(pg_temp.bal('108e04', 'L-LEGAL-CASSE'), 0::bigint, 'PLATFORM : le compte légal est soldé');

-- ===== 6b. Retenue P3 : somme signée (e08) ===========================================================
SELECT pg_temp.adj('108e08', 'g:m', jsonb_build_array(pg_temp.ln('108e08', 'S-ATTENTE', 20000),
  pg_temp.ln('108e08', 'L-MCH-' || pg_temp.id('108f05'), -20000)));
SELECT pg_temp.adj('108e08', 'g:cr', jsonb_build_array(pg_temp.ln('108e08', 'L-OPE-PERTES', 5000),
  pg_temp.ln('108e08', 'S-ATTENTE', -5000)));
SELECT pg_temp.adj('108e08', 'g:bank', jsonb_build_array(pg_temp.ln('108e08', 'A-BANQUE', 30000),
  pg_temp.ln('108e08', 'S-ATTENTE', -30000)));
UPDATE event SET status = 'SETTLING', ends_at = clock_timestamp() - interval '30 days'
 WHERE id = pg_temp.id('108e08');
INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
SELECT operator_id, id, x, 'NOT_APPLICABLE', gen_random_uuid() FROM event,
  unnest(ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
               'OPERATOR_FEE', 'PLATFORM_FEE']) x
 WHERE id = pg_temp.id('108e08')
 ON CONFLICT DO NOTHING;
SELECT is(ops_prepare_due_payouts(NULL), 1, 'créance 5000 et droits 20000 : un versement préparé');
SELECT is((SELECT amount FROM payout WHERE ledger_id = pg_temp.lg('108e08')), 15000::bigint,
  'créance 5000 et droits 20000 : montant 15000, créance retenue');
SELECT is((SELECT status FROM validate_payout((SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('108e08')), pg_temp.id('108e93'))), 'INITIATED', '15000 validé');
SELECT is((SELECT array_agg(a.code || '=' || p.amount ORDER BY a.code) FROM payout po
             JOIN posting p ON p.transaction_id = po.initiated_tx_id JOIN account a ON a.id = p.account_id
            WHERE po.ledger_id = pg_temp.lg('108e08')),
  ARRAY['L-MCH-' || pg_temp.id('108f05') || '=20000', 'L-OPE-PERTES=-5000', 'L-VERS-ENCOURS=-15000'],
  'débit du droit positif, crédit de la créance, net sur L-VERS-ENCOURS');
SELECT is((SELECT count(*)::int FROM party_position WHERE ledger_id = pg_temp.lg('108e08')
            AND owner_party_id <> pg_temp.id('108a00') AND net_claim <> 0), 0,
  'tous les comptes de droit sont soldés après le versement');
SELECT is(pg_temp.settle((SELECT id FROM payout WHERE ledger_id = pg_temp.lg('108e08')), 'REF-8'),
  'CONFIRMED', 'e08 réglé');
SELECT pg_temp.adj('108e08', 'g:cr2', jsonb_build_array(pg_temp.ln('108e08', 'L-OPE-PERTES', 3000),
  pg_temp.ln('108e08', 'S-ATTENTE', -3000)));
SELECT is(ops_prepare_due_payouts(NULL), 0,
  'créance supérieure aux droits (somme <= 0) : aucun versement préparé');

-- ===== 7. Témoin LEGACY (e03) : comportement actuel
-- ===================================================
SELECT pg_temp.adj('108e03', 'l:m1', jsonb_build_array(pg_temp.ln('108e03', 'S-ATTENTE', 1000),
  pg_temp.ln('108e03', 'L-MCH-' || pg_temp.id('108f04'), -1000)));
SELECT pg_temp.adj('108e03', 'l:org', jsonb_build_array(pg_temp.ln('108e03', 'S-ATTENTE', 800),
  pg_temp.ln('108e03', 'L-ORG-PLACE', -800)));
SELECT pg_temp.adj('108e03', 'l:bank', jsonb_build_array(pg_temp.ln('108e03', 'A-BANQUE', 5000),
  pg_temp.ln('108e03', 'S-ATTENTE', -5000)));
SELECT is(pg_temp.try_batch('108e03', '108abf', jsonb_build_array(
    pg_temp.pl(jsonb_build_object('participation_id', pg_temp.id('108f04')), pg_temp.id('108c01'), 1000),
    pg_temp.pl('"ORGANIZER"', pg_temp.id('108b01'), 500))), 'OK',
  'LEGACY : un versement à un commerçant et un montant partiel à l''organisateur restent permis');
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('108e03')), 2,
  'LEGACY : un versement par bénéficiaire');
SELECT is((SELECT array_agg(a.code || '=' || p.amount ORDER BY a.code) FROM payout po
             JOIN posting p ON p.transaction_id = po.initiated_tx_id JOIN account a ON a.id = p.account_id
            WHERE po.ledger_id = pg_temp.lg('108e03') AND po.beneficiary_id = pg_temp.id('108c01')),
  ARRAY['L-MCH-' || pg_temp.id('108f04') || '=1000', 'L-ORG-VERS=500', 'L-VERS-ENCOURS=-1500'],
  'LEGACY : un débit par bénéficiaire, un crédit du total (forme de 0085)');
SELECT is(left(pg_temp.try_batch('108e03', '108abd', jsonb_build_array(
    pg_temp.pl('"ORGANIZER"', pg_temp.id('108b01'), 5000))), 4), 'CL05', 'LEGACY : la borne par droit reste CL055');

-- ===== 8. Cloisonnement des vues et droits
-- ===========================================================
SELECT is(has_table_privilege('cashless_app', v, 'SELECT'), true, 'cashless_app lit ' || v)
  FROM unnest(ARRAY['platform_cash_position', 'desk_debt', 'issuance_coverage',
                    'operator_payout_justification']) v;
SELECT is(has_table_privilege('cashless_app', v, 'INSERT') OR has_table_privilege('cashless_app', v, 'UPDATE')
          OR has_table_privilege('cashless_app', v, 'DELETE'), false, 'cashless_app n''écrit pas ' || v)
  FROM unnest(ARRAY['platform_cash_position', 'desk_debt', 'issuance_coverage',
                    'operator_payout_justification']) v;
SELECT is(has_table_privilege(r, v, 'SELECT'), false, r || ' ne lit pas ' || v)
  FROM unnest(ARRAY['platform_cash_position', 'desk_debt', 'issuance_coverage',
                    'operator_payout_justification']) v,
       unnest(ARRAY['cashless_platform', 'cashless_edge', 'cashless_maint']) r;
SELECT is(has_function_privilege('cashless_app', 'check_issuance_coverage(uuid)', 'EXECUTE'), true,
  'cashless_app exécute check_issuance_coverage');
SELECT is(has_function_privilege('cashless_app', 'desk_debt_writeoff_open_at(uuid)', 'EXECUTE'), true,
  'cashless_app exécute desk_debt_writeoff_open_at');
SELECT is(has_function_privilege('cashless_app', 'ledger_desk_holder(uuid)', 'EXECUTE'), false,
  'cashless_app n''exécute pas ledger_desk_holder');
SELECT is(has_function_privilege('cashless_platform', 'check_issuance_coverage(uuid)', 'EXECUTE'), false,
  'cashless_platform n''exécute pas check_issuance_coverage');

SET LOCAL ROLE cashless_app;
SELECT pg_temp.op('108a01');
SELECT is((SELECT count(*)::int FROM desk_debt WHERE ledger_id = pg_temp.lg('108e04')), 1,
  'prestataire A : voit la dette de son grand livre');
SELECT is((SELECT count(*)::int FROM desk_debt WHERE ledger_id = pg_temp.lg('108e02')), 0,
  'prestataire A : ne voit pas la dette du grand livre de B');
SELECT is((SELECT count(*)::int FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e02')), 0,
  'prestataire A : ne voit pas la couverture du grand livre de B');
SELECT is((SELECT count(*)::int FROM platform_cash_position WHERE ledger_id = pg_temp.lg('108e02')), 0,
  'prestataire A : ne voit pas la position du grand livre de B');
SELECT is((SELECT array_agg(account_code ORDER BY account_code) FROM platform_cash_position
            WHERE ledger_id = pg_temp.lg('108e04') AND balance <> 0), ARRAY['A-BANQUE'],
  'prestataire A : voit la position de son grand livre (comptes d''argent de la plateforme)');
SELECT is((SELECT count(*)::int FROM operator_payout_justification
            WHERE ledger_id = pg_temp.lg('108e04')), 5, 'prestataire A : voit son justificatif');
SELECT is((SELECT count(*)::int FROM desk_debt WHERE ledger_id NOT IN (SELECT id FROM ledger
            WHERE operator_id = pg_temp.id('108a01'))), 0, 'prestataire A : aucune ligne d''un autre prestataire');
SELECT is(check_issuance_coverage(pg_temp.lg('108e01')), 0::bigint, 'cashless_app : check_issuance_coverage');
SELECT is(left(pg_temp.msg(format($q$SELECT check_issuance_coverage(%L)$q$, pg_temp.lg('108e02'))), 8),
  'P0002 Ob', 'cashless_app : le grand livre de B est refusé à A');
-- Relecture de WP01 : le déclencheur du modèle des fonds, sous le rôle applicatif (RLS de ledger).
SELECT is(pg_temp.msg($$UPDATE event SET funds_model = 'LEGACY' WHERE id = pg_temp.id('108e01')$$),
  'CL001 Modèle des fonds : immuable après l''ouverture du grand livre',
  'rôle applicatif : changer le modèle après l''ouverture du grand livre est refusé');
SELECT is((SELECT funds_model FROM event WHERE id = pg_temp.id('108e01')), 'PLATFORM', 'le modèle est resté PLATFORM');
SELECT is(pg_temp.msg($$UPDATE event SET funds_model = 'LEGACY' WHERE id = pg_temp.id('108e07')$$), NULL,
  'rôle applicatif : sans grand livre, le modèle reste modifiable (témoin)');
SELECT pg_temp.op('108a02');
SELECT is((SELECT count(*)::int FROM desk_debt), 1, 'prestataire B : une seule dette de guichet, la sienne');
SELECT is((SELECT ledger_id FROM issuance_coverage), pg_temp.lg('108e02'), 'prestataire B : sa seule couverture');
SELECT is((SELECT count(*)::int FROM platform_cash_position WHERE ledger_id <> pg_temp.lg('108e02')), 0,
  'prestataire B : aucune position d''un autre grand livre');
SELECT is((SELECT count(*)::int FROM operator_payout_justification), 0,
  'prestataire B : aucun justificatif du prestataire A');
RESET ROLE;

-- ===== 9. I1 (0110) : un crédit de portefeuille hors achat d'UV entre dans l'écart
-- Inséré en propriétaire, hors post_transaction (la garde 5 le refuserait), sur e06 (écart déjà -700).
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                 occurred_at, source, created_by, approved_by)
VALUES (pg_temp.id('108a98'), pg_temp.id('108a01'), pg_temp.lg('108e06'), pg_temp.id('108e06'), 'ADJUSTMENT',
        'faute-2', 'h', clock_timestamp(), 'BACKOFFICE', pg_temp.id('108e91'), pg_temp.id('108e92'));
INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
SELECT pg_temp.id('108a01'), pg_temp.lg('108e06'), pg_temp.id('108a98'), v.n, v.a, v.m
  FROM (VALUES (1, pg_temp.acc('108e06', 'L-ORG-PROMO'), 400::bigint),
               (2, (SELECT id FROM account WHERE ledger_id = pg_temp.lg('108e06') AND purpose = 'WALLET_PAID'),
                -400::bigint)) AS v(n, a, m);
SELECT is((SELECT credited_other FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e06')), 400::bigint,
  'I1 : credited_other = 400');
SELECT is((SELECT gap FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e06')), -1100::bigint,
  'I1 : le crédit hors achat entre dans l''écart (-700 - 400)');
SELECT is((SELECT gap FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e06')),
          (SELECT converted - issued - credited_other FROM issuance_coverage WHERE ledger_id = pg_temp.lg('108e06')),
  'écart = converti - émis - crédité hors achat (identité de la formule)');

SELECT * FROM finish();
ROLLBACK;
