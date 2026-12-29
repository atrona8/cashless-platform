-- Mission AL, lot WP03, migration 0150 (FR-016, FR-018 ; AL-005, AL-014, AL-040, AL-049, AL-053,
-- AL-054 ; OP-N405) — pgTAP, écrit à la main. Ces contrôles tiennent sans l'API.
-- Lancer : PGDATABASE=<base> bash docs/passation-AL/scripts/pgtap.sh \
--          tests/tests_al_identity_guards.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.as_op(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p)::text, true) $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'ok'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'ok'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
CREATE FUNCTION pg_temp.mk(p_agent text) RETURNS text LANGUAGE sql AS $$
  SELECT format($q$SELECT create_kyc_verification(NULL, %L, 'PASSPORT', 'SN', 'AB1C',
    current_date + 30, %L)$q$, pg_temp.id('150c01'), pg_temp.id(p_agent))
$$;

-- Parties : a01 et a02 prestataires ; b01, b02 organisateurs de A ; b11 organisateur de B ;
-- b03 tiers de A.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('150a01'), 'OPERATOR', 'Prestataire A 0150', 'SN'),
 (pg_temp.id('150a02'), 'OPERATOR', 'Prestataire B 0150', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 (pg_temp.id('150b01'), 'ORGANIZER', pg_temp.id('150a01'), 'Organisateur A1', 'SN'),
 (pg_temp.id('150b02'), 'ORGANIZER', pg_temp.id('150a01'), 'Organisateur A2', 'SN'),
 (pg_temp.id('150b03'), 'THIRD_PARTY', pg_temp.id('150a01'), 'Tiers A', 'SN'),
 (pg_temp.id('150b11'), 'ORGANIZER', pg_temp.id('150a02'), 'Organisateur B', 'SN'),
 (pg_temp.id('150c01'), 'CUSTOMER', pg_temp.id('150a01'), 'Client A', 'SN');
INSERT INTO customer_identity (customer_id, operator_id, phone)
VALUES (pg_temp.id('150c01'), pg_temp.id('150a01'), '+221770150001');
INSERT INTO app_user (id, operator_id, issuer, subject, email, phone, display_name) VALUES
 (pg_temp.id('150e01'), pg_temp.id('150a01'), 'https://idp.test', 's150-1', 'a@test', NULL,
  'Sans numéro'),
 (pg_temp.id('150e02'), pg_temp.id('150a01'), 'https://idp.test', 's150-2', NULL,
  '+221770150002', 'Demandeur'),
 (pg_temp.id('150e03'), pg_temp.id('150a01'), 'https://idp.test', 's150-3', NULL,
  '+221770150003', 'Valideur');

-- ===== 1. Identification (AL-053) =============================================================
SELECT pg_temp.as_op('150a01');
SELECT is(pg_temp.code(pg_temp.mk('150e01')), 'CL061', 'agent sans téléphone : CL061');
SELECT is((SELECT count(*)::int FROM kyc_verification WHERE operator_id = pg_temp.id('150a01')), 0,
  'agent sans téléphone : rien d''écrit');
SELECT is(pg_temp.code(pg_temp.mk('150e02')), 'ok', 'témoin : agent avec un autre numéro');
CREATE TEMP TABLE kyc AS
  SELECT id FROM kyc_verification WHERE operator_id = pg_temp.id('150a01');

-- ===== 2. Révocation (AL-054) =================================================================
-- Demande posée comme l'API : née PENDING, puis décidée. p_over : valeurs fautives.
CREATE FUNCTION pg_temp.ask(p_req text, p_status text DEFAULT 'APPROVED',
  p_action text DEFAULT 'KYC_REVOCATION', p_target uuid DEFAULT NULL, p_payload uuid DEFAULT NULL,
  p_op text DEFAULT '150a01', p_reason text DEFAULT 'Pièce perdue, signalée') RETURNS void
LANGUAGE plpgsql AS $$
DECLARE k uuid := (SELECT id FROM kyc);
BEGIN
  INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
  VALUES (pg_temp.id(p_req), pg_temp.id(p_op), p_action, coalesce(p_target, k),
    jsonb_build_object('kyc_verification_id', coalesce(p_payload, k), 'reason', p_reason),
    pg_temp.id('150e02'));
  IF p_status <> 'PENDING' THEN
    UPDATE approval_request SET status = p_status, decided_by = pg_temp.id('150e03'),
           decided_at = clock_timestamp() WHERE id = pg_temp.id(p_req);
  END IF;
END $$;
CREATE FUNCTION pg_temp.rv(p_req text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT revoke_kyc_verification(%L, %L)', (SELECT id FROM kyc),
    pg_temp.id(p_req)))
