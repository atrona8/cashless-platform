-- Retrait des remboursements de solde : suppressions de la migration 0105 (mission B, lot WP02 ;
-- ADR-302, ADR-307, ADR-309 ; FR-001, FR-008, FR-010, NFR-002, C-001) — pgTAP, écrit à la main.
-- Propriétaire, sauf mention contraire.
-- Lancer : PGDATABASE=<base> bash docs/passation-B/scripts/pgtap.sh tests/tests_refund_drops.sql
-- Couvre : objets supprimés, rapprochement des relevés sans refund_request, grand livre d'événement
-- sans L-ESP-A-RENDRE et comptes de casse sans négatif (FR-008 : comptes créés après la migration,
-- C-001), restitution et remplacement d'un bracelet, inventaire NFR-002 (aucune sortie d'argent
-- vers un festivalier) et sa borne.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;

-- ===== 1. Objets supprimés ======================================================================
SELECT is(to_regclass('public.refund_request')::text, NULL,
  'la table refund_request n''existe plus');
SELECT is((SELECT count(*)::int FROM pg_proc WHERE proname = n), 0, n || ' : fonction absente')
  FROM unnest(ARRAY['refund_request_operator', 'promote_due_refund_requests',
                    'refund_request_scope_guard', 'refund_request_transition_guard',
                    'refund_request_insert_guard', 'refund_cash_due_for_session',
                    'refund_cash_due', 'open_cash_due_anomaly', 'anomaly_cash_due_guard']) n;
SELECT is((SELECT count(*)::int FROM pg_trigger WHERE tgname = 'anomaly_cash_due_guard'), 0,
  'déclencheur anomaly_cash_due_guard supprimé');
SELECT is(to_regclass('public.journal_transaction_partial_refund_idx')::text, NULL,
  'index journal_transaction_partial_refund_idx supprimé');
SELECT is((SELECT count(*)::int FROM pg_class WHERE relname LIKE 'refund\_request\_%'), 0,
  'aucun index ni objet refund_request_* restant');
-- Les références plpgsql ne sont pas suivies par pg_depend : aucune fonction (hors edge_counter_op,
-- OP-N223) ne nomme un objet supprimé.
SELECT is((SELECT coalesce(string_agg(proname, ',' ORDER BY proname), '') FROM pg_proc
            WHERE prosrc ~* '(refund_request|refund_cash_due|open_cash_due_anomaly'
                            '|promote_due_refund|anomaly_cash_due_guard)'),
  'edge_counter_op',
  'seule edge_counter_op nomme encore un objet supprimé (OP-N223, écart accepté)');

-- ===== 2. Rapprochement des relevés sans refund_request =========================================
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('105a01'), 'OPERATOR', 'Prestataire A', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('105b01'), 'ORGANIZER', pg_temp.id('105a01'), 'Organisateur A');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('105d01'), 'SN', 1050105, '2026-01-01', 'ORGANIZER'),
       (pg_temp.id('105d02'), 'SN', 1050106, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status)
VALUES (pg_temp.id('105e01'), pg_temp.id('105a01'), pg_temp.id('105b01'), 'Événement 1', 'XOF',
        'Africa/Dakar', pg_temp.id('105d01'), 'ORGANIZER', 'LIVE'),
       (pg_temp.id('105e02'), pg_temp.id('105a01'), pg_temp.id('105b01'),
        'Événement 2 (casse légale)', 'XOF', 'Africa/Dakar', pg_temp.id('105d02'), 'ORGANIZER',
        'LIVE');
