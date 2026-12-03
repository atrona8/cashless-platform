-- Migration 0105 : mission B « retrait des remboursements de solde »
-- (retrait-remboursements-01M8VDPK), lot WP02.
-- ADR-302, ADR-307 (SPEC 2.0 : plus aucun remboursement de solde ; le reste non dépensé devient
-- casse définitive), ADR-309 (OP-N222, OP-N223 : écarts acceptés). Décision du plan D2 (garde sur
-- l'historique : colonnes et valeurs de liste restent ; fonctions, routes et table refund_request
-- partent). C-001 : aucune reprise de données. C-003 : aucun SQLSTATE nouveau (CL007 par les
-- comptes de casse sans négatif, CL020 à la restitution).
--   1. import_statement_lines, match_statement_line sans refund_request (AVANT le DROP).
--   2. DROP de refund_request et de ses fonctions.
--   3. DROP des espèces dues (fonctions, déclencheur, index).
--   4. open_event_ledger sans L-ESP-A-RENDRE ; replace_media sans l'UPDATE d'anomalie ;
--      merchant_account_hot sans négatif forcé sur les comptes de casse ; release_media (message).
-- Les corps redéfinis sont ceux de la dernière définition, aux seules lignes annoncées près ;
-- signature, SECURITY et search_path inchangés (pg_temp ajouté à release_media : renforcement
-- admis, à signaler). Aucun GRANT, aucun nom de rôle cashless_* ici : droits dans post-roles.sql.
-- Colonnes gardées, plus lues ni écrites par le serveur : ledger.late_claims_until, event.refund_*,
-- event.cash_partial_refund_enabled, jurisdiction_profile.min_refund_window_days,
-- jurisdiction_profile.late_claim_years, psp_chargeback.late.
-- Hors périmètre : edge_counter_op (0070) cite encore open_cash_due_anomaly et exige le compte
-- L-ESP-A-RENDRE (OP-N223) ; la valeur d'anomalie CASH_TOPUP_OVER_LIMIT et le compte
-- CUSTOMER_CASH_DUE des grands livres existants restent (historique).
-- FICHIER À FAIRE RELIRE PAR UNE PERSONNE (suppressions, droits de la base) : l'agent qui l'a
-- écrit ne le relit pas.

