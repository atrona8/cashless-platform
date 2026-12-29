-- Écriture de versement liée à son ordre (migration 0164 ; mission AL, lot WP23 ; ADR-448,
-- ADR-449) : pgTAP, écrit à la main. Les ordres discordants sont forgés par le PROPRIÉTAIRE (le
-- rôle applicatif n'écrit pas `payout`) ; les attaques sous `cashless_app` sont jouées avec COMMIT
-- par apps/api/test/integration/payouts/payout-entry-guard.spec.ts.
-- Lancer : pg_prove -d <base> tests/tests_al_payout_entry.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;

INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
CREATE FUNCTION pg_temp.plt() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT id FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1 $$;
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('164a01'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('164a02'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('164b01'), 'ORGANIZER', pg_temp.id('164a01'), 'Organisateur A'),
 (pg_temp.id('164b02'), 'ORGANIZER', pg_temp.id('164a02'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('164d01'), 'SN', 850164, '2019-01-01', 'LEGAL_ACCOUNT');
-- Événement A terminé depuis longtemps : la date d'ouverture de la créance du guichet est passée.
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, starts_at, ends_at)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('164d01'), 'ORGANIZER', '2020-01-01', '2020-01-02'
  FROM (VALUES ('164e01', '164a01', '164b01'), ('164e02', '164a01', '164b01'),
               ('164e03', '164a02', '164b02')) v(e, o, g);
-- Deux administrateurs de la plateforme : saisie puis validation d'un résultat.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), NULL, 'https://idp.test', 's' || u, u || '@test', u
  FROM unnest(ARRAY['164f03', '164f04']) u;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL
  FROM unnest(ARRAY['164f03', '164f04']) u;
SELECT set_config('app.operator_id', pg_temp.id('164a02')::text, true);
SELECT open_event_ledger(pg_temp.id('164e03'));
SELECT set_config('app.operator_id', pg_temp.id('164a01')::text, true);
SELECT open_event_ledger(pg_temp.id('164e01'));
SELECT open_event_ledger(pg_temp.id('164e02'));

CREATE TEMP TABLE fx AS
SELECT (SELECT id FROM ledger WHERE scope_id = pg_temp.id('164e01')) AS la,
       (SELECT id FROM ledger WHERE scope_id = pg_temp.id('164e02')) AS lx,
       (SELECT id FROM ledger WHERE scope_id = pg_temp.id('164e03')) AS lb;
INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side, allow_negative,
                     owner_party_id)
SELECT pg_temp.id('164a01'), la, c, 'ASSET', 'PSP', 'D', true, pg_temp.plt()
  FROM fx, (VALUES ('A-PSP-WAVE'), ('A-PSP-OM')) v(c);
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT id FROM account WHERE ledger_id = (SELECT la FROM fx) AND code = p_code $$;
-- « CODE:montant CODE:montant » vers les lignes de post_transaction (montant > 0 : débit).
CREATE FUNCTION pg_temp.lines(p text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_agg(jsonb_build_object('account_id', pg_temp.acc(split_part(x, ':', 1)),
                                      'amount', split_part(x, ':', 2)::bigint) ORDER BY o)
    FROM unnest(string_to_array(p, ' ')) WITH ORDINALITY t(x, o) $$;
CREATE FUNCTION pg_temp.post(p_type text, p_key text, p_lines text, p_by text DEFAULT '164f01',
  p_appr text DEFAULT '164f02', p_source text DEFAULT 'BACKOFFICE', p_reverses uuid DEFAULT NULL)
RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction((SELECT la FROM fx), p_type, p_key, clock_timestamp(), p_source,
    pg_temp.lines(p_lines), pg_temp.id('164e01'), p_reverses, pg_temp.id(p_by),
    pg_temp.id(p_appr)) $$;

-- Joue `p_sql`, force le contrôle différé, rend « OK » ou le refus, puis ANNULE tout.
CREATE FUNCTION pg_temp.verdict(p_sql text, p_all boolean DEFAULT false) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
    IF p_all THEN SET CONSTRAINTS ALL IMMEDIATE;
    ELSE SET CONSTRAINTS payout_entry_guard IMMEDIATE; END IF;
    RAISE EXCEPTION USING ERRCODE = 'P9999', MESSAGE = 'OK';
  EXCEPTION
    WHEN sqlstate 'P9999' THEN RETURN 'OK';
    WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
  END;
END $$;
CREATE FUNCTION pg_temp.code(p_sql text, p_all boolean DEFAULT false) RETURNS text
LANGUAGE sql AS $$ SELECT split_part(pg_temp.verdict(p_sql, p_all), ' ', 1) $$;

-- Droits et argent, écrits sans les déclencheurs de preuve (ADJUSTMENT) : montage seulement.
SET LOCAL session_replication_role = replica;
SELECT pg_temp.post('ADJUSTMENT', 'f:' || c, 'S-ATTENTE:100000 ' || c || ':-100000')
  FROM unnest(ARRAY['L-PLT-VERS', 'L-LEGAL-CASSE', 'L-ORG-PLACE']) c;
SELECT pg_temp.post('ADJUSTMENT', 'f:' || c, c || ':500000 S-ATTENTE:-500000')
  FROM unnest(ARRAY['A-BANQUE', 'A-PSP-WAVE']) c;
SET LOCAL session_replication_role = origin;

-- ===== Droits et index
SELECT ok(NOT has_function_privilege(r, f, 'EXECUTE'), f || ' : non exécutable par ' || r)
  FROM unnest(ARRAY['cashless_app', 'cashless_platform', 'cashless_maint', 'cashless_edge']) r,
       unnest(ARRAY['payout_entry_defer()', 'payout_entry_commit()']) f;
SELECT has_index('payout', i, i) FROM unnest(ARRAY['payout_initiated_tx_idx',
  'payout_settled_tx_idx']) i;

-- ===== PAYOUT_INITIATED : ordre forgé par le propriétaire, une discordance à la fois
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
SELECT pg_temp.id('164c0' || n), pg_temp.id('164a01'), 'PAYOUT', (SELECT la FROM fx), '{}',
       pg_temp.id('164f01')
  FROM generate_series(1, 3) n;
UPDATE approval_request SET status = 'APPROVED', decided_by = pg_temp.id('164f02'),
  decided_at = now() WHERE id IN (pg_temp.id('164c01'), pg_temp.id('164c02'), pg_temp.id('164c03'));

-- Colonnes de l'ordre remplaçables une par une.
CREATE FUNCTION pg_temp.order_sql(p_key text, p jsonb DEFAULT '{}') RETURNS text LANGUAGE sql AS $f$
  SELECT format($q$INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method,
      status, msisdn, initiated_by, approved_by, initiated_tx_id, approval_request_id,
      origin_account_id, prepared_by_system)
    SELECT %L, %L, pg_temp.plt(), %s, 'WAVE', 'INITIATED', '+221770000001', %L, %L, t.id, %L, %L, %L
      FROM journal_transaction t WHERE t.idempotency_key = %L$q$,
    coalesce(p ->> 'operator', pg_temp.id('164a01')::text),
    coalesce(p ->> 'ledger', (SELECT la FROM fx)::text),
    coalesce(p ->> 'amount', '1000'),
    coalesce(p ->> 'by', pg_temp.id('164f01')::text),
    coalesce(p ->> 'approver', pg_temp.id('164f02')::text),
    CASE WHEN p ? 'request' THEN p ->> 'request' ELSE pg_temp.id('164c01')::text END,
    coalesce(p ->> 'origin', pg_temp.acc('L-PLT-VERS')::text),
    coalesce(p ->> 'system', 'false'), p_key) $f$;
-- Écriture puis ordre, comme le font les fonctions de versement.
CREATE FUNCTION pg_temp.initiated(p jsonb DEFAULT '{}',
  p_lines text DEFAULT 'L-PLT-VERS:1000 L-VERS-ENCOURS:-1000') RETURNS text LANGUAGE sql AS $f$
  SELECT format($q$DO $d$ BEGIN
      PERFORM pg_temp.post('PAYOUT_INITIATED', 'i', %L); EXECUTE %L; END $d$$q$,
    p_lines, pg_temp.order_sql('i', p)) $f$;

SELECT is(pg_temp.code(pg_temp.initiated()), 'OK', 'ordre concordant : admis');
SELECT is(pg_temp.code($$SELECT pg_temp.post('PAYOUT_INITIATED', 'i',
    'L-PLT-VERS:1000 L-VERS-ENCOURS:-1000')$$), 'CL001', 'sans ordre : refusé');
SELECT is(pg_temp.code(pg_temp.initiated(v.p)), 'CL001', 'ordre discordant : ' || v.label)
  FROM (VALUES
    ('autre montant', '{"amount": 999}'::jsonb),
    ('autre compte d''origine', jsonb_build_object('origin', pg_temp.acc('L-LEGAL-CASSE'))),
    ('autre préparateur', jsonb_build_object('by', pg_temp.id('164f09'))),
    ('autre valideur', jsonb_build_object('approver', pg_temp.id('164f09'))),
    ('sans demande approuvée', '{"request": null}'::jsonb),
    ('préparé par le système, auteur humain', '{"system": true}'::jsonb)) v(label, p);
SELECT is(pg_temp.code(pg_temp.initiated(jsonb_build_object('approver', payout_system_actor()))),
  'CL001', 'valideur système : refusé');
SELECT is(pg_temp.code(format($q$DO $e$ BEGIN
    PERFORM pg_temp.post('PAYOUT_INITIATED', 'i', 'L-PLT-VERS:1000 L-VERS-ENCOURS:-1000',
      p_appr => '000000'); EXECUTE %L; END $e$$q$,
    pg_temp.order_sql('i', jsonb_build_object('approver', payout_system_actor())))),
  'CL001', 'système valideur de l''ordre et de l''écriture : refusé');
-- Autre grand livre, autre prestataire : l'ordre ne peut même pas se lier (gardes de `payout`).
SELECT is(pg_temp.code(pg_temp.initiated(jsonb_build_object('ledger', (SELECT lx FROM fx)))),
  'CL001', 'ordre d''un autre grand livre : refusé');
SELECT is(pg_temp.code(pg_temp.initiated(jsonb_build_object('operator', pg_temp.id('164a02')))),
  'CL001', 'ordre d''un autre prestataire : refusé');
SELECT is(pg_temp.code(pg_temp.initiated('{}',
    'L-PLT-VERS:1000 L-ORG-PLACE:5 S-ATTENTE:-5 L-VERS-ENCOURS:-1000')), 'CL001',
  'ligne en plus sur l''écriture d''un ordre : refusé');
SELECT is(pg_temp.code(pg_temp.initiated('{}',
    'L-ORG-PLACE:1000 L-VERS-ENCOURS:-1000')), 'CL001', 'ligne sur un autre compte : refusé');
-- Sans versement unique, aucune ligne hors de l'ordre, même entre droits et de somme nulle.
SELECT is(pg_temp.code(pg_temp.initiated('{}',
    'L-PLT-VERS:1000 L-ORG-PLACE:5 L-ORG-COM:-5 L-VERS-ENCOURS:-1000')), 'CL001',
  'ordre de lot : lignes en plus entre droits, de somme nulle, refusées');

-- Versement unique préparé par le système : une personne, lignes libres sur les droits.
CREATE FUNCTION pg_temp.unique_sql(p_lines text, p_amount int DEFAULT 1000) RETURNS text
LANGUAGE sql AS $f$
  SELECT format($q$DO $d$ BEGIN
      PERFORM pg_temp.post('PAYOUT_INITIATED', 'i', %L, '000000', '164f02'); EXECUTE %L; END $d$$q$,
    p_lines, pg_temp.order_sql('i', jsonb_build_object('system', true, 'request', NULL,
      'by', payout_system_actor(), 'amount', p_amount,
      'origin', pg_temp.acc('L-OPE-VERS')))) $f$;
SELECT is(pg_temp.code(pg_temp.unique_sql(
    'L-ORG-PLACE:1200 L-OPE-PERTES:-200 L-VERS-ENCOURS:-1000')), 'OK',
  'versement préparé par le système : admis');
SELECT is(pg_temp.code(pg_temp.unique_sql(
    'L-ORG-PLACE:1200 L-OPE-PERTES:-100 L-VERS-ENCOURS:-1100')), 'CL001',
  'versement unique : total différent de l''ordre');
SELECT is(pg_temp.code(pg_temp.unique_sql('L-ORG-PLACE:1000 L-OPE-PERTES:-1000')), 'CL001',
  'versement unique : sans la ligne des versements en cours');
SELECT is(pg_temp.code(pg_temp.unique_sql('L-PLT-VERS:1000 L-VERS-ENCOURS:-1000')), 'CL001',
  'versement unique : droit de la plateforme refusé');
SELECT is(pg_temp.code(pg_temp.unique_sql('A-BANQUE:1000 L-VERS-ENCOURS:-1000')), 'CL001',
  'versement unique : compte d''argent refusé');

-- ===== Parcours réels, à deux personnes : deux lots identiques en montant
CREATE FUNCTION pg_temp.batch(p_req text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT create_payout_batch((SELECT la FROM fx), pg_temp.id(p_req), jsonb_build_array(
      jsonb_build_object('beneficiary', 'PLATFORM', 'beneficiary_id', pg_temp.plt(),
        'amount', 3000, 'method', 'WAVE', 'msisdn', '+221770000001'),
      jsonb_build_object('beneficiary', 'LEGAL', 'beneficiary_id', pg_temp.id('164a01'),
        'amount', 700, 'method', 'WAVE', 'msisdn', '+221770000001')),
    pg_temp.id('164f01'), pg_temp.id('164f02')) $$;
SELECT is(pg_temp.code($$SELECT pg_temp.batch('164c02')$$), 'OK',
  'lot à deux bénéficiaires : admis au contrôle forcé');
SELECT is(pg_temp.code($q$DO $d$ BEGIN
    SET CONSTRAINTS payout_entry_guard IMMEDIATE; PERFORM pg_temp.batch('164c02'); END $d$$q$),
  'OK', 'contraintes immédiates chez l''appelant : le parcours normal passe');
SELECT pg_temp.batch('164c02');
SELECT pg_temp.batch('164c03');
CREATE TEMP TABLE ord AS
SELECT p.id, p.approval_request_id AS req, p.amount FROM payout p
 WHERE p.ledger_id = (SELECT la FROM fx);
CREATE FUNCTION pg_temp.ord(p_req text, p_amount int DEFAULT 3000) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ord WHERE req = pg_temp.id(p_req) AND amount = p_amount $$;
SELECT is(pg_temp.code($$SELECT pg_temp.post('PAYOUT_INITIATED', 'i2',
    'L-PLT-VERS:3000 L-LEGAL-CASSE:700 L-VERS-ENCOURS:-3700')$$), 'CL001',
  'copie exacte de l''écriture d''un lot existant : refusée');

-- ===== Résultats : saisie et validation réelles, puis écritures forgées
SELECT is(pg_temp.code(format($q$DO $d$ BEGIN
    PERFORM enter_payout_result(%L, %L, %L, %L, pg_temp.id('164f03'));
    PERFORM validate_payout_result(%L, 1, pg_temp.id('164f04')); END $d$$q$,
    pg_temp.ord('164c02'), o, CASE o WHEN 'CONFIRMED' THEN 'R' END,
    CASE o WHEN 'FAILED' THEN 'motif' END, pg_temp.ord('164c02'))), 'OK',
  'résultat saisi puis validé, contrôle forcé : ' || o)
  FROM unnest(ARRAY['CONFIRMED', 'FAILED']) o;

-- Écriture de résultat écrite à la main puis ordre soldé par le propriétaire.
CREATE FUNCTION pg_temp.settled(p_outcome text, p jsonb DEFAULT '{}') RETURNS text
LANGUAGE sql AS $f$
  SELECT format($q$DO $d$ BEGIN
      PERFORM pg_temp.post(%L, 's', %L, %L, %L);
      UPDATE payout SET result_kind = %L, result_entered_by = pg_temp.id(%L),
             result_entered_at = now(), result_entry_no = result_entry_no + 1
       WHERE id = ANY (%L::uuid[]);
      UPDATE payout SET status = %L, external_ref = %L, failure_reason = %L, confirmed_at = now(),
             settled_at = now(), confirmed_by = pg_temp.id(%L),
             settled_tx_id = (SELECT id FROM journal_transaction WHERE idempotency_key = 's')
       WHERE id = ANY (%L::uuid[]); END $d$$q$,
    'PAYOUT_' || p_outcome,
    coalesce(p ->> 'lines', CASE p_outcome
      WHEN 'CONFIRMED' THEN 'L-VERS-ENCOURS:3000 A-PSP-WAVE:-3000'
      ELSE 'L-VERS-ENCOURS:3000 L-PLT-VERS:-3000' END),
    coalesce(p ->> 'by', CASE p_outcome WHEN 'CONFIRMED' THEN '164f04' ELSE '164f01' END),
    coalesce(p ->> 'appr', CASE p_outcome WHEN 'CONFIRMED' THEN '164f02' ELSE '164f04' END),
    coalesce(p ->> 'kind', p_outcome), coalesce(p ->> 'entered', '164f03'), ids,
    st, CASE st WHEN 'CONFIRMED' THEN 'R' END,
    CASE st WHEN 'FAILED' THEN 'motif' END, coalesce(p ->> 'confirmer', '164f04'), ids)
  FROM (SELECT coalesce(p ->> 'ids', '{' || pg_temp.ord('164c02') || '}') AS ids,
               coalesce(p ->> 'status', p_outcome) AS st) x $f$;

SELECT is(pg_temp.code(pg_temp.settled(o)), 'OK', 'ordre soldé concordant : ' || o)
  FROM unnest(ARRAY['CONFIRMED', 'FAILED']) o;
SELECT is(pg_temp.code($$SELECT pg_temp.post('PAYOUT_CONFIRMED', 's',
    'L-VERS-ENCOURS:3000 A-PSP-WAVE:-3000')$$), 'CL001', 'résultat sans ordre : refusé');
SELECT is(pg_temp.code(pg_temp.settled(v.o, v.p)), 'CL001', v.o || ' discordant : ' || v.label)
  FROM (VALUES
    ('CONFIRMED', 'autre montant', '{"lines": "L-VERS-ENCOURS:2999 A-PSP-WAVE:-2999"}'::jsonb),
    ('CONFIRMED', 'autre compte d''argent', '{"lines": "L-VERS-ENCOURS:3000 A-BANQUE:-3000"}'),
    ('CONFIRMED', 'autre auteur', '{"by": "164f09"}'),
    ('CONFIRMED', 'autre seconde personne', '{"appr": "164f09"}'),
    ('CONFIRMED', 'saisi et validé par la même personne', '{"entered": "164f04"}'),
    ('CONFIRMED', 'ordre au statut échoué', '{"status": "FAILED"}'),
    ('CONFIRMED', 'résultat saisi échoué', '{"kind": "FAILED"}'),
    ('FAILED', 'ordre au statut confirmé', '{"status": "CONFIRMED"}'),
    ('FAILED', 'résultat saisi confirmé', '{"kind": "CONFIRMED"}'),
    ('FAILED', 'autre compte recrédité', '{"lines": "L-VERS-ENCOURS:3000 L-LEGAL-CASSE:-3000"}'),
    ('FAILED', 'autre valideur', '{"appr": "164f09"}'),
    ('FAILED', 'validé par le préparateur du lot',
     '{"confirmer": "164f01", "by": "164f09", "appr": "164f01"}'),
    ('FAILED', 'validé par le valideur du lot', '{"confirmer": "164f02", "appr": "164f02"}'))
    v(o, label, p);
-- Une écriture pour deux ordres de même montant (un de chaque lot).
SELECT is(pg_temp.code(pg_temp.settled('CONFIRMED', jsonb_build_object(
    'ids', '{' || pg_temp.ord('164c02') || ',' || pg_temp.ord('164c03') || '}'))), 'CL001',
  'un résultat ne solde qu''un ordre');
SELECT is(pg_temp.code($$SELECT pg_temp.post('PAYOUT_CONFIRMED', 's',
    'L-VERS-ENCOURS:700 A-PSP-WAVE:-700')$$), 'CL001',
  'écriture du montant de deux ordres ouverts, rattachée à aucun : refusée');

-- ===== Compte des versements en cours : aucun autre type, quel que soit l'appelant
CREATE TEMP TABLE types AS
SELECT m[1] AS t FROM pg_constraint c,
  regexp_matches(pg_get_constraintdef(c.oid), '''([A-Z_]+)''', 'g') m
 WHERE c.conname = 'journal_transaction_type_check';
SELECT is((SELECT count(*)::int FROM types), 28, '28 types d''écriture à la date de 0164');
SELECT ok(desk_debt_writeoff_open_at((SELECT la FROM fx)) < clock_timestamp(),
  'créance du guichet : date d''ouverture passée');
SELECT matches(pg_temp.verdict(format($q$SELECT pg_temp.post(%L, 'p',
    'L-VERS-ENCOURS:%s L-LEGAL-CASSE:%s', p_source => %L)$q$,
    t, 100 * s, -100 * s, CASE t WHEN 'TOPUP_OTHER' THEN 'ONLINE' ELSE 'BACKOFFICE' END)),
  '^CL001 Compte des versements en cours réservé', 'réservé aux versements : ' || t || ' ' || s)
  FROM types, unnest(ARRAY[1, -1]) s
 WHERE t NOT LIKE 'PAYOUT\_%'
   -- Refusés avant la lecture des comptes : types retirés ; REVERSAL exige son origine.
   AND t NOT IN ('WALLET_REFUND', 'BREAKAGE_REVERSAL', 'REVERSAL')
 ORDER BY t, s;

-- ===== Clés de versement réservées (formes exactes construites par les fonctions)
-- La clé d'une vente écrite d'avance ferait échouer le vrai versement en CL002.
CREATE FUNCTION pg_temp.keyed(p_type text, p_key text) RETURNS text LANGUAGE sql AS $f$
  SELECT pg_temp.verdict(format($q$SELECT pg_temp.post(%L, %L, 'L-ORG-PLACE:1 S-ATTENTE:-1',
      p_source => %L)$q$, p_type, p_key,
    CASE p_type WHEN 'TOPUP_OTHER' THEN 'ONLINE' ELSE 'BACKOFFICE' END)) $f$;
CREATE TEMP TABLE keys (key text, allowed text[]);
INSERT INTO keys VALUES
 ('payout-batch:' || pg_temp.id('164c09'), ARRAY['PAYOUT_INITIATED']),
 ('payout:' || pg_temp.id('164c09') || ':validate', ARRAY['PAYOUT_INITIATED']),
 ('payout:' || pg_temp.id('164c09') || ':settle', ARRAY['PAYOUT_CONFIRMED', 'PAYOUT_FAILED']),
 -- identifiant tiré au sort, avec lettres : la forme réelle
 ('payout-batch:abcdef01-2345-6789-abcd-ef0123456789', ARRAY['PAYOUT_INITIATED']);
SELECT matches(pg_temp.keyed(t, key), '^CL001 Clé de versement réservée',
  'clé réservée : ' || key || ' refusée à ' || t)
  FROM keys, types
 WHERE t <> ALL (allowed)
   AND t NOT IN ('WALLET_REFUND', 'BREAKAGE_REVERSAL', 'REVERSAL')
 ORDER BY key, t;
-- Le type attendu passe le contrôle de clé : il n'est arrêté qu'au COMMIT, faute d'ordre.
SELECT ok(pg_temp.keyed(t, key) NOT LIKE '%Clé de versement%',
  'clé réservée : ' || key || ' admise pour ' || t)
  FROM keys, unnest(allowed) t ORDER BY key, t;
-- Variantes que les fonctions ne construisent pas : rien n'est réservé.
SELECT is(pg_temp.keyed('PURCHASE', k), 'OK', 'variante libre : ' || replace(k, E'\n', '<LF>'))
  FROM unnest(ARRAY['payout:0042', 'payout-batch:0042', 'payout', 'payout-batch',
    'PAYOUT-BATCH:abcdef01-2345-6789-abcd-ef0123456789',
    'payout-batch:ABCDEF01-2345-6789-ABCD-EF0123456789',
    ' payout-batch:abcdef01-2345-6789-abcd-ef0123456789',
    'x-payout-batch:abcdef01-2345-6789-abcd-ef0123456789',
    'payout-batch:abcdef01-2345-6789-abcd-ef0123456789 ',
    'payout-batch:abcdef01-2345-6789-abcd-ef0123456789' || E'\n',
    'payout-batch:abcdef012345-6789-abcd-ef0123456789',
    'payout:abcdef01-2345-6789-abcd-ef0123456789',
    'payout:abcdef01-2345-6789-abcd-ef0123456789:settled',
    'payout:abcdef01-2345-6789-abcd-ef0123456789:settle:0001',
    'attack:payout:abcdef01-2345-6789-abcd-ef0123456789:validate']) k;
-- Rejeu légitime d'un versement écrit : même identifiant, aucune écriture de plus.
SELECT is(
  (SELECT post_transaction(t.ledger_id, t.type, t.idempotency_key, t.occurred_at, t.source,
     (SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', p.amount,
                                          'memo', p.memo) ORDER BY p.line_no)
        FROM posting p WHERE p.transaction_id = t.id), t.event_id, NULL, t.created_by,
     t.approved_by)
     FROM journal_transaction t WHERE t.id = x.initiated_tx_id), x.initiated_tx_id,
  'rejeu de l''écriture d''un lot sous sa clé réservée : inchangé')
  FROM (SELECT DISTINCT initiated_tx_id FROM payout
         WHERE approval_request_id = pg_temp.id('164c02')) x;

