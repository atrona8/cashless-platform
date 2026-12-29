-- Demandes d'annulation au-delà du délai (migration 0116, mission 14m, lot WP02 ; SUP-08 ; ADR-333) — pgTAP, écrit à la main.
-- Création (terminal, session, vendeur, vente, délai dépassé, événement LIVE), une seule demande en attente par vente,
-- décision (SUPERVISOR de portée EVENT seulement, PENDING seulement, motif de refus), refus automatique à la sortie de
-- LIVE/CLOSING (déclencheur), mode SUPERVISOR_REQUEST d'assert_reversible (demande validée dans la transaction, terminal et
-- vendeur de la vente), appels positionnels à six arguments toujours valides, attribution de l'annulation, contrainte
-- différée (VALIDATED sans écriture d'annulation), immutabilité d'une demande décidée, isolement des prestataires.
-- La concurrence de deux décisions se prouve par le verrou FOR UPDATE et l'état PENDING exigé (ici : décision rejouée) ;
-- Jest (WP03) la rejoue à deux connexions.
-- Codes : CL001 paramètre, CL029 état, CL030 terminal, CL035 déjà annulée, CL036 hors de la demande, CL041 valideur,
-- CL075 délai non dépassé, CL076 déjà décidée. Fixtures : celles de tests_payments.sql (0033), sans les lectures.
-- A FAIRE RELIRE PAR UNE PERSONNE (droits de décision, mode SUPERVISOR_REQUEST).
-- Lancer : pg_prove -d <base> tests/tests_14m_reversal_requests.sql (base migrée, roles.sql et post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

-- Identifiants : pg_temp.id('33a001') = '00000000-0000-0000-0000-00000033a001'.
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.a() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('33a001')::text, true) $$;
CREATE FUNCTION pg_temp.b() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('33a002')::text, true) $$;
-- record_sale_attribution avec des identifiants courts (vente, session).
CREATE FUNCTION pg_temp.att(p_tx text, p_session text, p_channel text, p_actor uuid DEFAULT NULL)
  RETURNS void LANGUAGE sql AS
  $$ SELECT record_sale_attribution(pg_temp.id(p_tx), pg_temp.id(p_session), p_channel, p_actor) $$;

-- Données (propriétaire) ------------------------------------------------------------------------
-- A : organisateur b001, événements d001 (LIVE), d002 (LIVE), d003 (RECONCILING) ; commerçant M1
-- (b101), points de vente f101 (d001) et f102 (d002). B : organisateur b011, événement d011,
-- commerçant MB (b111), point de vente f111.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('33a001'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('33a002'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
 (pg_temp.id('33b001'), 'ORGANIZER', pg_temp.id('33a001'), 'Organisateur A', NULL),
 (pg_temp.id('33b011'), 'ORGANIZER', pg_temp.id('33a002'), 'Organisateur B', NULL),
 (pg_temp.id('33b101'), 'MERCHANT', pg_temp.id('33a001'), 'Commerçant M1', pg_temp.id('33b001')),
 (pg_temp.id('33b111'), 'MERCHANT', pg_temp.id('33a002'), 'Commerçant MB', pg_temp.id('33b011')),
 (pg_temp.id('33b201'), 'CUSTOMER', pg_temp.id('33a001'), 'Festivalier A', NULL);
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('33c001'), 'SN', 330033, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status) VALUES
 (pg_temp.id('33d001'), pg_temp.id('33a001'), pg_temp.id('33b001'), 'Événement A1', 'XOF',
  'Africa/Dakar', pg_temp.id('33c001'), 'ORGANIZER', 'LIVE'),
 (pg_temp.id('33d002'), pg_temp.id('33a001'), pg_temp.id('33b001'), 'Événement A2', 'XOF',
  'Africa/Dakar', pg_temp.id('33c001'), 'ORGANIZER', 'LIVE'),
 (pg_temp.id('33d003'), pg_temp.id('33a001'), pg_temp.id('33b001'), 'Événement A3', 'XOF',
  'Africa/Dakar', pg_temp.id('33c001'), 'ORGANIZER', 'RECONCILING'),
 (pg_temp.id('33d011'), pg_temp.id('33a002'), pg_temp.id('33b011'), 'Événement B', 'XOF',
  'Africa/Dakar', pg_temp.id('33c001'), 'ORGANIZER', 'LIVE');
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type,
                                    payout_to) VALUES
 (pg_temp.id('33f001'), pg_temp.id('33a001'), pg_temp.id('33d001'), pg_temp.id('33b101'),
  'INTERNAL', pg_temp.id('33b001')),
 (pg_temp.id('33f002'), pg_temp.id('33a001'), pg_temp.id('33d002'), pg_temp.id('33b101'),
  'INTERNAL', pg_temp.id('33b001')),
 (pg_temp.id('33f011'), pg_temp.id('33a002'), pg_temp.id('33d011'), pg_temp.id('33b111'),
  'INTERNAL', pg_temp.id('33b011'));
INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES
 (pg_temp.id('33f101'), pg_temp.id('33a001'), pg_temp.id('33f001'), 'Bar A1'),
 (pg_temp.id('33f102'), pg_temp.id('33a001'), pg_temp.id('33f002'), 'Bar A2'),
 (pg_temp.id('33f111'), pg_temp.id('33a002'), pg_temp.id('33f011'), 'Bar B');
-- Personnes de A : e001 SUPERVISOR de d001 ; e002 SUPERVISOR de l'organisateur b001 ; e003 sans
-- rôle ; e004 SUPERVISOR de d002 ; e005 ORGANIZER_ADMIN de b001 ; e006 CASHIER de d001 (lot WP07,
-- relecture WP04 constat 3). B : e011.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's0033' || u, u || '@test',
       'Personne ' || u
  FROM (VALUES ('33e001', '33a001'), ('33e002', '33a001'), ('33e003', '33a001'),
               ('33e004', '33a001'), ('33e005', '33a001'), ('33e006', '33a001'),
               ('33e011', '33a002')) AS v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('33e001'), 'SUPERVISOR', 'EVENT', pg_temp.id('33d001'), NULL),
 (pg_temp.id('33e002'), 'SUPERVISOR', 'ORGANIZER', pg_temp.id('33b001'), NULL),
 (pg_temp.id('33e004'), 'SUPERVISOR', 'EVENT', pg_temp.id('33d002'), NULL),
 (pg_temp.id('33e005'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('33b001'), NULL),
 (pg_temp.id('33e006'), 'CASHIER', 'EVENT', pg_temp.id('33d001'), NULL);
-- Terminaux : aa01, aa02, aa05 caisses de d001 ; aa03 caisse de d002 ; ab01 caisse de B.
INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial) VALUES
 (pg_temp.id('33aa01'), pg_temp.id('33a001'), 'POS', 'CATALOG_POS', pg_temp.id('33d001'),
  pg_temp.id('33f101'), 'P33-AA01'),
 (pg_temp.id('33aa02'), pg_temp.id('33a001'), 'POS', 'CATALOG_POS', pg_temp.id('33d001'),
  pg_temp.id('33f101'), 'P33-AA02'),
 (pg_temp.id('33aa03'), pg_temp.id('33a001'), 'POS', 'CATALOG_POS', pg_temp.id('33d002'),
  pg_temp.id('33f102'), 'P33-AA03'),
 (pg_temp.id('33aa05'), pg_temp.id('33a001'), 'POS', 'CATALOG_POS', pg_temp.id('33d001'),
  pg_temp.id('33f101'), 'P33-AA05'),
 (pg_temp.id('33ab01'), pg_temp.id('33a002'), 'POS', 'CATALOG_POS', pg_temp.id('33d011'),
  pg_temp.id('33f111'), 'P33-AB01');