$$;

SELECT pg_temp.ask('150f01', 'PENDING');
SELECT pg_temp.ask('150f02', 'REJECTED');
SELECT pg_temp.ask('150f03', p_action => 'CASH_DEPOSIT');
SELECT pg_temp.ask('150f04', p_target => pg_temp.id('150f99'));
SELECT pg_temp.ask('150f05', p_payload => pg_temp.id('150f99'));
SELECT pg_temp.ask('150f06', p_op => '150a02');
SELECT pg_temp.ask('150f07', p_reason => 'court');
SELECT pg_temp.ask('150f08');
SELECT pg_temp.ask('150f09');

SELECT hasnt_function('public', 'revoke_kyc_verification', ARRAY['uuid', 'uuid', 'text'],
  'ancienne signature disparue');
SELECT is(pg_temp.code(format('SELECT revoke_kyc_verification(%L, NULL)', (SELECT id FROM kyc))),
  'CL001', 'sans demande : CL001');
SELECT is(pg_temp.rv('150f99'), 'CL023', 'demande inconnue : CL023');
SELECT is(pg_temp.rv('150f01'), 'CL023', 'demande PENDING : CL023');
SELECT is(pg_temp.rv('150f02'), 'CL023', 'demande REJECTED : CL023');
SELECT is(pg_temp.rv('150f03'), 'CL023', 'demande d''une autre action : CL023');
SELECT is(pg_temp.rv('150f04'), 'CL023', 'demande visant une autre identification : CL023');
SELECT is(pg_temp.rv('150f05'), 'CL023', 'charge visant une autre identification : CL023');
SELECT is(pg_temp.rv('150f06'), 'CL023', 'demande d''un autre prestataire : CL023');
SELECT is(pg_temp.rv('150f07'), 'CL062', 'motif de la demande trop court : CL062');
SELECT pg_temp.as_op('150a02');
SELECT is(pg_temp.rv('150f06'), 'P0002', 'session d''un autre prestataire : no_data_found');
SELECT pg_temp.as_op('150a01');
SELECT is((SELECT status FROM kyc_verification WHERE id = (SELECT id FROM kyc)), 'VERIFIED',
  'les refus n''ont rien changé');
SELECT is(pg_temp.rv('150f08'), 'ok', 'demande approuvée : révocation acceptée');
SELECT is((SELECT status || ':' || revoked_by::text || ':' || revoked_reason
             FROM kyc_verification WHERE id = (SELECT id FROM kyc)),
  'REVOKED:' || pg_temp.id('150e02') || ':Pièce perdue, signalée',
  'auteur et motif lus dans la demande');
SELECT is(pg_temp.rv('150f09'), 'CL063', 'seconde demande sur la même identification : CL063');
-- Défense en profondeur : même sans la contrainte de la table, l'auteur ne décide pas.
ALTER TABLE approval_request DROP CONSTRAINT approval_request_check;
SELECT pg_temp.ask('150f10', 'PENDING');
UPDATE approval_request SET status = 'APPROVED', decided_by = requested_by,
       decided_at = clock_timestamp() WHERE id = pg_temp.id('150f10');
SELECT is(pg_temp.rv('150f10'), 'CL023', 'auteur et valideur identiques : CL023');
UPDATE approval_request SET status = 'EXECUTED' WHERE id = pg_temp.id('150f08');
SELECT is(pg_temp.rv('150f08'), 'CL023', 'demande déjà utilisée : CL023');

