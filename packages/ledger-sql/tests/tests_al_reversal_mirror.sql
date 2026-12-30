-- Annulation exacte exigée par la base (migration 0163, mission AL, lot WP22 ; FR-034, ADR-447,
-- SPEC §5.3 et §5.4 ; OP-N417) — pgTAP, écrit à la main. A FAIRE RELIRE PAR UNE PERSONNE : argent.
-- Au COMMIT, seules s'annulent une PURCHASE, un TOPUP_OTHER et une ANOMALY_RESOLUTION (avec sa
-- vente) ; tout autre type est refusé, REVERSAL et types futurs compris (liste fermée, décision du
-- porteur du 28/12/2026). L'annulation admise est l'inverse exact de l'écriture annulée : mêmes
-- comptes, montants opposés, même nombre de lignes, même grand livre.
-- Deux annulations simultanées :
-- apps/api/test/integration/reversals/reversal-vendor.spec.ts (NFR-005).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE ROLE t163_app IN ROLE cashless_app;
CREATE ROLE t163_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;

-- Deux prestataires ; A a deux événements (a01, a02), B un (b01). Un grand livre chacun.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('163a01'), 'OPERATOR', 'Prestataire A 0163', 'SN'),
  (pg_temp.id('163a02'), 'OPERATOR', 'Prestataire B 0163', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
  (pg_temp.id('163b01'), 'ORGANIZER', pg_temp.id('163a01'), 'Organisateur A', 'SN'),
  (pg_temp.id('163b02'), 'ORGANIZER', pg_temp.id('163a02'), 'Organisateur B', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('163d01'), 'SN', 163001, '2026-01-01', 'ORGANIZER');
CREATE TEMP TABLE ev (code text PRIMARY KEY, operator_id uuid, organizer_id uuid, event_id uuid);
INSERT INTO ev VALUES
  ('a1', pg_temp.id('163a01'), pg_temp.id('163b01'), pg_temp.id('163e01')),
  ('a2', pg_temp.id('163a01'), pg_temp.id('163b01'), pg_temp.id('163e02')),
  ('b1', pg_temp.id('163a02'), pg_temp.id('163b02'), pg_temp.id('163e03'));
GRANT SELECT ON ev TO t163_app, t163_owner;
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder)
SELECT event_id, operator_id, organizer_id, 'Événement ' || code, 'XOF', 'Africa/Dakar',
       pg_temp.id('163d01'), 'ORGANIZER' FROM ev;
INSERT INTO contract (id, operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                      cash_diff_bearer, breakage_organizer_bps)
SELECT pg_temp.id(c), pg_temp.id(o), 'OPERATOR_ORGANIZER', pg_temp.id(g), '2026-01-01',
       'ORGANIZER', 'ORGANIZER', 10000
  FROM (VALUES ('163f01', '163a01', '163b01'), ('163f02', '163a02', '163b02')) v(c, o, g);
UPDATE event e SET contract_id = c.id FROM contract c
 WHERE c.operator_id = e.operator_id AND e.id IN (SELECT event_id FROM ev);
SELECT set_config('app.operator_id', operator_id::text, true), open_event_ledger(event_id)
  FROM ev ORDER BY code;
SET LOCAL session_replication_role = replica;
UPDATE event SET status = 'LIVE' WHERE id IN (SELECT event_id FROM ev);
SET LOCAL session_replication_role = origin;

CREATE TEMP TABLE acc AS
  SELECT ev.code AS e, a.code, a.id, l.id AS ledger_id FROM ev
    JOIN ledger l ON l.scope_type = 'EVENT' AND l.scope_id = ev.event_id
    JOIN account a ON a.ledger_id = l.id;
GRANT SELECT ON acc TO t163_app;
CREATE TEMP TABLE tx (key text PRIMARY KEY, id uuid);
GRANT SELECT, INSERT ON tx TO t163_app;