-- Vendeurs : v001 et v002 de M1 ; v011 de MB.
INSERT INTO vendor (id, operator_id, merchant_id, display_name, pin_hash, created_by) VALUES
 (pg_temp.id('33fa001'), pg_temp.id('33a001'), pg_temp.id('33b101'), 'Vendeur 1',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDAzMw$djE', pg_temp.id('33e003')),
 (pg_temp.id('33fa002'), pg_temp.id('33a001'), pg_temp.id('33b101'), 'Vendeur 2',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDAzMw$djI', pg_temp.id('33e003')),
 (pg_temp.id('33fa011'), pg_temp.id('33a002'), pg_temp.id('33b111'), 'Vendeur B',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDAzMw$dkI', pg_temp.id('33e011'));
-- Sessions : s001 (v001, aa01, ouverte) ; s002 (v002, aa02, ouverte) ; s003 (v001, aa03, ouverte) ;
-- s004 (v002, aa01, close : historique) ; s005 (v001, aa02, close : historique) ; s006 (v001,
-- aa05, expirée, jamais close) ; s011 (v011, ab01, ouverte).
INSERT INTO vendor_session (id, operator_id, vendor_id, device_id, opened_at, expires_at, closed_at,
                            closed_reason)
SELECT pg_temp.id(s), pg_temp.id(o), pg_temp.id(v), pg_temp.id(d), now() - age,
       now() - age + interval '12 hours',
       CASE WHEN closed THEN now() - interval '1 minute' END,
       CASE WHEN closed THEN 'LOGOUT' END
  FROM (VALUES ('33fb001', '33a001', '33fa001', '33aa01', interval '1 hour', false),
               ('33fb002', '33a001', '33fa002', '33aa02', interval '1 hour', false),
               ('33fb003', '33a001', '33fa001', '33aa03', interval '1 hour', false),
               ('33fb004', '33a001', '33fa002', '33aa01', interval '2 hours', true),
               ('33fb005', '33a001', '33fa001', '33aa02', interval '2 hours', true),
               ('33fb006', '33a001', '33fa001', '33aa05', interval '13 hours', false),
               ('33fb011', '33a002', '33fa011', '33ab01', interval '1 hour', false))
       AS x(s, o, v, d, age, closed);
-- Grands livres, portefeuilles (A : w001 ACTIVE, w002 BLOCKED, w003 CLOSED ; B : w011).
\ir _platform_party.sql
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id,
                    funds_holder_id) VALUES
 (pg_temp.id('33cc001'), pg_temp.id('33a001'), 'ORGANIZER', pg_temp.id('33b001'), 'XOF',
  pg_temp.plt(), pg_temp.plt()),
 (pg_temp.id('33cc011'), pg_temp.id('33a002'), 'ORGANIZER', pg_temp.id('33b011'), 'XOF',
  pg_temp.plt(), pg_temp.plt());
INSERT INTO wallet (id, operator_id, ledger_id, status) VALUES
 (pg_temp.id('33cb001'), pg_temp.id('33a001'), pg_temp.id('33cc001'), 'ACTIVE'),
 (pg_temp.id('33cb002'), pg_temp.id('33a001'), pg_temp.id('33cc001'), 'BLOCKED'),
 (pg_temp.id('33cb003'), pg_temp.id('33a001'), pg_temp.id('33cc001'), 'CLOSED'),
 (pg_temp.id('33cb011'), pg_temp.id('33a002'), pg_temp.id('33cc011'), 'ACTIVE');
-- Bracelets de A : m001 ACTIVE (w001) ; m002 SUSPENDED ; m003 BLACKLISTED (passés par ACTIVE).
INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status)
SELECT pg_temp.id(m), pg_temp.id('33a001'), 'NFC_TAG', sha256(convert_to('identité ' || m, 'UTF8')),
       decode('043300000000' || n, 'hex'), pg_temp.id('33cb001'), 'ACTIVE'
  FROM (VALUES ('33ca001', '01'), ('33ca002', '02'), ('33ca003', '03')) AS x(m, n);
UPDATE media SET status = 'SUSPENDED' WHERE id = pg_temp.id('33ca002');
UPDATE media SET status = 'BLACKLISTED' WHERE id = pg_temp.id('33ca003');

-- Écritures (insérées par le propriétaire ; seules les fonctions de 0033 les lisent). Ventes
-- PURCHASE en ligne sur d001 sauf mention :
--   t001 aa01 (attribution) ; t002 aa01 (lecture consommée) ; t003 BACKOFFICE (auteur e003,
--   valideur e001) ; t004 TOPUP ; t005 aa05 (session expirée) ; t006 aa01 (annulée par un
--   SUPERVISOR, sans attribution) ; t007 aa02 ; t008 sans terminal ; t009 aa01 bracelet m002 ;
--   t011 de B (ab01) ;
--   r001 aa01 v001 récente ; r002 aa01 v002 récente ; r003 aa02 v001 récente ; r004 aa01 v001
--   ancienne (20 min) ; r005 aa01 v002 ancienne ; r006 aa01 v001 déjà annulée ; r007 sur d003
--   (RECONCILING) ; r009 aa01 v001 (back-office).
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key,
                                 request_hash, occurred_at, recorded_at, source, device_id,
                                 media_id, created_by, approved_by)
SELECT pg_temp.id(t), pg_temp.id(o), pg_temp.id(l), pg_temp.id(e), ty, 'k33:' || t, 'h33', now(),
       clock_timestamp() - age, src, pg_temp.id(d), pg_temp.id(m), pg_temp.id(cb), pg_temp.id(ab)
  FROM (VALUES
   ('33fc001','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fc002','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fc003','33a001','33cc001','33d001','PURCHASE','BACKOFFICE',NULL,NULL,interval '0','33e003',
    '33e001'),
   ('33fc004','33a001','33cc001','33d001','TOPUP','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fc005','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa05',NULL,interval '0',NULL,NULL),
   ('33fc006','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fc007','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa02',NULL,interval '0',NULL,NULL),
   ('33fc008','33a001','33cc001','33d001','PURCHASE','ONLINE',NULL,NULL,interval '0',NULL,NULL),
   ('33fc009','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01','33ca002',interval '0',NULL,
    NULL),
   ('33fc011','33a002','33cc011','33d011','PURCHASE','ONLINE','33ab01',NULL,interval '0',NULL,NULL),
   ('33fd001','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01','33ca001',interval '0',NULL,
    NULL),
   ('33fd002','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fd003','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa02',NULL,interval '0',NULL,NULL),
   ('33fd004','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '20 minutes',
    NULL,NULL),
   ('33fd005','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '20 minutes',
    NULL,NULL),
   ('33fd006','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fd007','33a001','33cc001','33d003','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL),
   ('33fd009','33a001','33cc001','33d001','PURCHASE','ONLINE','33aa01',NULL,interval '0',NULL,NULL))
   AS x(t, o, l, e, ty, src, d, m, age, cb, ab);
-- Annulation déjà écrite de r006.
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key,
                                 request_hash, occurred_at, source, device_id, reverses_id)
