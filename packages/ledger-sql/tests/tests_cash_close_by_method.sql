-- Comptage et fermeture de caisse par moyen « Autre » (migration 0137 ; mission RS, lot WP04,
-- repris
-- de la mission C ; ADR-351, ADR-352, ADR-411 ; FR-110 à FR-112, NFR-001, C-001, C-005, C-006) —
-- pgTAP, écrit à la main (pas un fichier généré).
-- Lancer : PGDATABASE=<base> bash docs/passation-RS/scripts/pgtap.sh
-- tests/tests_cash_close_by_method.sql
-- Exécuté en propriétaire (droits des fonctions nouvelles : WP05), sauf la partie RLS.
-- Couvre : cash_session_other_count (immuabilité, RLS), record_other_counts,
-- cash_session_other_totals,
-- begin_cash_close (CL096, dernier comptage), finish_cash_close (transit = compté + déclarés,
-- total par
-- moyen, aucune écriture seulement si tout est nul), desk_debt, DESK_DEBT_OPEN, espèces seules
-- inchangées.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.op() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('137a01')::text, true) $$;

-- Données (propriétaire). d01 (sessions), d02 (rôles), d03 (dette du guichet).
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('137a00'), 'PLATFORM', 'Plateforme 0137', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('137a01'), 'OPERATOR', 'Prestataire 0137', 'SN'),
       (pg_temp.id('137a02'), 'OPERATOR', 'Autre prestataire 0137', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('137b01'), 'ORGANIZER', pg_temp.id('137a01'), 'Organisateur 0137', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('137c01'), 'SN', 137001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status, ends_at,
                   other_payment_proof_threshold, other_payment_supervisor_threshold)
SELECT pg_temp.id(e), pg_temp.id('137a01'), pg_temp.id('137b01'), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id('137c01'), 'ORGANIZER', 'LIVE',
       clock_timestamp(), 10000000, 10000000
  FROM (VALUES ('137d01'), ('137d02'), ('137d03')) AS v(e);
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e)) FROM unnest(ARRAY['137d01', '137d02', '137d03']) e;
SELECT open_event_wallet(pg_temp.id(e)) FROM unnest(ARRAY['137d01', '137d02', '137d03']) e;

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.bal(p_event text, p_code text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT coalesce((SELECT balance FROM account_balance
                       WHERE account_id = pg_temp.acc(p_event, p_code)), 0)::bigint $$;
CREATE FUNCTION pg_temp.ln(p_event text, p_code text, p_amount bigint) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_event, p_code),
                                             'amount', p_amount) $$;
CREATE FUNCTION pg_temp.lw(p_event text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id, 'amount', p_amount) FROM account a
   WHERE a.ledger_id = pg_temp.lg(p_event) AND a.purpose = 'WALLET_PAID' $$;