-- Écrit par post_transaction, sur le grand livre de `p_ev` : lignes « compte:montant ».
CREATE FUNCTION pg_temp.post(p_ev text, p_key text, p_lines text, p_reverses text DEFAULT NULL,
  p_source text DEFAULT 'OFFLINE_SYNC')
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_lines jsonb; v_ledger uuid; v_id uuid;
BEGIN
  PERFORM set_config('app.operator_id', (SELECT operator_id::text FROM ev WHERE code = p_ev), true);
  SELECT jsonb_agg(jsonb_build_object('account_id', a.id,
           'amount', split_part(t.l, ':', 2)::bigint) ORDER BY t.n), min(a.ledger_id::text)::uuid
    INTO v_lines, v_ledger
    FROM unnest(string_to_array(p_lines, ' ')) WITH ORDINALITY t(l, n)
    JOIN acc a ON a.e = p_ev AND a.code = split_part(t.l, ':', 1);
  v_id := post_transaction(v_ledger,
    CASE WHEN p_reverses IS NULL THEN 'PURCHASE' ELSE 'REVERSAL' END, p_key, clock_timestamp(),
    p_source, v_lines, (SELECT event_id FROM ev WHERE code = p_ev),
    (SELECT id FROM tx WHERE key = p_reverses));
  INSERT INTO tx VALUES (p_key, v_id) ON CONFLICT DO NOTHING;
  RETURN v_id;
END $$;

-- Écrit, puis joue le contrôle du COMMIT. « OK » : l'écriture reste ; sinon rien n'est gardé.
CREATE FUNCTION pg_temp.commit(p_ev text, p_key text, p_lines text, p_reverses text DEFAULT NULL,
  p_source text DEFAULT 'OFFLINE_SYNC')
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.post(p_ev, p_key, p_lines, p_reverses, p_source);
  SET CONSTRAINTS ALL IMMEDIATE;
  SET CONSTRAINTS ALL DEFERRED;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;

SET ROLE t163_app;

-- Avances : chaque compte peut ensuite être débité ou crédité sans découvert.
SELECT is(pg_temp.commit(e, e || ':avance',
  'S-ATTENTE:90000 L-ORG-PLACE:-30000 L-ORG-TVA:-30000 L-ORG-CAUTION:-30000'), 'OK', 'avance ' || e)
  FROM unnest(ARRAY['a1', 'a2', 'b1']) e;
SELECT is(pg_temp.commit('a1', 'avance:pertes', 'L-ORG-PERTES:30000 L-ORG-PLACE:-30000'), 'OK',
  'avance des pertes');

-- 1. Écriture d'origine à deux lignes -----------------------------------------------------------
SELECT is(pg_temp.commit('a1', 'v1', 'S-ATTENTE:3000 L-ORG-PLACE:-3000'), 'OK', 'vente');
SELECT is(pg_temp.commit('a1', 'r:' || cas, lignes, 'v1'), 'CL001', 'refusé : ' || cas)
  FROM (VALUES
    ('autre compte', 'S-ATTENTE:-3000 L-ORG-TVA:3000'),
    ('autre montant', 'S-ATTENTE:-2999 L-ORG-PLACE:2999'),
    ('montant plus grand', 'S-ATTENTE:-3001 L-ORG-PLACE:3001'),
    ('même sens que la vente', 'S-ATTENTE:3000 L-ORG-PLACE:-3000'),
    ('lignes en plus', 'S-ATTENTE:-3000 L-ORG-PLACE:3000 L-ORG-TVA:5 L-ORG-CAUTION:-5'),
    ('ligne dédoublée', 'S-ATTENTE:-3000 L-ORG-PLACE:2000 L-ORG-PLACE:1000')) c(cas, lignes);
SELECT is(pg_temp.commit('a1', 'r:v1', 'S-ATTENTE:-3000 L-ORG-PLACE:3000', 'v1'), 'OK',
  'inverse exact accepté, dans l''ordre des lignes');

-- 2. Quatre lignes : une de moins, et l'ordre inverse ------------------------------------------
SELECT is(pg_temp.commit('a1', 'v4',
  'S-ATTENTE:3000 L-ORG-PLACE:-3000 L-ORG-PERTES:500 L-ORG-TVA:-500'), 'OK', 'vente à 4 lignes');
SELECT is(pg_temp.commit('a1', 'r:moins', 'S-ATTENTE:-3000 L-ORG-PLACE:3000', 'v4'), 'CL001',
  'refusé : lignes en moins');
SELECT is(pg_temp.commit('a1', 'r:v4',
  'L-ORG-TVA:500 L-ORG-PERTES:-500 L-ORG-PLACE:3000 S-ATTENTE:-3000', 'v4'), 'OK',
  'inverse exact accepté, en ordre inverse');

-- 3. Deux lignes du même compte dans l'écriture d'origine --------------------------------------
SELECT is(pg_temp.commit('a1', 'vd', 'S-ATTENTE:3000 L-ORG-PLACE:-2000 L-ORG-PLACE:-1000'), 'OK',
  'vente à deux lignes sur un compte');
