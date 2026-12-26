-- Justificatif détaillé d'un versement refait après un échec (vue
-- operator_payout_justification_detail, mission MU, lot WP07, T083 ; ADR-431, OP-N389) — pgTAP,
-- écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : versement, droits de lecture.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE ROLE t431_app IN ROLE cashless_app;
CREATE ROLE t431_plat IN ROLE cashless_platform;

-- 1. Données : un prestataire, un événement réglé, trois administrateurs de la plateforme.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('431a01'), 'OPERATOR', 'Prestataire 0431', 'SN'),
  (pg_temp.id('431a02'), 'OPERATOR', 'Autre prestataire 0431', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('431b01'), 'ORGANIZER', pg_temp.id('431a01'), 'Organisateur 0431', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('431d01'), 'SN', 431001, '2026-01-01', 'ORGANIZER');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', u
  FROM (VALUES ('431c01', NULL), ('431c02', NULL), ('431c03', NULL), ('431c04', '431a01'),
               ('431c05', '431a01')) v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
  (pg_temp.id('431c01'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('431c02'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('431c03'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('431c04'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('431a01'), NULL),
  (pg_temp.id('431c05'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('431b01'), NULL);
SELECT set_config('app.operator_id', pg_temp.id('431a01')::text, true);
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- montage (annulé par ROLLBACK)
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, ends_at)
VALUES (pg_temp.id('431e01'), pg_temp.id('431a01'), pg_temp.id('431b01'), 'Événement 0431', 'XOF',
        'Africa/Dakar', pg_temp.id('431d01'), 'ORGANIZER', 'ORGANIZER', 'SETTLING',
        '2026-01-02 22:00+00');
INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
SELECT pg_temp.id('431a01'), pg_temp.id('431e01'), x, 'NOT_APPLICABLE', pg_temp.id('431c04')
  FROM unnest(ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES', 'OPERATOR_FEE',
                    'PLATFORM_FEE']) x;
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
                                  changed_at)
VALUES (pg_temp.id('431a01'), pg_temp.id('431e01'), 'RECONCILING', 'SETTLING',
        pg_temp.id('431c04'), '2026-01-02 23:00+00');
SELECT open_event_ledger(pg_temp.id('431e01'));
CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id('431e01') $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
-- Ajustement à deux personnes : p_code est crédité de p_amount (droit), contre S-ATTENTE.
CREATE FUNCTION pg_temp.fund(p_code text, p_amount bigint, p_key text) RETURNS void
LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(), 'ADJUSTMENT', p_key, clock_timestamp(), 'BACKOFFICE',
    jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc('S-ATTENTE'), 'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p_code), 'amount', -p_amount)),
    pg_temp.id('431e01'), NULL, pg_temp.id('431c04'), pg_temp.id('431c05'))
$$;
-- Versements dans l'ordre de leur préparation (nommés au fil de l'eau).
CREATE TEMP TABLE po (name text PRIMARY KEY, id uuid);
CREATE FUNCTION pg_temp.prepare(p_name text) RETURNS void LANGUAGE sql AS $$
  SELECT ops_prepare_due_payouts(NULL);
  INSERT INTO po SELECT p_name, id FROM payout
   WHERE ledger_id = pg_temp.lg() AND id NOT IN (SELECT id FROM po)