-- ================================================================================================
-- 1. Rapprochement des relevés sans refund_request (T007), AVANT la suppression de la table.
-- Dernière définition : 0083 l. 201-345 et 351-401. Retirés : verrou des demandes (décision 14),
-- branche de rapprochement automatique d'une demande, exclusion des demandes FAILED, refus
-- « demande déjà recréditée ».
-- ================================================================================================
CREATE OR REPLACE FUNCTION import_statement_lines(p_import jsonb, p_lines jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_ledger uuid; v_account uuid; v_source text; v_sha text; v_date date; v_closing bigint; v_cur text; v_by uuid;
  l ledger%ROWTYPE; v_existing statement_import%ROWTYPE; v_id uuid := gen_random_uuid();
  v_total int; v_bad int; v_created int; v_matched int;
BEGIN
  IF p_import IS NULL OR jsonb_typeof(p_import) <> 'object' OR p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' THEN
    RAISE EXCEPTION 'Import : relevé ou lignes absents ou mal formés' USING ERRCODE = 'CL047';
  END IF;
  BEGIN
    v_ledger := (p_import->>'ledger_id')::uuid;
    v_account := (p_import->>'account_id')::uuid;
    v_source := p_import->>'source';
    v_sha := lower(p_import->>'file_sha256');
    v_date := (p_import->>'statement_date')::date;
    v_closing := (p_import->>'closing_balance')::bigint;
    v_cur := p_import->>'currency';
    v_by := (p_import->>'imported_by')::uuid;
  EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format
            OR numeric_value_out_of_range OR invalid_parameter_value THEN
    RAISE EXCEPTION 'Import : champ du relevé mal formé' USING ERRCODE = 'CL047';
  END;
  PERFORM assert_tenant(tenant_of_ledger(v_ledger));
  IF v_account IS NULL OR v_source IS NULL OR length(btrim(v_source)) = 0 OR v_sha IS NULL
     OR v_sha !~ '^[0-9a-f]{64}$' OR v_date IS NULL OR v_closing IS NULL OR v_cur IS NULL OR v_by IS NULL THEN
    RAISE EXCEPTION 'Import : champ du relevé manquant ou invalide' USING ERRCODE = 'CL047';
  END IF;
  SELECT * INTO l FROM ledger WHERE id = v_ledger;
  IF NOT EXISTS (SELECT 1 FROM account a WHERE a.id = v_account AND a.ledger_id = v_ledger AND a.family = 'ASSET') THEN
    RAISE EXCEPTION 'Import : compte absent du grand livre ou hors famille ASSET' USING ERRCODE = 'CL047';
  END IF;
  IF v_cur IS DISTINCT FROM l.currency THEN
    RAISE EXCEPTION 'Import : devise du relevé différente de celle du grand livre' USING ERRCODE = 'CL047';
  END IF;
  v_total := jsonb_array_length(p_lines);
  BEGIN
    SELECT count(*) INTO v_bad
      FROM jsonb_array_elements(p_lines) e(el)
     WHERE jsonb_typeof(e.el) <> 'object'
        OR coalesce(btrim(e.el->>'external_ref'), '') = ''
        OR (e.el->>'value_date')::date IS NULL
        OR coalesce((e.el->>'amount')::bigint, 0) = 0
        OR (e.el->>'currency') IS DISTINCT FROM l.currency;
  EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR invalid_datetime_format
            OR numeric_value_out_of_range OR invalid_parameter_value THEN
    RAISE EXCEPTION 'Import : ligne mal formée' USING ERRCODE = 'CL047';
  END;
  IF v_bad > 0 THEN
    RAISE EXCEPTION 'Import : % ligne(s) invalide(s) (référence vide, montant nul, date ou devise invalide)', v_bad
      USING ERRCODE = 'CL047';
  END IF;

  -- Même fichier, même compte, deux sessions : la seconde attend la première puis voit l'import existant.
  PERFORM pg_advisory_xact_lock(hashtextextended('statement-import:' || v_account || ':' || v_sha, 0));
  SELECT * INTO v_existing FROM statement_import WHERE account_id = v_account AND file_sha256 = v_sha;
  IF FOUND THEN
    RETURN jsonb_build_object('import_id', v_existing.id, 'created', 0, 'matched', 0,
                              'existing', v_existing.lines_created + v_existing.lines_existing);
  END IF;

  -- Lignes nouvelles (une instruction pour tout le fichier) ; les doublons du fichier et les lignes déjà connues
  -- sont ignorés par ON CONFLICT (account_id, source, external_ref) DO NOTHING.
  WITH src AS (
    SELECT DISTINCT ON (btrim(e.el->>'external_ref'))
           btrim(e.el->>'external_ref') AS external_ref, (e.el->>'value_date')::date AS value_date,
           (e.el->>'amount')::bigint AS amount, e.el->>'currency' AS currency
      FROM jsonb_array_elements(p_lines) WITH ORDINALITY e(el, ord)
     ORDER BY btrim(e.el->>'external_ref'), e.ord),
  ins AS (
    INSERT INTO external_statement_line (operator_id, ledger_id, account_id, source, external_ref, value_date, amount,
                                         currency, statement_import_id)
    SELECT l.operator_id, v_ledger, v_account, v_source, s.external_ref, s.value_date, s.amount, s.currency, v_id
      FROM src s
    ON CONFLICT (account_id, source, external_ref) DO NOTHING
    RETURNING 1)
  SELECT count(*) INTO v_created FROM ins;

  -- Rapprochement automatique par table source, sur toutes les lignes non rapprochées du compte.
  WITH todo AS MATERIALIZED (
    SELECT e.id, e.operator_id, e.ledger_id, e.account_id, e.external_ref, e.amount
      FROM external_statement_line e
     WHERE e.account_id = v_account AND e.matched_tx_id IS NULL AND e.matched_anomaly_id IS NULL),
  cand AS MATERIALIZED (
    SELECT t.id AS line_id, pt.topup_tx_id AS tx_id
      FROM todo t JOIN psp_topup pt ON pt.provider_payment_ref = t.external_ref
                                   AND pt.operator_id = t.operator_id AND pt.ledger_id = t.ledger_id
     WHERE pt.topup_tx_id IS NOT NULL
    UNION ALL
    SELECT t.id, pc.chargeback_tx_id
      FROM todo t JOIN psp_chargeback pc ON pc.provider_dispute_id = t.external_ref AND pc.operator_id = t.operator_id
                  JOIN psp_topup pt ON pt.psp_topup_id = pc.psp_topup_id AND pt.ledger_id = t.ledger_id
     WHERE pc.chargeback_tx_id IS NOT NULL
    UNION ALL
    SELECT t.id, po.settled_tx_id
      FROM todo t JOIN payout po ON po.external_ref = t.external_ref
                                AND po.operator_id = t.operator_id AND po.ledger_id = t.ledger_id
     WHERE po.settled_tx_id IS NOT NULL),
  valid AS MATERIALIZED (
    SELECT c.line_id, c.tx_id
      FROM cand c JOIN todo t ON t.id = c.line_id
                  JOIN journal_transaction jt ON jt.id = c.tx_id AND jt.operator_id = t.operator_id
                                              AND jt.ledger_id = t.ledger_id
       -- Signe de la ligne = signe du mouvement net de la transaction sur le compte (posting : + débit = entrée sur un
       -- compte ASSET), et montant égal au net ou à la somme des postings de ce signe (brut, frais postés sur le même
       -- compte). Signe contraire ou autre montant : la ligne reste non rapprochée (manuel ou anomalie).
     WHERE (SELECT sign(m.net) = sign(t.amount) AND t.amount IN (m.net, m.gross)
              FROM (SELECT sum(p.amount) AS net,
                           sum(p.amount) FILTER (WHERE sign(p.amount) = sign(t.amount)) AS gross
                      FROM posting p WHERE p.transaction_id = c.tx_id AND p.account_id = t.account_id) m)),
  uniq AS MATERIALIZED (
    -- MATERIALIZED : sans cela le planificateur peut réévaluer la recherche pour chaque ligne mise à jour.
    SELECT line_id, (array_agg(DISTINCT tx_id))[1] AS tx_id FROM valid GROUP BY line_id
    HAVING count(DISTINCT tx_id) = 1)
  UPDATE external_statement_line e
     SET matched_tx_id = u.tx_id, matched_by = v_by, matched_at = clock_timestamp()
    FROM uniq u WHERE e.id = u.line_id;
  GET DIAGNOSTICS v_matched = ROW_COUNT;

  INSERT INTO statement_import (id, operator_id, ledger_id, account_id, source, file_sha256, statement_date,
                                closing_balance, currency, imported_by, lines_created, lines_existing, lines_matched)
  VALUES (v_id, l.operator_id, v_ledger, v_account, v_source, v_sha, v_date, v_closing, v_cur, v_by,
          v_created, v_total - v_created, v_matched);
  RETURN jsonb_build_object('import_id', v_id, 'created', v_created, 'matched', v_matched,
                            'existing', v_total - v_created);
END $$;

CREATE OR REPLACE FUNCTION match_statement_line(p_line bigint, p_tx uuid, p_anomaly uuid, p_actor uuid)
RETURNS external_statement_line
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l external_statement_line%ROWTYPE;
BEGIN
  PERFORM assert_tenant((SELECT e.operator_id FROM external_statement_line e WHERE e.id = p_line));
  IF p_actor IS NULL THEN RAISE EXCEPTION 'Rapprochement : auteur obligatoire' USING ERRCODE = 'CL047'; END IF;
  IF (p_tx IS NULL) = (p_anomaly IS NULL) THEN
    RAISE EXCEPTION 'Rapprochement : désigner exactement une transaction ou une anomalie' USING ERRCODE = 'CL047';
  END IF;
  -- La ligne est verrouillée ensuite (ordre des verrous) : deux sessions sur la même ligne s'attendent.
  SELECT * INTO l FROM external_statement_line WHERE id = p_line FOR UPDATE;
  IF l.matched_tx_id IS NOT NULL OR l.matched_anomaly_id IS NOT NULL THEN
    RAISE EXCEPTION 'Ligne de relevé déjà rapprochée' USING ERRCODE = 'CL043';
  END IF;
  IF p_tx IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM journal_transaction t
        WHERE t.id = p_tx AND t.operator_id = l.operator_id AND t.ledger_id = l.ledger_id
          AND EXISTS (SELECT 1 FROM posting p WHERE p.transaction_id = t.id AND p.account_id = l.account_id)) THEN
    RAISE EXCEPTION 'Rapprochement : transaction introuvable, d''un autre grand livre, ou qui ne touche pas le compte'
      USING ERRCODE = 'CL047';
  END IF;
  IF p_anomaly IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM anomaly n
        WHERE n.id = p_anomaly AND n.operator_id = l.operator_id AND n.ledger_id = l.ledger_id AND n.status = 'OPEN'
          AND n.kind IN ('PSP_TOPUP_OVER_LIMIT', 'PSP_TOPUP_NOT_CREDITED', 'PSP_MISMATCH')) THEN
    RAISE EXCEPTION 'Rapprochement : anomalie introuvable, résolue, d''un autre grand livre ou de type non PSP'
      USING ERRCODE = 'CL047';
  END IF;
  UPDATE external_statement_line
     SET matched_tx_id = p_tx, matched_anomaly_id = p_anomaly, matched_by = p_actor, matched_at = clock_timestamp()
   WHERE id = p_line
  RETURNING * INTO l;
  RETURN l;