SELECT is(pg_temp.commit('a1', 'r:' || cas, lignes, 'vd'), 'CL001', 'refusé : ' || cas)
  FROM (VALUES
    ('lignes regroupées', 'S-ATTENTE:-3000 L-ORG-PLACE:3000'),
    ('même somme, autre découpe', 'S-ATTENTE:-3000 L-ORG-PLACE:1500 L-ORG-PLACE:1500'),
    ('une ligne répétée', 'S-ATTENTE:-4000 L-ORG-PLACE:2000 L-ORG-PLACE:2000')) c(cas, lignes);
SELECT is(pg_temp.commit('a1', 'r:vd',
  'L-ORG-PLACE:1000 S-ATTENTE:-3000 L-ORG-PLACE:2000', 'vd'), 'OK',
  'inverse exact accepté, ordre quelconque');

-- Deux lignes identiques : le nombre de lignes compte, pas seulement leurs valeurs.
SELECT is(pg_temp.commit('a1', 'vi',
  'S-ATTENTE:1000 S-ATTENTE:1000 L-ORG-PLACE:-1000 L-ORG-PLACE:-1000'), 'OK',
  'vente à lignes identiques');
SELECT is(pg_temp.commit('a1', 'r:vi:moitie', 'S-ATTENTE:-1000 L-ORG-PLACE:1000', 'vi'), 'CL001',
  'refusé : une seule de deux lignes identiques');
SELECT is(pg_temp.commit('a1', 'r:vi',
  'S-ATTENTE:-1000 S-ATTENTE:-1000 L-ORG-PLACE:1000 L-ORG-PLACE:1000', 'vi'), 'OK',
  'inverse exact accepté, lignes identiques');

-- 4. Annulation d'une annulation : refusée, même exacte ----------------------------------------
SELECT is(pg_temp.commit('a1', 'rr:v1', 'S-ATTENTE:3000 L-ORG-PLACE:-3000', 'r:v1'), 'CL001',
  'annulation d''une annulation exacte : refusée');

-- 5. Autre grand livre, autre prestataire ------------------------------------------------------
SELECT is(pg_temp.commit('a1', 'v5', 'S-ATTENTE:700 L-ORG-PLACE:-700'), 'OK', 'vente sur a1');
SELECT is(pg_temp.commit('a2', 'r:livre', 'S-ATTENTE:-700 L-ORG-PLACE:700', 'v5'), 'CL001',
  'refusé : mêmes codes de comptes, autre grand livre');
SELECT is(pg_temp.commit('b1', 'r:prest', 'S-ATTENTE:-700 L-ORG-PLACE:700', 'v5'), 'CL001',
  'refusé : annulation d''une écriture d''un autre prestataire');

-- 6. Contournements ----------------------------------------------------------------------------
-- 6a. Contrôle avancé avant l'écriture des lignes : il ne voit aucune ligne et refuse.
SAVEPOINT immediate;
SET CONSTRAINTS ALL IMMEDIATE;
SELECT throws_ok($$SELECT pg_temp.post('a1', 'r:imm', 'S-ATTENTE:-700 L-ORG-PLACE:700', 'v5')$$,
  'CL001', NULL, 'SET CONSTRAINTS IMMEDIATE : même l''inverse exact est refusé (échec fermé)');
ROLLBACK TO immediate;
-- 6b. Contrôle repoussé : SET CONSTRAINTS DEFERRED ne l'annule pas.
SAVEPOINT deferred;
SELECT ok(pg_temp.post('a1', 'r:def', 'S-ATTENTE:-699 L-ORG-PLACE:699', 'v5') IS NOT NULL,
  'l''écriture attend le COMMIT');
SET CONSTRAINTS ALL DEFERRED;
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001', NULL,
  'et la transaction entière est refusée à la validation');
ROLLBACK TO deferred;
-- 6c. Lignes ajoutées après coup : la clé déjà écrite ne prend aucune ligne de plus.
SELECT is(pg_temp.commit('a1', 'r:v1',
  'S-ATTENTE:-3000 L-ORG-PLACE:3000 L-ORG-TVA:5 L-ORG-CAUTION:-5', 'v1'), 'CL002', 'même clé avec des lignes en plus : refusée');
SELECT is((SELECT count(*)::int FROM posting WHERE transaction_id =
  (SELECT id FROM tx WHERE key = 'r:v1')), 2, 'l''annulation garde ses deux lignes');