SELECT set_config('app.operator_id', pg_temp.id('105a01')::text, true);
SELECT open_event_ledger(pg_temp.id('105e01'));
SELECT open_event_ledger(pg_temp.id('105e02'));
SELECT open_psp_accounts(id) FROM ledger WHERE scope_id = pg_temp.id('105e01');
CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.acc(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;

SELECT is((SELECT prosrc !~* 'refund_request' FROM pg_proc
            WHERE proname = 'import_statement_lines'), true,
  'import_statement_lines : aucune référence à refund_request');
SELECT is((SELECT prosrc !~* 'refund_request' FROM pg_proc
            WHERE proname = 'match_statement_line'), true,
  'match_statement_line : aucune référence à refund_request');
CREATE FUNCTION pg_temp.imp(p_sha text, p_lines jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT import_statement_lines(jsonb_build_object('ledger_id', pg_temp.lg('105e01'),
    'account_id', pg_temp.acc('105e01', 'A-PSP-WAVE'), 'source', 'wave',
    'file_sha256', encode(sha256(convert_to('105 ' || p_sha, 'UTF8')), 'hex'),
    'statement_date', '2026-01-31', 'closing_balance', 0, 'currency', 'XOF',
    'imported_by', pg_temp.id('105aa1')), p_lines) $$;
CREATE FUNCTION pg_temp.ln(p_ref text, p_amt bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('external_ref', p_ref, 'value_date', '2026-01-10', 'amount', p_amt,
                            'currency', 'XOF') $$;
CREATE TEMP TABLE imp1 AS
  SELECT pg_temp.imp('f1', jsonb_build_array(pg_temp.ln('R-1', 700), pg_temp.ln('R-2', -300))) AS j;
SELECT is(((SELECT j FROM imp1)->>'created')::int, 2,
  'import : deux lignes créées, sans demande de remboursement');
SELECT is(((SELECT j FROM imp1)->>'matched')::int, 0, 'import : aucune ligne rapprochée à tort');
-- Rapprochement manuel d'une ligne à une transaction qui touche le compte.
INSERT INTO journal_transaction (id, operator_id, ledger_id, type, idempotency_key, request_hash,
                                 occurred_at, source, created_by, approved_by)
VALUES (pg_temp.id('105f01'), pg_temp.id('105a01'), pg_temp.lg('105e01'), 'ADJUSTMENT', 'k-105-1',
        'h', '2026-01-10 12:00+00', 'BACKOFFICE', pg_temp.id('105aa1'), pg_temp.id('105aa2'));
INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount) VALUES
 (pg_temp.id('105a01'), pg_temp.lg('105e01'), pg_temp.id('105f01'), 1,
  pg_temp.acc('105e01', 'A-PSP-WAVE'), 700),
 (pg_temp.id('105a01'), pg_temp.lg('105e01'), pg_temp.id('105f01'), 2,
  pg_temp.acc('105e01', 'L-ORG-COM'), -700);
CREATE FUNCTION pg_temp.line(p_ref text) RETURNS bigint LANGUAGE sql AS
  $$ SELECT id FROM external_statement_line WHERE external_ref = p_ref $$;
SELECT lives_ok($$SELECT match_statement_line(pg_temp.line('R-1'), pg_temp.id('105f01'), NULL,
  pg_temp.id('105aa1'))$$, 'match_statement_line : rapprochement manuel sans refund_request');
SELECT is((SELECT matched_tx_id FROM external_statement_line WHERE external_ref = 'R-1'),
  pg_temp.id('105f01'), 'la ligne R-1 est rapprochée de la transaction');
SELECT is(pg_temp.code($$SELECT match_statement_line(pg_temp.line('R-1'), pg_temp.id('105f01'),
  NULL, pg_temp.id('105aa1'))$$), 'CL043', 'ligne déjà rapprochée : CL043 (contrôle conservé)');
SELECT is(pg_temp.code($$SELECT match_statement_line(pg_temp.line('R-2'), NULL, NULL,
  pg_temp.id('105aa1'))$$), 'CL047', 'ni transaction ni anomalie : CL047 (contrôle conservé)');
SELECT is(pg_temp.code($$SELECT match_statement_line(pg_temp.line('R-2'), pg_temp.id('105f01'),
  NULL, NULL)$$), 'CL047', 'sans auteur : CL047 (contrôle conservé)');

-- ===== 3. Grand livre d'événement : plus d'espèces dues, casse sans négatif (FR-008) ============
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('105e01')
            AND (code = 'L-ESP-A-RENDRE' OR purpose = 'CUSTOMER_CASH_DUE')), 0,
  'nouveau grand livre : aucun compte L-ESP-A-RENDRE / CUSTOMER_CASH_DUE');
SELECT is((SELECT count(*)::int FROM account
            WHERE ledger_id = pg_temp.lg('105e01') AND code NOT LIKE 'A-PSP-%'), 28,
  'nouveau grand livre : 28 comptes fixes (C-CONVERSION compris, ADR-313)');
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('105e02')), 29,
  'nouveau grand livre à casse légale : 29 comptes fixes');
SELECT is((SELECT string_agg(purpose || '=' || allow_negative::text, ',' ORDER BY purpose)
             FROM account WHERE ledger_id = pg_temp.lg('105e02')
              AND purpose IN ('ORG_CASSE', 'OPE_CASSE', 'LEGAL_BREAKAGE')),
  'LEGAL_BREAKAGE=false,OPE_CASSE=false,ORG_CASSE=false', 'comptes de casse : allow_negative faux');
-- Écriture BATCH à deux lignes entre deux comptes d'un événement ; rend le SQLSTATE (NULL si elle
-- passe). L'écriture réussie est annulée (sous-transaction).
CREATE FUNCTION pg_temp.wr(p_debit text, p_credit text, p_amt bigint, p_key text,
                           p_event text DEFAULT '105e01') RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    PERFORM post_transaction(pg_temp.lg(p_event), 'CASH_DEPOSIT', p_key, clock_timestamp(),
      'BATCH',
      jsonb_build_array(
        jsonb_build_object('account_id', pg_temp.acc(p_event, p_debit), 'amount', p_amt),
        jsonb_build_object('account_id', pg_temp.acc(p_event, p_credit), 'amount', -p_amt)),
      NULL, NULL, pg_temp.id('105aa1'));
    RAISE EXCEPTION 'passé' USING ERRCODE = 'XX999';
  EXCEPTION WHEN SQLSTATE 'XX999' THEN RETURN NULL; WHEN OTHERS THEN RETURN SQLSTATE;
  END;
