-- Virement d'un PSP vers la banque (migration 0148, mission MU, lot WP08 ; FR-008 à FR-011,
-- ADR-429) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent, droits de la base.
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
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE ROLE t148_app IN ROLE cashless_app;

-- 1. Données : deux prestataires ; deux événements pour A, un pour B ; administrateurs.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('148a01'), 'OPERATOR', 'Prestataire A 0148', 'SN'),
  (pg_temp.id('148a02'), 'OPERATOR', 'Prestataire B 0148', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
  (pg_temp.id('148b01'), 'ORGANIZER', pg_temp.id('148a01'), 'Organisateur A', 'SN'),
  (pg_temp.id('148b02'), 'ORGANIZER', pg_temp.id('148a02'), 'Organisateur B', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('148d01'), 'SN', 148001, '2026-01-01', 'ORGANIZER');
-- c01, c02, c03 : administrateurs de la plateforme ; c06 : retiré ; c04 : prestataire.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', u
  FROM (VALUES ('148c01', NULL), ('148c02', NULL), ('148c03', NULL), ('148c06', NULL),
               ('148c04', '148a01')) v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL
  FROM unnest(ARRAY['148c01', '148c02', '148c03', '148c06']) u;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
VALUES (pg_temp.id('148c04'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('148a01'), NULL);
UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = pg_temp.id('148c01')
 WHERE user_id = pg_temp.id('148c06');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('148d01'), 'ORGANIZER', 'ORGANIZER'
  FROM (VALUES ('148e01', '148a01', '148b01'), ('148e02', '148a01', '148b01'),
               ('148e03', '148a02', '148b02')) v(e, o, g);

CREATE FUNCTION pg_temp.op(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p)::text, true) $$;
CREATE FUNCTION pg_temp.lg(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.bal(p_event text, p_code text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce(sum(amount), 0)::bigint FROM posting
      WHERE account_id = pg_temp.acc(p_event, p_code) $$;
-- Argent chez le PSP : ajustement à deux personnes contre S-ATTENTE.
CREATE FUNCTION pg_temp.fund(p_event text, p_channel text, p_amount bigint) RETURNS uuid
LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p_event), 'ADJUSTMENT', 'fund:' || p_channel,
    clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc(p_event, 'A-PSP-' || p_channel),
                         'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p_event, 'S-ATTENTE'), 'amount', -p_amount)),
    pg_temp.id(p_event), NULL, pg_temp.id('148c01'), pg_temp.id('148c02'))
$$;
SELECT pg_temp.op('148a02');
SELECT open_event_ledger(pg_temp.id('148e03'));
SELECT open_psp_accounts(pg_temp.lg('148e03'));
SELECT pg_temp.fund('148e03', 'WAVE', 100000);
SELECT pg_temp.op('148a01');
SELECT open_event_ledger(pg_temp.id(e)) FROM unnest(ARRAY['148e01', '148e02']) e;
SELECT open_psp_accounts(pg_temp.lg(e)) FROM unnest(ARRAY['148e01', '148e02']) e;
SELECT pg_temp.fund('148e01', 'WAVE', 100000);
SELECT pg_temp.fund('148e01', 'OM', 100000);
SELECT pg_temp.fund('148e02', 'WAVE', 100000);

-- Demande de virement, décidée par decide_approval_request (p_approve NULL : laissée PENDING).
CREATE FUNCTION pg_temp.req(p_event text, p_channel text, p_amount bigint, p_ref text,
  p_author text DEFAULT '148c01', p_approver text DEFAULT '148c02',
  p_approve boolean DEFAULT true, p_action text DEFAULT 'PSP_SETTLEMENT',
  p_payload jsonb DEFAULT '{}') RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
  SELECT l.operator_id, p_action, l.id, jsonb_build_object('ledger_id', l.id,
           'channel', p_channel, 'amount', p_amount, 'bank_reference', p_ref,
           'scope_type', 'EVENT', 'scope_id', l.scope_id) || p_payload, pg_temp.id(p_author)
    FROM ledger l WHERE l.id = pg_temp.lg(p_event)
  RETURNING id INTO v;
  IF p_approve IS NOT NULL THEN
    PERFORM decide_approval_request(v, pg_temp.id(p_approver), p_approve, 'n');
  END IF;
  RETURN v;
END $$;
-- Écriture du virement, telle que l'API la passe.
CREATE FUNCTION pg_temp.tx(p_event text, p_channel text, p_amount bigint, p_req uuid,
  p_author text DEFAULT '148c01', p_approver text DEFAULT '148c02',
  p_type text DEFAULT 'PSP_SETTLEMENT', p_source text DEFAULT 'BACKOFFICE',
  p_key text DEFAULT NULL) RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p_event), p_type,
    coalesce(p_key, 'psp-settlement:' || p_req), clock_timestamp(), p_source, jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc(p_event, 'A-BANQUE'), 'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p_event, 'A-PSP-' || p_channel),
                         'amount', -p_amount)),
    pg_temp.id(p_event), NULL, pg_temp.id(p_author), pg_temp.id(p_approver))