-- 6d. Écriture directe et réplication.
SELECT throws_ok(format('INSERT INTO %s DEFAULT VALUES', t), '42501', NULL,
  'app : pas d''écriture directe dans ' || t)
  FROM unnest(ARRAY['journal_transaction', 'posting']) t;
SELECT throws_ok('SET session_replication_role = replica', '42501', NULL,
  'app : ne coupe pas les déclencheurs');
SELECT throws_ok(
  'ALTER TABLE journal_transaction DISABLE TRIGGER manual_transaction_reversal_commit_guard',
  '42501', NULL, 'app : ne désactive pas le contrôle');
RESET ROLE;
SELECT is_empty($$
  SELECT r.rolname, t FROM pg_roles r, unnest(ARRAY['journal_transaction', 'posting']) t
   WHERE r.rolname LIKE 'cashless\_%' AND (has_table_privilege(r.oid, t, 'INSERT')
         OR has_any_column_privilege(r.oid, t, 'INSERT'))$$,
  'aucun rôle applicatif n''écrit directement une écriture ou une ligne');
SELECT is((SELECT string_agg(DISTINCT proname::text COLLATE "default", ',') FROM pg_proc
            WHERE pronamespace = 'public'::regnamespace
              AND prosrc ~* 'insert\s+into\s+(public\.)?posting\M'),
  'post_transaction', 'post_transaction est la seule fonction qui écrit des lignes');
SELECT ok((SELECT tgdeferrable AND tginitdeferred AND tgenabled = 'O' FROM pg_trigger
            WHERE tgname = 'manual_transaction_reversal_commit_guard'),
  'contrôle différé au COMMIT et actif');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=public, pg_temp'] FROM pg_proc
            WHERE oid = 'manual_transaction_reversal_commit()'::regprocedure),
  'SECURITY DEFINER, search_path fixé');

-- 7. Liste fermée des annulations (ADR-447) ---------------------------------------------------
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id('163a01'), 'https://idp.test', 's' || u, u || '@test', u
  FROM unnest(ARRAY['163c01', '163c02']) u;