CREATE FUNCTION pg_temp.suffix(p_method text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_method WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM'
                       WHEN 'CARD_TPE' THEN 'TPE' WHEN 'BANK_TRANSFER' THEN 'VIREMENT'
                       ELSE 'DIVERS' END $$;

-- Personnes : e01 caissier, e02 superviseur (fermeur), e03 caissier, e04 sans rôle.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id('137e0' || i), pg_temp.id('137a01'), 'https://idp.test', 's0137e0' || i,
       'e' || i || '@test', 'Personne ' || i FROM generate_series(1, 4) i;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id(u), r, 'EVENT', pg_temp.id(e), NULL
  FROM (VALUES ('137e01', 'CASHIER', '137d01'), ('137e02', 'SUPERVISOR', '137d01'),
               ('137e03', 'CASHIER', '137d01'), ('137e01', 'CASHIER', '137d02'),
               ('137e02', 'SUPERVISOR', '137d02'), ('137e01', 'CASHIER', '137d03'),
               ('137e02', 'SUPERVISOR', '137d03')) AS v(u, r, e);
-- Terminaux : 1 à 19 sur d01, 21 et 22 sur d03, 30 sur d02.
CREATE FUNCTION pg_temp.dev(n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT pg_temp.id('137f' || lpad(n::text, 2, '0')) $$;
CREATE FUNCTION pg_temp.ev(n int) RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT CASE WHEN n >= 30 THEN '137d02' WHEN n >= 20 THEN '137d03' ELSE '137d01' END $$;
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
SELECT pg_temp.dev(n), pg_temp.id('137a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id(pg_temp.ev(n)),
       'C0137-' || lpad(n::text, 2, '0')
  FROM unnest(ARRAY[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,22,30]) n;
CREATE TEMP TABLE sess (n int PRIMARY KEY, cash_session_id uuid);
CREATE FUNCTION pg_temp.sess(n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT cash_session_id FROM pg_temp.sess WHERE sess.n = $1 $$;
CREATE FUNCTION pg_temp.caisse(n int) RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT 'A-CAISSE-C0137-' || lpad(n::text, 2, '0') $$;

-- Ouverture de la session n par e01 ; recharge en espèces ; achats « Autre » ; contre-passation.
CREATE FUNCTION pg_temp.open(n int) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pg_temp.sess SELECT n, s.cash_session_id
    FROM open_cash_session(pg_temp.dev(n), pg_temp.id('137e01')) s;
END $$;
CREATE FUNCTION pg_temp.cash(n int, p_amount bigint, p_key text) RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(pg_temp.ev(n)), 'TOPUP_CASH', p_key, clock_timestamp(),
    'ONLINE', CASE WHEN pg_temp.ev(n) = '137d02' THEN jsonb_build_array(
        pg_temp.ln(pg_temp.ev(n), pg_temp.caisse(n), p_amount),
        pg_temp.lw(pg_temp.ev(n), -p_amount))
      ELSE jsonb_build_array(pg_temp.ln(pg_temp.ev(n), pg_temp.caisse(n), p_amount),
        pg_temp.ln(pg_temp.ev(n), 'C-CONVERSION', -p_amount),
        pg_temp.ln(pg_temp.ev(n), 'C-CONVERSION', p_amount),
        pg_temp.lw(pg_temp.ev(n), -p_amount)) END,
    NULL, NULL, NULL, NULL, NULL, pg_temp.dev(n)) $$;
CREATE FUNCTION pg_temp.oth(n int, p_method text, p_amount bigint, p_key text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE e text := pg_temp.ev(n); tx uuid;
BEGIN
  PERFORM ensure_other_payment_account(pg_temp.lg(e), p_method);
  tx := post_transaction(pg_temp.lg(e), 'TOPUP_OTHER', p_key, clock_timestamp(), 'ONLINE',
    jsonb_build_array(pg_temp.ln(e, 'A-AUTRE-' || pg_temp.suffix(p_method), p_amount),
      pg_temp.ln(e, 'C-CONVERSION', -p_amount), pg_temp.ln(e, 'C-CONVERSION', p_amount),
      pg_temp.lw(e, -p_amount)));
  PERFORM record_other_payment(gen_random_uuid(),
    tx, pg_temp.sess(n), p_method, p_amount, NULL, NULL, NULL, NULL,
    pg_temp.id('137e01'));
  RETURN tx;
END $$;
CREATE FUNCTION pg_temp.rev(n int, p_method text, p_orig uuid, p_amount bigint, p_key text)
RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(pg_temp.ev(n)), 'REVERSAL', p_key, clock_timestamp(),
    'ONLINE', jsonb_build_array(
      pg_temp.ln(pg_temp.ev(n), 'A-AUTRE-' || pg_temp.suffix(p_method), -p_amount),
      pg_temp.ln(pg_temp.ev(n), 'C-CONVERSION', p_amount),
      pg_temp.ln(pg_temp.ev(n), 'C-CONVERSION', -p_amount),
      pg_temp.lw(pg_temp.ev(n), p_amount)), NULL, p_orig) $$;
-- Comptage par e01 ; lines = {"WAVE": 30000, ...} déclarés au même comptage (vide : espèces
-- seules).
CREATE FUNCTION pg_temp.cnt(n int, p_counted bigint, p_decl jsonb DEFAULT '{}') RETURNS int
LANGUAGE plpgsql AS $$
DECLARE c int;
BEGIN
  c := count_cash_session(pg_temp.sess(n), p_counted, pg_temp.id('137e01'), pg_temp.dev(n));
  IF p_decl <> '{}' THEN
    PERFORM record_other_counts(pg_temp.sess(n), c, pg_temp.id('137e01'),
      (SELECT jsonb_agg(jsonb_build_object('other_method', k, 'amount', v::bigint))
         FROM jsonb_each_text(p_decl) AS x(k, v)));
  END IF;
  RETURN c;
END $$;
CREATE FUNCTION pg_temp.beg(n int) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM begin_cash_close(pg_temp.sess(n), pg_temp.id('137e02'));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Écriture CASH_CLOSE à la main (le constructeur TypeScript est à WP09) : caisse -théorique ;
-- transit
-- +(compté + déclarés) ; A-AUTRE-m -attendu(m) ; écart au payeur +(théorique + attendus - compté
-- - déclarés). p_exp = {"WAVE": 30000} ; p_decl = total des déclarés ; p_adj = décalage forcé.
CREATE FUNCTION pg_temp.ctx(n int, p_key text, p_th bigint, p_counted bigint, p_exp jsonb,
                            p_decl bigint, p_transit_adj bigint DEFAULT 0) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE e text := pg_temp.ev(n); lines jsonb := '[]'; r record; sum_exp bigint := 0;
BEGIN
  IF p_th <> 0 THEN lines := lines || pg_temp.ln(e, pg_temp.caisse(n), -p_th); END IF;
  IF p_counted + p_decl + p_transit_adj <> 0 THEN
    lines := lines || pg_temp.ln(e, 'A-TRANSIT', p_counted + p_decl + p_transit_adj);
  END IF;
  FOR r IN SELECT k, v::bigint AS v FROM jsonb_each_text(p_exp) AS x(k, v) LOOP
    sum_exp := sum_exp + r.v;
    IF r.v <> 0 THEN
      lines := lines || pg_temp.ln(e, 'A-AUTRE-' || pg_temp.suffix(r.k), -r.v);
    END IF;
  END LOOP;
  IF p_th + sum_exp - p_counted - p_decl - p_transit_adj <> 0 THEN
    lines := lines || pg_temp.ln(e, 'L-ORG-PERTES', p_th + sum_exp - p_counted - p_decl
                                                    - p_transit_adj);
  END IF;
  RETURN post_transaction(pg_temp.lg(e), 'CASH_CLOSE', 'cash-close:' || pg_temp.sess(n),
    clock_timestamp(), 'ONLINE', lines);
END $$;
CREATE FUNCTION pg_temp.fin(n int, tx uuid) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM finish_cash_close(pg_temp.sess(n), pg_temp.id('137e02'), tx);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.txid(p_event text, p_key text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM journal_transaction
      WHERE ledger_id = pg_temp.lg(p_event) AND idempotency_key = p_key $$;
CREATE FUNCTION pg_temp.st(n int) RETURNS text LANGUAGE sql AS
  $$ SELECT status FROM cash_session WHERE cash_session_id = pg_temp.sess(n) $$;

-- ===== 1. Structure ==============================================================================
SELECT has_table('cash_session_other_count');
SELECT is((SELECT array_agg(a.attname ORDER BY a.attnum) FROM pg_attribute a
            WHERE a.attrelid = 'cash_session_other_count'::regclass AND a.attnum > 0
              AND NOT a.attisdropped),
  ARRAY['cash_session_id', 'count_no', 'other_method', 'declared_amount', 'operator_id']::name[],
  'cash_session_other_count : colonnes');
SELECT is((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
            WHERE oid = 'cash_session_other_count'::regclass), true,
  'cash_session_other_count : RLS activée et forcée');
SELECT is(pg_get_function_result('record_other_counts(uuid, int, uuid, jsonb)'::regprocedure),
  'integer', 'record_other_counts : ne rend qu''un entier (comptage à l''aveugle)');
SELECT is((SELECT p.prosecdef FROM pg_proc p WHERE p.proname = 'cash_session_other_totals'),
  false, 'cash_session_other_totals : SECURITY INVOKER');
SELECT is((SELECT p.provolatile FROM pg_proc p WHERE p.proname = 'cash_session_other_totals'),
  's', 'cash_session_other_totals : STABLE');
SELECT is((SELECT bool_and(p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp'])
             FROM pg_proc p WHERE p.proname IN ('record_other_counts', 'begin_cash_close',
               'finish_cash_close')), true, 'fonctions DEFINER : search_path = public, pg_temp');
SELECT is((SELECT count(*)::int FROM pg_proc p WHERE p.proname IN ('record_other_counts',
              'cash_session_other_totals', 'begin_cash_close', 'finish_cash_close')
            AND has_function_privilege('public', p.oid, 'EXECUTE')), 0,
  'aucune de ces fonctions n''est exécutable par PUBLIC');
SELECT is(pg_get_function_result('begin_cash_close(uuid, uuid)'::regprocedure),
  'TABLE(cash_session_id uuid, cash_account_id uuid, account_code text, ledger_id uuid, '
  || 'event_id uuid, device_id uuid, counted_amount bigint, expected_amount bigint)',
  'begin_cash_close : RETURNS TABLE inchangé');
SELECT is(pg_get_function_arguments('finish_cash_close(uuid, uuid, uuid)'::regprocedure),
  'p_session uuid, p_closer uuid, p_close_tx uuid DEFAULT NULL::uuid',
  'finish_cash_close : paramètres inchangés');
SELECT is((SELECT array_agg(a.attname ORDER BY a.attnum) FROM pg_attribute a
            WHERE a.attrelid = 'desk_debt'::regclass AND a.attnum > 0),
  ARRAY['ledger_id', 'event_id', 'desk_holder_id', 'in_cash_desks', 'in_transit', 'deposited',
        'written_off', 'outstanding', 'in_other_accounts']::name[],
  'desk_debt : colonnes anciennes dans le même ordre, in_other_accounts à la fin');
SELECT is((SELECT 'security_invoker=true' = ANY (c.reloptions) FROM pg_class c
            WHERE c.oid = 'desk_debt'::regclass), true, 'desk_debt : security_invoker conservé');

-- ===== 2. record_other_counts ====================================================================
-- Session 1 : espèces 20000, Wave 30000, Orange Money 5000.
SELECT pg_temp.open(1);
SELECT pg_temp.cash(1, 20000, 's1-cash');
SELECT pg_temp.oth(1, 'WAVE', 30000, 's1-wave');
SELECT pg_temp.oth(1, 'ORANGE_MONEY', 5000, 's1-om');
SELECT count_cash_session(pg_temp.sess(1), 20000, pg_temp.id('137e01'), pg_temp.dev(1));
CREATE FUNCTION pg_temp.rc(n int, no int, p_actor text, p_lines text) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  RETURN record_other_counts(pg_temp.sess(n), no, pg_temp.id(p_actor), p_lines::jsonb)::text;
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"INCONNU","amount":1}]'), 'CL001',
  'moyen inconnu : CL001');
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"BANK_TRANSFER","amount":1}]'), 'CL001',
  'moyen sans achat dans la session : CL001');
