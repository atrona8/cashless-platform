-- Annulation d'une perte « Autre » sous preuve (migration 0168 ; mission PE, lot WP02 ; ADR-477 ;
-- SPEC §11.3, FR-007, FR-008, FR-010, FR-012, C-003) — pgTAP, écrit à la main.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
\ir _pe_world.sql

CREATE FUNCTION pg_temp.cpayload(p_loss uuid, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('loss_transaction_id', p_loss, 'amount', p_amount,
    'reason', 'L''argent est arrivé.', 'scope_type', 'EVENT', 'scope_id', pg_temp.id('168d01')) $$;
CREATE FUNCTION pg_temp.capp(p_loss uuid, p_amount bigint, p_req text DEFAULT '168e06',
  p_dec text DEFAULT '168e05', p_status text DEFAULT 'APPROVED') RETURNS uuid LANGUAGE sql AS $$
  SELECT pg_temp.approval('OTHER_PAYMENT_LOSS_CANCELLATION', p_loss,
                          pg_temp.cpayload(p_loss, p_amount), p_req, p_dec, p_status) $$;
CREATE FUNCTION pg_temp.begin_(p_approval uuid) RETURNS text LANGUAGE sql AS
  $$ SELECT pg_temp.code(format('SELECT begin_other_payment_loss_cancellation(%L)', p_approval)) $$;
-- L'inverse de la perte, source BACKOFFICE.
CREATE FUNCTION pg_temp.rev(p_loss uuid, p_key text, p_req text DEFAULT '168e06',
  p_dec text DEFAULT '168e05', p_source text DEFAULT 'BACKOFFICE') RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(), 'REVERSAL', p_key, clock_timestamp(), p_source,
    (SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount))
       FROM posting WHERE transaction_id = p_loss),
    pg_temp.id('168d01'), p_loss, pg_temp.id(p_req), pg_temp.id(p_dec)) $$;
-- Les trois temps ; 'OK' ou SQLSTATE, rien ne reste d'un refus.
CREATE FUNCTION pg_temp.cancel(p_loss uuid, p_amount bigint) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  v_id := begin_other_payment_loss_cancellation(pg_temp.capp(p_loss, p_amount));
  PERFORM finish_other_payment_loss_cancellation(v_id,
    pg_temp.rev(p_loss, 'other-payment-loss-cancellation:' || v_id));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- finish avec une écriture retouchée (clé, personnes) : CL001 attendu.