-- ===== 3. Plafond sans date (AL-049) ==========================================================
SELECT is(pg_temp.code(format('SELECT wallet_topup_headroom(%L, NULL)', pg_temp.id('150cb1'))),
  'P0002', 'portefeuille inconnu : refus d''isolation avant tout');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('150d09'), 'SN', 150001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status)
SELECT pg_temp.id(e), pg_temp.id('150a01'), pg_temp.id('150b01'), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id('150d09'), 'ORGANIZER', s::event_status
  FROM (VALUES ('150d01', 'LIVE'), ('150d02', 'DRAFT'), ('150d03', 'DRAFT')) AS v(e, s);
\ir _platform_party.sql
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('150101'), pg_temp.id('150a01'), 'EVENT', pg_temp.id('150d01'), 'XOF',
  pg_temp.plt(), pg_temp.plt());
INSERT INTO wallet (id, operator_id, ledger_id, customer_id)
VALUES (pg_temp.id('150cb1'), pg_temp.id('150a01'), pg_temp.id('150101'), pg_temp.id('150c01'));
INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
VALUES (pg_temp.id('150a01'), pg_temp.id('150101'), 'L-WAL-150', 'CLAIM', 'WALLET_PAID',
  pg_temp.id('150cb1'), 'C');
SELECT is(pg_temp.code(format('SELECT wallet_topup_headroom(%L, NULL)', pg_temp.id('150cb1'))),
  'CL001', 'plafond sans date : CL001');
SELECT is(pg_temp.code(format('SELECT wallet_topup_headroom(%L, now())', pg_temp.id('150cb1'))),
  'ok', 'témoin : plafond avec date');

-- ===== 4. Parent d'un commerçant (AL-005) =====================================================
CREATE FUNCTION pg_temp.merchant(p_id text, p_parent text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format($q$INSERT INTO party (id, kind, operator_id, parent_id, legal_name)
    VALUES (%L, 'MERCHANT', %L, %L, 'Commerçant')$q$, pg_temp.id(p_id), pg_temp.id('150a01'),
    pg_temp.id(p_parent)))
$$;
SELECT is(pg_temp.merchant('150601', '150a01'), 'CL001', 'parent prestataire : CL001');
SELECT is(pg_temp.merchant('150602', '150b03'), 'CL001', 'parent tiers : CL001');
SELECT is(pg_temp.merchant('150603', '150b11'), 'CL001', 'organisateur d''un autre prestataire');
SELECT is(pg_temp.merchant('150604', '150b01'), 'ok', 'témoin : parent organisateur');
SELECT is(pg_temp.code(format('UPDATE party SET parent_id = %L WHERE id = %L',
  pg_temp.id('150a01'), pg_temp.id('150604'))), 'CL001', 'parent changé par UPDATE : CL001');
SELECT is(pg_temp.code(format('UPDATE party SET parent_id = %L WHERE id = %L',
  pg_temp.id('150b02'), pg_temp.id('150604'))), 'ok', 'témoin : autre organisateur');
SELECT is(pg_temp.code(format('UPDATE party SET operator_id = %L WHERE id = %L',
  pg_temp.id('150a02'), pg_temp.id('150604'))), 'CL001',
  'commerçant passé à un autre prestataire : CL001');
SELECT is(pg_temp.code(format('UPDATE party SET kind = ''THIRD_PARTY'' WHERE id = %L',
  pg_temp.id('150b02'))), 'CL001', 'parent requalifié : CL001');
SELECT is(pg_temp.code(format('UPDATE party SET operator_id = %L WHERE id = %L',
  pg_temp.id('150a02'), pg_temp.id('150b02'))), 'CL001',
  'parent passé à un autre prestataire : CL001');
SELECT is(pg_temp.code(format('UPDATE party SET kind = ''THIRD_PARTY'' WHERE id = %L',
  pg_temp.id('150b01'))), 'ok', 'témoin : organisateur sans commerçant requalifiable');