END $$;
SELECT is(pg_temp.wr('A-BANQUE', 'L-ORG-CASSE', 100, 'c-ok'), NULL,
  'témoin : créditer un compte de casse passe');
SELECT is(pg_temp.wr('L-ORG-CASSE', 'L-ORG-COM', 100, 'c-org'), 'CL007',
  'casse d''organisateur qui passerait en négatif : CL007');
SELECT is(pg_temp.wr('L-OPE-CASSE', 'L-ORG-COM', 100, 'c-ope'), 'CL007',
  'casse du prestataire qui passerait en négatif : CL007');
SELECT is(pg_temp.wr('L-LEGAL-CASSE', 'L-ORG-COM', 100, 'c-leg', '105e02'), 'CL007',
  'casse légale qui passerait en négatif : CL007');
SELECT is((SELECT count(*)::int FROM journal_transaction WHERE idempotency_key LIKE 'c-%'), 0,
  'aucune écriture laissée par ces essais');

-- ===== 4. Restitution et remplacement d'un bracelet =============================================
INSERT INTO wallet (id, operator_id, ledger_id) VALUES
 (pg_temp.id('105f11'), pg_temp.id('105a01'), pg_temp.lg('105e01')),
 (pg_temp.id('105f12'), pg_temp.id('105a01'), pg_temp.lg('105e01'));
INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status)
VALUES (pg_temp.id('105a01'), 1, 'test:hmac-105', 'ACTIVE');
INSERT INTO media_batch (id, operator_id, organizer_id, kind, quantity, key_index,
                         deposit_amount, deposit_mode)
VALUES (pg_temp.id('105f91'), pg_temp.id('105a01'), pg_temp.id('105b01'), 'PUBLIC', 10, 1, 3000,
        'SEPARATE');
-- 1 -> w1 (remplacé par le neuf 3), 2 -> w2 (restitué), 3 neuf.
INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, batch_id, key_index, wallet_id)
SELECT pg_temp.id('105f1' || n), pg_temp.id('105a01'), 'NFC_TAG', sha256(('m105-' || n)::bytea),
       ('\x0410' || lpad(n, 10, '0'))::bytea, pg_temp.id('105f91'), 1,
       CASE n WHEN '1' THEN pg_temp.id('105f11') WHEN '2' THEN pg_temp.id('105f12') END
  FROM unnest(ARRAY['1', '2', '3']) n;
UPDATE media SET status = 'ISSUED' WHERE id IN (pg_temp.id('105f11'), pg_temp.id('105f12'));
UPDATE media SET status = 'ACTIVE' WHERE id IN (pg_temp.id('105f11'), pg_temp.id('105f12'));
SELECT is((SELECT string_agg(status::text, ',' ORDER BY id) FROM media
            WHERE id IN (pg_temp.id('105f11'), pg_temp.id('105f12'), pg_temp.id('105f13'))),
  'ACTIVE,ACTIVE,PERSONALIZED', 'montage : deux bracelets actifs, un neuf');
SELECT lives_ok($$SELECT replace_media(pg_temp.id('105f11'), pg_temp.id('105f13'))$$,
  'replace_media d''un bracelet sans espèces dues : inchangé');
SELECT is((SELECT status::text || ',' || coalesce(wallet_id::text, '-') FROM media
            WHERE id = pg_temp.id('105f11')), 'REPLACED,-',
  'ancien bracelet REPLACED, sans portefeuille');
SELECT is((SELECT status::text || ',' || wallet_id::text FROM media
            WHERE id = pg_temp.id('105f13')), 'ACTIVE,' || pg_temp.id('105f11')::text,
  'bracelet neuf ACTIVE avec le portefeuille de l''ancien');
SELECT ok((SELECT proconfig @> ARRAY['search_path=public, pg_temp'] AND prosecdef FROM pg_proc
            WHERE oid = 'replace_media(uuid, uuid)'::regprocedure),
  'replace_media : DEFINER, search_path figé');
SELECT is((SELECT prosrc !~* 'anomaly' FROM pg_proc
            WHERE oid = 'replace_media(uuid, uuid)'::regprocedure), true,
  'replace_media : ne touche plus aux anomalies');
