-- Mission J (conversion en UV sur un compte de la plateforme), lot WP02 : garde de conversion.
-- Décision du porteur 03/12/2026, ADR-313 ; décisions de plan P2 à P6 (plan.md) ; interfaces.md
-- §1.4, §1.5.
-- Fichier à faire relire par une personne (argent : garde de conversion, droits du BACKOFFICE).
-- Contenu :
--   1. Garde de conversion dans post_transaction (grands livres PLATFORM seulement) et gardes du
--   type
--      DESK_DEBT_TO_OPERATOR (passage en créance) ;
--   2. Type DESK_DEBT_TO_OPERATOR (liste fermée + types réservés au BACKOFFICE) ;
--   3. Action DESK_DEBT_WRITEOFF, anomalie ISSUANCE_COVERAGE_GAP ;
--   4. Réglage desk_debt_writeoff_delay_days et fonction desk_debt_writeoff_open_at ;
--   5. Condition DESK_DEBT_OPEN dans closing_new_conditions.
-- Listes fermées : mêmes valeurs que la base (relevées par pg_get_constraintdef) plus la valeur
-- nouvelle,
-- posées NOT VALID (les lignes existantes ne sont pas revérifiées). Aucun GRANT ni nom de rôle
-- (WP03,
-- post-roles.sql). Aucun SQLSTATE nouveau. Un grand livre LEGACY n'exécute aucune requête de plus.

SET CONSTRAINTS ALL IMMEDIATE;

-- 2. Types d'écriture -----------------------------------------------------------------------------
ALTER TABLE journal_transaction DROP CONSTRAINT journal_transaction_type_check;
ALTER TABLE journal_transaction ADD CONSTRAINT journal_transaction_type_check CHECK (type IN (
  'TOPUP', 'TOPUP_CASH', 'PROMO_CREDIT', 'PROMO_EXPIRY', 'ACTIVATION_FEE', 'DEPOSIT_TAKEN',
  'DEPOSIT_REFUNDED', 'DEPOSIT_FORFEITED', 'PURCHASE', 'REVERSAL', 'PITCH_FEE', 'OPERATOR_FEE',
  'PLATFORM_FEE', 'ANOMALY_RESOLUTION', 'CASH_CLOSE', 'CASH_DEPOSIT', 'PSP_SETTLEMENT',
  'CHARGEBACK', 'WALLET_REFUND', 'BREAKAGE', 'PAYOUT_INITIATED', 'PAYOUT_CONFIRMED',
  'PAYOUT_FAILED', 'ADJUSTMENT', 'MERCHANT_DEBT_TRANSFER', 'BREAKAGE_REVERSAL',
  'DESK_DEBT_TO_OPERATOR')) NOT VALID;
-- Types réservés au BACKOFFICE (nom réel : journal_transaction_check2) : le passage en créance y
-- entre ;
-- « created_by <> approved_by en BACKOFFICE » (journal_transaction_check) couvre déjà les deux
-- personnes.
ALTER TABLE journal_transaction DROP CONSTRAINT journal_transaction_check2;
ALTER TABLE journal_transaction ADD CONSTRAINT journal_transaction_check2 CHECK (
  type NOT IN ('ADJUSTMENT', 'ANOMALY_RESOLUTION', 'BREAKAGE_REVERSAL', 'DESK_DEBT_TO_OPERATOR')
  OR source = 'BACKOFFICE') NOT VALID;

-- 3. Action d'approbation et anomalie -------------------------------------------------------------
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT',
  'DESK_DEBT_WRITEOFF')) NOT VALID;

ALTER TABLE anomaly DROP CONSTRAINT anomaly_kind_check;
ALTER TABLE anomaly ADD CONSTRAINT anomaly_kind_check CHECK (kind IN (
  'OFFLINE_SHORTFALL', 'COUNTER_DUPLICATE', 'COUNTER_TIME_INVERSION', 'UID_MISMATCH',
  'RETIRED_IDENTITY', 'SEQ_GAP', 'CHAIN_BROKEN', 'CLOCK_SKEW', 'VOID_CONFLICT',
  'ONLINE_CONFIRMED_MISSING', 'IDEMPOTENCY_CONFLICT', 'NON_COMPLIANT_OPERATION',
  'PERIOD_CLOSED_OPERATION', 'LATE_OFFLINE_SYNC', 'SIGNATURE_MISMATCH', 'CASH_DIFF',
  'PSP_MISMATCH', 'PSP_TOPUP_OVER_LIMIT', 'EDGE_REPLAY_FAILED', 'CARD_VELOCITY',
  'PSP_TOPUP_NOT_CREDITED', 'ISSUANCE_COVERAGE_GAP')) NOT VALID;