$$;
CREATE FUNCTION pg_temp.pid(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM po WHERE name = p $$;
CREATE FUNCTION pg_temp.validate(p text) RETURNS text LANGUAGE sql AS $$
  SELECT (validate_payout(pg_temp.pid(p), pg_temp.id('431c01'))).status
$$;
CREATE FUNCTION pg_temp.settle(p text, p_outcome text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r payout;
BEGIN
  r := enter_payout_result(pg_temp.pid(p), p_outcome,
         CASE p_outcome WHEN 'CONFIRMED' THEN 'R' END,
         CASE p_outcome WHEN 'FAILED' THEN 'refus banque' END, pg_temp.id('431c02'));
  RETURN (validate_payout_result(pg_temp.pid(p), r.result_entry_no, pg_temp.id('431c03'))).status;
END $$;
-- Lignes d'un versement : « compte montant », dans l'une ou l'autre vue.
CREATE FUNCTION pg_temp.lines(p_view regclass, p text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  EXECUTE format('SELECT string_agg(account_code || '' '' || amount, '', ''
                    ORDER BY account_code, amount) FROM %s WHERE payout_id = $1', p_view)
     INTO r USING pg_temp.pid(p);
  RETURN r;
END $$;
CREATE FUNCTION pg_temp.base(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT pg_temp.lines('operator_payout_justification', p) $$;
CREATE FUNCTION pg_temp.detail(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT pg_temp.lines('operator_payout_justification_detail', p) $$;
CREATE FUNCTION pg_temp.written(p text) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(a.code || ' ' || pg.amount, ', ' ORDER BY a.code)
    FROM payout x JOIN posting pg ON pg.transaction_id = x.initiated_tx_id
    JOIN account a ON a.id = pg.account_id
   WHERE x.id = pg_temp.pid(p)
$$;
-- Versements dont un total diffère : vue actuelle, vue de détail, montant.
CREATE FUNCTION pg_temp.gaps() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(n.name, ',') FROM po n JOIN payout x ON x.id = n.id
   WHERE x.amount IS DISTINCT FROM
           (SELECT sum(amount) FROM operator_payout_justification WHERE payout_id = x.id)
      OR x.amount IS DISTINCT FROM
           (SELECT sum(amount) FROM operator_payout_justification_detail WHERE payout_id = x.id)
$$;
CREATE FUNCTION pg_temp.same(p text) RETURNS boolean LANGUAGE sql AS $$
  SELECT NOT EXISTS (
    (SELECT * FROM operator_payout_justification WHERE payout_id = pg_temp.pid(p)
     EXCEPT ALL SELECT * FROM operator_payout_justification_detail)
    UNION ALL
    (SELECT * FROM operator_payout_justification_detail WHERE payout_id = pg_temp.pid(p)
     EXCEPT ALL SELECT * FROM operator_payout_justification))
    AND pg_temp.base(p) IS NOT NULL
$$;

SELECT pg_temp.fund('L-OPE-CASSE', 700, 'f1');
SELECT pg_temp.fund('L-ORG-PLACE', 300, 'f2');
SELECT pg_temp.fund('L-PLT-REDEV', 50, 'f3');
SELECT pg_temp.fund('A-BANQUE', -20000, 'bank');

-- 2. Aucun échec : lignes identiques.
SELECT pg_temp.prepare('p1');
SELECT ok(pg_temp.same('p1'), 'sans échec, préparé : lignes identiques');
SELECT is(pg_temp.gaps(), NULL, 'sans échec, préparé : totaux égaux');
SELECT block_payout(pg_temp.pid('p1'), 'x', pg_temp.id('431c01'));
SELECT ok(pg_temp.same('p1'), 'sans échec, bloqué : lignes identiques');
SELECT unblock_payout(pg_temp.pid('p1'), pg_temp.id('431c01'));
SELECT is(pg_temp.validate('p1'), 'INITIATED', 'p1 validé');
SELECT ok(pg_temp.same('p1'), 'sans échec, engagé : lignes identiques');

-- 3. Un échec.
SELECT is(pg_temp.settle('p1', 'FAILED'), 'FAILED', 'p1 échoué');
SELECT ok(pg_temp.same('p1'), 'le versement échoué garde ses lignes');
SELECT pg_temp.prepare('p2');
SELECT is(pg_temp.base('p2'), 'L-OPE-VERS 1000', 'vue actuelle : le recrédit tient en une ligne');
SELECT is(pg_temp.detail('p2'), 'L-OPE-CASSE 700, L-ORG-PLACE 300',
  'un échec, préparé : lignes du versement échoué');
SELECT is((SELECT string_agg(party_kind::text || ' ' || party_id::text, ', ' ORDER BY account_code)
             FROM operator_payout_justification_detail WHERE payout_id = pg_temp.pid('p2')),
  'OPERATOR ' || pg_temp.id('431a01') || ', ORGANIZER ' || pg_temp.id('431b01'),
  'un échec : le détail par partie est celui d''origine');
SELECT block_payout(pg_temp.pid('p2'), 'x', pg_temp.id('431c01'));
SELECT is(pg_temp.detail('p2'), 'L-OPE-CASSE 700, L-ORG-PLACE 300', 'un échec, bloqué');
SELECT unblock_payout(pg_temp.pid('p2'), pg_temp.id('431c01'));
SELECT is(pg_temp.gaps(), NULL, 'un échec, préparé : totaux égaux');
SELECT is(pg_temp.validate('p2'), 'INITIATED', 'p2 validé');
SELECT is(pg_temp.written('p2'), 'L-OPE-VERS 1000, L-VERS-ENCOURS -1000',
  'écritures de validation du versement refait : inchangées');
SELECT is(pg_temp.detail('p2'), 'L-OPE-CASSE 700, L-ORG-PLACE 300', 'un échec, engagé');
SELECT is(pg_temp.gaps(), NULL, 'un échec, engagé : totaux égaux');

-- 4. Deux échecs, puis de nouveaux droits arrivés entre-temps.
SELECT is(pg_temp.settle('p2', 'FAILED'), 'FAILED', 'p2 échoué');
SELECT pg_temp.fund('L-ORG-PLACE', 25, 'f4');
SELECT pg_temp.prepare('p3');
SELECT is(pg_temp.base('p3'), 'L-OPE-VERS 1000, L-ORG-PLACE 25',
  'vue actuelle après deux échecs');
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 700, L-ORG-PLACE 325',
  'deux échecs et nouveaux droits, préparé');
SELECT pg_temp.fund('L-OPE-CASSE', 10, 'f5');
SELECT ops_prepare_due_payouts(NULL);
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 710, L-ORG-PLACE 325',
  'droits arrivés après la préparation : montant relu');
-- Mouvement de L-OPE-VERS qui ne vient pas d'un échec : il reste une ligne.
SELECT pg_temp.fund('L-OPE-VERS', -40, 'f6');
SELECT ops_prepare_due_payouts(NULL);
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 710, L-OPE-VERS -40, L-ORG-PLACE 325',
  'seule la part venue d''un échec est remplacée');
SELECT is(pg_temp.gaps(), NULL, 'deux échecs, préparé : totaux égaux');
SELECT block_payout(pg_temp.pid('p3'), 'x', pg_temp.id('431c01'));
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 710, L-OPE-VERS -40, L-ORG-PLACE 325',
  'deux échecs, bloqué');
SELECT unblock_payout(pg_temp.pid('p3'), pg_temp.id('431c01'));
SELECT is(pg_temp.validate('p3'), 'INITIATED', 'p3 validé');
SELECT is(pg_temp.written('p3'),
  'L-OPE-CASSE 10, L-OPE-VERS 960, L-ORG-PLACE 25, L-VERS-ENCOURS -995',
  'écritures de validation après deux échecs : inchangées');
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 710, L-OPE-VERS -40, L-ORG-PLACE 325',
  'deux échecs, engagé');