SELECT is(pg_temp.code(format($q$INSERT INTO party (kind, operator_id, legal_name)
  VALUES ('MERCHANT', %L, 'Sans parent')$q$, pg_temp.id('150a01'))), '23514',
  'commerçant sans parent : contrainte de 0131 intacte');

-- ===== 5. Émetteur du grand livre (OP-N405) ===================================================
CREATE FUNCTION pg_temp.ledger(p_event text, p_issuer uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.msg(format($q$INSERT INTO ledger (operator_id, scope_type, scope_id, currency,
    issuer_id, funds_holder_id) VALUES (%L, 'EVENT', %L, 'XOF', %L, %L)$q$, pg_temp.id('150a01'),
    pg_temp.id(p_event), p_issuer, pg_temp.plt()))
$$;
SELECT is(pg_temp.ledger('150d02', pg_temp.id('150b02')),
  'CL001 Modèle unique : seule la plateforme émet les UV', 'grand livre émis par l''organisateur');
SELECT is(pg_temp.code(format('UPDATE ledger SET issuer_id = %L WHERE id = %L',
  pg_temp.id('150b02'), pg_temp.id('150101'))), 'CL001', 'émetteur changé par UPDATE : CL001');
SELECT is(pg_temp.ledger('150d03', pg_temp.plt()), 'ok', 'témoin : émis par la plateforme');
SELECT hasnt_column('public', 'event'::name, 'issuer'::name, 'event.issuer retiré');

-- ===== 6. Actions à deux personnes (AL-014) ===================================================
SELECT is(pg_temp.code(format($q$INSERT INTO approval_request (operator_id, action, payload,
  requested_by) VALUES (%L, 'APP_PSP_SELECTION', '{}', %L)$q$, pg_temp.id('150a01'),
  pg_temp.id('150e02'))), 'ok', 'APP_PSP_SELECTION admise');
SELECT is(pg_temp.code(format($q$INSERT INTO approval_request (operator_id, action, payload,
  requested_by) VALUES (%L, 'APP_PSP', '{}', %L)$q$, pg_temp.id('150a01'),
  pg_temp.id('150e02'))), '23514', 'témoin : action inconnue refusée');

-- ===== 7. Sous le rôle applicatif : écriture directe refusée ==================================
SET LOCAL ROLE cashless_app;
SELECT pg_temp.as_op('150a01');
SELECT is(pg_temp.merchant('150605', '150a01'), 'CL001', 'cashless_app : parent prestataire');
SELECT is(pg_temp.code(format('UPDATE party SET kind = ''THIRD_PARTY'' WHERE id = %L',
  pg_temp.id('150b02'))), 'CL001', 'cashless_app : parent requalifié');
SELECT is(pg_temp.ledger('150d02', pg_temp.id('150b02')),
  'CL001 Modèle unique : seule la plateforme émet les UV',
  'cashless_app : grand livre émis par l''organisateur');
RESET ROLE;

-- ===== 8. Base non conforme : la migration s'arrête, rien n'est converti ======================
\set migration `cat migrations/0150_identity_and_party_guards.sql`
CREATE TEMP TABLE m (sql text);
INSERT INTO m VALUES (:'migration');
CREATE FUNCTION pg_temp.upgrade() RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE (SELECT sql FROM m); RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
DROP TRIGGER party_parent_kind_guard ON party;
UPDATE party SET parent_id = pg_temp.id('150a01') WHERE id = pg_temp.id('150604');
SELECT matches(pg_temp.upgrade(), '^CL001 0150 : 1 commerçant\(s\) .* 0 grand\(s\) livre',
  'parent incorrect déjà en base : refus compté');
UPDATE party SET parent_id = pg_temp.id('150b02') WHERE id = pg_temp.id('150604');
DROP TRIGGER ledger_platform_holder_guard ON ledger;
UPDATE ledger SET issuer_id = pg_temp.id('150b01') WHERE id = pg_temp.id('150101');
SELECT matches(pg_temp.upgrade(), '^CL001 0150 : 0 commerçant\(s\) .* 1 grand\(s\) livre',
  'émetteur incorrect déjà en base : refus compté');

SELECT * FROM finish();
ROLLBACK;