SELECT is(pg_temp.rc(1, 1, '137e01',
  '[{"other_method":"WAVE","amount":1},{"other_method":"WAVE","amount":2}]'), 'CL001',
  'doublon de moyen : CL001');
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"WAVE","amount":-1}]'), 'CL001',
  'montant négatif : CL001');
SELECT is(pg_temp.rc(1, 1, '137e01', '{"other_method":"WAVE","amount":1}'), 'CL001',
  'lignes qui ne forment pas un tableau : CL001');
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"WAVE","amount":"x"}]'), 'CL001',
  'montant non numérique : CL001');
SELECT is(pg_temp.rc(1, 7, '137e01', '[{"other_method":"WAVE","amount":1}]'), 'P0002',
  'comptage inexistant : objet introuvable');
SELECT is(pg_temp.rc(1, 1, '137e03', '[{"other_method":"WAVE","amount":1}]'), 'P0002',
  'comptage d''une autre personne : objet introuvable');
SELECT is(pg_temp.rc(1, 1, '137e04', '[{"other_method":"WAVE","amount":1}]'), 'P0002',
  'acteur sans rôle de caisse : objet introuvable');
SELECT is((SELECT count(*)::int FROM cash_session_other_count), 0, 'les refus n''écrivent rien');
SELECT is(pg_temp.rc(1, 1, '137e01',
  '[{"other_method":"WAVE","amount":30000},{"other_method":"ORANGE_MONEY","amount":5000}]'),
  '2', 'écriture normale : rend le nombre de lignes');
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"WAVE","amount":1}]'), 'CL001',
  'second appel pour le même comptage : CL001');
SELECT is((SELECT declared_amount FROM cash_session_other_count
            WHERE cash_session_id = pg_temp.sess(1) AND count_no = 1
              AND other_method = 'WAVE'), 30000::bigint, 'le second appel n''écrase rien');
-- Immuabilité.
SELECT is(pg_temp.code($$UPDATE cash_session_other_count SET declared_amount = 1$$), 'CL001',
  'UPDATE : CL001');
SELECT is(pg_temp.code($$DELETE FROM cash_session_other_count$$), 'CL001', 'DELETE : CL001');
SELECT is(pg_temp.code($$TRUNCATE cash_session_other_count$$), 'CL001', 'TRUNCATE : CL001');
SELECT is(pg_temp.code(format($f$INSERT INTO cash_session_other_count (cash_session_id, count_no,
  other_method, declared_amount, operator_id) VALUES (%L, 1, 'OTHER', -1, %L)$f$,
  pg_temp.sess(1), pg_temp.id('137a01'))), '23514', 'montant déclaré négatif : CHECK');