VALUES (pg_temp.id('33fe006'), pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33d001'),
        'REVERSAL', 'k33:x006', 'h33', now(), 'ONLINE', pg_temp.id('33aa01'),
        pg_temp.id('33fd006'));
-- Attributions historiques des ventes à annuler (posées par le propriétaire).
INSERT INTO sale_attribution (transaction_id, operator_id, vendor_id, vendor_session_id, device_id,
                              channel)
SELECT pg_temp.id(t), pg_temp.id('33a001'), pg_temp.id(v), pg_temp.id(s), pg_temp.id(d), 'NFC'
  FROM (VALUES ('33fd001', '33fa001', '33fb001', '33aa01'),
               ('33fd002', '33fa002', '33fb004', '33aa01'),
               ('33fd003', '33fa001', '33fb005', '33aa02'),
               ('33fd004', '33fa001', '33fb001', '33aa01'),
               ('33fd005', '33fa002', '33fb004', '33aa01'),
               ('33fd006', '33fa001', '33fb001', '33aa01'),
               ('33fd007', '33fa001', '33fb001', '33aa01'),
               ('33fd009', '33fa001', '33fb001', '33aa01'))
       AS x(t, v, s, d);
-- Lignes de r001 : débit du portefeuille w001, crédit du commerçant (non validées : ROLLBACK).
INSERT INTO account (id, operator_id, ledger_id, code, family, purpose, wallet_id,
                     normal_side) VALUES
 (pg_temp.id('33cd001'), pg_temp.id('33a001'), pg_temp.id('33cc001'), 'K33-WAL', 'CLAIM',
  'WALLET_PAID', pg_temp.id('33cb001'), 'C'),
 (pg_temp.id('33cd002'), pg_temp.id('33a001'), pg_temp.id('33cc001'), 'K33-MER', 'CLAIM',
  'MERCHANT', NULL, 'C');
INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
SELECT pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33fd001'), n, pg_temp.id(k), amt
  FROM (VALUES (1, '33cd001', 500), (2, '33cd002', -500)) AS x(n, k, amt);
-- 0163 (ADR-447) : une annulation porte l'inverse exact des lignes de sa vente, jugé à la fin de la
-- transaction. Chaque vente annulée à la main ci-dessous reçoit ses deux lignes, et son annulation
-- les lignes opposées.
CREATE FUNCTION pg_temp.lines(p_tx text, p_sign int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
  SELECT pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id(p_tx), n, pg_temp.id(k),
         p_sign * amt
    FROM (VALUES (1, '33cd001', 500), (2, '33cd002', -500)) AS x(n, k, amt)
$$;
SELECT pg_temp.lines('33fd006', 1), pg_temp.lines('33fe006', -1);


-- Ventes de ce lot (propriétaire) : x001 à x004 de v001, terminal aa01, session fb001, il y a 20 minutes (délai de 15 min dépassé) ;
-- x005 de v002 (session fb004, close) ; x006 récente. e003 n'a aucun rôle ; e002 SUPERVISOR de l'ORGANISATEUR (portée refusée).
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at,
                                 recorded_at, source, device_id)
SELECT pg_temp.id(t), pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33d001'), 'PURCHASE', 'k14m:' || t, 'h14m',
       now(), clock_timestamp() - age, 'ONLINE', pg_temp.id('33aa01')
  FROM (VALUES ('14fd001', interval '20 minutes'), ('14fd002', interval '20 minutes'), ('14fd003', interval '20 minutes'),
               ('14fd004', interval '20 minutes'), ('14fd005', interval '20 minutes'), ('14fd006', interval '1 minute')) AS x(t, age);