END $$;

-- ================================================================================================
-- 2. Demandes de remboursement (T008) : fonctions d'accès, table (emporte déclencheurs, index,
-- RLS), gardes. Aucune clé étrangère entrante ni vue dépendante ; pas de CASCADE.
-- ================================================================================================
DROP FUNCTION refund_request_operator(uuid);
DROP FUNCTION promote_due_refund_requests();
DROP TABLE refund_request;
DROP FUNCTION refund_request_scope_guard();
DROP FUNCTION refund_request_transition_guard();
DROP FUNCTION refund_request_insert_guard();

-- ================================================================================================
-- 3. Espèces dues (T009) : plus aucun rendu ni ouverture d'anomalie par la base. Les anomalies
-- historiques CASH_TOPUP_OVER_LIMIT restent lisibles (C-001). edge_counter_op (0070) appelle encore
-- open_cash_due_anomaly : OP-N223 (ADR-309), écart accepté, non modifiée ici ; toute recharge
-- espèces de la passerelle V2 échoue (passerelle désactivée).
-- ================================================================================================
DROP FUNCTION refund_cash_due_for_session(uuid, uuid, text, uuid, uuid, uuid);
DROP FUNCTION refund_cash_due(uuid, uuid, text, uuid, uuid, uuid);
DROP FUNCTION open_cash_due_anomaly(uuid, uuid, bigint, uuid);
DROP TRIGGER anomaly_cash_due_guard ON anomaly;
DROP FUNCTION anomaly_cash_due_guard();
DROP INDEX journal_transaction_partial_refund_idx;