$$;
-- Demande, écriture et enregistrement, d'un bloc : un refus annule tout.
CREATE FUNCTION pg_temp.settle(p_event text, p_channel text, p_amount bigint, p_ref text,
  p_author text DEFAULT '148c01', p_approver text DEFAULT '148c02') RETURNS text
LANGUAGE plpgsql AS $$
DECLARE r uuid; t uuid;
BEGIN
  r := pg_temp.req(p_event, p_channel, p_amount, p_ref, p_author, p_approver);
  t := pg_temp.tx(p_event, p_channel, p_amount, r, p_author, p_approver);
  PERFORM record_psp_settlement(pg_temp.lg(p_event), p_channel, p_amount, p_ref, r, t);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Enregistrement seul d'une demande et d'une écriture données.
CREATE FUNCTION pg_temp.rec(p_req uuid, p_tx uuid, p_event text DEFAULT '148e01',
  p_channel text DEFAULT 'WAVE', p_amount bigint DEFAULT 1000, p_ref text DEFAULT 'R-104')
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format('SELECT record_psp_settlement(%L, %L, %s, %L, %L, %L)',
    pg_temp.lg(p_event), p_channel, p_amount, p_ref, p_req, p_tx))
$$;
CREATE FUNCTION pg_temp.state() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('/', (SELECT count(*) FROM psp_settlement),
                   (SELECT count(*) FROM journal_transaction), (SELECT count(*) FROM posting),
                   (SELECT count(*) FROM approval_request))
$$;

-- 2. Cas nominal : 100 000 chez le PSP, virement de 60 000.
CREATE TEMP TABLE n AS SELECT pg_temp.req('148e01', 'WAVE', 60000, 'VIR-Abc 001') AS r;
ALTER TABLE n ADD t uuid, ADD s uuid;
UPDATE n SET t = pg_temp.tx('148e01', 'WAVE', 60000, r);
UPDATE n SET s = record_psp_settlement(pg_temp.lg('148e01'), 'WAVE', 60000, 'VIR-Abc 001', r, t);
SELECT is(pg_temp.bal('148e01', 'A-BANQUE'), 60000::bigint, 'banque + 60 000');
SELECT is(pg_temp.bal('148e01', 'A-PSP-WAVE'), 40000::bigint, 'reste 40 000 chez le PSP');
SELECT results_eq(
  $$ SELECT operator_id, ledger_id, channel, amount, bank_reference, approval_request_id,
            transaction_id, created_by, approved_by, created_at IS NOT NULL
       FROM psp_settlement WHERE id = (SELECT s FROM n) $$,
  $$ SELECT pg_temp.id('148a01'), pg_temp.lg('148e01'), 'WAVE', 60000::bigint,
            'VIR-Abc 001', r, t, pg_temp.id('148c01'), pg_temp.id('148c02'), true FROM n $$,
  'ligne complète, auteur et valideur lus dans la demande');

-- 3. Une référence une fois par grand livre et par PSP.
CREATE TEMP TABLE before AS SELECT pg_temp.state() AS s;
SELECT is(pg_temp.settle('148e01', 'WAVE', 1000, x.ref), 'CL103', x.label)
  FROM (VALUES ('VIR-Abc 001', 'référence déjà prise'),
               ('  VIR-Abc 001   ', 'référence avec espaces de bord'),
               ('vir-ABC 001', 'référence en casse différente')) x(ref, label);
SELECT is(pg_temp.state(), (SELECT s FROM before), 'refus : rien n''est écrit');
SELECT is(pg_temp.settle('148e02', 'WAVE', 1000, 'VIR-Abc 001'), 'OK',
  'même référence, autre grand livre');
SELECT is(pg_temp.settle('148e01', 'OM', 1000, 'VIR-Abc 001'), 'OK',
  'même référence, autre PSP');

