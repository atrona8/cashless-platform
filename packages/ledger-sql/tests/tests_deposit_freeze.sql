-- Caution figée après la sortie de DRAFT (0139, mission RS, WP12, FR-202, ADR-412, ADR-411).
-- Lancer : bash docs/passation-RS/scripts/pgtap.sh tests/tests_deposit_freeze.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.state(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p_sql; RETURN 'ok'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('139a01'), 'OPERATOR', 'Prestataire', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name)
VALUES (pg_temp.id('139b01'), 'ORGANIZER', pg_temp.id('139a01'), 'Organisateur');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('139c01'), 'SN', 913901, '2026-01-01', 'ORGANIZER');
INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status)
VALUES (pg_temp.id('139a01'), 1, 'test:hmac-139', 'ACTIVE');
-- d1 : DRAFT ; d2 et d3 : LIVE (insérés tels quels : set_event_status exige tout le dossier).
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status) VALUES
 (pg_temp.id('139d01'), pg_temp.id('139a01'), pg_temp.id('139b01'), 'Brouillon', 'XOF',
  'Africa/Dakar', pg_temp.id('139c01'), 'ORGANIZER', 'DRAFT'),
 (pg_temp.id('139d02'), pg_temp.id('139a01'), pg_temp.id('139b01'), 'Publié', 'XOF',
  'Africa/Dakar', pg_temp.id('139c01'), 'ORGANIZER', 'LIVE'),
 (pg_temp.id('139d03'), pg_temp.id('139a01'), pg_temp.id('139b01'), 'Déjà en ligne', 'XOF',
  'Africa/Dakar', pg_temp.id('139c01'), 'ORGANIZER', 'LIVE');
-- Lots : l1 (d1, caution 500 SEPARATE), l2 (d2, caution 500 FROM_BALANCE), l3 (d2, sans caution),
-- l4 (sans événement, caution 500), l5 (d1, caution 500), l6 (d2, caution 500).
INSERT INTO media_batch (id, operator_id, organizer_id, event_id, kind, quantity, key_index,
                         deposit_amount, deposit_mode) VALUES
 (pg_temp.id('139e01'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d01'),
  'PUBLIC', 5, 1, 500, 'SEPARATE'),
 (pg_temp.id('139e02'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d02'),
  'PUBLIC', 5, 1, 500, 'FROM_BALANCE'),
 (pg_temp.id('139e03'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d02'),
  'PUBLIC', 5, 1, 0, NULL),
 (pg_temp.id('139e04'), pg_temp.id('139a01'), pg_temp.id('139b01'), NULL,
  'PUBLIC', 5, 1, 500, 'SEPARATE'),
 (pg_temp.id('139e05'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d01'),
  'PUBLIC', 5, 1, 500, 'SEPARATE'),
 (pg_temp.id('139e06'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d02'),
  'PUBLIC', 5, 1, 500, 'SEPARATE');

-- 1. Événement DRAFT : la caution change librement.
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_amount = 800
  WHERE id = pg_temp.id('139e01')$$), 'ok', 'DRAFT : montant modifiable');
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_mode = 'FROM_BALANCE'
  WHERE id = pg_temp.id('139e01')$$), 'ok', 'DRAFT : mode modifiable');

-- 2. Événement hors DRAFT (seul repère existant : event.published_at n'existe pas, SPEC §7.9).

SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_amount = 900
  WHERE id = pg_temp.id('139e02')$$), 'CL097', 'LIVE : montant refusé (CL097)');
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_mode = 'SEPARATE'
  WHERE id = pg_temp.id('139e02')$$), 'CL097', 'LIVE : mode refusé (CL097)');
SELECT throws_ok($$UPDATE media_batch SET deposit_amount = 0, deposit_mode = NULL
  WHERE id = pg_temp.id('139e02')$$, 'CL097', 'DEPOSIT_FROZEN',
  'LIVE : retrait de la caution refusé');
SELECT is((SELECT deposit_amount FROM media_batch WHERE id = pg_temp.id('139e02')), 500::bigint,
  'la caution refusée reste 500');