-- ================================================================================================
-- 4. Fonctions redéfinies (T010) : CREATE OR REPLACE (mêmes OID, mêmes droits ; aucun GRANT).
-- 4a. open_event_ledger : sans la ligne L-ESP-A-RENDRE (0008 l. 15-79). Les comptes existants
-- restent.
-- ================================================================================================
CREATE OR REPLACE FUNCTION open_event_ledger(p_event uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE ev event%ROWTYPE; holder uuid; issuer uuid; plt uuid; dest text; lg uuid;
BEGIN
  SELECT * INTO ev FROM event WHERE id = p_event;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF EXISTS (SELECT 1 FROM ledger WHERE scope_type = 'EVENT' AND scope_id = p_event) THEN
    RAISE EXCEPTION 'Événement : grand livre déjà ouvert' USING ERRCODE = 'CL001';
  END IF;
  holder := CASE ev.funds_holder WHEN 'ORGANIZER' THEN ev.organizer_id WHEN 'OPERATOR' THEN ev.operator_id
                                 ELSE ev.funds_holder_party_id END;
  issuer := CASE ev.issuer WHEN 'OPERATOR' THEN ev.operator_id ELSE ev.organizer_id END;
  -- La plateforme est une partie unique ; la plus ancienne fait foi si une base d'essai en contient plusieurs.
  SELECT id INTO plt FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1;
  IF plt IS NULL THEN
    RAISE EXCEPTION 'Événement : partie plateforme absente' USING ERRCODE = 'CL001';
  END IF;
  SELECT breakage_destination INTO dest FROM jurisdiction_profile WHERE id = ev.jurisdiction_id;

  INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
  VALUES (ev.operator_id, 'EVENT', p_event, ev.currency, issuer, holder)
  RETURNING id INTO lg;

  INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side, allow_negative, hot)
  SELECT ev.operator_id, lg, a.code, a.family::account_family, a.purpose,
         CASE a.owner WHEN 'H' THEN holder WHEN 'O' THEN ev.organizer_id WHEN 'P' THEN ev.operator_id WHEN 'T' THEN plt END,
         a.side, a.neg, a.hot
    FROM (VALUES
      ('A-TRANSIT',         'ASSET',    'CASH_TRANSIT',        'H',  'D', false, false),
      ('A-BANQUE',          'ASSET',    'BANK',                'H',  'D', false, false),
      ('L-ORG-COM',         'CLAIM',    'ORG_COM',             'O',  'C', false, true),
      ('L-ORG-PLACE',       'CLAIM',    'ORG_PLACE',           'O',  'C', false, false),
      ('L-ORG-FFEST',       'CLAIM',    'ORG_FFEST',           'O',  'C', false, false),
      ('L-ORG-TVA',         'CLAIM',    'ORG_TAX',             'O',  'C', false, true),
      ('L-ORG-CASSE',       'CLAIM',    'ORG_CASSE',           'O',  'C', false, false),
      ('L-ORG-CAUTION',     'CLAIM',    'ORG_DEPOSIT',         'O',  'C', false, false),
      ('L-ORG-CAUTION-ACQ', 'CLAIM',    'ORG_DEPOSIT_FORFEIT', 'O',  'C', false, false),
      ('L-ORG-PROMO',       'CLAIM',    'ORG_PROMO',           'O',  'D', true,  false),
      ('L-ORG-FPSP',        'CLAIM',    'ORG_FPSP',            'O',  'D', true,  true),
      ('L-ORG-FPREST',      'CLAIM',    'ORG_FPREST',          'O',  'D', true,  false),
      ('L-ORG-PERTES',      'CLAIM',    'ORG_PERTES',          'O',  'D', true,  false),
      ('L-ORG-CREANCES',    'CLAIM',    'ORG_RECEIVABLE',      'O',  'D', true,  false),
      ('L-ORG-VERS',        'CLAIM',    'ORG_VERS',            'O',  'D', true,  false),
      ('L-OPE-FRAIS',       'CLAIM',    'OPE_FRAIS',           'P',  'C', false, false),
      ('L-OPE-TVA',         'CLAIM',    'OPE_TAX',             'P',  'C', false, false),
      ('L-OPE-CASSE',       'CLAIM',    'OPE_CASSE',           'P',  'C', false, false),
      ('L-OPE-FPSP',        'CLAIM',    'OPE_FPSP',            'P',  'D', true,  true),
      ('L-OPE-PERTES',      'CLAIM',    'OPE_PERTES',          'P',  'D', true,  false),
      ('L-OPE-REDEV',       'CLAIM',    'OPE_REDEV',           'P',  'D', true,  false),
      ('L-OPE-VERS',        'CLAIM',    'OPE_VERS',            'P',  'D', true,  false),
      ('L-PLT-REDEV',       'CLAIM',    'PLT_REDEV',           'T',  'C', false, false),
      ('L-PLT-TVA',         'CLAIM',    'PLT_TAX',             'T',  'C', false, false),
      ('L-PLT-VERS',        'CLAIM',    'PLT_VERS',            'T',  'D', true,  false),
      ('L-VERS-ENCOURS',    'CLAIM',    'PAYOUT_PENDING',      NULL, 'C', false, false),
      ('S-ATTENTE',         'SUSPENSE', 'SUSPENSE',            NULL, 'D', true,  false),
      ('L-LEGAL-CASSE',     'CLAIM',    'LEGAL_BREAKAGE',      NULL, 'C', false, false)
    ) AS a(code, family, purpose, owner, side, neg, hot)
   WHERE a.code <> 'L-LEGAL-CASSE' OR dest = 'LEGAL_ACCOUNT';
  RETURN lg;