INSERT INTO sale_attribution (transaction_id, operator_id, vendor_id, vendor_session_id, device_id, channel)
SELECT pg_temp.id(t), pg_temp.id('33a001'), pg_temp.id(v), pg_temp.id(s), pg_temp.id('33aa01'), 'NFC'
  FROM (VALUES ('14fd001', '33fa001', '33fb001'), ('14fd002', '33fa001', '33fb001'), ('14fd003', '33fa001', '33fb001'),
               ('14fd004', '33fa001', '33fb001'), ('14fd005', '33fa002', '33fb004'), ('14fd006', '33fa001', '33fb001')) AS x(t, v, s);
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement (annulé par ROLLBACK)
CREATE TEMP TABLE kv (k text PRIMARY KEY, v uuid);
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.req(p_tx text, p_session text DEFAULT '33fb001', p_device text DEFAULT '33aa01',
                            p_reason text DEFAULT 'INPUT_ERROR', p_note text DEFAULT NULL) RETURNS uuid LANGUAGE sql AS
  $$ SELECT sale_reversal_request_create(pg_temp.id(p_device), pg_temp.id(p_session), pg_temp.id(p_tx), p_reason, p_note) $$;
CREATE FUNCTION pg_temp.st(p_id uuid) RETURNS text LANGUAGE sql AS
  $$ SELECT status || '|' || coalesce(refusal_reason, '-') FROM sale_reversal_request WHERE id = p_id $$;

-- 1. Création --------------------------------------------------------------------------------------------------------------
SELECT pg_temp.a();
SELECT is(pg_temp.code($$SELECT pg_temp.req('33fd001')$$), 'CL075', 'vente récente (délai non dépassé) : CL075, utiliser l''annulation ordinaire');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd006')$$), 'CL075', 'vente d''une minute : CL075');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', p_reason => 'PANNE')$$), 'CL001', 'raison hors liste : CL001');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', p_note => repeat('x', 141))$$), 'CL001', 'note de plus de 140 caractères : CL001');
SELECT is(pg_temp.code($$SELECT pg_temp.req('33fd006')$$), 'CL035', 'vente déjà annulée : CL035');
SELECT is(pg_temp.code($$SELECT pg_temp.req('33fc004')$$), 'CL036', 'écriture qui n''est pas une vente (TOPUP) : CL036');
SELECT is(pg_temp.code($$SELECT pg_temp.req('33fd007')$$), 'CL029', 'événement non LIVE (RECONCILING) : CL029');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', '33fb004')$$), 'CL036', 'session close : CL036');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', '33fb006', '33aa05')$$), 'CL036', 'session expirée d''un autre terminal : CL036');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', '33fb002', '33aa02')$$), 'CL036', 'vente d''un autre terminal et d''un autre vendeur : CL036');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd005', '33fb002', '33aa02')$$), 'CL036', 'vente d''un autre vendeur : CL036');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', '33fb001', '33ab01')$$), 'P0002', 'terminal d''un autre prestataire : introuvable');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', p_device => '33aa99')$$), 'P0002', 'terminal inconnu : introuvable');
UPDATE device SET status = 'SUSPENDED' WHERE id = pg_temp.id('33aa01');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001')$$), 'CL030', 'terminal non actif : CL030');
UPDATE device SET status = 'ACTIVE' WHERE id = pg_temp.id('33aa01');
UPDATE vendor SET locked_at = now(), failed_attempts = 5 WHERE id = pg_temp.id('33fa001');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001')$$), 'CL036', 'vendeur bloqué : CL036');
UPDATE vendor SET locked_at = NULL, failed_attempts = 0 WHERE id = pg_temp.id('33fa001');
INSERT INTO kv VALUES ('r1', pg_temp.req('14fd001', p_note => '  erreur de saisie  '));
SELECT is((SELECT status || '|' || reason || '|' || note || '|' || event_id::text || '|' || device_id::text || '|' || vendor_id::text
             FROM sale_reversal_request WHERE id = (SELECT v FROM kv WHERE k = 'r1')),
  'PENDING|INPUT_ERROR|erreur de saisie|' || pg_temp.id('33d001') || '|' || pg_temp.id('33aa01') || '|' || pg_temp.id('33fa001'),
  'demande valide : PENDING, contexte copié, note rognée');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001', p_reason => 'DUPLICATE')$$), 'CL029', 'une seule demande en attente par vente : CL029');
SELECT is(pg_temp.code($$INSERT INTO sale_reversal_request (operator_id, event_id, transaction_id, device_id, vendor_id,
    vendor_session_id, reason) VALUES (pg_temp.id('33a001'), pg_temp.id('33d001'), pg_temp.id('14fd001'), pg_temp.id('33aa01'),
    pg_temp.id('33fa001'), pg_temp.id('33fb001'), 'OTHER')$$), '23505', 'l''index unique partiel refuse une seconde demande en attente');