SELECT is(pg_temp.code(format($f$INSERT INTO cash_session_other_count (cash_session_id, count_no,
  other_method, declared_amount, operator_id) VALUES (%L, 9, 'OTHER', 1, %L)$f$,
  pg_temp.sess(1), pg_temp.id('137a01'))), '23503', 'comptage inexistant : clé étrangère');
SELECT is(pg_temp.code(format($f$INSERT INTO cash_session_other_count (cash_session_id, count_no,
  other_method, declared_amount, operator_id) VALUES (%L, 1, 'XXX', 1, %L)$f$,
  pg_temp.sess(1), pg_temp.id('137a01'))), '23514', 'moyen hors liste : CHECK');
-- Cloisonnement : un autre prestataire ne voit rien et n'écrit rien.
SELECT set_config('app.operator_id', pg_temp.id('137a02')::text, true);
-- Le propriétaire de test est superutilisateur : droit de lecture accordé pour le rôle applicatif.
GRANT SELECT ON cash_session_other_count TO cashless_app;
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM cash_session_other_count), 0,
  'RLS : un autre prestataire ne lit aucune ligne');
RESET ROLE;
SELECT is(pg_temp.rc(1, 1, '137e01', '[{"other_method":"WAVE","amount":1}]'), 'P0002',
  'record_other_counts : prestataire étranger : objet introuvable');
GRANT EXECUTE ON FUNCTION cash_session_other_totals(uuid) TO cashless_app;
GRANT SELECT ON pg_temp.sess TO cashless_app;
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM cash_session_other_totals(pg_temp.sess(1))), 0,
  'cash_session_other_totals : prestataire étranger : aucune ligne (RLS)');
RESET ROLE;
SELECT pg_temp.op();
SELECT is((SELECT count(*)::int FROM cash_session_other_count), 2, 'le prestataire lit ses lignes');

-- ===== 3. cash_session_other_totals ==============================================================
SELECT is((SELECT jsonb_object_agg(other_method, expected) FROM cash_session_other_totals(
  pg_temp.sess(1))), '{"WAVE": 30000, "ORANGE_MONEY": 5000}'::jsonb,
  'une session, deux moyens : attendu par moyen');
SELECT is((SELECT count(*)::int FROM cash_session_other_totals(pg_temp.sess(1)) t
            WHERE t.account_id = pg_temp.acc('137d01',
                                                    'A-AUTRE-' || pg_temp.suffix(t.other_method))),
  2, 'le compte rendu est le compte A-AUTRE du moyen');
-- Contre-passation partielle d'Orange Money : 5000 - 2000.
SELECT pg_temp.rev(1, 'ORANGE_MONEY', pg_temp.txid('137d01', 's1-om'), 2000, 's1-om-rv');
SELECT is((SELECT expected FROM cash_session_other_totals(pg_temp.sess(1))
            WHERE other_method = 'ORANGE_MONEY'), 3000::bigint,
  'achat puis contre-passation partielle : attendu diminué');
-- Session 2 sur le même grand livre : les attendus ne se mélangent pas.
SELECT pg_temp.open(2);
SELECT pg_temp.oth(2, 'WAVE', 1000, 's2-wave');
SELECT pg_temp.oth(2, 'ORANGE_MONEY', 1000, 's2-om');
SELECT is((SELECT jsonb_object_agg(other_method, expected) FROM cash_session_other_totals(
  pg_temp.sess(2))), '{"WAVE": 1000, "ORANGE_MONEY": 1000}'::jsonb,
  'deux sessions du même moyen : attendus séparés');
SELECT is((SELECT expected FROM cash_session_other_totals(pg_temp.sess(1))
            WHERE other_method = 'WAVE'), 30000::bigint, 'la session 1 ne voit pas l''achat 2');
SELECT is(pg_temp.bal('137d01', 'A-AUTRE-WAVE'), 31000::bigint,
  'le solde du compte cumule les sessions (jamais lu pour l''attendu)');
-- Session 3 : achat entièrement contre-passé : moyen utilisé, attendu 0.
SELECT pg_temp.open(3);
SELECT pg_temp.oth(3, 'BANK_TRANSFER', 7000, 's3-vir');
SELECT pg_temp.rev(3, 'BANK_TRANSFER', pg_temp.txid('137d01', 's3-vir'), 7000, 's3-vir-rv');
SELECT is((SELECT jsonb_object_agg(other_method, expected) FROM cash_session_other_totals(
  pg_temp.sess(3))), '{"BANK_TRANSFER": 0}'::jsonb,
  'moyen entièrement contre-passé : reste utilisé, attendu 0');
-- Session 4 : aucun achat « Autre ».
SELECT pg_temp.open(4);
SELECT is((SELECT count(*)::int FROM cash_session_other_totals(pg_temp.sess(4))), 0,
  'session sans achat « Autre » : aucune ligne');

