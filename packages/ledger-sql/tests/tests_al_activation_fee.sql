-- Frais d'activation prélevés sur le premier crédit payé (migration 0160 ; mission AL, WP20 ;
-- ADR-441) — pgTAP, écrit à la main. Base créée par les migrations, roles.sql et post-roles.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

-- Prestataires A et B ; grand livre de A ; portefeuille ; lot à caution « sur le solde » ; bracelet.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000020a001','OPERATOR','Prestataire A','SN'),
 ('00000000-0000-0000-0000-00000020a002','OPERATOR','Prestataire B','CI');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000020a011','ORGANIZER','00000000-0000-0000-0000-00000020a001','Organisateur A','SN');
\ir _platform_party.sql
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination) VALUES
 ('00000000-0000-0000-0000-00000020f001','SN', 2020, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES
 ('00000000-0000-0000-0000-00000020e001','00000000-0000-0000-0000-00000020a001',
  '00000000-0000-0000-0000-00000020a011','Événement 20','XOF','Africa/Dakar',
  '00000000-0000-0000-0000-00000020f001','OPERATOR');
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id) VALUES
 ('00000000-0000-0000-0000-00000020b001','00000000-0000-0000-0000-00000020a001','EVENT', '00000000-0000-0000-0000-00000020e001','XOF',
  pg_temp.plt(),pg_temp.plt());
INSERT INTO wallet (id, operator_id, ledger_id) VALUES
 ('00000000-0000-0000-0000-00000020c001','00000000-0000-0000-0000-00000020a001','00000000-0000-0000-0000-00000020b001');
INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side) VALUES
 ('00000000-0000-0000-0000-00000020a001','00000000-0000-0000-0000-00000020b001','L-WAL-20-P','CLAIM','WALLET_PAID',
  '00000000-0000-0000-0000-00000020c001','C');
INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side) VALUES
 ('00000000-0000-0000-0000-00000020a001','00000000-0000-0000-0000-00000020b001','L-ORG-CAUTION','CLAIM',
  'ORG_DEPOSIT','00000000-0000-0000-0000-00000020a011','C');
INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status) VALUES
 ('00000000-0000-0000-0000-00000020a001', 1, 'test:hmac-20', 'ACTIVE');
INSERT INTO media_batch (id, operator_id, organizer_id, kind, quantity, key_index, deposit_amount, deposit_mode) VALUES
 ('00000000-0000-0000-0000-000000209001','00000000-0000-0000-0000-00000020a001',
  '00000000-0000-0000-0000-00000020a011','PUBLIC', 2, 1, 2000, 'FROM_BALANCE');
INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status, batch_id) VALUES
 ('00000000-0000-0000-0000-00000020d001','00000000-0000-0000-0000-00000020a001','NFC_TAG', sha256('\x20d001'::bytea),
  '\x04200000000001','00000000-0000-0000-0000-00000020c001','ACTIVE','00000000-0000-0000-0000-000000209001');
-- Le rattachement est ouvert par le déclencheur de l'insertion du bracelet.

-- Droits ------------------------------------------------------------------------------------------
SELECT ok(has_function_privilege('cashless_app', 'activation_pending(uuid)', 'EXECUTE')
      AND has_function_privilege('cashless_app', 'lock_activation(uuid)', 'EXECUTE')
      AND has_function_privilege('cashless_app', 'settle_activation(uuid,uuid[])', 'EXECUTE'),
  'cashless_app verrouille, lit et pose la marque par les fonctions');
SELECT ok(NOT EXISTS (SELECT 1 FROM unnest(ARRAY['cashless_platform','cashless_maint','cashless_edge']) r,
                             unnest(ARRAY['activation_pending(uuid)','lock_activation(uuid)','settle_activation(uuid,uuid[])']) f
                       WHERE has_function_privilege(r, f, 'EXECUTE')),
  'aucun autre rôle applicatif');
SELECT ok(NOT has_column_privilege('cashless_app', 'media_assignment', 'activation_settled_at', 'UPDATE'),
  'cashless_app n''écrit pas la marque lui-même');