-- 4. Réglage du délai de passage en créance -------------------------------------------------------
ALTER TABLE edge_platform_setting DROP CONSTRAINT edge_platform_setting_key_check;
ALTER TABLE edge_platform_setting ADD CONSTRAINT edge_platform_setting_key_check
  CHECK (key ~ '^(replay_max_per_sale|replay_max_per_terminal_hour|replay_max_per_cash_topup)(\.[A-Z]{3})?$'
         OR key IN ('pack_delay_seconds', 'desk_debt_writeoff_delay_days'));

-- set_edge_setting : dernière définition 0064 l. 32-58 ; seule la liste des clés admises change.
CREATE OR REPLACE FUNCTION set_edge_setting(p_key text, p_value bigint, p_label text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_before bigint;
BEGIN
  IF p_label IS NULL OR length(btrim(p_label)) = 0 THEN
    RAISE EXCEPTION 'Réglage : libellé de l''auteur obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_value IS NULL OR p_value <= 0 THEN
    RAISE EXCEPTION 'Réglage : valeur strictement positive obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_key IS NULL OR NOT (p_key ~ '^(replay_max_per_sale|replay_max_per_terminal_hour|replay_max_per_cash_topup)(\.[A-Z]{3})?$'
                           OR p_key IN ('pack_delay_seconds', 'desk_debt_writeoff_delay_days')) THEN
    RAISE EXCEPTION 'Réglage : clé inconnue' USING ERRCODE = 'CL001';
  END IF;
  SELECT s.value INTO v_before FROM edge_platform_setting s WHERE s.key = p_key;
  PERFORM set_config('app.edge_setting_write', 'on', true);
  INSERT INTO edge_platform_setting (key, value, updated_by_label)
  VALUES (p_key, p_value, btrim(p_label))
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = clock_timestamp(),
                                  updated_by_label = EXCLUDED.updated_by_label;
  PERFORM set_config('app.edge_setting_write', 'off', true);
  INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before, after, origin)
  VALUES (NULL, NULL, session_user::text, 'EDGE_SETTING_CHANGED', 'EDGE_PLATFORM_SETTING', p_key,
          CASE WHEN v_before IS NULL THEN NULL ELSE jsonb_build_object('value', v_before) END,
          jsonb_build_object('value', p_value, 'label', btrim(p_label)), 'edge-admin');
END $$;

-- Défaut provisoire (§17.2) : 15 jours après la fin de l'événement ; jamais présenté comme validé.
SELECT set_config('app.edge_setting_write', 'on', true);
INSERT INTO edge_platform_setting (key, value, updated_by_label)
VALUES ('desk_debt_writeoff_delay_days', 15, 'défaut provisoire (§17.2), non validé')
ON CONFLICT (key) DO NOTHING;
SELECT set_config('app.edge_setting_write', 'off', true);

-- Première date où la dette du guichet peut passer en créance sur le prestataire : fin de
-- l'événement
-- + délai. Sans date de fin ou sans réglage : 'infinity' (refus fermé). Droits : WP03 (post-
-- roles.sql).
CREATE FUNCTION desk_debt_writeoff_open_at(p_ledger uuid) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT e.ends_at + make_interval(days => s.value::int)
       FROM ledger l
       JOIN event e ON l.scope_type = 'EVENT' AND e.id = l.scope_id
       JOIN edge_platform_setting s ON s.key = 'desk_debt_writeoff_delay_days'
      WHERE l.id = p_ledger),
    'infinity'::timestamptz)
$$;