-- 4. Forme de la référence : ni vide, ni trop longue, ni caractère invisible.
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, x.ref), '23514', 'référence refusée : ' || x.label)
  FROM (VALUES ('', 'vide'), ('   ', 'espaces seuls'), (repeat('a', 201), '201 caractères'),
               (E'VIR-Abc 001\t', 'tabulation'), (E'VIR-Abc 001\n', 'saut de ligne'),
               (E'VIR-Abc 001\u007F', 'contrôle DEL'), (E'VIR-Abc 001\u0085', 'contrôle C1'),
               (E'VIR-Abc\u00A0001', 'espace insécable'), (E'VIR-Abc\u202F001', 'espace fine'),
               (E'VIR-Abc\u2003001', 'cadratin'), (E'VIR-Abc\u3000001', 'espace idéographique'),
               (E'VIR-Abc 001\u200B', 'espace sans chasse'), (E'VIR\u200D-Abc 001', 'liant'),
               (E'VIR-Abc 001\u00AD', 'trait d''union conditionnel'),
               (E'\u202EVIR-Abc 001', 'inversion de sens'), (E'\uFEFFVIR-Abc 001', 'BOM'),
               (E'VIR-Abc 001\u2060', 'liant de mots'),
               (E'VIR-Abc 001\uFE0F', 'sélecteur de variante'),
               (E'VIR-Abc 001\U000E0041', 'étiquette invisible')) x(ref, label);
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, repeat('é', 200)), 'OK', '200 caractères accentués');

-- 5. Deux administrateurs de la plateforme, actifs.
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-41a', '148c04', '148c02'), 'CL041',
  'auteur qui n''est pas de la plateforme');
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-41b', '148c01', '148c04'), 'CL041',
  'valideur qui n''est pas de la plateforme');
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-41c', '148c06', '148c02'), 'CL041',
  'auteur au rôle retiré');
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-41d', '148c01', '148c01'), 'CL023',
  'une seule personne');

-- 6. Montant : jamais au-delà du solde du PSP (compte chaud : post_transaction ne le borne pas).
UPDATE before SET s = pg_temp.state();
SELECT is(pg_temp.settle('148e01', 'WAVE', pg_temp.bal('148e01', 'A-PSP-WAVE') + 1, 'R-007'),
  'CL007', 'solde dépassé d''une unité');
SELECT is(pg_temp.state(), (SELECT s FROM before), 'solde dépassé : rien n''est écrit');
SELECT is(pg_temp.settle('148e01', 'WAVE', pg_temp.bal('148e01', 'A-PSP-WAVE'), 'R-008'), 'OK',
  'exactement le solde');
SELECT is(pg_temp.bal('148e01', 'A-PSP-WAVE'), 0::bigint, 'PSP soldé');
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-009'), 'CL007', 'PSP vide : refus');

-- 7. CL104 : la demande doit être une PSP_SETTLEMENT approuvée, de ce grand livre, identique.
SELECT pg_temp.fund('148e02', 'OM', 100000);
SELECT is(pg_temp.settle('148e02', 'OM', 5000, 'R-ok'), 'OK', 'second grand livre approvisionné');
ALTER TABLE n ADD r2 uuid, ADD t2 uuid;
-- Le PSP de e01 est soldé : réapprovisionné sous une autre clé.
SELECT post_transaction(pg_temp.lg('148e01'), 'ADJUSTMENT', 'fund2', clock_timestamp(),
  'BACKOFFICE', jsonb_build_array(
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-PSP-WAVE'), 'amount', 100000),
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'S-ATTENTE'), 'amount', -100000)),
  pg_temp.id('148e01'), NULL, pg_temp.id('148c01'), pg_temp.id('148c02'));
-- Une écriture juste, à laquelle chaque demande ci-dessous ne convient pas.
CREATE FUNCTION pg_temp.bad_req(p_req uuid, p_label text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE c text; t uuid;
BEGIN
  t := pg_temp.tx('148e01', 'WAVE', 1000, p_req);
  c := pg_temp.rec(p_req, t);
  RETURN is(c, 'CL104', p_label);
END $$;
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-104',
  p_action => 'ADJUSTMENT'), 'demande d''une autre action');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-104', p_approve => NULL),
  'demande non approuvée');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-104', p_approve => false),
  'demande refusée');