SELECT is(pg_temp.detail('p2'), 'L-OPE-CASSE 700, L-ORG-PLACE 300',
  'un versement échoué lui-même refait garde le détail');

-- 5. Un versement confirmé solde les échecs qui le précèdent.
SELECT is(pg_temp.settle('p3', 'CONFIRMED'), 'CONFIRMED', 'p3 confirmé');
SELECT is(pg_temp.detail('p3'), 'L-OPE-CASSE 710, L-OPE-VERS -40, L-ORG-PLACE 325',
  'confirmé : le détail reste');
SELECT pg_temp.fund('L-ORG-PLACE', 80, 'f7');
SELECT pg_temp.prepare('p4');
SELECT ok(pg_temp.same('p4'), 'après un versement confirmé : rien des échecs passés');
SELECT is(pg_temp.gaps(), NULL, 'tous les versements : totaux égaux');

-- Échec après un versement confirmé : seules les lignes de cet échec reviennent.
SELECT is(pg_temp.validate('p4'), 'INITIATED', 'p4 validé');
SELECT is(pg_temp.settle('p4', 'FAILED'), 'FAILED', 'p4 échoué');
SELECT pg_temp.prepare('p5');
SELECT is(pg_temp.base('p5'), 'L-OPE-VERS 80', 'vue actuelle après un échec post-confirmation');
SELECT is(pg_temp.detail('p5'), 'L-ORG-PLACE 80',
  'échec après un versement confirmé : rien des échecs soldés');