-- ===== 4. begin_cash_close : CL096, dernier comptage =============================================
-- Espèces seules : comportement actuel.
SELECT pg_temp.open(5);
SELECT pg_temp.cash(5, 3000, 's5-cash');
SELECT pg_temp.cnt(5, 3000);
SELECT is(pg_temp.beg(5), 'OK', 'espèces seules : begin_cash_close accepté (comportement actuel)');
-- Un moyen utilisé non déclaré : CL096 (session 2 : Wave 1000, aucun comptage de moyen).
SELECT pg_temp.cnt(2, 0);
SELECT is(pg_temp.beg(2), 'CL096', 'moyen utilisé sans déclaration : CL096');
SELECT is(pg_temp.st(2), 'OPEN', 'le refus laisse la session ouverte');
-- Session 1 : comptage 1 déclare Wave et Orange Money ; on ajoute un achat Tpe : le dernier
-- comptage
-- (le 1) ne couvre plus tous les moyens utilisés.
SELECT pg_temp.oth(1, 'CARD_TPE', 900, 's1-tpe');
SELECT is(pg_temp.beg(1), 'CL102', 'achat « Autre » après le comptage : comptage périmé, CL102 (ADR-421)');
-- Espèces après le comptage : périmé ; recompté : accepté. Un comptage sans repère (antérieur à la
-- migration) est périmé aussi.
SELECT pg_temp.open(16);
SELECT pg_temp.cash(16, 1000, 's16-a');
SELECT pg_temp.cnt(16, 1000);
SELECT pg_temp.cash(16, 500, 's16-b');
SELECT is(pg_temp.beg(16), 'CL102', 'espèces après le comptage : CL102');
SELECT is(pg_temp.st(16), 'OPEN', 'comptage périmé : la session reste ouverte');
SELECT pg_temp.cnt(16, 1500);
SAVEPOINT sans_repere;
UPDATE cash_session_count SET activity_mark = NULL WHERE cash_session_id = pg_temp.sess(16);
SELECT is(pg_temp.beg(16), 'CL102', 'comptage sans repère : périmé');
ROLLBACK TO SAVEPOINT sans_repere;
SELECT is(pg_temp.beg(16), 'OK', 'recompté : begin_cash_close accepté');
-- Comptage 2 sans ligne : le dernier comptage fait foi, la déclaration du comptage 1 ne suffit
-- plus.
SELECT pg_temp.cnt(1, 20000);
SELECT is(pg_temp.beg(1), 'CL096', 'déclaré au comptage 1 mais pas au dernier : CL096');
-- Comptage 3 complet (Wave, Orange Money, Tpe) : accepté.
SELECT pg_temp.cnt(1, 20000, '{"WAVE":30000,"ORANGE_MONEY":3000,"CARD_TPE":900}');
SELECT is(pg_temp.beg(1), 'OK', 'dernier comptage complet : begin_cash_close accepté');
SELECT is(pg_temp.st(1), 'CLOSING', 'session CLOSING');
SELECT is(pg_temp.rc(1, 3, '137e01', '[{"other_method":"WAVE","amount":1}]'), 'CL029',
  'record_other_counts sur une session CLOSING : CL029');
-- Déclaré à 0 : accepté (session 3 : achat contre-passé).
SELECT pg_temp.cnt(3, 0);
SELECT is(pg_temp.beg(3), 'CL096', 'moyen entièrement contre-passé non déclaré : CL096');
SELECT pg_temp.cnt(3, 0, '{"BANK_TRANSFER":0}');
SELECT is(pg_temp.beg(3), 'OK', 'moyen entièrement contre-passé déclaré à 0 : accepté');
-- Session 18 : tout déclaré au comptage 1, rien au comptage 2 : le dernier comptage fait foi.
SELECT pg_temp.open(18);
SELECT pg_temp.oth(18, 'WAVE', 100, 's18-wave');
SELECT pg_temp.cnt(18, 0, '{"WAVE":100}');
SELECT pg_temp.cnt(18, 0);
SELECT is(pg_temp.beg(18), 'CL096', 'complet au comptage 1, vide au comptage 2 : CL096');
-- CL041 inchangé : le fermeur a compté (session 6).
SELECT pg_temp.open(6);
SELECT pg_temp.oth(6, 'WAVE', 100, 's6-wave');
SELECT count_cash_session(pg_temp.sess(6), 0, pg_temp.id('137e02'), pg_temp.dev(6));
SELECT is(pg_temp.beg(6), 'CL041', 'le fermeur qui a compté : CL041 (inchangé)');
SELECT is(pg_temp.beg(4), 'CL029', 'aucun comptage : CL029 (inchangé)');

-- ===== 5. finish_cash_close ======================================================================
-- Session 1 (CLOSING) : espèces 20000 théoriques et comptées ; Wave 30000 déclaré 30000 ; Orange
-- Money 3000 déclaré 3000 ; Tpe 900 déclaré 900.
-- Prépare la session n (CLOSING) : espèces p_cash, compté p_counted, achat Wave p_wave déclaré
-- p_decl.
CREATE FUNCTION pg_temp.ready(n int, p_cash bigint, p_counted bigint, p_wave bigint,
                              p_decl bigint) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.open(n);
  IF p_cash > 0 THEN PERFORM pg_temp.cash(n, p_cash, 'r' || n || '-cash'); END IF;
  IF p_wave > 0 THEN PERFORM pg_temp.oth(n, 'WAVE', p_wave, 'r' || n || '-wave'); END IF;
  PERFORM pg_temp.cnt(n, p_counted, CASE WHEN p_wave > 0
    THEN jsonb_build_object('WAVE', p_decl) ELSE '{}'::jsonb END);
  RETURN pg_temp.beg(n);
END $$;
SELECT is(pg_temp.fin(1, NULL), 'CL001', 'CASH_CLOSE manquant alors que des montants existent');
-- Faux 7 : transit = compté seul (déclarés oubliés).
SELECT is(pg_temp.ready(7, 20000, 20000, 30000, 30000), 'OK', 'session 7 prête');
SELECT is(pg_temp.fin(7, pg_temp.ctx(7, 'x', 20000, 20000, '{"WAVE":30000}', 30000, -30000)),
  'CL001', 'transit = compté seul : CL001');
SELECT is(pg_temp.st(7), 'CLOSING', 'le refus laisse la session CLOSING');
-- Faux 8 : A-AUTRE débité d'un autre total que l'attendu.
SELECT is(pg_temp.ready(8, 20000, 20000, 30000, 30000), 'OK', 'session 8 prête');
SELECT is(pg_temp.fin(8, pg_temp.ctx(8, 'x', 20000, 20000, '{"WAVE":31000}', 30000)), 'CL001',
  'A-AUTRE débité de 31000 au lieu de 30000 : CL001');
-- Faux 9 : A-AUTRE non débité du tout.
SELECT is(pg_temp.ready(9, 20000, 20000, 30000, 30000), 'OK', 'session 9 prête');
SELECT is(pg_temp.fin(9, pg_temp.ctx(9, 'x', 20000, 20000, '{}', 30000)), 'CL001',
  'A-AUTRE laissé sur le compte : CL001');