SELECT pg_temp.bad_req(pg_temp.req('148e02', 'WAVE', 1000, 'R-104'),
  'demande d''un autre grand livre');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-104',
  p_payload => jsonb_build_object('ledger_id', pg_temp.lg('148e02'))),
  'charge utile : autre grand livre');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'OM', 1000, 'R-104'), 'charge utile : autre PSP');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 999, 'R-104'), 'charge utile : autre montant');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-104',
  p_payload => '{"amount":"1000"}'), 'charge utile : montant en texte');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'R-autre'),
  'charge utile : autre référence');
SELECT pg_temp.bad_req(pg_temp.req('148e01', 'WAVE', 1000, 'r-104'),
  'charge utile : référence à la casse près');
SELECT is(pg_temp.rec(gen_random_uuid(), gen_random_uuid()), 'CL104', 'demande inconnue');
-- Demande de B, écriture et grand livre de A.
SELECT pg_temp.op('148a02');
UPDATE n SET r2 = pg_temp.req('148e03', 'WAVE', 1000, 'R-104',
  p_payload => jsonb_build_object('ledger_id', pg_temp.lg('148e01')));
SELECT pg_temp.op('148a01');
SELECT pg_temp.bad_req((SELECT r2 FROM n), 'demande d''un autre prestataire');
-- Demande déjà exécutée.
UPDATE n SET r2 = pg_temp.req('148e01', 'WAVE', 1000, 'R-104');
UPDATE n SET t2 = pg_temp.tx('148e01', 'WAVE', 1000, r2);
UPDATE approval_request SET status = 'EXECUTED' WHERE id = (SELECT r2 FROM n);
SELECT is(pg_temp.rec(r2, t2), 'CL104', 'demande déjà exécutée') FROM n;

-- 8. CL104 : l'écriture doit être celle de la demande, lue par ses lignes.
CREATE FUNCTION pg_temp.bad_tx(p_label text, p_event text DEFAULT '148e01',
  p_channel text DEFAULT 'WAVE', p_amount bigint DEFAULT 1000,
  p_author text DEFAULT '148c01', p_approver text DEFAULT '148c02',
  p_type text DEFAULT 'PSP_SETTLEMENT', p_source text DEFAULT 'BACKOFFICE',
  p_key text DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
DECLARE c text; r uuid; t uuid;
BEGIN
  r := pg_temp.req('148e01', 'WAVE', 1000, 'R-104');
  t := pg_temp.tx(p_event, p_channel, p_amount, r, p_author, p_approver, p_type, p_source, p_key);
  c := pg_temp.rec(r, t);
  RETURN is(c, 'CL104', p_label);
END $$;
SELECT pg_temp.bad_tx('écriture d''un autre type', p_type => 'CASH_DEPOSIT');
SELECT pg_temp.bad_tx('écriture d''un autre montant', p_amount => 999);
SELECT pg_temp.bad_tx('écriture d''un autre PSP', p_channel => 'OM');
SELECT pg_temp.bad_tx('écriture d''un autre grand livre', p_event => '148e02');
SELECT pg_temp.bad_tx('écriture d''une autre source', p_source => 'BATCH');
SELECT pg_temp.bad_tx('écriture d''un autre auteur', p_author => '148c03');
SELECT pg_temp.bad_tx('écriture d''un autre valideur', p_approver => '148c03');
SELECT pg_temp.bad_tx('clé d''écriture d''une autre demande', p_key => 'autre');
SELECT is(pg_temp.rec(pg_temp.req('148e01', 'WAVE', 1000, 'R-104'), gen_random_uuid()), 'CL104',
  'écriture inconnue');
-- Une ligne de plus : débit et crédit justes, plus deux lignes étrangères.
UPDATE n SET r2 = pg_temp.req('148e01', 'WAVE', 1000, 'R-104');
UPDATE n SET t2 = post_transaction(pg_temp.lg('148e01'), 'PSP_SETTLEMENT',
  'psp-settlement:' || r2, clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-BANQUE'), 'amount', 1000),
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-PSP-WAVE'), 'amount', -1000),
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-BANQUE'), 'amount', 5),
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-PSP-OM'), 'amount', -5)),
  pg_temp.id('148e01'), NULL, pg_temp.id('148c01'), pg_temp.id('148c02'));
SELECT is(pg_temp.rec(r2, t2), 'CL104', 'écriture à plus de deux lignes') FROM n;
-- Le PSP est crédité du bon montant, mais la banque n'est pas débitée.
UPDATE n SET r2 = pg_temp.req('148e01', 'WAVE', 1000, 'R-104');
UPDATE n SET t2 = post_transaction(pg_temp.lg('148e01'), 'PSP_SETTLEMENT',
  'psp-settlement:' || r2, clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'S-ATTENTE'), 'amount', 1000),
    jsonb_build_object('account_id', pg_temp.acc('148e01', 'A-PSP-WAVE'), 'amount', -1000)),
  pg_temp.id('148e01'), NULL, pg_temp.id('148c01'), pg_temp.id('148c02'));