-- Second grand livre du même prestataire : les échecs du premier n'y paraissent pas.
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, ends_at)
VALUES (pg_temp.id('431e02'), pg_temp.id('431a01'), pg_temp.id('431b01'), 'Second 0431', 'XOF',
        'Africa/Dakar', pg_temp.id('431d01'), 'ORGANIZER', 'ORGANIZER', 'SETTLING',
        '2026-01-02 22:00+00');
INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
SELECT pg_temp.id('431a01'), pg_temp.id('431e02'), x, 'NOT_APPLICABLE', pg_temp.id('431c04')
  FROM unnest(ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES', 'OPERATOR_FEE',
                    'PLATFORM_FEE']) x;
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
                                  changed_at)
VALUES (pg_temp.id('431a01'), pg_temp.id('431e02'), 'RECONCILING', 'SETTLING',
        pg_temp.id('431c04'), '2026-01-02 23:00+00');
SELECT open_event_ledger(pg_temp.id('431e02'));
CREATE FUNCTION pg_temp.lg2() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id('431e02') $$;
SELECT post_transaction(pg_temp.lg2(), 'ADJUSTMENT', 'g1', clock_timestamp(), 'BACKOFFICE',
  jsonb_build_array(
    jsonb_build_object('account_id', a.id, 'amount', 11),
    jsonb_build_object('account_id', b.id, 'amount', -11)),
  pg_temp.id('431e02'), NULL, pg_temp.id('431c04'), pg_temp.id('431c05'))
  FROM account a, account b
 WHERE a.ledger_id = pg_temp.lg2() AND a.code = 'S-ATTENTE'
   AND b.ledger_id = pg_temp.lg2() AND b.code = 'L-ORG-PLACE';
SELECT ops_prepare_due_payouts(NULL);
SELECT is((SELECT string_agg(j.account_code || ' ' || j.amount, ', ' ORDER BY j.account_code)
             FROM operator_payout_justification_detail j WHERE j.ledger_id = pg_temp.lg2()),
  'L-ORG-PLACE 11', 'second grand livre : aucun échec du premier');
SELECT is(pg_temp.detail('p5'), 'L-ORG-PLACE 80', 'premier grand livre inchangé par le second');
-- Deux échecs de suite, le second portant un droit nouveau : le premier versement ne change pas.
INSERT INTO po SELECT 'q1', id FROM payout WHERE ledger_id = pg_temp.lg2();
SELECT is(pg_temp.validate('q1'), 'INITIATED', 'q1 validé');
SELECT is(pg_temp.settle('q1', 'FAILED'), 'FAILED', 'q1 échoué');
SELECT post_transaction(pg_temp.lg2(), 'ADJUSTMENT', 'g2', clock_timestamp(), 'BACKOFFICE',
  jsonb_build_array(
    jsonb_build_object('account_id', a.id, 'amount', 5),
    jsonb_build_object('account_id', b.id, 'amount', -5)),
  pg_temp.id('431e02'), NULL, pg_temp.id('431c04'), pg_temp.id('431c05'))
  FROM account a, account b
 WHERE a.ledger_id = pg_temp.lg2() AND a.code = 'S-ATTENTE'
   AND b.ledger_id = pg_temp.lg2() AND b.code = 'L-ORG-PLACE';