SELECT pg_temp.b();
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd002', '33fb011', '33ab01')$$), 'P0002', 'B : vente de A introuvable');
-- Le propriétaire est superutilisateur (il ignore la RLS) : la lecture se fait sous le rôle applicatif.
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM sale_reversal_request), 0, 'B ne voit pas les demandes de A (RLS)');
SELECT set_config('app.operator_id', pg_temp.id('33a001')::text, true);
SELECT is((SELECT count(*)::int FROM sale_reversal_request), 1, 'A voit sa demande (RLS), sans pouvoir l''écrire');
SELECT is(pg_temp.code($$UPDATE sale_reversal_request SET status = 'VALIDATED'$$), '42501', 'cashless_app : écriture directe refusée');
SELECT set_config('app.operator_id', pg_temp.id('33a001')::text, true);
RESET ROLE;
SELECT pg_temp.b();
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e001'))), 'P0002', 'B ne décide pas une demande de A');
SELECT pg_temp.a();

-- 2. Décision --------------------------------------------------------------------------------------------------------------
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e002'))), 'CL041', 'SUPERVISOR de portée ORGANIZER : refusé (CL041)');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e004'))), 'CL041', 'SUPERVISOR d''un autre événement : refusé (CL041)');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e003'))), 'CL041', 'personne sans rôle : refusée (CL041)');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e011'))), 'CL041', 'personne d''un autre prestataire : refusée (CL041)');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e005'))), 'CL041', 'ORGANIZER_ADMIN (pas SUPERVISOR) : refusé (CL041)');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('14e0f1'), pg_temp.id('33a001'), 'https://idp.test', 's14m-f1', 'f1@test', 'Superviseur désactivé');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('14e0f1'), 'SUPERVISOR', 'EVENT', pg_temp.id('33d001'), NULL);
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('14e0f1');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('14e0f1'))), 'CL041', 'SUPERVISOR désactivé : refusé (CL041)');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('14e0f2'), pg_temp.id('33a001'), 'https://idp.test', 's14m-f2', 'f2@test', 'Superviseur retiré');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('14e0f2'), 'SUPERVISOR', 'EVENT', pg_temp.id('33d001'), NULL);
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('33e005') WHERE user_id = pg_temp.id('14e0f2');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('14e0f2'))), 'CL041', 'SUPERVISOR au rôle retiré : refusé (CL041)');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'court')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e001'))), 'CL001', 'refus sans motif de 10 caractères : CL001');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, NULL)$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e001'))), 'CL001', 'refus sans motif : CL001');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, true, 'un motif avec une validation')$$,
  (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e001'))), 'CL001', 'validation avec un motif de refus : CL001');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, NULL, true, NULL)$$, (SELECT v FROM kv WHERE k = 'r1'))),
  'CL001', 'décision sans personne : CL001');
SELECT is(pg_temp.code($$SELECT sale_reversal_request_decide(gen_random_uuid(), pg_temp.id('33e001'), true, NULL)$$), 'P0002',
  'demande inconnue : P0002');
SELECT is(pg_temp.st((SELECT v FROM kv WHERE k = 'r1')), 'PENDING|-', 'aucune décision refusée n''a changé la demande');
SELECT is((SELECT status || '|' || refusal_reason || '|' || decided_by::text FROM sale_reversal_request_decide(
    (SELECT v FROM kv WHERE k = 'r1'), pg_temp.id('33e001'), false, '  Vente trop ancienne pour cet événement  ')),
  'REFUSED|Vente trop ancienne pour cet événement|' || pg_temp.id('33e001'), 'refus par le SUPERVISOR de l''événement');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, true, NULL)$$, (SELECT v FROM kv WHERE k = 'r1'),
  pg_temp.id('33e001'))), 'CL076', 'décision rejouée (concurrente perdante) : CL076');
SELECT is(pg_temp.code(format($$UPDATE sale_reversal_request SET status = 'PENDING', decided_by = NULL, decided_at = NULL,
  refusal_reason = NULL WHERE id = %L$$, (SELECT v FROM kv WHERE k = 'r1'))), 'CL076', 'une demande décidée ne change plus (garde)');
SELECT is(pg_temp.code(format($$UPDATE sale_reversal_request SET reason = 'OTHER' WHERE id = %L$$, (SELECT v FROM kv WHERE k = 'r1'))),
  'CL076', 'une demande décidée : champ immuable');
SELECT is(pg_temp.code($$DELETE FROM sale_reversal_request$$), 'CL076', 'suppression interdite');
INSERT INTO kv VALUES ('r2', pg_temp.req('14fd001', p_reason => 'CUSTOMER_CANCELLED'));
SELECT is(pg_temp.st((SELECT v FROM kv WHERE k = 'r2')), 'PENDING|-', 'nouvelle demande permise après un refus');