-- Faux 10 : ligne sur un moyen non utilisé par la session.
SELECT is(pg_temp.ready(10, 20000, 20000, 30000, 30000), 'OK', 'session 10 prête');
SELECT is(pg_temp.fin(10, pg_temp.ctx(10, 'x', 20000, 20000, '{"WAVE":30000,"ORANGE_MONEY":500}',
  30000)), 'CL001', 'ligne sur un moyen non utilisé : CL001');
-- Faux 11 : caisse débitée d'un autre montant que le théorique.
SELECT is(pg_temp.ready(11, 21000, 20000, 30000, 30000), 'OK', 'session 11 prête');
SELECT is(pg_temp.fin(11, pg_temp.ctx(11, 'x', 20000, 20000, '{"WAVE":30000}', 30000)), 'CL001',
  'caisse débitée de 20000 au lieu de 21000 : CL001');
CREATE TEMP TABLE b0 AS SELECT pg_temp.bal('137d01', 'A-AUTRE-WAVE') AS wave,
  pg_temp.bal('137d01', 'A-TRANSIT') AS transit, pg_temp.bal('137d01', 'A-AUTRE-OM') AS om,
  pg_temp.bal('137d01', 'L-ORG-PERTES') AS pertes;
-- Session 1 : fermeture exacte (espèces 20000 ; Wave 30000, Orange Money 3000, Tpe 900).
SELECT is(pg_temp.fin(1, pg_temp.ctx(1, 'ok', 20000, 20000,
  '{"WAVE":30000,"ORANGE_MONEY":3000,"CARD_TPE":900}', 33900)), 'OK',
  'fermeture exacte avec trois moyens : acceptée');
SELECT is(pg_temp.st(1), 'CLOSED', 'session 1 CLOSED');
SELECT is((SELECT close_tx_id IS NOT NULL AND cash_diff_anomaly_id IS NULL FROM cash_session
            WHERE cash_session_id = pg_temp.sess(1)), true, 'transaction rattachée, aucun écart');
SELECT is(pg_temp.bal('137d01', pg_temp.caisse(1)), 0::bigint, 'la caisse revient à 0');
SELECT is(pg_temp.bal('137d01', 'A-AUTRE-WAVE') - (SELECT wave FROM b0), -30000::bigint,
  'A-AUTRE-WAVE : la part de la session sort, celle des autres reste');
SELECT is(pg_temp.bal('137d01', 'A-TRANSIT') - (SELECT transit FROM b0), 53900::bigint,
  'A-TRANSIT : espèces + tous les moyens déclarés');
SELECT is(pg_temp.bal('137d01', 'A-AUTRE-OM') - (SELECT om FROM b0), -3000::bigint,
  'A-AUTRE-OM : la part de la session (3000 net) sort');
-- Session 12 : manque de 2000 sur Wave ; session 13 : surplus de 1000.
SELECT is(pg_temp.ready(12, 20000, 20000, 30000, 28000), 'OK', 'session 12 prête');
SELECT is(pg_temp.fin(12, pg_temp.ctx(12, 'x', 20000, 20000, '{"WAVE":30000}', 28000)), 'OK',
  'manque Wave : fermeture acceptée');
SELECT is((SELECT count(*)::int FROM anomaly a JOIN cash_session s
             ON s.cash_session_id = pg_temp.sess(12) WHERE a.transaction_id = s.close_tx_id), 0,
  'aucune anomalie CASH_DIFF pour un écart « Autre »');
SELECT is(pg_temp.bal('137d01', 'L-ORG-PERTES') - (SELECT pertes FROM b0), 2000::bigint,
  'le manque de 2000 est imputé au payeur');
SELECT is(pg_temp.ready(13, 20000, 20000, 30000, 31000), 'OK', 'session 13 prête');
SELECT is(pg_temp.fin(13, pg_temp.ctx(13, 'x', 20000, 20000, '{"WAVE":30000}', 31000)), 'OK',
  'surplus Wave : fermeture acceptée');
SELECT is(pg_temp.bal('137d01', 'L-ORG-PERTES') - (SELECT pertes FROM b0), 1000::bigint,
  'le surplus de 1000 vient en déduction du payeur');
-- Session 14 : espèces nulles et moyen non nul : écriture exigée.
SELECT is(pg_temp.ready(14, 0, 0, 5000, 5000), 'OK', 'session 14 prête');
SELECT is(pg_temp.fin(14, NULL), 'CL001', 'espèces nulles, Wave non nul : écriture exigée');
SELECT is(pg_temp.fin(14, pg_temp.ctx(14, 'x', 0, 0, '{"WAVE":5000}', 5000)), 'OK',
  'espèces nulles, Wave non nul : fermeture avec écriture');
-- Session 3 : moyen entièrement contre-passé déclaré à 0 : rien à écrire.
SELECT is(pg_temp.fin(3, NULL), 'OK', 'tout nul (moyen contre-passé déclaré à 0) : sans écriture');
SELECT is((SELECT status || coalesce(close_tx_id::text, '-') FROM cash_session
            WHERE cash_session_id = pg_temp.sess(3)), 'CLOSED-', 'session 3 CLOSED sans écriture');