-- Une seule règle de frais en vigueur par événement ------------------------------------------------
CREATE FUNCTION pg_temp.rule(p_amount bigint, p_version int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose, basis,
                        fixed_amount, trigger, valid_from, version)
  VALUES ('00000000-0000-0000-0000-00000020a001','EVENT','00000000-0000-0000-0000-00000020e001',
          'WALLET_PAID','ORG_FFEST','PER_MEDIA', p_amount, 'REALTIME', now(), p_version)
$$;
SELECT lives_ok('SELECT pg_temp.rule(1000, 1)', 'première règle acceptée');
SELECT throws_ok('SELECT pg_temp.rule(500, 2)', 'CL001', NULL, 'seconde règle en vigueur refusée');

SELECT set_config('app.operator_id', '00000000-0000-0000-0000-00000020a001', true);
SELECT is(take_deposit('00000000-0000-0000-0000-00000020d001'), 'NONE', 'solde vide : aucune caution DUE');

-- Ce qui reste à prendre --------------------------------------------------------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', '00000000-0000-0000-0000-00000020a002', true);
SELECT throws_ok($$SELECT * FROM activation_pending('00000000-0000-0000-0000-00000020c001')$$, NULL, NULL,
  'portefeuille d''un autre prestataire : refusé (lecture)');
SELECT throws_ok($$SELECT settle_activation('00000000-0000-0000-0000-00000020c001',
  ARRAY['00000000-0000-0000-0000-00000020d001'::uuid])$$, NULL, NULL,
  'portefeuille d''un autre prestataire : refusé (marque)');
SELECT throws_ok($$SELECT lock_activation('00000000-0000-0000-0000-00000020c001')$$, NULL, NULL,
  'portefeuille d''un autre prestataire : refusé (verrou)');
SELECT set_config('app.operator_id', '00000000-0000-0000-0000-00000020a001', true);
SELECT lives_ok($$SELECT lock_activation('00000000-0000-0000-0000-00000020c001')$$, 'verrous pris');
SELECT is((SELECT deposit_amount FROM activation_pending('00000000-0000-0000-0000-00000020c001')), 2000::bigint,
  'bracelet à payer : caution de son lot');
SELECT lives_ok($$SELECT settle_activation('00000000-0000-0000-0000-00000020c001',
  ARRAY['00000000-0000-0000-0000-00000020d001'::uuid])$$, 'marque posée');
SELECT is_empty($$SELECT * FROM activation_pending('00000000-0000-0000-0000-00000020c001')$$,
  'plus rien à prendre');
RESET ROLE;
SELECT isnt((SELECT activation_settled_at FROM media_assignment
              WHERE media_id = '00000000-0000-0000-0000-00000020d001'), NULL, 'marque sur le rattachement');

-- Recharge PSP trop faible ------------------------------------------------------------------------
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'psp_topup'::regclass
                     AND pg_get_constraintdef(oid) LIKE '%BELOW_MINIMUM%'),
  'motif BELOW_MINIMUM admis par la contrainte');
SELECT ok(pg_get_functiondef('fail_psp_topup'::regproc) LIKE '%BELOW_MINIMUM%',
  'fail_psp_topup accepte BELOW_MINIMUM');

-- Plafond anonyme à la création d'un événement et au changement d'organisateur (précision 8) ------
-- L'organisateur A garde son lot à caution de 2 000, sans événement. L'organisateur C n'a que des
-- lots sans caution sur le solde.
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000020a013','ORGANIZER','00000000-0000-0000-0000-00000020a001','Organisateur C','SN');
INSERT INTO media_batch (operator_id, organizer_id, kind, quantity, key_index, deposit_amount, deposit_mode) VALUES
 ('00000000-0000-0000-0000-00000020a001','00000000-0000-0000-0000-00000020a013','PUBLIC', 1, 1, 5000, 'SEPARATE'),
 ('00000000-0000-0000-0000-00000020a001','00000000-0000-0000-0000-00000020a013','PUBLIC', 1, 1, 0, NULL);
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
                                  unidentified_max_balance) VALUES
 ('00000000-0000-0000-0000-000000201999','SN', 2021, '2026-01-01', 'ORGANIZER', 1999),
 ('00000000-0000-0000-0000-000000202000','SN', 2022, '2026-01-01', 'ORGANIZER', 2000),
 ('00000000-0000-0000-0000-000000200001','SN', 2023, '2026-01-01', 'ORGANIZER', 1);