SELECT ops_prepare_due_payouts(NULL);
INSERT INTO po SELECT 'q2', id FROM payout
 WHERE ledger_id = pg_temp.lg2() AND id <> pg_temp.pid('q1');
SELECT is(pg_temp.detail('q2'), 'L-ORG-PLACE 16', 'q2 : le droit de q1 et le nouveau');
SELECT is(pg_temp.validate('q2'), 'INITIATED', 'q2 validé');
SELECT is(pg_temp.settle('q2', 'FAILED'), 'FAILED', 'q2 échoué');
SELECT is(pg_temp.detail('q1'), 'L-ORG-PLACE 11',
  'premier versement inchangé après l''échec du second');
SELECT is(pg_temp.gaps(), NULL, 'après second échec et second grand livre : totaux égaux');

-- 6. Lecteurs, droits, cloisonnement : ceux de la vue actuelle.
SELECT is((SELECT array_agg(attname || ':' || format_type(atttypid, atttypmod) ORDER BY attnum)
             FROM pg_attribute
            WHERE attrelid = 'operator_payout_justification_detail'::regclass AND attnum > 0),
  (SELECT array_agg(attname || ':' || format_type(atttypid, atttypmod) ORDER BY attnum)
     FROM pg_attribute WHERE attrelid = 'operator_payout_justification'::regclass AND attnum > 0),
  'mêmes colonnes, même ordre');
SELECT results_eq(
  $$ SELECT reloptions::text, relowner, relacl::text FROM pg_class
      WHERE oid = 'operator_payout_justification_detail'::regclass $$,
  $$ SELECT reloptions::text, relowner, relacl::text FROM pg_class
      WHERE oid = 'operator_payout_justification'::regclass $$,
  'mêmes options (security_invoker), même propriétaire, mêmes droits');
GRANT SELECT ON po TO PUBLIC;
SET LOCAL SESSION AUTHORIZATION t431_app;
SELECT is((SELECT count(*)::int FROM operator_payout_justification_detail
            WHERE payout_id = pg_temp.pid('p2')), 2, 'le prestataire lit son détail');
SELECT set_config('app.operator_id', pg_temp.id('431a02')::text, true);
SELECT is((SELECT count(*)::int FROM operator_payout_justification_detail), 0,
  'un autre prestataire ne lit rien');
SELECT ok(NOT has_table_privilege('operator_payout_justification_detail',
                                 'INSERT, UPDATE, DELETE, TRUNCATE'), 'lecture seule');
RESET SESSION AUTHORIZATION;
SET LOCAL SESSION AUTHORIZATION t431_plat;
SELECT is(pg_temp.code($$SELECT * FROM operator_payout_justification_detail$$), '42501',
  'cashless_platform ne lit pas la vue');
SELECT is((SELECT string_agg(account_code || ' ' || amount, ', ' ORDER BY account_code)
             FROM operator_payout_justification_for_platform(pg_temp.id('431a01'),
                    pg_temp.id('431e01')) WHERE payout_id = pg_temp.pid('p2')),
  'L-OPE-CASSE 700, L-ORG-PLACE 300', 'la plateforme lit le détail');
SELECT is((SELECT count(*)::int FROM operator_payout_justification_for_platform(
            pg_temp.id('431a02'), pg_temp.id('431e01'))), 0,
  'la plateforme : rien sous un autre prestataire');
RESET SESSION AUTHORIZATION;

SELECT * FROM finish();
ROLLBACK;