SELECT is(pg_temp.rec(r2, t2), 'CL104', 'écriture qui ne débite pas la banque') FROM n;

-- 9. Une demande et une écriture servent une fois.
SELECT is(pg_temp.rec(r, t, '148e01', 'WAVE', 60000, 'VIR-Abc 001'), 'CL104',
  'demande rejouée') FROM n;
UPDATE n SET r2 = pg_temp.req('148e01', 'WAVE', 1000, 'R-deux');
UPDATE n SET t2 = pg_temp.tx('148e01', 'WAVE', 1000, r2);
SELECT is(pg_temp.rec(r2, t2, p_ref => 'R-deux'), 'OK', 'premier enregistrement') FROM n;
SELECT is(pg_temp.rec(r2, t2, p_ref => 'R-deux'), 'CL104', 'second appel identique') FROM n;
SELECT is((SELECT count(*)::int FROM pg_indexes WHERE tablename = 'psp_settlement'
            AND indexdef ~ 'UNIQUE' AND indexname <> 'psp_settlement_pkey'), 3,
  'trois index uniques');

-- 10. Grand livre : périmètre, verrou.
SELECT is(pg_temp.rec(r2, t2, '148e03'), 'P0002', 'grand livre d''un autre prestataire') FROM n;
UPDATE ledger SET status = 'LOCKED' WHERE id = pg_temp.lg('148e02');
SELECT is(pg_temp.settle('148e02', 'WAVE', 1, 'R-lock'), 'CL003', 'grand livre verrouillé');

-- 11. Immuable, même pour le propriétaire.
SELECT is(pg_temp.code('UPDATE psp_settlement SET amount = amount'), 'P0001', 'UPDATE refusé');
SELECT is(pg_temp.code('DELETE FROM psp_settlement'), 'P0001', 'DELETE refusé');
SELECT is(pg_temp.code('TRUNCATE psp_settlement'), 'P0001', 'TRUNCATE refusé');
-- Contraintes de la table, hors fonction (propriétaire).
CREATE FUNCTION pg_temp.raw(p_set text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r uuid; t uuid; v psp_settlement;
BEGIN
  r := pg_temp.req('148e01', 'WAVE', 1, 'R-raw');
  t := pg_temp.tx('148e01', 'WAVE', 1, r);
  SELECT * INTO v FROM psp_settlement WHERE ledger_id = pg_temp.lg('148e01')
    ORDER BY created_at LIMIT 1;
  v := jsonb_populate_record(v, jsonb_build_object('id', gen_random_uuid(),
    'approval_request_id', r, 'transaction_id', t, 'bank_reference', 'R-raw',
    'ledger_id', pg_temp.lg('148e01')) || p_set::jsonb);
  INSERT INTO psp_settlement SELECT (v).*;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.raw(jsonb_build_object('approved_by', pg_temp.id('148c01'))::text), '23514',
  'auteur = valideur refusé par la table');
SELECT is(pg_temp.raw('{"amount":0}'), '23514', 'montant nul refusé par la table');
SELECT is(pg_temp.raw((SELECT jsonb_build_object('transaction_id', t)::text FROM n)), '23505',
  'écriture déjà rattachée refusée par la table');
SELECT is(pg_temp.raw((SELECT jsonb_build_object('approval_request_id', r)::text FROM n)), '23505',
  'demande déjà exécutée refusée par la table');
SELECT is(pg_temp.raw(jsonb_build_object('ledger_id', pg_temp.lg('148e02'))::text), '23503',
  'écriture d''un autre grand livre refusée par la table');

-- 12. Droits : cashless_app lit et appelle la fonction ; les autres rôles n'ont rien.
SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
            WHERE oid = 'psp_settlement'::regclass), 'RLS activée et forcée');
SELECT is((SELECT string_agg(r.rolname || ' ' || p, ', ' ORDER BY r.rolname, p) FROM pg_roles r,
             unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES',
                          'TRIGGER']) p
            WHERE r.rolname LIKE 'cashless%' AND NOT r.rolsuper
              AND has_table_privilege(r.oid, 'psp_settlement', p)),
  'cashless_app SELECT', 'table : SELECT à cashless_app seul');