CREATE FUNCTION pg_temp.ev(p_id text, p_organizer text, p_profile text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
  VALUES (('00000000-0000-0000-0000-00000020' || p_id)::uuid, '00000000-0000-0000-0000-00000020a001',
          ('00000000-0000-0000-0000-00000020' || p_organizer)::uuid, p_id, 'XOF', 'Africa/Dakar',
          ('00000000-0000-0000-0000-000000' || p_profile)::uuid, 'ORGANIZER')
$$;
SELECT throws_ok($$SELECT pg_temp.ev('e002', 'a011', '201999')$$, 'CL160', NULL,
  'création sous la caution d''un lot de l''organisateur : refusée');
SELECT is_empty($$SELECT 1 FROM event WHERE id = '00000000-0000-0000-0000-00000020e002'$$,
  'aucun événement après le refus');
SELECT lives_ok($$SELECT pg_temp.ev('e003', 'a011', '202000')$$, 'création à égalité : acceptée');
SELECT lives_ok($$SELECT pg_temp.ev('e004', 'a013', '200001')$$,
  'sans caution sur le solde ni frais : acceptée ; le lot d''un autre organisateur est sans effet');
SELECT throws_ok($$UPDATE event SET organizer_id = '00000000-0000-0000-0000-00000020a011'
                   WHERE id = '00000000-0000-0000-0000-00000020e004'$$, 'CL160', NULL,
  'événement passé chez un organisateur dont la caution dépasse le plafond : refusé');
SELECT lives_ok($$SELECT pg_temp.ev('e005', 'a013', '201999')$$, 'événement de C sous 2 000');
SELECT throws_ok($$UPDATE media_batch SET organizer_id = '00000000-0000-0000-0000-00000020a013'
                   WHERE id = '00000000-0000-0000-0000-000000209001'$$, 'CL160', NULL,
  'lot passé chez un organisateur dont un événement est sous la caution : refusé');

-- Frais du moyen de paiement (ADR-441, précision 8) : prestataire B, isolé. Caution 2 000 et frais
-- 1 000 ; à 1,5 % au festivalier, 3 000 nets demandent 3 046 à payer.
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000020a021','ORGANIZER','00000000-0000-0000-0000-00000020a002','Organisateur D','CI');
INSERT INTO app_user (id, operator_id, issuer, subject, display_name, email)
SELECT ('00000000-0000-0000-0000-00000020ab0' || n)::uuid, '00000000-0000-0000-0000-00000020a002',
       'al', 'cap-' || n, 'P' || n, 'p' || n || '@example.test' FROM generate_series(1, 2) n;
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
                                  unidentified_max_balance)
SELECT ('00000000-0000-0000-0000-000000' || v)::uuid, 'CI', v, '2026-01-01', 'ORGANIZER', v % 10000
  FROM (VALUES (203000), (203045), (203046), (209999)) t(v);
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
VALUES ('00000000-0000-0000-0000-00000020e020','00000000-0000-0000-0000-00000020a002',
  '00000000-0000-0000-0000-00000020a021','Événement D','XOF','Africa/Dakar',
  '00000000-0000-0000-0000-000000209999','OPERATOR');
INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status) VALUES
 ('00000000-0000-0000-0000-00000020a002', 1, 'test:hmac-20b', 'ACTIVE');
CREATE FUNCTION pg_temp.batch_d(p_amount bigint) RETURNS void LANGUAGE sql AS $$
  INSERT INTO media_batch (operator_id, organizer_id, kind, quantity, key_index, deposit_amount, deposit_mode)
  VALUES ('00000000-0000-0000-0000-00000020a002','00000000-0000-0000-0000-00000020a021','PUBLIC',2,1,
          p_amount,'FROM_BALANCE')
$$;
CREATE FUNCTION pg_temp.rule_d(p_amount bigint, p_version int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose, basis,
                        fixed_amount, trigger, valid_from, version)
  VALUES ('00000000-0000-0000-0000-00000020a002','EVENT','00000000-0000-0000-0000-00000020e020',
          'WALLET_PAID','ORG_FFEST','PER_MEDIA', p_amount, 'REALTIME', clock_timestamp(), p_version)