-- 3. Validation, mode SUPERVISOR_REQUEST, attribution --------------------------------------------------------------------------
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL, %L)$$,
  pg_temp.id('14fd001'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL036', 'mode SUPERVISOR_REQUEST : demande encore PENDING : CL036');
SELECT is(pg_temp.st((SELECT id FROM sale_reversal_request_decide((SELECT v FROM kv WHERE k = 'r2'), pg_temp.id('33e001'), true, NULL))),
  'VALIDATED|-', 'validation par le SUPERVISOR de l''événement');
SET CONSTRAINTS ALL DEFERRED;
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', %L, NULL, NULL, NULL, %L)$$,
  pg_temp.id('14fd001'), pg_temp.id('33aa01'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL001', 'mode SUPERVISOR_REQUEST avec un terminal : CL001');
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', NULL, NULL, 'jti', NULL, %L)$$,
  pg_temp.id('14fd001'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL001', 'mode SUPERVISOR_REQUEST avec un jeton : CL001');
SELECT is(pg_temp.code($$SELECT * FROM assert_reversible(pg_temp.id('14fd001'), 'SUPERVISOR_REQUEST')$$), 'CL001',
  'mode SUPERVISOR_REQUEST sans demande : CL001');
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'VENDOR', %L, %L, NULL, NULL, %L)$$, pg_temp.id('14fd001'),
  pg_temp.id('33aa01'), pg_temp.id('33fb001'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL001', 'mode VENDOR avec une demande : CL001');
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL, %L)$$,
  pg_temp.id('14fd002'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL036', 'demande d''une autre vente : CL036');
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL, %L)$$,
  pg_temp.id('14fd001'), gen_random_uuid())), 'CL036', 'demande inconnue : CL036');
SELECT is((SELECT count(*)::int FROM assert_reversible(pg_temp.id('14fd001'), 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL,
  (SELECT v FROM kv WHERE k = 'r2'))), 1, 'mode SUPERVISOR_REQUEST : demande validée dans cette transaction, délai levé');
SELECT is((SELECT ledger_id FROM assert_reversible(pg_temp.id('14fd001'), 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL,
  (SELECT v FROM kv WHERE k = 'r2'))), pg_temp.id('33cc001'), 'mode SUPERVISOR_REQUEST : rend le grand livre de la vente');
-- Appels positionnels à six arguments : toujours valides ; le délai reste appliqué en mode VENDOR.
SELECT lives_ok($$SELECT * FROM assert_reversible(pg_temp.id('33fd001'), 'VENDOR', pg_temp.id('33aa01'), pg_temp.id('33fb001'), NULL, NULL)$$,
  'appel à six arguments (mode VENDOR) : toujours valide');
SELECT is(pg_temp.code($$SELECT * FROM assert_reversible(pg_temp.id('14fd003'), 'VENDOR', pg_temp.id('33aa01'), pg_temp.id('33fb001'), NULL, NULL)$$),
  'CL040', 'six arguments : le délai dépassé reste refusé hors demande (CL040)');
-- Écriture d'annulation puis attribution.
SELECT is(pg_temp.code(format($$SELECT record_reversal_request_attribution(%L, %L)$$, pg_temp.id('14fd001'),
  (SELECT v FROM kv WHERE k = 'r2'))), 'P0002', 'attribution : une écriture qui n''est pas une annulation : introuvable');
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at, source,
                                 device_id, reverses_id, approved_by)
VALUES (pg_temp.id('14fe001'), pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33d001'), 'REVERSAL', 'k14m:x001', 'h14m',
        now(), 'ONLINE', pg_temp.id('33aa01'), pg_temp.id('14fd001'), pg_temp.id('33e001')),
       (pg_temp.id('14fe002'), pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33d001'), 'REVERSAL', 'k14m:x002', 'h14m',
        now(), 'ONLINE', pg_temp.id('33aa01'), pg_temp.id('14fd005'), pg_temp.id('33e001'));
SELECT is(pg_temp.code(format($$SELECT record_reversal_request_attribution(%L, %L)$$, pg_temp.id('14fe002'),
  (SELECT v FROM kv WHERE k = 'r2'))), 'CL001', 'attribution : annulation d''une autre vente que la demande : CL001');
SELECT pg_temp.lines('14fd001', 1), pg_temp.lines('14fe001', -1),
       pg_temp.lines('14fd005', 1), pg_temp.lines('14fe002', -1);
-- Contrainte différée : VALIDATED sans écriture d'annulation refusée à la fin de la transaction.
SELECT is(pg_temp.code($$SET CONSTRAINTS ALL IMMEDIATE$$), 'CL029', 'VALIDATED sans reversal_tx_id : refusée à la validation (CL029)');
SET CONSTRAINTS ALL DEFERRED;
SELECT lives_ok(format($$SELECT record_reversal_request_attribution(%L, %L)$$, pg_temp.id('14fe001'), (SELECT v FROM kv WHERE k = 'r2')),
  'attribution de l''annulation sur demande validée');