INSERT INTO role_assignment (user_id, operator_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), pg_temp.id('163a01'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('163a01'),
       NULL FROM unnest(ARRAY['163c01', '163c02']) u;
SELECT set_config('app.operator_id', pg_temp.id('163a01')::text, true);

-- 7a. Vente au manque résolu, puis annulée : la base contre-passe la résolution avec elle.
SELECT is(pg_temp.commit('a1', 'vm', 'S-ATTENTE:2000 L-ORG-PLACE:-2000'), 'OK', 'vente au manque');
CREATE TEMP TABLE res AS
  SELECT open_offline_anomaly((SELECT ledger_id FROM acc WHERE e = 'a1' LIMIT 1),
    'OFFLINE_SHORTFALL', NULL, NULL, NULL, (SELECT id FROM tx WHERE key = 'vm'), 2000, 'OPERATOR',
    NULL, NULL) AS anomaly, pg_temp.id('163901') AS request;
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
SELECT request, pg_temp.id('163a01'), 'ANOMALY_RESOLUTION', anomaly, '{"reason": "écart"}',
       pg_temp.id('163c01') FROM res;
SELECT decide_approval_request(request, pg_temp.id('163c02'), true, NULL) FROM res;
SELECT lives_ok($$SELECT record_anomaly_resolution(res.anomaly, res.request, post_transaction(
    (SELECT ledger_id FROM acc WHERE e = 'a1' LIMIT 1), 'ANOMALY_RESOLUTION',
    'anomaly-resolution:' || res.anomaly, clock_timestamp(), 'BACKOFFICE',
    (SELECT jsonb_agg(jsonb_build_object('account_id', a.id, 'amount', v.m))
       FROM (VALUES ('L-ORG-PERTES', 2000), ('S-ATTENTE', -2000)) v(c, m)
       JOIN acc a ON a.e = 'a1' AND a.code = v.c),
    pg_temp.id('163e01'), NULL, pg_temp.id('163c01'), pg_temp.id('163c02'), NULL, NULL, NULL,
    jsonb_build_object('anomaly_id', res.anomaly, 'approval_request_id', res.request)))
  FROM res$$, 'manque résolu à deux');
SELECT is(pg_temp.commit('a1', 'r:vm', 'S-ATTENTE:-2000 L-ORG-PLACE:2000', 'vm'), 'OK',
  'vente au manque résolu annulée');
INSERT INTO tx SELECT 'auto:vm', t.id FROM journal_transaction t
  JOIN anomaly_resolution r ON r.transaction_id = t.reverses_id
 WHERE r.anomaly_id = (SELECT anomaly FROM res);
SELECT is((SELECT count(*)::int FROM tx WHERE key = 'auto:vm'), 1,
  'la résolution est contre-passée avec la vente');
SELECT is(pg_temp.commit('a1', 'r:auto', 'L-ORG-PERTES:2000 S-ATTENTE:-2000', 'auto:vm'), 'CL001',
  'refusé : rejouer la résolution seule');
SELECT is(pg_temp.commit('a1', 'rr:vm', 'S-ATTENTE:2000 L-ORG-PLACE:-2000', 'r:vm'), 'CL001',
  'refusé : refaire la vente sans sa résolution');

-- 7b. Vente au manque non résolu : la refaire laisserait S-ATTENTE non soldé, refusé.
SELECT is(pg_temp.commit('a1', 'vo', 'S-ATTENTE:400 L-ORG-PLACE:-400'), 'OK', 'vente');
CREATE TEMP TABLE solde AS SELECT coalesce(sum(p.amount), 0) - 400 AS avant FROM posting p
  JOIN acc a ON a.id = p.account_id AND a.e = 'a1' AND a.code = 'S-ATTENTE';
SELECT ok(open_offline_anomaly((SELECT ledger_id FROM acc WHERE e = 'a1' LIMIT 1),
  'OFFLINE_SHORTFALL', NULL, NULL, NULL, (SELECT id FROM tx WHERE key = 'vo'), 400, 'OPERATOR',
  NULL, NULL) IS NOT NULL, 'manque ouvert');
SELECT is(pg_temp.commit('a1', 'r:vo', 'S-ATTENTE:-400 L-ORG-PLACE:400', 'vo'), 'OK',
  'annulation admise');
SELECT is(pg_temp.commit('a1', 'rr:vo', 'S-ATTENTE:400 L-ORG-PLACE:-400', 'r:vo'), 'CL001',
  'refusé : annulation de l''annulation d''une vente en manque');
SELECT is((SELECT coalesce(sum(p.amount), 0) FROM posting p
  JOIN acc a ON a.id = p.account_id AND a.e = 'a1' AND a.code = 'S-ATTENTE'),
  (SELECT avant FROM solde), 'S-ATTENTE reste soldé de la vente annulée');

-- Écritures d'un type donné, posées sans les déclencheurs (leurs règles d'écriture ne sont pas
-- le sujet) : S-ATTENTE `p_amount`, L-ORG-PLACE l'opposé.
CREATE FUNCTION pg_temp.legacy(p_key text, p_type text, p_amount bigint, p_reverses text)
RETURNS void LANGUAGE sql AS $$
  WITH j AS (
    INSERT INTO journal_transaction (operator_id, ledger_id, event_id, type, idempotency_key,
           request_hash, occurred_at, source, reverses_id, created_by, approved_by)
    SELECT pg_temp.id('163a01'), a.ledger_id, pg_temp.id('163e01'), p_type, p_key, 'h',
           clock_timestamp(), 'BACKOFFICE', (SELECT id FROM tx WHERE key = p_reverses),
           pg_temp.id('163c01'), pg_temp.id('163c02')
      FROM acc a WHERE a.e = 'a1' LIMIT 1
    RETURNING id, operator_id, ledger_id),
  l AS (
    INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
    SELECT j.operator_id, j.ledger_id, j.id, v.n, a.id, v.s * p_amount
      FROM j, (VALUES (1, 'S-ATTENTE', 1), (2, 'L-ORG-PLACE', -1)) v(n, c, s)
      JOIN acc a ON a.e = 'a1' AND a.code = v.c)
  INSERT INTO tx SELECT p_key, id FROM j
$$;