$$;
CREATE FUNCTION pg_temp.psp(p_status text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
    secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by, activated_at)
  VALUES ('00000000-0000-0000-0000-00000020a002','00000000-0000-0000-0000-00000020a021','WAVE','WAVE',
    pg_temp.plt(), 'psp/' || pg_temp.plt() || '/cap-d', 'KYB', p_status, false, '2026-01-01',
    '00000000-0000-0000-0000-00000020ab01','00000000-0000-0000-0000-00000020ab02', now())
$$;
CREATE FUNCTION pg_temp.psp_rule(p_from timestamptz DEFAULT clock_timestamp()) RETURNS void LANGUAGE sql AS $$
  INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose, basis,
                        rate_bps, trigger, valid_from)
  SELECT operator_id,'PSP_CONFIGURATION',psp_configuration_id,'ORG_FPSP','PSP_FRAIS','TOPUP_AMOUNT',150,
         'REALTIME', p_from
    FROM psp_configuration WHERE operator_id = '00000000-0000-0000-0000-00000020a002'
$$;
CREATE FUNCTION pg_temp.bearer(p_scope text, p_bearer text,
    p_from timestamptz DEFAULT clock_timestamp()) RETURNS void LANGUAGE sql AS $$
  INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
  VALUES ('00000000-0000-0000-0000-00000020a002', p_scope,
    CASE p_scope WHEN 'EVENT' THEN '00000000-0000-0000-0000-00000020e020'
                 WHEN 'ORGANIZER' THEN '00000000-0000-0000-0000-00000020a021'
                 ELSE '00000000-0000-0000-0000-00000020a002' END::uuid, 0, p_from,
    CASE WHEN p_bearer IS NULL THEN '{}'::jsonb
         ELSE jsonb_build_object('psp_fee_bearer', p_bearer) END)
$$;
SELECT pg_temp.batch_d(2000);
SELECT pg_temp.rule_d(1000, 1);
-- Prépare, change sous le plafond donné, rend « OK » ou le code de refus ; tout est annulé.
CREATE FUNCTION pg_temp.essai(p_cap int, p_setup text, p_change text) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE event SET jurisdiction_id = ('00000000-0000-0000-0000-000000' || (200000 + p_cap))::uuid
   WHERE id = '00000000-0000-0000-0000-00000020e020';
  IF p_setup <> '' THEN EXECUTE p_setup; END IF;
  EXECUTE p_change;
  RAISE EXCEPTION USING ERRCODE = 'P0999';
EXCEPTION
  WHEN SQLSTATE 'P0999' THEN RETURN 'OK';
  WHEN OTHERS THEN RETURN SQLSTATE || CASE WHEN SQLSTATE = 'CL160' THEN '' ELSE ' ' || SQLERRM END;
END $$;
CREATE FUNCTION pg_temp.paire(p_label text, p_setup text, p_change text) RETURNS SETOF text
LANGUAGE plpgsql AS $$
BEGIN
  RETURN NEXT is(pg_temp.essai(3045, p_setup, p_change), 'CL160', p_label || ' : refusé au-dessus');
  RETURN NEXT is(pg_temp.essai(3046, p_setup, p_change), 'OK', p_label || ' : accepté à l''égalité');
END $$;

SELECT pg_temp.paire('frais au festivalier, événement',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule()$$,
  $$SELECT pg_temp.bearer('EVENT','CUSTOMER')$$);
SELECT pg_temp.paire('frais au festivalier, organisateur',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule()$$,
  $$SELECT pg_temp.bearer('ORGANIZER','CUSTOMER')$$);
SELECT pg_temp.paire('frais au festivalier, prestataire',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule()$$,
  $$SELECT pg_temp.bearer('OPERATOR','CUSTOMER')$$);
SELECT pg_temp.paire('réglage d''événement retiré, celui de l''organisateur réapparaît',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule();
    SELECT pg_temp.bearer('EVENT','ORGANIZER'); SELECT pg_temp.bearer('ORGANIZER','CUSTOMER')$$,
  $$SELECT pg_temp.bearer('EVENT', NULL)$$);
