-- Pertes « Autre » : perte simple bornée par le manque, demande groupée et ses preuves (migration
-- 0168, post-roles.sql §44 ; mission PE, lot WP02 ; ADR-427, ADR-477 ; SPEC §11.3, FR-001, FR-003 à
-- FR-006, FR-009, FR-010, C-001) — pgTAP, écrit à la main.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
\ir _pe_world.sql

-- ===== 1. Perte simple (sous cashless_app) =====================================================
SELECT pg_temp.open('s1', ARRAY['a1:100', 'a2:100']);   -- manque de 100
SELECT pg_temp.shut('s1', 100);
SELECT pg_temp.open('s2', ARRAY['b1:100', 'b2:100']);   -- aucun manque
SELECT pg_temp.shut('s2', 200);
SELECT pg_temp.open('s3', ARRAY['c1:100', 'c2:100', 'c3:100', 'om:100:ORANGE_MONEY']);  -- 150
SELECT pg_temp.shut('s3', 150);
GRANT ALL ON sess, buy TO cashless_app;
SET ROLE cashless_app;
SELECT is(pg_temp.lose('a1', 100), 'CL082', 'manque et autre achat restant : perte simple refusée');
SELECT is(pg_temp.lose('a1', 1), 'CL082', 'même d''une unité');
SELECT is(pg_temp.lose('b1', 100), 'OK', 'sans manque : perte simple acceptée');
SELECT is((SELECT shortfall || '/' || room || '/' || cardinality(remaining_ids)
             FROM other_payment_loss_state(pg_temp.s('s3'), 'WAVE')), '150/150/3',
  'état : manque, reste imputable, achats restants');
SELECT ok((SELECT remaining_ids = (SELECT array_agg(x ORDER BY x) FROM unnest(remaining_ids) x)
             FROM other_payment_loss_state(pg_temp.s('s3'), 'WAVE')), 'achats restants triés');
SELECT is(pg_temp.lose('om', 100), 'OK', 'un autre moyen sans manque n''attend pas Wave');
SELECT is(pg_temp.match('c2'), 'OK', 'rapprochement de c2');
SELECT is(pg_temp.lose('c1', 10), 'CL082', 'c3 encore restant : refusée');
SELECT is(pg_temp.match('c3'), 'OK', 'rapprochement de c3');
SELECT is(pg_temp.lose('c1', 51), 'CL082', 'au-delà du reste imputable (150 - 200 : nul)');
SELECT is(pg_temp.match('a2'), 'OK', 'rapprochement de a2');
SELECT is(pg_temp.lose('a1', 1), 'CL082', 'reste imputable nul après rapprochement');
RESET ROLE;
SELECT pg_temp.open('s4', ARRAY['d1:100', 'd2:100']);
SELECT pg_temp.shut('s4', 150);
SELECT pg_temp.match('d2');
SELECT is(pg_temp.lose('d1', 51), 'CL082', 'au-delà du reste : refusée');
SELECT is(pg_temp.lose('d1', 50), 'OK', 'dans le reste, dernier achat : acceptée');
SELECT is((SELECT room FROM other_payment_loss_state(pg_temp.s('s4'), 'WAVE')), 0::bigint,
  'reste épuisé');
SELECT pg_temp.open('s5', ARRAY['e1:100']);
SELECT is((SELECT coalesce(room::text, 'nul') FROM other_payment_loss_state(pg_temp.s('s5'),
  'WAVE')), 'nul', 'session ouverte : reste NULL');
SELECT is(pg_temp.lose('e1', 1), 'CL082', 'session ouverte : perte refusée');
-- L'écriture de perte est celle de la transaction, et ne sert qu'un achat.
SELECT pg_temp.open('s6', ARRAY['f1:100', 'f2:100']);
SELECT pg_temp.shut('s6', 200);
SELECT is(pg_temp.lose('f1', 100), 'OK', 'perte de f1');
SELECT is(pg_temp.code(format('SELECT record_other_payment_loss(%L, %L)', pg_temp.b('f2'),
  pg_temp.loss_of('f1'))), 'CL001', 'écriture déjà rattachée à un autre achat : refusée');
SELECT is(pg_temp.code(format('UPDATE other_payment SET loss_tx_id = %L WHERE id = %L',
  pg_temp.loss_of('f1'), pg_temp.b('f2'))), 'CL001', 'même par mise à jour directe');

-- ===== 2. Perte groupée ========================================================================
SELECT pg_temp.open('g1', ARRAY['A:100', 'B:100', 'C:100']);
SELECT pg_temp.shut('g1', 290);
SELECT pg_temp.old_loss('A', 10);
SELECT is((SELECT room FROM other_payment_loss_state(pg_temp.s('g1'), 'WAVE')), 280::bigint,
  'après une perte partielle ancienne : reste 280');