-- 1. post_transaction : dernière définition 0104 l. 24-141 ; changent : variables, gardes
-- DESK_DEBT_TO_OPERATOR (3),
-- garde de conversion (6b). Signature, retour, SECURITY, search_path identiques.
CREATE OR REPLACE FUNCTION post_transaction(p_ledger uuid, p_type text, p_key text, p_occurred timestamptz,
                                 p_source text, p_lines jsonb, p_event uuid DEFAULT NULL,
                                 p_reverses uuid DEFAULT NULL, p_created_by uuid DEFAULT NULL,
                                 p_approved_by uuid DEFAULT NULL, p_config_version uuid DEFAULT NULL,
                                 p_device uuid DEFAULT NULL, p_media uuid DEFAULT NULL,
                                 p_metadata jsonb DEFAULT '{}')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
-- Codes SQLSTATE propres (traduits un à un en ProblemCode par l'API, voir SPECIFICATION §5.7) :
--   CL001 VALIDATION_FAILED   CL002 IDEMPOTENCY_KEY_REUSED   CL003 LEDGER_LOCKED   CL004 EVENT_CLOSING
--   CL005 PERIOD_CLOSED       CL006 DEBIT_AUTHORITY_EDGE     CL007 INSUFFICIENT_FUNDS
--   CL008 WALLET_LIMIT_EXCEEDED (check_wallet_limits)        CL009 MONTHLY_TOPUP_LIMIT_EXCEEDED
DECLARE
  tx uuid; lg ledger%ROWTYPE; h text; existing_hash text;
  n int; s bigint; bad text; r record;
  v_conv uuid; v_net bigint; v_deb bigint; v_touch boolean; v_wal bigint; v_cash bigint;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  -- Garde EDGE_SYNC (0060, liste d'autorisation sur la CONNEXION, voir l'en-tête de la migration) : échec fermé.
  IF p_source = 'EDGE_SYNC' AND NOT (session_user = current_user OR session_user = 'cashless_edge') THEN
    RAISE EXCEPTION 'Source EDGE_SYNC réservée aux enveloppes de la passerelle' USING ERRCODE = '42501';
  END IF;
  -- 0104 (mission B, ADR-302/ADR-307) : plus aucune écriture de remboursement de solde ni d'annulation de casse,
  -- par aucune source, à aucun statut du grand livre. Avant toute lecture de verrou et toute écriture.
  IF p_type IN ('WALLET_REFUND','BREAKAGE_REVERSAL') THEN
    RAISE EXCEPTION 'Type d''écriture retiré : % (ADR-302)', p_type USING ERRCODE = 'CL001';
  END IF;
  -- 1. Validation du contenu (avant tout verrou)
  SELECT count(*), coalesce(sum((l->>'amount')::bigint),0),
         bool_or((l->>'amount')::bigint = 0)::text
    INTO n, s, bad FROM jsonb_array_elements(p_lines) l;
  IF n < 2 OR s <> 0 OR bad = 'true' THEN
    RAISE EXCEPTION 'Lignes invalides : % lignes, somme %, montant nul : %', n, s, bad USING ERRCODE = 'CL001';
  END IF;
  -- Empreinte de la requête (revue 2, M7) : tout ce qui change le sens de l'écriture, pas seulement les lignes
  h := encode(sha256(convert_to(concat_ws('|', p_type, p_event, p_reverses, p_device, p_media, p_lines::text), 'UTF8')), 'hex');
  -- Verrou PARTAGÉ d'autorité de débit (en mémoire, compatible entre écritures concurrentes) :
  -- une bascule CENTRAL <-> EDGE (verrou exclusif) attend la fin des écritures en vol, et aucune ne démarre pendant.
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || p_ledger, 0));

  -- 2. Idempotence, sûre en concurrence
  SELECT * INTO lg FROM ledger WHERE id = p_ledger;
  IF NOT FOUND THEN RAISE EXCEPTION 'Grand livre inconnu' USING ERRCODE = 'no_data_found'; END IF;
  INSERT INTO journal_transaction (operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                   occurred_at, source, reverses_id, created_by, approved_by,
                                   config_version_id, device_id, media_id, metadata)
       VALUES (lg.operator_id, p_ledger, p_event, p_type, p_key, h,
               p_occurred, p_source, p_reverses, p_created_by, p_approved_by,
               p_config_version, p_device, p_media, coalesce(p_metadata, '{}'))
  ON CONFLICT (ledger_id, idempotency_key) DO NOTHING
  RETURNING id INTO tx;
  IF tx IS NULL THEN
    SELECT id, request_hash INTO tx, existing_hash
      FROM journal_transaction WHERE ledger_id = p_ledger AND idempotency_key = p_key;
    IF existing_hash <> h THEN
      RAISE EXCEPTION 'Clé % déjà utilisée avec un contenu différent', p_key USING ERRCODE = 'CL002';
    END IF;
    RETURN tx;                                      -- rejeu identique : on renvoie l'existant
  END IF;

  -- 3. État du grand livre et période
  -- Grand livre verrouillé : fermé à toute écriture, sans exception (0104, D3 ; OP-N222 pour la contestation tardive).
  IF lg.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Grand livre verrouillé' USING ERRCODE = 'CL003';
  END IF;
  IF lg.status = 'CLOSING' AND p_source = 'ONLINE' AND p_type IN ('TOPUP','TOPUP_CASH','PURCHASE') THEN
    RAISE EXCEPTION 'Événement en clôture : % refusé', p_type USING ERRCODE = 'CL004';
  END IF;
  -- 0107 (mission J, ADR-313) : passage en créance sur le prestataire (dette du guichet). Réservé
  -- au modèle
  -- PLATFORM et à la date d'ouverture ; deux personnes et BACKOFFICE : contraintes de
  -- journal_transaction.
  IF p_type = 'DESK_DEBT_TO_OPERATOR' THEN
    IF lg.funds_model <> 'PLATFORM' THEN
      RAISE EXCEPTION 'Passage en créance : grand livre hors modèle plateforme'
        USING ERRCODE = 'CL001';
    END IF;
    IF clock_timestamp() < desk_debt_writeoff_open_at(p_ledger) THEN
      RAISE EXCEPTION 'Passage en créance ouvert le %', desk_debt_writeoff_open_at(p_ledger)
        USING ERRCODE = 'CL019';
    END IF;
  END IF;
  IF lg.locked_until IS NOT NULL AND p_occurred <= lg.locked_until THEN
    RAISE EXCEPTION 'Période close jusqu''au %', lg.locked_until USING ERRCODE = 'CL005';
  END IF;
  -- Passerelle locale isolée : elle seule débite les portefeuilles ; le central n'accepte que les crédits
  IF lg.debit_authority = 'EDGE' AND p_source <> 'EDGE_SYNC' AND EXISTS (
       SELECT 1 FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid
        WHERE (l->>'amount')::bigint > 0 AND a.purpose IN ('WALLET_PAID','WALLET_PROMO')) THEN
    RAISE EXCEPTION 'Débit de portefeuille refusé : autorité détenue par la passerelle locale' USING ERRCODE = 'CL006';
  END IF;

  -- 3b. Tous les comptes doivent appartenir au grand livre et être actifs
  SELECT string_agg(l->>'account_id', ', ') INTO bad
    FROM jsonb_array_elements(p_lines) l
    LEFT JOIN account a ON a.id = (l->>'account_id')::uuid AND a.ledger_id = p_ledger AND a.is_active
   WHERE a.id IS NULL;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Compte inconnu, inactif ou d''un autre grand livre : %', bad USING ERRCODE = 'CL001'; END IF;

  -- 4. Verrouillage des soldes dans un ordre stable (évite les interblocages)
  --    (les comptes "hot" sont exclus : ni cache, ni verrou)
  INSERT INTO account_balance (account_id, operator_id)
       SELECT DISTINCT a.id, lg.operator_id
         FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid
        WHERE NOT a.hot
  ON CONFLICT (account_id) DO NOTHING;
  PERFORM 1 FROM account_balance
    WHERE account_id IN (SELECT (l->>'account_id')::uuid FROM jsonb_array_elements(p_lines) l)
    ORDER BY account_id FOR UPDATE;

  -- 5. Lignes, dans l'ordre fourni
  INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount, fee_rule_id, memo)
       SELECT lg.operator_id, p_ledger, tx, ord, (l->>'account_id')::uuid, (l->>'amount')::bigint,
              (l->>'fee_rule_id')::uuid, l->>'memo'
         FROM jsonb_array_elements(p_lines) WITH ORDINALITY AS t(l, ord);

  -- 6. Soldes en cache mis à jour par compte (montant agrégé) puis contrôle du sens
  FOR r IN
    WITH d AS (SELECT account_id, sum(amount) AS delta, max(id) AS last_id
                 FROM posting WHERE transaction_id = tx GROUP BY account_id)
    UPDATE account_balance ab SET balance = ab.balance + d.delta, last_posting_id = d.last_id
      FROM d WHERE ab.account_id = d.account_id
    RETURNING ab.account_id, ab.balance
  LOOP
    PERFORM 1 FROM account a
      WHERE a.id = r.account_id
        AND (a.allow_negative OR (a.normal_side = 'D' AND r.balance >= 0) OR (a.normal_side = 'C' AND r.balance <= 0));
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Solde interdit sur % (solde %)',
        (SELECT code FROM account WHERE id = r.account_id), r.balance USING ERRCODE = 'CL007';
    END IF;
  END LOOP;
  -- 6b. Garde de conversion (0107, mission J, ADR-313), grands livres PLATFORM seulement : un seul
  -- IF en tête,
  -- aucune requête pour un grand livre LEGACY. Place : après l'insertion des lignes et le contrôle
  -- CL007, avant
  -- les plafonds (une écriture incomplète est refusée avant tout calcul de plafond). Convention de
  -- signe :
  -- montant > 0 = débit, < 0 = crédit. Les gardes 1 et 3 se lisent dans p_lines (en mémoire) ; la
  -- seule
  -- recherche est l'identifiant de C-CONVERSION (clé unique), la garde 2 lit les comptes
  -- WALLET_PAID.
  IF lg.funds_model = 'PLATFORM' THEN
    SELECT a.id INTO v_conv FROM account a WHERE a.ledger_id = p_ledger AND a.code = 'C-CONVERSION';
    -- Un grand livre PLATFORM sans C-CONVERSION (v_conv nul) : rien ne le touche, la garde 2 refuse
    -- toute UV.
    SELECT coalesce(sum((l->>'amount')::bigint)
                    FILTER (WHERE (l->>'account_id')::uuid = v_conv), 0),
           coalesce(sum((l->>'amount')::bigint) FILTER (WHERE (l->>'account_id')::uuid = v_conv
                                                         AND (l->>'amount')::bigint > 0), 0),
           coalesce(bool_or((l->>'account_id')::uuid = v_conv), false)
      INTO v_net, v_deb, v_touch FROM jsonb_array_elements(p_lines) l;
    -- Garde 3 : seuls TOPUP, TOPUP_CASH et REVERSAL touchent C-CONVERSION.
    IF v_touch AND p_type NOT IN ('TOPUP', 'TOPUP_CASH', 'REVERSAL') THEN
      RAISE EXCEPTION 'Conversion en UV : écriture incomplète (type % interdit sur C-CONVERSION)',
        p_type USING ERRCODE = 'CL001';
    END IF;
    -- Garde 1 : C-CONVERSION est soldé à la fin de la transaction.
    IF v_net <> 0 THEN
      RAISE EXCEPTION 'Conversion en UV : écriture incomplète (C-CONVERSION non soldé)'
        USING ERRCODE = 'CL001';
    END IF;
    -- Garde 2 : aucune UV d'achat (crédit WALLET_PAID) sans l'argent converti dans la même
    -- transaction.
    IF p_type IN ('TOPUP', 'TOPUP_CASH') THEN
      SELECT coalesce(sum(-(l->>'amount')::bigint) FILTER (WHERE a.purpose = 'WALLET_PAID'
                                                            AND (l->>'amount')::bigint < 0), 0),
             coalesce(sum((l->>'amount')::bigint) FILTER (WHERE a.family = 'ASSET'
                                                           AND (l->>'amount')::bigint > 0), 0)
        INTO v_wal, v_cash
        FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid;
      IF v_wal <> v_deb THEN
        RAISE EXCEPTION 'Conversion en UV : écriture incomplète (UV sans conversion)'
          USING ERRCODE = 'CL001';
      END IF;
      -- Renforcement (ajout à interfaces.md §1.4, signalé) : l'argent converti est entré dans un
      -- compte
      -- d'argent (famille ASSET) de la même transaction ; sans lui, la conversion serait de façade.
      IF v_deb > v_cash THEN
        RAISE EXCEPTION 'Conversion en UV : écriture incomplète (UV sans argent reçu)'
          USING ERRCODE = 'CL001';
      END IF;
    END IF;
  END IF;
  -- 7. Plafonds réglementaires sur les portefeuilles crédités (profil de législation du grand livre)
  PERFORM check_wallet_limits(p_ledger, tx, p_type, p_occurred);
  RETURN tx;