-- 7c. Chaque type de la contrainte, plus un type à venir : l'inverse exact n'est admis que pour
-- les types de la liste. La liste des types est relue en base, pas recopiée.
SAVEPOINT types;
SELECT string_agg(DISTINCT quote_literal(m[1]), ',') || ',''TYPE_FUTUR''' AS liste
  FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([A-Z_]+)''', 'g') m
 WHERE c.conrelid = 'journal_transaction'::regclass AND c.contype = 'c'
   AND pg_get_constraintdef(c.oid) LIKE '%PURCHASE%' \gset
SELECT c.conname AS contrainte FROM pg_constraint c
 WHERE c.conrelid = 'journal_transaction'::regclass AND c.contype = 'c'
   AND pg_get_constraintdef(c.oid) LIKE '%PURCHASE%' \gset
ALTER TABLE journal_transaction DROP CONSTRAINT :"contrainte";
ALTER TABLE journal_transaction ADD CHECK (type IN (:liste)) NOT VALID;
CREATE TEMP TABLE types AS
  SELECT t, row_number() OVER (ORDER BY t) AS n FROM unnest(ARRAY[:liste]) t;
SELECT cmp_ok((SELECT count(*)::int FROM types), '>=', 29, 'la liste réelle des types est lue');
SET LOCAL session_replication_role = replica;
SELECT pg_temp.legacy('t:base', 'PURCHASE', 10, NULL);
SELECT pg_temp.legacy('t:' || t, t, 10 + n,
         CASE WHEN t = 'REVERSAL' THEN 't:base' END) FROM types;
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.commit('a1', 'rt:' || t,
    format('S-ATTENTE:%s L-ORG-PLACE:%s', -(10 + n), 10 + n), 't:' || t),
  CASE WHEN t IN ('PURCHASE', 'TOPUP_OTHER') THEN 'OK' ELSE 'CL001' END,
  CASE WHEN t IN ('PURCHASE', 'TOPUP_OTHER') THEN 'admis : ' ELSE 'refusé : ' END || t)
  FROM types ORDER BY t;
ROLLBACK TO types;

-- 7d. Sans seconde personne, sous le rôle applicatif : les écritures qu'une API compromise
-- pouvait annuler.
SET LOCAL session_replication_role = replica;
SELECT pg_temp.legacy('d:' || t, t, 40, NULL) FROM unnest(ARRAY['PSP_SETTLEMENT',
  'DESK_DEBT_TO_OPERATOR', 'PAYOUT_INITIATED', 'PAYOUT_CONFIRMED', 'PAYOUT_FAILED']) t;
SET LOCAL session_replication_role = origin;
SET ROLE t163_app;
SELECT is(
  pg_temp.commit('a1', 'rd:' || t || ':' || s, 'S-ATTENTE:-40 L-ORG-PLACE:40', 'd:' || t, s),
  'CL001', 'app : refusé : ' || t || ' sous ' || s)
  FROM unnest(ARRAY['PSP_SETTLEMENT', 'DESK_DEBT_TO_OPERATOR', 'PAYOUT_INITIATED',
         'PAYOUT_CONFIRMED', 'PAYOUT_FAILED']) t,
       unnest(ARRAY['ONLINE', 'OFFLINE_SYNC', 'BATCH', 'PSP_WEBHOOK']) s;
RESET ROLE;

-- 8. Propriétaire soumis à la RLS (RDS) : une origine invisible est refusée, jamais ignorée ----
GRANT CREATE ON SCHEMA public TO t163_owner;
ALTER FUNCTION manual_transaction_reversal_commit() OWNER TO t163_owner;
GRANT SELECT ON journal_transaction, posting, anomaly_resolution TO t163_owner;
-- 0165 (ADR-475) : la fonction lit aussi la correction d'une recharge en espèces.
GRANT SELECT ON cash_topup_correction TO t163_owner;
-- 0168 (ADR-477) : et l'annulation d'une perte « Autre ».
GRANT SELECT ON other_payment_loss_cancellation TO t163_owner;
SET ROLE t163_app;
SELECT is(pg_temp.commit('a1', 'v7', 'S-ATTENTE:800 L-ORG-PLACE:-800'), 'OK', 'vente');
SELECT is(pg_temp.commit('a1', 'r:rls:faux', 'S-ATTENTE:-799 L-ORG-PLACE:799', 'v7'), 'CL001',
  'sous la RLS : annulation inexacte refusée');
SAVEPOINT invisible;
SELECT ok(pg_temp.post('a1', 'r:rls:autre', 'S-ATTENTE:-800 L-ORG-PLACE:800', 'v7') IS NOT NULL,
  'inverse exact écrit');
SELECT set_config('app.operator_id', pg_temp.id('163a02')::text, true);
SELECT throws_ok('SET CONSTRAINTS ALL IMMEDIATE', 'CL001',
  'Contre-passation : cette écriture ne se contre-passe pas',
  'origine et lignes invisibles au COMMIT : refus, et non silence');
ROLLBACK TO invisible;
SELECT is(pg_temp.commit('a1', 'r:rls', 'S-ATTENTE:-800 L-ORG-PLACE:800', 'v7'), 'OK',
  'sous la RLS : inverse exact accepté');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