-- Espèces seules : comportement actuel (écart d'espèces : anomalie CASH_DIFF).
SELECT is(pg_temp.fin(5, pg_temp.ctx(5, 'x', 3000, 3000, '{}', 0)), 'OK',
  'espèces seules : fermeture acceptée');
SELECT is(pg_temp.ready(17, 3000, 2500, 0, 0), 'OK', 'session 17 prête (écart d''espèces)');
SELECT is(pg_temp.fin(17, pg_temp.ctx(17, 'x', 3000, 2500, '{}', 0)), 'OK',
  'espèces seules avec écart : fermeture acceptée');
SELECT is((SELECT a.amount FROM anomaly a JOIN cash_session s ON s.cash_session_id =
  pg_temp.sess(17) WHERE a.id = s.cash_diff_anomaly_id AND a.kind = 'CASH_DIFF'), 500::bigint,
  'écart d''espèces : anomalie CASH_DIFF de 500');
SELECT pg_temp.open(15);
SELECT is(pg_temp.fin(15, NULL), 'CL029', 'session non commencée : CL029 (inchangé)');
SELECT pg_temp.cnt(15, 0);
SELECT is(pg_temp.beg(15), 'OK', 'session vide : begin accepté');
SELECT is(pg_temp.fin(15, NULL), 'OK', 'session vide : fermeture sans écriture (inchangé)');
-- ===== 6. Dette du guichet : desk_debt et DESK_DEBT_OPEN ========================================
CREATE FUNCTION pg_temp.dd() RETURNS text LANGUAGE sql AS $$
  SELECT row(in_cash_desks, in_other_accounts, in_transit, outstanding, deposited)::text
    FROM desk_debt WHERE ledger_id = pg_temp.lg('137d03') $$;
CREATE FUNCTION pg_temp.cond() RETURNS text LANGUAGE sql AS $$
  SELECT c.met::text || ' ' || c.detail
    FROM closing_new_conditions(pg_temp.id('137d03'), 'SETTLING') c
   WHERE c.code = 'DESK_DEBT_OPEN' $$;
SELECT pg_temp.open(21);
SELECT pg_temp.oth(21, 'WAVE', 30000, 's21-wave');
SELECT is(pg_temp.dd(), '(0,30000,0,30000,0)',
  'achat « Autre » seul : dette comptée dans outstanding');
SELECT is(pg_temp.cond(), 'false Dette du guichet non soldée : 30000 XOF',
  'DESK_DEBT_OPEN : un solde A-AUTRE non fermé bloque SETTLING');
SELECT pg_temp.cash(21, 20000, 's21-cash');
SELECT is(pg_temp.dd(), '(20000,30000,0,50000,0)', 'espèces et « Autre » : 50000');
SELECT pg_temp.cnt(21, 20000, '{"WAVE":30000}');
SELECT is(pg_temp.beg(21), 'OK', 'session 21 : begin accepté');
SELECT is(pg_temp.fin(21, pg_temp.ctx(21, 'x', 20000, 20000, '{"WAVE":30000}', 30000)), 'OK',
  'session 21 : fermeture acceptée');
SELECT is(pg_temp.dd(), '(0,0,50000,50000,0)', 'après fermeture : toute la dette sur A-TRANSIT');
SELECT is(pg_temp.cond(), 'false Dette du guichet non soldée : 50000 XOF',
  'DESK_DEBT_OPEN : dette sur A-TRANSIT');
SELECT pg_temp.cash(22, 1, 'x') WHERE false;
SELECT post_transaction(pg_temp.lg('137d03'), 'CASH_DEPOSIT', 'dep-21', clock_timestamp(), 'ONLINE',
  jsonb_build_array(pg_temp.ln('137d03', 'A-BANQUE', 50000),
    pg_temp.ln('137d03', 'A-TRANSIT', -50000)));
SELECT is(pg_temp.dd(), '(0,0,0,0,50000)', 'après le dépôt : dette soldée, dépôt informatif');
SELECT is(pg_temp.cond(), 'true Dette du guichet soldée', 'DESK_DEBT_OPEN levée après le dépôt');

-- ===== 7. Une perte ne charge pas deux fois le payeur (0145, ADR-426) ============================
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
SELECT pg_temp.dev(n), pg_temp.id('137a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('137d03'),
       'C0137-' || n FROM unnest(ARRAY[23, 24, 25]) n;
-- Argent d'autres sessions : A-TRANSIT couvre toujours la perte, seul le plafond de session refuse.
SELECT post_transaction(pg_temp.lg('137d03'), 'ADJUSTMENT', 'transit-0145', clock_timestamp(),
  'BACKOFFICE', jsonb_build_array(pg_temp.ln('137d03', 'A-TRANSIT', 900000),
    pg_temp.ln('137d03', 'L-OPE-FRAIS', -900000)), NULL, NULL, pg_temp.id('137e01'),
  pg_temp.id('137e02'));
CREATE FUNCTION pg_temp.opid(p_key text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM other_payment WHERE tx_id = pg_temp.txid('137d03', p_key) $$;
CREATE FUNCTION pg_temp.room(p_key text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT other_payment_loss_room(pg_temp.opid(p_key)) $$;
CREATE FUNCTION pg_temp.lose(p_key text, p_amount bigint) RETURNS text LANGUAGE plpgsql AS $$
DECLARE tx uuid;
BEGIN
  tx := post_transaction(pg_temp.lg('137d03'), 'ADJUSTMENT', 'perte-' || p_key || p_amount,
    clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
      pg_temp.ln('137d03', 'L-ORG-PERTES', p_amount), pg_temp.ln('137d03', 'A-TRANSIT', -p_amount)),
    NULL, NULL, pg_temp.id('137e01'), pg_temp.id('137e02'));
  PERFORM record_other_payment_loss(pg_temp.opid(p_key), tx);
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Session 23 : rien déclaré, tout le manque est déjà au payeur.
SELECT pg_temp.open(23);
SELECT pg_temp.oth(23, 'WAVE', 5000, 's23-wave');
SELECT is(pg_temp.room('s23-wave'), NULL::bigint, 'session ouverte : plafond inconnu');
SELECT is(pg_temp.lose('s23-wave', 1), 'CL082', 'session ouverte : perte refusée par la base');
SELECT pg_temp.cnt(23, 0, '{"WAVE":0}');
SELECT pg_temp.beg(23);
SELECT is(pg_temp.fin(23, pg_temp.ctx(23, 'x', 0, 0, '{"WAVE":5000}', 0)), 'OK', 's23 : fermée');
SELECT is(pg_temp.bal('137d03', 'L-ORG-PERTES'), 5000::bigint, 'fermeture : manque au payeur');
SELECT is(pg_temp.room('s23-wave'), 0::bigint, 'déclaré 0 : plus rien à perdre');
SELECT is(pg_temp.lose('s23-wave', 5000), 'CL082', 'déclaré 0 : perte refusée');
SELECT is(pg_temp.lose('s23-wave', 1), 'CL082', 'déclaré 0 : perte d''une unité refusée');
SELECT is(pg_temp.bal('137d03', 'L-ORG-PERTES'), 5000::bigint, 'payeur chargé une seule fois');
-- Session 24 : trois achats Wave (3000, 4000, 5000), un Orange Money ; Wave déclaré 9000 sur 12000.
SELECT pg_temp.open(24);
SELECT pg_temp.oth(24, 'WAVE', 3000, 's24-a');
SELECT pg_temp.oth(24, 'WAVE', 4000, 's24-b');
SELECT pg_temp.oth(24, 'WAVE', 5000, 's24-c');
SELECT pg_temp.oth(24, 'ORANGE_MONEY', 700, 's24-om');
SELECT pg_temp.cnt(24, 0, '{"WAVE":1,"ORANGE_MONEY":700}');
SELECT pg_temp.cnt(24, 0, '{"WAVE":9000,"ORANGE_MONEY":700}');
SELECT pg_temp.beg(24);
SELECT is(pg_temp.fin(24, pg_temp.ctx(24, 'x', 0, 0, '{"WAVE":12000,"ORANGE_MONEY":700}', 9700)),
  'OK', 's24 : fermée');
-- Borne d'OP-N386 : avant tout rapprochement, les pertes s'arrêtent au total déclaré.
SELECT is(pg_temp.lose('s24-a', 9001), 'CL001', 'perte au-dessus de l''achat : refusée');
SELECT is(pg_temp.room('s24-c'), 9000::bigint, 'OP-N386 : rien de rapproché, plafond au déclaré');
SELECT is(pg_temp.room('s24-a'), 9000::bigint, 'plafond : dernier comptage, ce moyen seulement');
SELECT is(pg_temp.room('s24-om'), 700::bigint, 'l''autre moyen a son propre plafond');
INSERT INTO external_statement_line (operator_id, ledger_id, account_id, source, external_ref,
                                     value_date, amount, currency)
SELECT pg_temp.id('137a01'), pg_temp.lg('137d03'), pg_temp.acc('137d03', 'A-AUTRE-WAVE'), 'wave',
       'r-0145', '2026-01-10', 4000, 'XOF';
UPDATE external_statement_line SET matched_tx_id = pg_temp.txid('137d03', 's24-b'),
       matched_at = clock_timestamp(), matched_by = pg_temp.id('137e01')
 WHERE external_ref = 'r-0145';
SELECT is(pg_temp.room('s24-a'), 5000::bigint, 'un achat rapproché réduit le plafond');
-- ADR-427, ADR-477 (SPEC §11.3) : la caisse est en manque et s24-c reste : la perte simple attend.
SELECT is(pg_temp.lose('s24-a', 3000), 'CL082', 'autre achat restant : perte simple refusée');
-- La suite du calcul du reste, sur la perte telle qu'écrite avant 0168 (liaison directe).
UPDATE other_payment SET loss_tx_id = post_transaction(pg_temp.lg('137d03'), 'ADJUSTMENT',
  'perte-ancienne', clock_timestamp(), 'BACKOFFICE', jsonb_build_array(
    pg_temp.ln('137d03', 'L-ORG-PERTES', 3000), pg_temp.ln('137d03', 'A-TRANSIT', -3000)),
  NULL, NULL, pg_temp.id('137e01'), pg_temp.id('137e02'))
 WHERE id = pg_temp.opid('s24-a');
SELECT is(pg_temp.room('s24-c'), 2000::bigint, 'une perte réduit le plafond');
SELECT is(pg_temp.lose('s24-c', 2001), 'CL082', 'au-dessus du plafond : refusée');
SELECT is(pg_temp.lose('s24-c', 2000), 'OK', 'au plafond : acceptée');
-- Session 25 : déclaré au-dessus de l'attendu : le plafond reste l'attendu.
SELECT pg_temp.open(25);
SELECT pg_temp.oth(25, 'WAVE', 600, 's25-a');
SELECT pg_temp.cnt(25, 0, '{"WAVE":900}');
SELECT pg_temp.beg(25);
SELECT is(pg_temp.fin(25, pg_temp.ctx(25, 'x', 0, 0, '{"WAVE":600}', 900)), 'OK', 's25 : fermée');
SELECT is(pg_temp.room('s25-a'), 600::bigint, 'déclaré en trop : plafond = attendu');
SELECT ok(NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
          AND NOT has_function_privilege('public', p.oid, 'EXECUTE'),
  'other_payment_loss_room : INVOKER, search_path fixé, jamais à PUBLIC')
  FROM pg_proc p WHERE p.proname = 'other_payment_loss_room';
-- 0169 : deux jointures par égalité, jamais un `OR` (500 achats : 250 000 lectures sans statistiques) ;
-- le total reste celui de l'ancienne forme, achats annulés compris, sur toutes les caisses d'ici.
SELECT unalike(pg_get_functiondef('cash_session_other_totals(uuid)'::regprocedure),
  '%OR t.reverses_id%', 'cash_session_other_totals : aucune jointure en OR');
SELECT ok(count(*) > 0 AND bool_or(x.annule), 'comparaison : des achats, dont au moins un annulé')
  FROM (SELECT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = o.tx_id) AS annule
          FROM other_payment o) x;
SELECT is_empty($$
  SELECT s.cash_session_id, m.other_method, m.expected
    FROM cash_session s CROSS JOIN LATERAL cash_session_other_totals(s.cash_session_id) m
   WHERE m.expected IS DISTINCT FROM (
     SELECT coalesce(sum(p.amount), 0) FROM other_payment o
       JOIN journal_transaction t ON t.id = o.tx_id OR t.reverses_id = o.tx_id
       JOIN posting p ON p.transaction_id = t.id AND p.account_id = m.account_id
      WHERE o.cash_session_id = s.cash_session_id AND o.other_method = m.other_method)
$$, 'total attendu identique à l''ancienne forme');
SELECT * FROM finish();
ROLLBACK;