END $$;

-- 5. closing_new_conditions : dernière définition 0104 l. 301-340 ; ajout du bloc DESK_DEBT_OPEN
-- (SETTLING).
CREATE OR REPLACE FUNCTION closing_new_conditions(p_event uuid, p_to event_status)
RETURNS TABLE (code text, met boolean, detail text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  steps constant text[] := ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
                                 'OPERATOR_FEE', 'PLATFORM_FEE'];
  n bigint; missing text; v bigint; cur text;
BEGIN
  PERFORM assert_tenant(tenant_of_event(p_event));
  IF p_to = 'RECONCILING' THEN
    SELECT count(*) INTO n FROM cash_session s WHERE s.event_id = p_event AND s.status IN ('OPEN', 'CLOSING');
    code := 'NO_OPEN_CASH_SESSION';
    met := n = 0;
    detail := CASE WHEN met THEN 'Aucune session de caisse ouverte'
                   ELSE format('%s session(s) de caisse ouverte(s) ou en cours de fermeture', n) END;
    RETURN NEXT;
  END IF;
  IF p_to = 'SETTLING' THEN
    SELECT count(*) INTO n
      FROM ledger l CROSS JOIN LATERAL account_reconciliation(l.id) r
     WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND r.code LIKE 'A-PSP-%' AND NOT r.reconciled;
    code := 'PSP_RECONCILED';
    met := n = 0;
    detail := CASE WHEN met THEN 'Comptes PSP rapprochés'
                   ELSE format('%s compte(s) PSP non rapproché(s) avec le relevé', n) END;
    RETURN NEXT;
    -- 0107 (mission J) : dette du guichet = solde de A-TRANSIT et des A-CAISSE-* des grands livres
    -- PLATFORM.
    -- Aucune ligne pour un événement sans grand livre PLATFORM (LEGACY inchangé).
    SELECT count(*), coalesce(sum(d.debt), 0), max(d.currency) INTO n, v, cur
      FROM (SELECT l.currency, coalesce(sum(b.balance), 0) AS debt
              FROM ledger l
              JOIN account a ON a.ledger_id = l.id
                            AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%')
              LEFT JOIN account_balance b ON b.account_id = a.id
             WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND l.funds_model = 'PLATFORM'
             GROUP BY l.id, l.currency) d;
    IF n > 0 THEN
      code := 'DESK_DEBT_OPEN';
      met := v = 0;
      detail := CASE WHEN met THEN 'Dette du guichet soldée'
                     ELSE format('Dette du guichet non soldée : %s %s', v, cur) END;
      RETURN NEXT;
    END IF;
  END IF;
  IF p_to = 'CLOSED' THEN
    SELECT string_agg(s, ', ' ORDER BY array_position(steps, s)) INTO missing
      FROM unnest(steps) s
     WHERE NOT EXISTS (SELECT 1 FROM closing_step c
                        WHERE c.event_id = p_event AND c.step = s AND c.status IN ('DONE', 'NOT_APPLICABLE'));
    code := 'CLOSING_STEPS_DONE';
    met := missing IS NULL;
    detail := CASE WHEN met THEN 'Étapes de clôture faites ou sans objet'
                   ELSE format('Étapes de clôture à faire : %s', missing) END;
    RETURN NEXT;
  END IF;
END $$;