END $$;

-- 4b. replace_media : sans l'UPDATE d'anomalie de 0082 (l. 47-48), qui suivait les espèces dues
-- au bracelet neuf.
CREATE OR REPLACE FUNCTION replace_media(p_old uuid, p_new uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE o media%ROWTYPE; n media%ROWTYPE; bo media_batch%ROWTYPE; bn media_batch%ROWTYPE;
BEGIN
  PERFORM assert_tenant(tenant_of_media(p_old)); PERFORM assert_tenant(tenant_of_media(p_new));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  SELECT * INTO o FROM media WHERE id = p_old FOR UPDATE;
  SELECT * INTO n FROM media WHERE id = p_new FOR UPDATE;
  IF o.wallet_id IS NULL THEN RAISE EXCEPTION 'L''ancien bracelet n''a pas de portefeuille' USING ERRCODE = 'CL020'; END IF;
  -- Contrôles d'état (revue 2, M5) : on remplace un bracelet en service ou déclaré perdu, par un bracelet neuf
  IF o.status NOT IN ('ACTIVE','SUSPENDED') THEN
    RAISE EXCEPTION 'Remplacement impossible : ancien bracelet %', o.status USING ERRCODE = 'CL020';
  END IF;
  IF n.status NOT IN ('PERSONALIZED','ISSUED') OR n.wallet_id IS NOT NULL OR n.deposit_status <> 'NONE' THEN
    RAISE EXCEPTION 'Le bracelet de remplacement doit être neuf (état %)', n.status USING ERRCODE = 'CL020';
  END IF;
  SELECT * INTO bo FROM media_batch WHERE id = o.batch_id;
  SELECT * INTO bn FROM media_batch WHERE id = n.batch_id;
  IF bn.organizer_id IS DISTINCT FROM bo.organizer_id THEN
    RAISE EXCEPTION 'Le bracelet de remplacement doit appartenir au même organisateur' USING ERRCODE = 'CL020';
  END IF;
  -- La caution suit le détenteur (DB-B2) : elle passe au nouveau bracelet, sinon elle ne pourrait plus être
  -- rendue ni acquise (l'ancien bracelet n'a plus de portefeuille). Même mode exigé pour la rendre correctement.
  IF o.deposit_status = 'HELD' AND bn.deposit_mode IS DISTINCT FROM bo.deposit_mode THEN
    RAISE EXCEPTION 'Caution détenue : le bracelet de remplacement doit venir d''un lot de même mode de caution'
      USING ERRCODE = 'CL020';
  END IF;
  IF o.deposit_status IN ('HELD','DUE') THEN
    UPDATE media SET deposit_status = o.deposit_status, deposit_held = o.deposit_held WHERE id = p_new;
    UPDATE media SET deposit_status = 'NONE', deposit_held = 0 WHERE id = p_old;
  END IF;
  UPDATE media SET status = 'REPLACED', wallet_id = NULL WHERE id = p_old;
  -- Pas d'activation : ni contrôle du mode d'activation, ni préchargement, ni écriture comptable (SPEC §6.1, §7.8)
  IF n.status = 'PERSONALIZED' THEN UPDATE media SET status = 'ISSUED' WHERE id = p_new; END IF;
  UPDATE media SET wallet_id = o.wallet_id, status = 'ACTIVE' WHERE id = p_new;
  INSERT INTO media_assignment (operator_id, media_id, wallet_id, currency, token_hash)
  SELECT operator_id, id, o.wallet_id, wallet_currency(o.wallet_id), token_hash FROM media WHERE id = p_new;
  -- Les portefeuilles des autres devises suivent aussi le nouveau bracelet
  INSERT INTO media_assignment (operator_id, media_id, wallet_id, currency, token_hash)
  SELECT a.operator_id, p_new, a.wallet_id, a.currency, (SELECT token_hash FROM media WHERE id = p_new)
    FROM media_assignment a WHERE a.media_id = p_old AND a.released_at IS NULL AND a.wallet_id <> o.wallet_id;
  UPDATE media_assignment SET released_at = now(), release_reason = 'REPLACED'
   WHERE media_id = p_old AND released_at IS NULL;
END $$;

-- 4c. merchant_account_hot : les comptes de casse ne sont plus forcés à allow_negative (kit
-- l. 404-411). Pas de reprise des comptes existants (C-001) : FR-008 vaut pour les comptes créés
-- après cette migration.
CREATE OR REPLACE FUNCTION merchant_account_hot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- un compte chaud n'a pas de contrôle de sens en ligne : il doit accepter le côté opposé (contrainte du compte)
  IF NEW.purpose = 'MERCHANT' THEN NEW.hot := true; NEW.allow_negative := true; END IF;
  RETURN NEW;
END $$;

-- 4d. release_media (kit l. 1360-1380) : message sans le nom refund_cash_due ; contrôle CL020
-- identique. Condition sur l'anomalie CASH_TOPUP_OVER_LIMIT ouverte conservée telle quelle
-- (anomalies historiques).
CREATE OR REPLACE FUNCTION release_media(p_media uuid, p_reason text DEFAULT 'RETURNED') RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE m media%ROWTYPE; bal bigint;
BEGIN
  PERFORM assert_tenant(tenant_of_media(p_media));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  SELECT * INTO m FROM media WHERE id = p_media FOR UPDATE;
  IF m.deposit_status = 'HELD' THEN
    RAISE EXCEPTION 'Restitution refusée : caution de % à rendre d''abord (refund_deposit)', m.deposit_held USING ERRCODE = 'CL020';
  END IF;
  -- Anomalie historique d'espèces dues (recharge hors ligne au-delà du plafond, ADR-63) encore
  -- ouverte : aucun rendu n'existe plus (ADR-302) ; la restitution reste refusée tant qu'elle est
  -- ouverte (DB-I11, condition conservée)
  IF EXISTS (SELECT 1 FROM anomaly WHERE media_id = p_media AND kind = 'CASH_TOPUP_OVER_LIMIT' AND status = 'OPEN') THEN
    RAISE EXCEPTION 'Restitution refusée : espèces dues au détenteur (anomalie historique ouverte)'
      USING ERRCODE = 'CL020';
  END IF;
  -- Soldes verrouillés pendant le contrôle (revue 2, M3) : aucune recharge ne peut passer entre le contrôle et la libération
  PERFORM 1 FROM account_balance ab JOIN account a ON a.id = ab.account_id
    JOIN media_assignment ma ON ma.wallet_id = a.wallet_id AND ma.media_id = p_media AND ma.released_at IS NULL
   ORDER BY ab.account_id FOR UPDATE OF ab;
  -- Tous les portefeuilles rattachés (un par devise) doivent être soldés
  SELECT sum(wallet_spendable(wallet_id)) INTO bal FROM media_assignment WHERE media_id = p_media AND released_at IS NULL;
  IF coalesce(bal, 0) <> 0 THEN RAISE EXCEPTION 'Restitution refusée : solde de % à rembourser ou passer en casse', bal USING ERRCODE = 'CL020'; END IF;
  UPDATE media_assignment SET released_at = now(), release_reason = p_reason
   WHERE media_id = p_media AND released_at IS NULL;
  UPDATE media SET wallet_id = NULL, status = 'RELEASED' WHERE id = p_media;
END $$;