SELECT is((SELECT vendor_id::text || '|' || device_id::text || '|' || actor_user_id::text FROM sale_attribution
            WHERE transaction_id = pg_temp.id('14fe001')),
  pg_temp.id('33fa001') || '|' || pg_temp.id('33aa01') || '|' || pg_temp.id('33e001'),
  'attribution : vendeur et terminal de la demande, valideur = auteur de la décision');
SELECT is((SELECT reversal_tx_id FROM sale_reversal_request WHERE id = (SELECT v FROM kv WHERE k = 'r2')), pg_temp.id('14fe001'),
  'la demande porte son écriture d''annulation');
SELECT is(pg_temp.code($$SET CONSTRAINTS ALL IMMEDIATE$$), NULL, 'contrainte différée : satisfaite après l''attribution');
SELECT is(pg_temp.code(format($$SELECT record_reversal_request_attribution(%L, %L)$$, pg_temp.id('14fe001'),
  (SELECT v FROM kv WHERE k = 'r2'))), 'CL001', 'attribution rejouée : refusée');
SELECT is(pg_temp.code(format($$SELECT * FROM assert_reversible(%L, 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL, %L)$$,
  pg_temp.id('14fd001'), (SELECT v FROM kv WHERE k = 'r2'))), 'CL035', 'vente déjà annulée : plus d''annulation (CL035)');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd001')$$), 'CL035', 'vente annulée : plus de demande (CL035)');
SET CONSTRAINTS ALL DEFERRED;

-- 4. Vente annulée entre la demande et la validation : refus ALREADY_REVERSED -----------------------------------------------------
INSERT INTO kv VALUES ('r3', pg_temp.req('14fd002'));
INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at, source,
                                 device_id, reverses_id)
VALUES (pg_temp.id('14fe003'), pg_temp.id('33a001'), pg_temp.id('33cc001'), pg_temp.id('33d001'), 'REVERSAL', 'k14m:x003', 'h14m',
        now(), 'ONLINE', pg_temp.id('33aa01'), pg_temp.id('14fd002'));
SELECT pg_temp.lines('14fd002', 1), pg_temp.lines('14fe003', -1);
SELECT is((SELECT status || '|' || refusal_reason FROM sale_reversal_request_decide((SELECT v FROM kv WHERE k = 'r3'),
  pg_temp.id('33e001'), true, NULL)), 'REFUSED|ALREADY_REVERSED', 'validation d''une vente déjà annulée : REFUSED / ALREADY_REVERSED');

-- 5. Déclencheur : la demande en attente est refusée quand l'événement quitte LIVE/CLOSING -------------------------------------------
INSERT INTO kv VALUES ('r4', pg_temp.req('14fd003'));
UPDATE event SET status = 'CLOSING' WHERE id = pg_temp.id('33d001');
SELECT is(pg_temp.st((SELECT v FROM kv WHERE k = 'r4')), 'PENDING|-', 'événement LIVE vers CLOSING : la demande reste en attente');
SELECT is(pg_temp.code($$SELECT pg_temp.req('14fd004')$$), 'CL029', 'événement CLOSING : plus de nouvelle demande (CL029)');
UPDATE event SET status = 'RECONCILING' WHERE id = pg_temp.id('33d001');
SELECT is((SELECT status || '|' || refusal_reason || '|' || coalesce(decided_by::text, 'nul') || '|' || (decided_at IS NOT NULL)::text
             FROM sale_reversal_request WHERE id = (SELECT v FROM kv WHERE k = 'r4')), 'REFUSED|EVENT_CLOSED|nul|true',
  'événement hors LIVE/CLOSING : refus automatique EVENT_CLOSED, sans personne');
SELECT is((SELECT count(*)::int FROM sale_reversal_request WHERE status = 'PENDING'), 0, 'plus aucune demande en attente');
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('33d001');
SELECT is(pg_temp.st((SELECT v FROM kv WHERE k = 'r4')), 'REFUSED|EVENT_CLOSED', 'la décision automatique ne bouge plus');
INSERT INTO kv VALUES ('r5', pg_temp.req('14fd004'));
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, true, NULL)$$, (SELECT v FROM kv WHERE k = 'r5'),
  pg_temp.id('33e001'))), NULL, 'contrôle positif : validation d''une demande d''un événement LIVE');
UPDATE event SET status = 'RECONCILING' WHERE id = pg_temp.id('33d001');
SELECT is(pg_temp.code(format($$SELECT sale_reversal_request_decide(%L, %L, false, 'motif de refus valable')$$, (SELECT v FROM kv WHERE k = 'r1'),
  pg_temp.id('33e001'))), 'CL076', 'décision sur une demande déjà décidée, événement clos : CL076');
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('33d001');
SET CONSTRAINTS ALL DEFERRED;

SELECT * FROM finish();
ROLLBACK;