-- Anomalie historique d'espèces dues : le CHECK de liste est NOT VALID (une insertion neuve serait
-- refusée) ; la fixture le lève dans la transaction, annulée par ROLLBACK.
ALTER TABLE anomaly DROP CONSTRAINT anomaly_kind_check;
INSERT INTO anomaly (operator_id, ledger_id, kind, media_id, amount, status)
VALUES (pg_temp.id('105a01'), pg_temp.lg('105e01'), 'CASH_TOPUP_OVER_LIMIT',
        pg_temp.id('105f12'), 250, 'OPEN');
SELECT is(pg_temp.msg($$SELECT release_media(pg_temp.id('105f12'))$$),
  'CL020 Restitution refusée : espèces dues au détenteur (anomalie historique ouverte)',
  'restitution avec anomalie historique ouverte : CL020, message sans refund_cash_due');
SELECT is((SELECT prosrc !~* 'refund_cash_due' FROM pg_proc WHERE proname = 'release_media'), true,
  'release_media : aucune mention de refund_cash_due');
UPDATE anomaly SET status = 'RESOLVED' WHERE media_id = pg_temp.id('105f12');
SELECT is(pg_temp.msg($$SELECT release_media(pg_temp.id('105f12'))$$), NULL,
  'restitution à solde nul sans anomalie ouverte : réussit');
SELECT is((SELECT status::text FROM media WHERE id = pg_temp.id('105f12')), 'RELEASED',
  'bracelet RELEASED');

-- ===== 5. Inventaire NFR-002 : aucun chemin de sortie d'argent vers un festivalier ==============
-- Rend (rôle, fonction) pour toute fonction du schéma public exécutable par un rôle cashless_* qui
-- porte le nom d'un chemin retiré ou dont le corps écrit une opération retirée (hors
-- post_transaction, qui les refuse).
CREATE FUNCTION pg_temp.leaks() RETURNS TABLE (role_name text, fn text) LANGUAGE sql AS $$
  SELECT r.rolname::text, p.proname::text
    FROM pg_proc p JOIN pg_roles r ON left(r.rolname, 9) = 'cashless_'
   WHERE p.pronamespace = 'public'::regnamespace
     AND has_function_privilege(r.oid, p.oid, 'EXECUTE')
     AND (p.proname ~ '^(refund_cash_due|refund_request_)'
          OR p.proname IN ('promote_due_refund_requests', 'check_late_claim')
          OR (p.proname <> 'post_transaction'
              AND p.prosrc ~ '(WALLET_REFUND|BREAKAGE_REVERSAL)'))
$$;
SELECT is((SELECT count(*)::int FROM pg_temp.leaks()), 0,
  'aucune fonction exécutable par un rôle cashless_* ne sort de l''argent d''un solde');
SELECT is((SELECT count(*)::int FROM pg_roles WHERE left(rolname, 9) = 'cashless_'), 14,
  'l''inventaire couvre les quatorze rôles cashless_* (cashless_notifier, 14m)');
SELECT is((SELECT count(*)::int FROM event_status_transition
            WHERE from_status::text = 'REFUND_WINDOW' OR to_status::text = 'REFUND_WINDOW'), 0,
  'aucune ligne de event_status_transition ne cite REFUND_WINDOW');
SELECT is(to_regclass('public.refund_request')::text, NULL,
  'inventaire : la table refund_request n''existe pas');
-- Borne (règle 3) : le contrôle échoue si une fonction d'un chemin retiré réapparaît et devient
-- exécutable.
CREATE FUNCTION refund_cash_due_x() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
REVOKE ALL ON FUNCTION refund_cash_due_x() FROM PUBLIC;
SELECT is((SELECT count(*)::int FROM pg_temp.leaks()), 0,
  'fonction refund_cash_due_x non exécutable : pas de fuite');
GRANT EXECUTE ON FUNCTION refund_cash_due_x() TO cashless_app;
SELECT results_eq($$SELECT role_name, fn FROM pg_temp.leaks()$$,
  $$VALUES ('cashless_app', 'refund_cash_due_x')$$,
  'borne : refund_cash_due_x rendue exécutable à cashless_app est détectée');
DROP FUNCTION refund_cash_due_x();
CREATE FUNCTION wallet_out_x() RETURNS text LANGUAGE sql AS $$ SELECT 'WALLET_REFUND'::text $$;
REVOKE ALL ON FUNCTION wallet_out_x() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION wallet_out_x() TO cashless_maint;
SELECT results_eq($$SELECT role_name, fn FROM pg_temp.leaks()$$,
  $$VALUES ('cashless_maint', 'wallet_out_x')$$,
  'borne : une fonction qui écrit WALLET_REFUND, exécutable par un rôle cashless_*, est détectée');
DROP FUNCTION wallet_out_x();
SELECT is((SELECT count(*)::int FROM pg_temp.leaks()), 0,
  'fonctions de test retirées : inventaire de nouveau vide');

SELECT * FROM finish();
ROLLBACK;