-- ===== Limite de l'ADR-449 (OP-N421) : types dont la base ne contrôle PAS la forme
-- Une écriture sans aucun sens métier (un droit de l'organisateur versé en attente), tous les
-- contrôles différés forcés. La liste des types acceptés ne doit que raccourcir : un type ajouté
-- à la contrainte, ou un contrôle retiré, fait échouer ce test.
SELECT pg_temp.post('PURCHASE', 'vente', 'L-ORG-PLACE:1 S-ATTENTE:-1');
CREATE TEMP TABLE accepted AS
SELECT t FROM types
 WHERE pg_temp.code(format($q$SELECT pg_temp.post(%L, 'x', 'L-ORG-PLACE:1 S-ATTENTE:-1',
     p_source => %L, p_reverses => %L)$q$, t,
     CASE t WHEN 'TOPUP_OTHER' THEN 'ONLINE' ELSE 'BACKOFFICE' END,
     CASE t WHEN 'REVERSAL' THEN (SELECT id FROM journal_transaction
                                   WHERE idempotency_key = 'vente') END), true) = 'OK';
SELECT set_eq('SELECT t FROM accepted', ARRAY[
  'ACTIVATION_FEE', 'CASH_CLOSE', 'CASH_DEPOSIT', 'CHARGEBACK', 'DEPOSIT_FORFEITED',
  'DEPOSIT_REFUNDED', 'DEPOSIT_TAKEN', 'DESK_DEBT_TO_OPERATOR', 'MERCHANT_DEBT_TRANSFER',
  'OPERATOR_FEE', 'PITCH_FEE', 'PLATFORM_FEE', 'PROMO_CREDIT', 'PROMO_EXPIRY', 'PSP_SETTLEMENT',
  'PURCHASE', 'BREAKAGE', 'TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER'],
  'ADR-449 : types sans contrôle de forme en base (la liste ne s''allonge pas)');

-- ===== Propriétaire soumis à la RLS (RDS) : un ordre invisible refuse, jamais ignoré
CREATE ROLE t164_owner;
GRANT CREATE ON SCHEMA public TO t164_owner;
ALTER FUNCTION payout_entry_commit() OWNER TO t164_owner;
GRANT SELECT ON account, party, payout, posting, journal_transaction TO t164_owner;
GRANT EXECUTE ON FUNCTION payout_system_actor() TO t164_owner;
SELECT is(pg_temp.code(pg_temp.initiated()), 'OK', 'sous la RLS : ordre concordant admis');
SELECT is(pg_temp.code(format($q$DO $e$ BEGIN EXECUTE %L;
    PERFORM set_config('app.operator_id', %L, true); END $e$$q$,
    pg_temp.initiated(), pg_temp.id('164a02'))), 'CL001',
  'ordre et lignes invisibles au COMMIT : refus, et non silence');

SELECT * FROM finish();
ROLLBACK;