SELECT is(pg_temp.group_loss('g1', 280, '{B,C}'), 'CL082', '280 dépasse la somme des achats');
SELECT is(pg_temp.group_loss('g1', 199, '{B,C}'), 'CL082', 'montant plus petit : refusé');
SELECT is(pg_temp.group_loss('g1', 200, '{B}'), 'CL082', 'achat oublié');
SELECT is(pg_temp.group_loss('g1', 200, '{A,B,C}'), 'CL082', 'achat en trop (déjà en perte)');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C,a1}'), 'CL082', 'achat d''une autre session');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', p_status => 'PENDING'), 'CL023', 'non approuvée');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', p_status => 'REJECTED'), 'CL023', 'rejetée');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e06', '168e07'), 'CL023',
  'admin d''un autre organisateur');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e07', '168e05'), 'CL023',
  'demandeur d''un autre organisateur');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e06', '168e09'), 'CL023',
  'admin d''un autre prestataire');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e06', '168e02'), 'CL023',
  'superviseur : rôle insuffisant');
UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = pg_temp.id('168e06')
 WHERE user_id = pg_temp.id('168e08');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e08', '168e05'), 'CL023', 'rôle retiré');
UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp()
 WHERE id = pg_temp.id('168e10');
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e10', '168e05'), 'CL023',
  'personne désactivée');
-- Autre action, autre cible, champ en trop, motif vide.
SELECT is(pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_LOSS', pg_temp.s('g1'),
  pg_temp.gpayload('g1', 200, '{B,C}')), 200), 'CL023', 'demande d''une autre action');
SELECT is(pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s('s1'),
  pg_temp.gpayload('g1', 200, '{B,C}')), 200), 'CL023', 'demande d''une autre cible');
SELECT is(pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s('g1'),
  pg_temp.gpayload('g1', 200, '{B,C}') || '{"extra": 1}'), 200), 'CL023', 'champ en trop');
SELECT is(pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s('g1'),
  pg_temp.gpayload('g1', 200, '{B,C}') || '{"reason": "  "}'), 200), 'CL023', 'motif vide');
SELECT is(pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s('g1'),
  pg_temp.gpayload('g1', 200, '{B,C}') || jsonb_build_object('scope_id', pg_temp.id('168b01'))),
  200), 'CL023', 'portée d''un autre objet');
SELECT is(pg_temp.grun(gen_random_uuid(), 200), 'P0002', 'demande inconnue');
-- Écriture qui ne correspond pas.
CREATE FUNCTION pg_temp.ok_approval() RETURNS uuid LANGUAGE sql AS $$
  SELECT pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s('g1'),
                          pg_temp.gpayload('g1', 200, '{B,C}')) $$;
SELECT is(pg_temp.grun(pg_temp.ok_approval(), 200, 'autre-cle'), 'CL001', 'autre clé');
SELECT is(pg_temp.grun(pg_temp.ok_approval(), 200, NULL, '168e08', '168e05'), 'CL001',
  'auteur différent du demandeur');
SELECT is(pg_temp.grun(pg_temp.ok_approval(), 200, NULL, '168e06', '168e08'), 'CL001',
  'approbateur différent');
SELECT is(pg_temp.grun(pg_temp.ok_approval(), 190), 'CL001', 'montant de l''écriture différent');
-- Même personne : la contrainte de la demande l'interdit ; la fonction la refait.
ALTER TABLE approval_request DROP CONSTRAINT approval_request_check;
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}', '168e05', '168e05'), 'CL023', 'même personne');
-- Autre prestataire en session.
SELECT set_config('pe.ar', pg_temp.ok_approval()::text, true);
SELECT pg_temp.op('168a02');
SELECT is(pg_temp.code(format('SELECT record_other_payment_group_loss(%L, %L)',
  current_setting('pe.ar'), gen_random_uuid())), 'P0002', 'autre prestataire : introuvable');
SELECT pg_temp.op();
SELECT is(pg_temp.loss_of('B'), NULL::uuid, 'aucun refus n''a posé de perte');
SELECT is((SELECT count(*)::int FROM other_payment_group_loss), 0, 'aucune preuve restée');

-- L'écriture d'une perte simple d'une autre caisse ne sert pas aussi la perte groupée.
SELECT pg_temp.open('g9', ARRAY['z1:200']);
SELECT pg_temp.shut('g9', 200);
CREATE FUNCTION pg_temp.reuse() RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_ar uuid := pg_temp.ok_approval(); t uuid;
BEGIN
  t := pg_temp.adj('other-payment-group-loss:' || v_ar, 200);
  PERFORM record_other_payment_loss(pg_temp.b('z1'), t);
  PERFORM record_other_payment_group_loss(v_ar, t);
  RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'OK';
EXCEPTION
  WHEN raise_exception THEN RETURN SQLERRM;
  WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.reuse(), 'CL001', 'écriture déjà prise par une perte simple : refusée');
SET ROLE cashless_app;
SELECT is(pg_temp.group_loss('g1', 200, '{B,C}'), 'OK', 'perte groupée de 200, pas 280');
RESET ROLE;
SELECT is(pg_temp.loss_of('B'), pg_temp.loss_of('C'), 'une seule écriture pour les deux');
SELECT is((SELECT amount || '/' || cardinality(other_payment_ids) || '/' || other_method
             FROM other_payment_group_loss), '200/2/WAVE', 'preuve écrite par la base');