-- Lot sans caution : pas de mode non plus.
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_amount = 300, deposit_mode = 'SEPARATE'
  WHERE id = pg_temp.id('139e03')$$), 'CL097', 'LIVE : lot sans caution, pas de caution ajoutée');
-- Une autre colonne et une valeur identique restent permises.
SELECT is(pg_temp.state($$UPDATE media_batch SET status = 'PERSONALIZED'
  WHERE id = pg_temp.id('139e02')$$), 'ok', 'LIVE : une autre colonne (statut) reste permise');
SELECT is(pg_temp.state($$UPDATE media_batch SET print_order_ref = 'r2', deposit_amount = 500
  WHERE id = pg_temp.id('139e02')$$), 'ok', 'LIVE : valeur de caution identique, pas de refus');

-- 2b. Statut postérieur à LIVE : toujours figé (d4 en CLOSING, inséré tel quel).
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status)
VALUES (pg_temp.id('139d04'), pg_temp.id('139a01'), pg_temp.id('139b01'), 'En clôture', 'XOF',
        'Africa/Dakar', pg_temp.id('139c01'), 'ORGANIZER', 'CLOSING');
INSERT INTO media_batch (id, operator_id, organizer_id, event_id, kind, quantity, key_index,
                         deposit_amount, deposit_mode)
VALUES (pg_temp.id('139e07'), pg_temp.id('139a01'), pg_temp.id('139b01'), pg_temp.id('139d04'),
        'PUBLIC', 5, 1, 500, 'SEPARATE');
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_amount = 100
  WHERE id = pg_temp.id('139e07')$$), 'CL097', 'CLOSING : montant refusé (CL097)');
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_mode = 'FROM_BALANCE'
  WHERE id = pg_temp.id('139e07')$$), 'CL097', 'CLOSING : mode refusé (CL097)');

-- 3. Contournements.
-- 3a. Lot sans événement : la caution est libre ; rattaché à un événement LIVE avec une autre
--     caution dans le même UPDATE : refusé.
SELECT is(pg_temp.state($$UPDATE media_batch SET deposit_amount = 600
  WHERE id = pg_temp.id('139e04')$$), 'ok', 'sans événement : caution libre');
SELECT is(pg_temp.state($$UPDATE media_batch SET event_id = pg_temp.id('139d03'),
  deposit_amount = 700 WHERE id = pg_temp.id('139e04')$$), 'CL097',
  'rattachement à un événement LIVE avec une autre caution : refusé');
-- 3b. Lot d'un événement LIVE détaché ou déplacé avec changement de caution : refusé.
SELECT is(pg_temp.state($$UPDATE media_batch SET event_id = pg_temp.id('139d01'),
  deposit_amount = 100 WHERE id = pg_temp.id('139e06')$$), 'CL097',
  'déplacement LIVE -> DRAFT avec une autre caution : refusé');
SELECT is(pg_temp.state($$UPDATE media_batch SET event_id = NULL, deposit_amount = 100
  WHERE id = pg_temp.id('139e06')$$), 'CL097', 'événement retiré avec une autre caution : refusé');
-- 3c. Lot d'un événement DRAFT déplacé vers un événement LIVE avec une autre caution : refusé.
SELECT is(pg_temp.state($$UPDATE media_batch SET event_id = pg_temp.id('139d02'),
  deposit_amount = 100 WHERE id = pg_temp.id('139e05')$$), 'CL097',
  'déplacement DRAFT -> LIVE avec une autre caution : refusé');
SELECT is((SELECT deposit_amount FROM media_batch WHERE id = pg_temp.id('139e05')), 500::bigint,
  'caution du lot déplacé inchangée');

-- 4. Insertion : la caution est posée à la création, même sur un événement LIVE.
SELECT is(pg_temp.state($$INSERT INTO media_batch (operator_id, organizer_id, event_id, kind,
  quantity, key_index, deposit_amount, deposit_mode) VALUES (pg_temp.id('139a01'),
  pg_temp.id('139b01'), pg_temp.id('139d03'), 'PUBLIC', 1, 1, 400, 'SEPARATE')$$), 'ok',
  'création sur un événement LIVE : caution posée');

SELECT * FROM finish();
ROLLBACK;