SELECT is((SELECT count(*)::int FROM pg_attribute a, pg_roles r,
                  unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
            WHERE a.attrelid = 'psp_settlement'::regclass AND a.attnum > 0
              AND r.rolname LIKE 'cashless%' AND r.rolname <> 'cashless_app' AND NOT r.rolsuper
              AND has_column_privilege(r.oid, a.attrelid, a.attnum, p)), 0,
  'aucun droit de colonne pour un autre rôle');
SELECT is((SELECT string_agg(r.rolname, ', ' ORDER BY r.rolname) FROM pg_roles r
            WHERE r.rolname LIKE 'cashless%' AND NOT r.rolsuper AND has_function_privilege(r.oid,
              'record_psp_settlement(uuid,text,bigint,text,uuid,uuid)', 'EXECUTE')),
  'cashless_app', 'fonction : EXECUTE à cashless_app seul');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=public, pg_temp'] FROM pg_proc
            WHERE proname = 'record_psp_settlement'), 'SECURITY DEFINER, search_path figé');

UPDATE n SET r2 = pg_temp.req('148e01', 'WAVE', 2, 'R-app');
UPDATE n SET t2 = pg_temp.tx('148e01', 'WAVE', 2, r2);
GRANT SELECT ON n TO PUBLIC;
CREATE TEMP TABLE l AS SELECT pg_temp.lg('148e01') AS lg;
GRANT SELECT ON l TO PUBLIC;
SET LOCAL SESSION AUTHORIZATION t148_app;
SELECT is(pg_temp.code(format('SELECT record_psp_settlement(%L, ''WAVE'', 2, ''R-app'', %L, %L)',
    lg, r2, t2)), 'OK', 'cashless_app enregistre par la fonction') FROM n, l;
SELECT ok((SELECT count(*) > 0 FROM psp_settlement), 'le prestataire lit ses virements');
SELECT is(pg_temp.code('INSERT INTO psp_settlement SELECT * FROM psp_settlement'), '42501',
  'insertion directe refusée');
SELECT is(pg_temp.code('UPDATE psp_settlement SET amount = 1'), '42501', 'UPDATE direct refusé');
SELECT is(pg_temp.code('DELETE FROM psp_settlement'), '42501', 'DELETE direct refusé');
-- Mêmes refus que les parties 5 et 6, toute la chaîne (demande, décision, écriture, enregistrement)
-- sous le rôle applicatif ; le premier cas, accepté, prouve que ce rôle va au bout.
SELECT is(session_user::text, 't148_app', 'refus suivants joués sous le rôle applicatif');
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-app-ok'), 'OK',
  'cashless_app : virement à deux administrateurs accepté');
SELECT set_config('t148.avant', pg_temp.state(), true);
SELECT is(pg_temp.settle('148e01', 'WAVE', 1, 'R-app-' || x.n, x.author, x.approver), x.code,
          'cashless_app : ' || x.label)
  FROM (VALUES (1, '148c04', '148c02', 'CL041', 'auteur qui n''est pas de la plateforme'),
               (2, '148c01', '148c04', 'CL041', 'valideur qui n''est pas de la plateforme'),
               (3, '148c06', '148c02', 'CL041', 'auteur au rôle retiré'),
               (4, '148c01', '148c01', 'CL023', 'une seule personne'))
       x(n, author, approver, code, label);
SELECT is(pg_temp.settle('148e01', 'WAVE', pg_temp.bal('148e01', 'A-PSP-WAVE') + 1, 'R-app-5'),
  'CL007', 'cashless_app : solde dépassé d''une unité');
SELECT is(pg_temp.state(), current_setting('t148.avant'), 'cashless_app : refus, rien n''est écrit');
SELECT set_config('app.operator_id', '00000000-0000-0000-0000-000000148a02', true);
SELECT is((SELECT count(*)::int FROM psp_settlement), 0, 'un autre prestataire ne lit rien');
SELECT is(pg_temp.code(format('SELECT record_psp_settlement(%L, ''WAVE'', 2, ''R-app'', %L, %L)',
    lg, r2, t2)), 'P0002', 'un autre prestataire n''écrit rien') FROM n, l;
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.code(format('SELECT record_psp_settlement(%L, ''WAVE'', 2, ''R-app'', %L, %L)',
    lg, r2, t2)), 'P0002', 'sans prestataire de session : refus') FROM n, l;
RESET SESSION AUTHORIZATION;

SELECT * FROM finish();
ROLLBACK;