SELECT pg_temp.paire('frais au festivalier à date future',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule()$$,
  $$SELECT pg_temp.bearer('EVENT','CUSTOMER', clock_timestamp() + interval '1 day')$$);
SELECT pg_temp.paire('caution relevée après un réglage à date future',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule();
    SELECT pg_temp.bearer('EVENT','CUSTOMER', clock_timestamp() + interval '1 day')$$,
  $$SELECT pg_temp.batch_d(2000)$$);
SELECT is(pg_temp.essai(3046, $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule();
    SELECT pg_temp.bearer('EVENT','CUSTOMER', clock_timestamp() + interval '1 day')$$,
  $$SELECT pg_temp.batch_d(2001)$$), 'CL160',
  'caution au-dessus, réglage à date future : refusé');
SELECT pg_temp.paire('règle de frais du moyen de paiement',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.bearer('EVENT','CUSTOMER')$$,
  $$SELECT pg_temp.psp_rule()$$);
SELECT pg_temp.paire('règle de frais du moyen de paiement à date future',
  $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.bearer('EVENT','CUSTOMER')$$,
  $$SELECT pg_temp.psp_rule(clock_timestamp() + interval '1 day')$$);
SELECT pg_temp.paire('configuration PSP activée',
  $$SELECT pg_temp.psp('DRAFT'); SELECT pg_temp.psp_rule(); SELECT pg_temp.bearer('EVENT','CUSTOMER')$$,
  $$UPDATE psp_configuration SET status = 'ACTIVE'
     WHERE operator_id = '00000000-0000-0000-0000-00000020a002'$$);
SELECT pg_temp.paire('configuration PSP réactivée',
  $$SELECT pg_temp.psp('SUSPENDED'); SELECT pg_temp.psp_rule(); SELECT pg_temp.bearer('EVENT','CUSTOMER')$$,
  $$UPDATE psp_configuration SET status = 'ACTIVE'
     WHERE operator_id = '00000000-0000-0000-0000-00000020a002'$$);
SELECT is(pg_temp.essai(3045, $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule();
    SELECT pg_temp.bearer('EVENT','ORGANIZER')$$, $$SELECT pg_temp.bearer('ORGANIZER','CUSTOMER')$$),
  'OK', 'le niveau événement l''emporte sur celui de l''organisateur');
SELECT is(pg_temp.essai(3000, $$SELECT pg_temp.psp('ACTIVE')$$, $$SELECT pg_temp.psp_rule()$$), 'OK',
  'frais à la charge de l''organisateur : la règle de frais ne compte pas');
SELECT is(pg_temp.essai(3000, $$SELECT pg_temp.psp('DRAFT'); SELECT pg_temp.bearer('EVENT','CUSTOMER')$$,
  $$SELECT pg_temp.psp_rule()$$), 'OK', 'configuration en brouillon : sa règle ne compte pas encore');
SELECT is(pg_temp.essai(3000, $$SELECT pg_temp.psp('ACTIVE'); SELECT pg_temp.psp_rule()$$,
  $$SELECT pg_temp.bearer('EVENT','OPERATOR')$$), 'OK', 'frais au prestataire : accepté');

-- Une version de configuration qui garde le même psp_fee_bearer n'est pas contrôlée : un état déjà
-- au-dessus (posé gardes coupées) ne bloque pas les autres réglages.
CREATE FUNCTION pg_temp.over() RETURNS text LANGUAGE sql AS $$
  SELECT 'SET LOCAL session_replication_role = replica; SELECT pg_temp.batch_d(20000); '
      || 'SET LOCAL session_replication_role = origin'
$$;
SELECT is(pg_temp.essai(9999, pg_temp.over(), $$SELECT pg_temp.bearer('ORGANIZER', NULL)$$), 'OK',
  'psp_fee_bearer inchangé : pas de contrôle');
SELECT is(pg_temp.essai(9999, pg_temp.over(), $$SELECT pg_temp.bearer('ORGANIZER', 'OPERATOR')$$),
  'CL160', 'psp_fee_bearer changé : contrôlé');

SELECT * FROM finish();
ROLLBACK;