CREATE FUNCTION pg_temp.bad_finish(p_loss uuid, p_amount bigint, p_key text, p_req text,
                                   p_dec text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  v_id := begin_other_payment_loss_cancellation(pg_temp.capp(p_loss, p_amount));
  PERFORM finish_other_payment_loss_cancellation(v_id,
    pg_temp.rev(p_loss, coalesce(p_key, 'other-payment-loss-cancellation:' || v_id), p_req, p_dec));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.event_status(p text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('app.event_status_change', 'on', true);
  UPDATE event SET status = p::event_status WHERE id = pg_temp.id('168d01');
  PERFORM set_config('app.event_status_change', '', true);
END $$;

SELECT pg_temp.open('s1', ARRAY['a:100']);
SELECT pg_temp.shut('s1', 100);
SELECT pg_temp.open('s2', ARRAY['b1:100', 'b2:100']);
SELECT pg_temp.shut('s2', 100);
SELECT pg_temp.open('s3', ARRAY['o:100']);
SELECT pg_temp.shut('s3', 100);
SELECT is(pg_temp.lose('a', 100), 'OK', 'perte de a');
SELECT is(pg_temp.group_loss('s2', 100, '{b1,b2}'), 'OK', 'perte groupée de s2');
SELECT pg_temp.old_loss('o', 100);
SELECT is(pg_temp.flush(), 'OK', 'pertes validées');
CREATE TEMP TABLE l AS
  SELECT 'a' AS k, pg_temp.loss_of('a') AS tx UNION ALL SELECT 'g', pg_temp.loss_of('b1')
  UNION ALL SELECT 'o', pg_temp.loss_of('o');
CREATE FUNCTION pg_temp.l(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT tx FROM l WHERE k = p $$;

-- ADJUSTMENT « déjà validé » qui n'est pas une perte (anomalie, compensation) : sa garde différée
-- est neutralisée pour lui seul, sans quoi il ne passerait aucun COMMIT.
ALTER TABLE journal_transaction DISABLE TRIGGER manual_transaction_guard;
SELECT set_config('pe.other', post_transaction(pg_temp.lg(), 'ADJUSTMENT', 'pe-anomalie',
  clock_timestamp(), 'BACKOFFICE', jsonb_build_array(pg_temp.ln('L-ORG-PERTES', 10),
  pg_temp.ln('L-OPE-FRAIS', -10)), pg_temp.id('168d01'), NULL, pg_temp.id('168e06'),
  pg_temp.id('168e05'))::text, true);
SELECT pg_temp.flush();
ALTER TABLE journal_transaction ENABLE TRIGGER manual_transaction_guard;
-- Photo de reçu de a : échéance posée par la perte (achat à preuve photo simulé en propriétaire).
INSERT INTO receipt_upload (object_key, operator_id, linked_at)
SELECT 'receipts/00000000-0000-4000-8000-00000000000' || i, pg_temp.id('168a01'),
       clock_timestamp() FROM generate_series(1, 3) i;
INSERT INTO receipt_photo (other_payment_id, operator_id, object_key, cipher_sha256, kid,
                           media_type, size_bytes, sha256, purge_after)
SELECT pg_temp.b(k), pg_temp.id('168a01'), 'receipts/00000000-0000-4000-8000-00000000000' || i,
       repeat('c', 64), 'k1', 'image/png', 4, repeat('a', 64), clock_timestamp() + interval '90 d'
  FROM (VALUES ('a', 1), ('b1', 2), ('b2', 3)) v(k, i);
-- b2 : effacement déjà réservé.
UPDATE receipt_upload SET claimed_at = clock_timestamp()
 WHERE object_key = 'receipts/00000000-0000-4000-8000-000000000003';
CREATE FUNCTION pg_temp.due(p text) RETURNS boolean LANGUAGE sql AS
  $$ SELECT purge_after IS NOT NULL FROM receipt_photo WHERE other_payment_id = pg_temp.b(p) $$;
SELECT is(pg_temp.code(format('UPDATE receipt_photo SET purge_after = NULL
  WHERE other_payment_id = %L', pg_temp.b('a'))), 'CL001', 'échéance non retirée sans annulation');

-- ===== 1. Sans preuve ==========================================================================
SELECT is(pg_temp.code(format('SELECT pg_temp.rev(%L, ''direct'')', pg_temp.l('a'))), 'CL001',
  'annulation directe d''une perte : refusée');
SELECT is(pg_temp.code(format('UPDATE other_payment SET loss_tx_id = NULL WHERE id = %L',
  pg_temp.b('a'))), 'CL001', 'liaison non retirée sans preuve');
-- Preuve écrite à la main par le propriétaire, déjà complète ou non : l'achat ne se libère pas.
CREATE FUNCTION pg_temp.forge(p_reversal uuid) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO other_payment_loss_cancellation (operator_id, ledger_id, cash_session_id, loss_tx_id,
    reversal_tx_id, other_payment_ids, approval_request_id, requested_by, approved_by, reason)
  VALUES (pg_temp.id('168a01'), pg_temp.lg(), pg_temp.s('s1'), pg_temp.l('a'), p_reversal,
    ARRAY[pg_temp.b('a')], pg_temp.capp(pg_temp.l('a'), 100), pg_temp.id('168e06'),
    pg_temp.id('168e05'), 'motif');
  UPDATE other_payment SET loss_tx_id = NULL WHERE id = pg_temp.b('a');
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.forge(NULL), 'CL001', 'preuve sans écriture inverse : achat non libéré');

-- Inverse sans l'événement de la perte : refusé.
CREATE FUNCTION pg_temp.no_event() RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  v_id := begin_other_payment_loss_cancellation(pg_temp.capp(pg_temp.l('a'), 100));
  PERFORM finish_other_payment_loss_cancellation(v_id, post_transaction(pg_temp.lg(), 'REVERSAL',
    'other-payment-loss-cancellation:' || v_id, clock_timestamp(), 'BACKOFFICE',
    (SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount))
       FROM posting WHERE transaction_id = pg_temp.l('a')),
    NULL, pg_temp.l('a'), pg_temp.id('168e06'), pg_temp.id('168e05')));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
SELECT is(pg_temp.no_event(), 'CL001 Annulation de perte : écriture inverse absente ou différente',
  'inverse sans l''événement de la perte : refusé');

-- ===== 2. Refus de la demande ==================================================================
SELECT is(pg_temp.begin_(pg_temp.capp(pg_temp.l('a'), 100, p_status => 'PENDING')), 'CL023',
  'non approuvée');
SELECT is(pg_temp.begin_(pg_temp.capp(pg_temp.l('a'), 100, p_status => 'REJECTED')), 'CL023',
  'rejetée');
SELECT is(pg_temp.begin_(pg_temp.capp(pg_temp.l('a'), 99)), 'CL023', 'montant différent');
SELECT is(pg_temp.begin_(pg_temp.capp(pg_temp.l('a'), 100, '168e06', '168e07')), 'CL023',
  'admin d''un autre organisateur');
SELECT is(pg_temp.begin_(pg_temp.approval('OTHER_PAYMENT_LOSS', pg_temp.l('a'),
  pg_temp.cpayload(pg_temp.l('a'), 100))), 'CL023', 'autre action');
SELECT is(pg_temp.begin_(pg_temp.approval('OTHER_PAYMENT_LOSS_CANCELLATION', pg_temp.l('g'),
  pg_temp.cpayload(pg_temp.l('a'), 100))), 'CL023', 'autre cible');
SELECT is(pg_temp.begin_(pg_temp.approval('OTHER_PAYMENT_LOSS_CANCELLATION', pg_temp.l('a'),
  pg_temp.cpayload(pg_temp.l('a'), 100) - 'reason')), 'CL023', 'sans motif');
SELECT is(pg_temp.begin_(gen_random_uuid()), 'P0002', 'demande inconnue');
SELECT is(pg_temp.begin_(pg_temp.capp(gen_random_uuid(), 100)), 'P0002', 'écriture inconnue');
-- ADJUSTMENT qui n'est pas une perte (anomalie, compensation) : aucune preuve possible.
SELECT is(pg_temp.begin_(pg_temp.capp(current_setting('pe.other')::uuid, 10)), 'CL001',
  'ADJUSTMENT qui n''est pas une perte : refusé');
SELECT is(pg_temp.code(format('SELECT pg_temp.rev(%L, ''anomalie'')', current_setting('pe.other'))),
  'CL001', 'son annulation reste refusée');
-- Preuve ouverte sur la perte a : n'ouvre rien pour un autre ADJUSTMENT.
CREATE FUNCTION pg_temp.other_under_proof() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM begin_other_payment_loss_cancellation(pg_temp.capp(pg_temp.l('a'), 100));
  BEGIN
    PERFORM pg_temp.rev(current_setting('pe.other')::uuid, 'sous-preuve');
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = SQLSTATE;
  END;
  RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OK';
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM;
END $$;
SELECT is(pg_temp.other_under_proof(), 'CL001', 'la preuve ne désigne que sa perte');

-- ===== 3. Statuts et grand livre ===============================================================
CREATE FUNCTION pg_temp.at_status(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.event_status(p);
  RETURN pg_temp.cancel(pg_temp.l('a'), 100);
END $$;
SELECT is(pg_temp.at_status(x), 'CL004', 'événement ' || x || ' : refusée')
  FROM unnest(ARRAY['CLOSING', 'SETTLING', 'CLOSED']) x;
SELECT pg_temp.event_status('LIVE');
CREATE FUNCTION pg_temp.locked() RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  SET LOCAL session_replication_role = replica;
  UPDATE ledger SET status = 'LOCKED' WHERE id = pg_temp.lg();
  SET LOCAL session_replication_role = origin;
  r := pg_temp.cancel(pg_temp.l('a'), 100);
  RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = r;
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM;
END $$;
SELECT is(pg_temp.locked(), 'CL003', 'grand livre verrouillé : refusée');
SELECT pg_temp.op('168a02');
SELECT set_config('pe.ar', gen_random_uuid()::text, true);
SELECT is(pg_temp.begin_(current_setting('pe.ar')::uuid), 'P0002', 'autre prestataire');
SELECT pg_temp.op();
SELECT set_config('pe.ar', pg_temp.capp(pg_temp.l('a'), 100)::text, true);
SELECT pg_temp.op('168a02');
SELECT is(pg_temp.begin_(current_setting('pe.ar')::uuid), 'P0002',
  'demande d''un autre prestataire : introuvable');
SELECT pg_temp.op();

-- ===== 4. Preuve incomplète, SET CONSTRAINTS ===================================================
CREATE FUNCTION pg_temp.left_open() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM begin_other_payment_loss_cancellation(pg_temp.capp(pg_temp.l('a'), 100));
  SET CONSTRAINTS ALL IMMEDIATE;
  RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OK';
EXCEPTION
  WHEN raise_exception THEN SET CONSTRAINTS ALL DEFERRED; RETURN SQLERRM;
  WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.left_open(), 'CL001', 'preuve laissée ouverte au COMMIT : refusée');
-- Le contrôle de la contre-passation seul : une preuve ouverte ne suffit pas au COMMIT.
CREATE FUNCTION pg_temp.unfinished() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM begin_other_payment_loss_cancellation(pg_temp.capp(pg_temp.l('a'), 100));
  PERFORM pg_temp.rev(pg_temp.l('a'), 'jamais-rattachee');
  SET CONSTRAINTS manual_transaction_reversal_commit_guard IMMEDIATE;
  RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OK';
EXCEPTION
  WHEN raise_exception THEN SET CONSTRAINTS ALL DEFERRED; RETURN SQLERRM;
  WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.unfinished(), 'CL001', 'inverse jamais rattaché à la preuve : refusé');
CREATE FUNCTION pg_temp.immediate() RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  SET CONSTRAINTS ALL IMMEDIATE;
  r := pg_temp.cancel(pg_temp.l('a'), 100);
  SET CONSTRAINTS ALL DEFERRED;
  RETURN r;
END $$;
SELECT is(pg_temp.immediate(), 'CL001', 'contraintes immédiates : échec fermé, rien d''écrit');
SELECT is(pg_temp.bad_finish(pg_temp.l('a'), 100, 'autre-cle', '168e06', '168e05'), 'CL001',
  'écriture inverse sous une autre clé');
SELECT is(pg_temp.bad_finish(pg_temp.l('a'), 100, NULL, '168e08', '168e05'), 'CL001',
  'inverse d''un autre auteur');
SELECT is(pg_temp.bad_finish(pg_temp.l('a'), 100, NULL, '168e06', '168e08'), 'CL001',
  'inverse d''un autre approbateur');
SELECT is(pg_temp.loss_of('a'), pg_temp.l('a'), 'aucun refus n''a libéré a');
SELECT is((SELECT count(*)::int FROM other_payment_loss_cancellation), 0, 'aucune preuve restée');

-- ===== 5. Annulations ==========================================================================
SELECT set_config('pe.transit', pg_temp.transit()::text, true);
SELECT pg_temp.event_status('RECONCILING');
GRANT SELECT ON sess, buy, l TO cashless_app;
SET ROLE cashless_app;
SELECT set_config('pe.r', pg_temp.cancel(pg_temp.l('a'), 100), true);
RESET ROLE;
SELECT is(current_setting('pe.r'), 'OK', 'perte simple annulée en RECONCILING, sous cashless_app');
SELECT is(pg_temp.flush(), 'OK', 'annulation complète au COMMIT');
SELECT is(pg_temp.loss_of('a'), NULL::uuid, 'a redevient restant');
SELECT is(pg_temp.transit() - current_setting('pe.transit')::bigint, 100::bigint,
  'inverse exact : A-TRANSIT remonte de 100');
SELECT ok(NOT pg_temp.due('a'), 'échéance de la photo retirée');
SELECT is(pg_temp.cancel(pg_temp.l('a'), 100), 'CL035', 'seconde annulation : refusée');
SELECT is(pg_temp.code(format('SELECT pg_temp.rev(%L, ''encore'')', pg_temp.l('a'))), 'CL001',
  'sa preuve complète ne rouvre rien');
SELECT is(pg_temp.begin_(pg_temp.capp((SELECT reversal_tx_id
  FROM other_payment_loss_cancellation), 100)), 'CL001', 'annuler une annulation : refusé');
SELECT is(pg_temp.match('a'), 'OK', 'a se rapproche ensuite');
SELECT pg_temp.event_status('LIVE');
SELECT is(pg_temp.cancel(pg_temp.l('g'), 100), 'OK', 'perte groupée annulée en LIVE');
SELECT ok(pg_temp.loss_of('b1') IS NULL AND pg_temp.loss_of('b2') IS NULL, 'b1 et b2 libérés');
SELECT ok(NOT pg_temp.due('b1'), 'photo présente : échéance retirée');
SELECT ok(pg_temp.due('b2'), 'effacement réservé : échéance gardée');
SELECT is(pg_temp.group_loss('s2', 100, '{b1,b2}'), 'OK', 'nouvelle perte groupée possible');
SELECT is(pg_temp.cancel(pg_temp.l('o'), 100), 'OK', 'perte écrite avant 0168 : annulable');
SELECT is(pg_temp.lose('o', 100), 'OK', 'puis de nouveau en perte');
SELECT is((SELECT count(*)::int FROM other_payment_loss_cancellation), 3, 'trois preuves');
SELECT is(pg_temp.code($$UPDATE other_payment_loss_cancellation SET reason = 'autre'$$), 'CL001',
  'preuve d''annulation : ajout seul');
SELECT is(pg_temp.code($$UPDATE other_payment_loss_cancellation SET reversal_tx_id = NULL$$),
  'CL001', 'écriture inverse non retirée');
SELECT is(pg_temp.code($$DELETE FROM other_payment_loss_cancellation$$), 'CL001', 'suppression');
SELECT is(pg_temp.flush(), 'OK', 'ensemble complet au COMMIT');
SELECT is(pg_temp.code($$TRUNCATE other_payment_loss_cancellation$$), 'CL001', 'vidage');

SELECT * FROM finish();
ROLLBACK;