SELECT is((SELECT room FROM other_payment_loss_state(pg_temp.s('g1'), 'WAVE')), 80::bigint,
  'écriture groupée comptée une fois : 290 - 10 - 200');
SELECT is(other_payment_loss_room(pg_temp.b('A')), 80::bigint, 'loss_room compte par écriture');
SELECT is(pg_temp.code(format('SELECT record_other_payment_loss(%L, %L)', pg_temp.b('z1'),
  pg_temp.loss_of('B'))), 'CL001', 'l''écriture groupée ne sert pas un achat hors de sa liste');
SELECT is(pg_temp.match('B'), 'CL082', 'un achat couvert ne se rapproche pas');
SELECT is(pg_temp.flush(), 'OK', 'ADJUSTMENT groupé admis au COMMIT');
SELECT is(pg_temp.code($$UPDATE other_payment_group_loss SET amount = 1$$), 'P0001',
  'preuve groupée : ajout seul (mise à jour)');
SELECT is(pg_temp.code($$DELETE FROM other_payment_group_loss$$), 'P0001', 'suppression refusée');
SELECT is(pg_temp.code($$TRUNCATE other_payment_group_loss$$), 'P0001', 'vidage refusé');
-- Un seul achat restant, reste nul.
SELECT pg_temp.open('g2', ARRAY['h1:100']);
SELECT pg_temp.shut('g2', 0);
SELECT is(pg_temp.group_loss('g2', 0, '{h1}'), 'CL082', 'un seul achat, reste nul');
SELECT pg_temp.open('g3', ARRAY['i1:100']);
SELECT pg_temp.shut('g3', 100);
SELECT is(pg_temp.group_loss('g3', 100, '{i1}'), 'CL082', 'un seul achat : refusée');
SELECT pg_temp.open('g8', ARRAY['n1:100']);
SELECT pg_temp.shut('g8', 50);
SELECT is(pg_temp.group_loss('g8', 50, '{n1}'), 'CL082',
  'un seul achat, manque et reste positif : refusée');
SELECT pg_temp.open('g4', ARRAY['j1:100', 'j2:100']);
SELECT pg_temp.shut('g4', 0);
SELECT is(pg_temp.group_loss('g4', 0, '{j1,j2}'), 'CL082', 'reste nul : refusée');
SELECT pg_temp.open('g5', ARRAY['k1:100', 'k2:100', 'k3:100:ORANGE_MONEY']);
SELECT pg_temp.shut('g5', 150);
SELECT is(pg_temp.group_loss('g5', 150, '{k1,k3}'), 'CL082', 'achat d''un autre moyen');
SELECT is(pg_temp.group_loss('g5', 150, '{k1,k2}', p_method => 'CASH'), 'CL023',
  'moyen inconnu');
SELECT is(pg_temp.group_loss('g5', 150, '{k1,k2}'), 'OK', 'montant = reste, plus petit que 200');
SELECT pg_temp.open('g7', ARRAY['m1:100', 'm2:100']);
SELECT pg_temp.shut('g7', 200);
SELECT is(pg_temp.group_loss('g7', 200, '{m1,m2}'), 'CL082', 'sans manque : pas de perte groupée');
SELECT pg_temp.open('g6', ARRAY['l1:100', 'l2:100']);
SELECT is(pg_temp.group_loss('g6', 100, '{l1,l2}'), 'CL082', 'session ouverte : refusée');

-- ===== 3. Droits et structure ==================================================================
SELECT is((SELECT bool_and(c.relrowsecurity AND c.relforcerowsecurity) FROM pg_class c
  WHERE c.relname IN ('other_payment_group_loss', 'other_payment_loss_cancellation')), true,
  'RLS activée et forcée');
SELECT is((SELECT count(*)::int FROM information_schema.role_table_grants
  WHERE table_name IN ('other_payment_group_loss', 'other_payment_loss_cancellation')
    AND grantee LIKE 'cashless\_%'
    AND NOT (grantee = 'cashless_app' AND privilege_type = 'SELECT')),
  0, 'aucun autre droit de table que SELECT à cashless_app');
SET ROLE cashless_app;
SELECT is(pg_temp.code($$INSERT INTO other_payment_group_loss DEFAULT VALUES$$), '42501',
  'cashless_app n''écrit pas la preuve groupée');
SELECT is(pg_temp.code($$INSERT INTO other_payment_loss_cancellation DEFAULT VALUES$$), '42501',
  'ni la preuve d''annulation');
SELECT ok((SELECT count(*) > 0 FROM other_payment_group_loss), 'cashless_app lit les siennes');
SELECT pg_temp.op('168a02');
SELECT is((SELECT count(*)::int FROM other_payment_group_loss), 0, 'RLS : autre prestataire');
SELECT is((SELECT count(*)::int FROM other_payment_loss_state(pg_temp.s('g1'), 'WAVE')), 0,
  'état : rien d''un autre prestataire');
SELECT pg_temp.op();
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
