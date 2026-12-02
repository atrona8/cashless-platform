-- Migration 0104 : mission B « retrait des remboursements de solde » (retrait-remboursements-01M8VDPK), lot WP01.
-- ADR-302, ADR-307 (SPEC 2.0 : plus aucun remboursement de solde ; le reste non dépensé devient casse définitive),
-- ADR-309 (écart accepté OP-N222 : une contestation carte tardive n'est écrite nulle part jusqu'à la mission H).
-- Décisions du plan : D2 (garde sur l'historique : valeurs et colonnes restent, les nouvelles écritures sont
-- refusées), D3 (grand livre LOCKED fermé à toute écriture, sans exception), D4 (cycle SETTLING -> CLOSED).
-- C-001 : aucune reprise de données. C-003 : aucun SQLSTATE nouveau (CL001, CL003, CL018, CL019, CL047 réutilisés).
--   1. post_transaction : WALLET_REFUND et BREAKAGE_REVERSAL refusés (CL001) ; LOCKED refuse tout (CL003) ;
--      check_late_claim supprimée ; lock_settled_ledger ne pose plus late_claims_until.
--   2. record_chargeback : p_late refusé (CL003), sans écriture.
--   3. Listes fermées (approval_request.action, anomaly.kind, otp_challenge.purpose,
--      jurisdiction_profile.breakage_destination) : valeurs retirées, contraintes NOT VALID.
--   4. Cycle de l'événement : event_status_transition, record_closing_step, closing_new_conditions,
--      event_transition_conditions, set_event_status (six étapes en SETTLING, BREAKAGE d'abord).
-- Les corps redéfinis sont ceux de la dernière définition, aux seules lignes annoncées près (CREATE OR REPLACE :
-- même OID, mêmes droits). Aucun nom de rôle cashless_* ici : droits dans post-roles.sql (WP02).
-- FICHIER À FAIRE RELIRE PAR UNE PERSONNE (clôture, grand livre verrouillé) : l'agent qui l'a écrit ne le relit pas.


-- ============================================================================================================
-- T001-T002. post_transaction : types retirés refusés, grand livre LOCKED fermé à toute écriture
-- Dernière définition : 0060 l. 319-455. Signature, retour, SECURITY, search_path : identiques.
-- Retirés : le bloc d'exception LOCKED (late_claims_until) et l'appel à check_late_claim (étape 3c).
-- ============================================================================================================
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
  -- 7. Plafonds réglementaires sur les portefeuilles crédités (profil de législation du grand livre)
  PERFORM check_wallet_limits(p_ledger, tx, p_type, p_occurred);
  RETURN tx;
END $$;

-- Aucune autre fonction n'appelle check_late_claim (grep sur migrations/ et pg_proc.prosrc, voir la note du lot).
DROP FUNCTION check_late_claim(ledger, text, jsonb);

-- lock_settled_ledger : ne pose plus late_claims_until (colonne gardée, nulle). Dernière définition : kit l. 3037-3058.
-- search_path = public, pg_temp : fixé par 0021 sur la base, et qu'un CREATE OR REPLACE efface (renforcement admis).
CREATE OR REPLACE FUNCTION lock_settled_ledger(p_ledger uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int; lg ledger%ROWTYPE;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  PERFORM pg_advisory_xact_lock(hashtextextended('debit-authority:' || p_ledger, 0));
  SELECT * INTO lg FROM ledger WHERE id = p_ledger FOR NO KEY UPDATE;
  IF lg.status = 'LOCKED' THEN RETURN; END IF;
  IF lg.status <> 'CLOSING' OR (lg.scope_type = 'EVENT'
       AND (SELECT status FROM event WHERE id = lg.scope_id) IS DISTINCT FROM 'CLOSED') THEN
    RAISE EXCEPTION 'Verrouillage impossible : grand livre % (événement non clos)', lg.status USING ERRCODE = 'CL019';
  END IF;
  n := ledger_unsettled(p_ledger);
  IF n > 0 THEN
    RAISE EXCEPTION 'Verrouillage impossible : % position(s) non soldée(s)', n USING ERRCODE = 'CL019';
  END IF;
  UPDATE ledger SET status = 'LOCKED',
         locked_until = greatest(coalesce(locked_until, clock_timestamp()), clock_timestamp())
   WHERE id = p_ledger;
  PERFORM seal_ledger(p_ledger, interval '0');           -- scellement final (§13.7)
END $$;

-- ============================================================================================================
-- T003. record_chargeback : la contestation tardive est refusée, sans aucune écriture (OP-N222)
-- Dernière définition : 0038 l. 1088. Les droits (REVOKE de 0038, GRANT de post-roles.sql) sont conservés.
-- ============================================================================================================
CREATE OR REPLACE FUNCTION record_chargeback(p_psp_topup uuid, p_dispute_id text, p_amount bigint,
                                  p_late boolean DEFAULT false)
RETURNS TABLE (psp_chargeback_id uuid, duplicate boolean, remaining bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := psp_session_operator();
  t psp_topup%ROWTYPE;
  cb psp_chargeback%ROWTYPE;
  v_net bigint;
  v_sum bigint;
  v_id uuid := gen_random_uuid();
  v_anomaly uuid;
BEGIN
  IF p_psp_topup IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO t FROM psp_topup x WHERE x.psp_topup_id = p_psp_topup AND x.operator_id = v_operator
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_dispute_id IS NULL OR length(p_dispute_id) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Contestation : identifiant de 1 à 200 caractères' USING ERRCODE = 'CL001';
  END IF;
  v_net := psp_topup_net_credited(t.psp_topup_id);
  SELECT coalesce(sum(c.amount), 0) INTO v_sum FROM psp_chargeback c WHERE c.psp_topup_id = t.psp_topup_id;
  -- Doublon : rend l'existant, sans écriture ni contrôle du montant.
  SELECT * INTO cb FROM psp_chargeback c
   WHERE c.psp_configuration_id = t.psp_configuration_id AND c.provider_dispute_id = p_dispute_id;
  IF FOUND THEN
    IF cb.psp_topup_id <> t.psp_topup_id THEN
      RAISE EXCEPTION 'Contestation : identifiant déjà utilisé pour une autre recharge'
        USING ERRCODE = 'CL029';
    END IF;
    RETURN QUERY SELECT cb.psp_chargeback_id, true, v_net - v_sum;
    RETURN;
  END IF;
  IF t.status <> 'SUCCEEDED' OR t.topup_tx_id IS NULL OR t.method <> 'CARD'
     OR p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Contestation non permise (recharge %, moyen %)', t.status, t.method
      USING ERRCODE = 'CL044';
  END IF;
  IF p_amount > v_net - v_sum THEN
    RAISE EXCEPTION 'Contestation au-delà du montant net restant (restant %, demandé %)',
      v_net - v_sum, p_amount USING ERRCODE = 'CL043';
  END IF;
  IF coalesce(p_late, false) THEN
    RAISE EXCEPTION 'Contestation après verrouillage : non écrite avant la mission H (OP-N222)'
      USING ERRCODE = 'CL003';
  END IF;
  INSERT INTO psp_chargeback (psp_chargeback_id, operator_id, psp_configuration_id,
                              provider_dispute_id, psp_topup_id, amount, late, anomaly_id)
  VALUES (v_id, v_operator, t.psp_configuration_id, p_dispute_id, t.psp_topup_id, p_amount,
          coalesce(p_late, false), v_anomaly);
  RETURN QUERY SELECT v_id, false, v_net - v_sum - p_amount;
END $$;

-- ============================================================================================================
-- T004. Listes fermées : valeurs retirées, contraintes posées NOT VALID (les lignes passées restent lisibles ;
-- toute insertion ou mise à jour est contrôlée). Les autres valeurs sont reprises à l'identique de la base.
-- ============================================================================================================
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT')) NOT VALID;

ALTER TABLE anomaly DROP CONSTRAINT anomaly_kind_check;
ALTER TABLE anomaly ADD CONSTRAINT anomaly_kind_check CHECK (kind IN (
  'OFFLINE_SHORTFALL', 'COUNTER_DUPLICATE', 'COUNTER_TIME_INVERSION', 'UID_MISMATCH',
  'RETIRED_IDENTITY', 'SEQ_GAP', 'CHAIN_BROKEN', 'CLOCK_SKEW', 'VOID_CONFLICT',
  'ONLINE_CONFIRMED_MISSING', 'IDEMPOTENCY_CONFLICT', 'NON_COMPLIANT_OPERATION',
  'PERIOD_CLOSED_OPERATION', 'LATE_OFFLINE_SYNC', 'SIGNATURE_MISMATCH', 'CASH_DIFF',
  'PSP_MISMATCH', 'PSP_TOPUP_OVER_LIMIT', 'EDGE_REPLAY_FAILED', 'CARD_VELOCITY',
  'PSP_TOPUP_NOT_CREDITED')) NOT VALID;

ALTER TABLE otp_challenge DROP CONSTRAINT otp_challenge_purpose_check;
ALTER TABLE otp_challenge ADD CONSTRAINT otp_challenge_purpose_check CHECK (purpose IN ('LOGIN')) NOT VALID;

ALTER TABLE jurisdiction_profile DROP CONSTRAINT jurisdiction_profile_breakage_destination_check;
ALTER TABLE jurisdiction_profile ADD CONSTRAINT jurisdiction_profile_breakage_destination_check
  CHECK (breakage_destination IN ('ORGANIZER','OPERATOR','LEGAL_ACCOUNT')) NOT VALID;

-- ============================================================================================================
-- T005. Cycle de l'événement : SETTLING -> CLOSED, la casse en première étape du règlement
-- La valeur REFUND_WINDOW reste dans l'enum event_status (historique, C-001) ; plus aucune transition ne la cite.
-- La valeur OPERATOR_FEE_REGULARIZATION reste dans la contrainte de closing_step.step (historique).
-- ============================================================================================================
DELETE FROM event_status_transition
 WHERE (from_status, to_status) IN (('SETTLING','REFUND_WINDOW'), ('REFUND_WINDOW','CLOSED'));
INSERT INTO event_status_transition (from_status, to_status) VALUES ('SETTLING','CLOSED');

-- Ordre unique (six étapes, toutes en SETTLING, la casse d'abord). Dernière définition : 0084 l. 74-104.
CREATE OR REPLACE FUNCTION record_closing_step(p_event uuid, p_step text, p_status text, p_tx uuid[], p_summary jsonb,
                                    p_actor uuid)
RETURNS closing_step
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  steps constant text[] := ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
                                 'OPERATOR_FEE', 'PLATFORM_FEE'];
  pos int := array_position(steps, p_step);
  ev event%ROWTYPE; r closing_step%ROWTYPE;
BEGIN
  PERFORM assert_tenant(tenant_of_event(p_event));
  IF pos IS NULL OR p_status IS NULL OR p_status NOT IN ('DONE', 'NOT_APPLICABLE') OR p_actor IS NULL
     OR (p_summary IS NOT NULL AND jsonb_typeof(p_summary) <> 'object') THEN
    RAISE EXCEPTION 'Étape de clôture : étape, statut, auteur ou résumé invalide' USING ERRCODE = 'CL047';
  END IF;
  SELECT * INTO ev FROM event WHERE id = p_event FOR KEY SHARE;
  PERFORM pg_advisory_xact_lock(hashtextextended('closing-step:' || p_event || ':' || p_step, 0));
  SELECT * INTO r FROM closing_step WHERE event_id = p_event AND step = p_step;
  IF FOUND THEN RETURN r; END IF;
  IF ev.status <> 'SETTLING' THEN
    RAISE EXCEPTION 'Étape % : hors de sa phase (événement en %)', p_step, ev.status USING ERRCODE = 'CL019';
  END IF;
  IF pos > 1 AND NOT EXISTS (SELECT 1 FROM closing_step c WHERE c.event_id = p_event AND c.step = steps[pos - 1]) THEN
    RAISE EXCEPTION 'Étape % : l''étape précédente (%) n''est ni faite ni sans objet', p_step, steps[pos - 1]
      USING ERRCODE = 'CL019';
  END IF;
  INSERT INTO closing_step (operator_id, event_id, step, status, done_by, transaction_ids, summary)
  VALUES (ev.operator_id, p_event, p_step, p_status, p_actor, coalesce(p_tx, '{}'), coalesce(p_summary, '{}'))
  RETURNING * INTO r;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION closing_new_conditions(p_event uuid, p_to event_status)
RETURNS TABLE (code text, met boolean, detail text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  steps constant text[] := ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
                                 'OPERATOR_FEE', 'PLATFORM_FEE'];
  n bigint; missing text;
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

CREATE OR REPLACE FUNCTION event_transition_conditions(p_event uuid, p_to event_status)
RETURNS TABLE (code text, met boolean, detail text, source text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE ev event%ROWTYPE; deadline timestamptz; n bigint; v bigint;
BEGIN
  PERFORM assert_tenant(tenant_of_event(p_event));
  SELECT * INTO ev FROM event WHERE id = p_event;
  source := 'DATABASE';

  code := 'TRANSITION_ALLOWED';
  met := EXISTS (SELECT 1 FROM event_status_transition WHERE from_status = ev.status AND to_status = p_to);
  detail := format('Passage %s -> %s %s', ev.status, p_to, CASE WHEN met THEN 'prévu' ELSE 'non prévu' END);
  RETURN NEXT;

  IF p_to = 'SETTLING' THEN
    deadline := event_sync_deadline(p_event);
    SELECT count(*) INTO n FROM event_device_sync_status(p_event) x WHERE NOT x.caught_up;
    code := 'DEVICES_CAUGHT_UP';
    met := n = 0 OR clock_timestamp() >= coalesce(deadline, 'infinity');
    detail := CASE WHEN n = 0 THEN 'Tous les terminaux sont à jour'
                   WHEN met THEN format('%s terminal(aux) en retard, date limite de synchronisation dépassée', n)
                   ELSE format('%s terminal(aux) pas encore à jour avant la date limite de synchronisation', n) END;
    RETURN NEXT;
  END IF;

  IF p_to IN ('RECONCILING','SETTLING','CLOSED') THEN
    SELECT count(*) INTO n FROM ledger l
     WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND l.debit_authority <> 'CENTRAL';
    code := 'DEBIT_AUTHORITY_CENTRAL';
    met := n = 0;
    detail := CASE WHEN met THEN 'Autorité de débit au central'
                   ELSE 'Autorité de débit encore détenue par une passerelle' END;
    RETURN NEXT;
  END IF;

  IF p_to IN ('SETTLING','CLOSED') THEN
    SELECT count(*) FILTER (WHERE b.bal <> 0), coalesce(sum(b.bal), 0) INTO n, v
      FROM (SELECT ledger_purpose_balance(l.id, ARRAY['SUSPENSE']) AS bal
              FROM ledger l WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event) b;
    code := 'SUSPENSE_ZERO';
    met := n = 0;
    detail := CASE WHEN met THEN 'Compte d''attente soldé' ELSE format('Compte d''attente non soldé (%s)', v) END;
    RETURN NEXT;
  END IF;

  IF p_to = 'CLOSED' THEN
    SELECT count(*) INTO n
      FROM party_position pp JOIN party p ON p.id = pp.owner_party_id
      JOIN ledger l ON l.id = pp.ledger_id
     WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event
       AND p.kind IN ('MERCHANT','OPERATOR','PLATFORM') AND pp.net_claim <> 0;
    code := 'PARTY_POSITIONS_ZERO';
    met := n = 0;
    detail := CASE WHEN met THEN 'Commerçants, prestataire et plateforme soldés'
                   ELSE format('%s commerçant(s), prestataire ou plateforme avec un droit net non nul', n) END;
    RETURN NEXT;

    SELECT count(*) FILTER (WHERE b.bal <> 0), coalesce(sum(-b.bal), 0) INTO n, v
      FROM (SELECT ledger_purpose_balance(l.id, ARRAY['PAYOUT_PENDING']) AS bal
              FROM ledger l WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event) b;
    code := 'PAYOUT_PENDING_ZERO';
    met := n = 0;
    detail := CASE WHEN met THEN 'Aucun versement en cours'
                   ELSE format('Versements initiés non confirmés (%s)', v) END;
    RETURN NEXT;
  END IF;

  IF p_to = 'CLOSED' THEN
    -- Solde restant autorisé : le compte légal seulement (0104 : la destination NONE n'existe plus).
    SELECT coalesce(sum(ledger_unsettled(l.id, ARRAY['LEGAL_BREAKAGE'])), 0)
      INTO n FROM ledger l WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event;
    code := 'POSITIONS_SETTLED';
    met := n = 0;
    detail := CASE WHEN met THEN 'Toutes les positions sont soldées'
                   ELSE format('%s position(s) non soldée(s) hors soldes restants autorisés', n) END;
    RETURN NEXT;
  END IF;

  -- Conditions ajoutées par 0084 (une seule définition : closing_new_conditions).
  RETURN QUERY SELECT c.code, c.met, c.detail, 'DATABASE'::text FROM closing_new_conditions(p_event, p_to) c;
END $$;

CREATE OR REPLACE FUNCTION set_event_status(p_event uuid, p_status event_status, p_actor uuid) RETURNS event_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE ev event%ROWTYPE; l ledger%ROWTYPE; lg uuid; v bigint; rem bigint := 0; total_rem bigint := 0;
        keep text[]; to_lock uuid[] := '{}'; cnd record;
BEGIN
  PERFORM assert_tenant(tenant_of_event(p_event));
  IF p_actor IS NULL THEN RAISE EXCEPTION 'Auteur obligatoire' USING ERRCODE = 'CL001'; END IF;
  -- NO KEY UPDATE : compatible avec le KEY SHARE que prennent les écritures (clé étrangère event_id)
  SELECT * INTO ev FROM event WHERE id = p_event FOR NO KEY UPDATE;
  IF NOT EXISTS (SELECT 1 FROM event_status_transition WHERE from_status = ev.status AND to_status = p_status) THEN
    RAISE EXCEPTION 'Passage % -> % non prévu', ev.status, p_status USING ERRCODE = 'CL018';
  END IF;
  -- Date limite de synchronisation (ADR-73) : avant elle, tous les terminaux doivent avoir tout remonté
  IF p_status = 'SETTLING' AND clock_timestamp() < coalesce(event_sync_deadline(p_event), 'infinity') THEN
    SELECT count(*) INTO v FROM event_device_sync_status(p_event) x WHERE NOT x.caught_up;
    IF v > 0 THEN
      RAISE EXCEPTION '% terminal(aux) pas encore à jour avant la date limite de synchronisation (%)', v,
        event_sync_deadline(p_event) USING ERRCODE = 'CL019';
    END IF;
  END IF;
  -- Ordre de verrouillage unique : verrous d'autorité exclusifs (les écritures en vol se terminent), puis les lignes.
  PERFORM pg_advisory_xact_lock(hashtextextended('debit-authority:' || id, 0))
     FROM (SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = p_event ORDER BY id) x;
  -- Conditions ajoutées par 0084 : lecture seule, après les verrous d'autorité (les écritures en vol sont terminées),
  -- mêmes calculs que la copie en lecture (event_transition_conditions) via closing_new_conditions.
  FOR cnd IN SELECT * FROM closing_new_conditions(p_event, p_status) c WHERE NOT c.met LOOP
    RAISE EXCEPTION '%', cnd.detail USING ERRCODE = 'CL019';
  END LOOP;
  FOR l IN SELECT * FROM ledger WHERE scope_type = 'EVENT' AND scope_id = p_event ORDER BY id FOR NO KEY UPDATE LOOP
    lg := l.id; rem := 0;
    -- À partir du rapprochement, plus aucune passerelle ne doit détenir l'autorité de débit (DB-I14)
    IF p_status IN ('RECONCILING','SETTLING','CLOSED') AND l.debit_authority <> 'CENTRAL' THEN
      RAISE EXCEPTION 'Autorité de débit encore détenue par une passerelle : la rendre au central d''abord' USING ERRCODE = 'CL019';
    END IF;
    IF p_status IN ('SETTLING','CLOSED') THEN
      v := ledger_purpose_balance(lg, ARRAY['SUSPENSE']);
      IF v <> 0 THEN RAISE EXCEPTION 'Compte d''attente non soldé (%)', v USING ERRCODE = 'CL019'; END IF;
    END IF;
    IF p_status = 'CLOSED' THEN
      SELECT count(*) INTO v FROM party_position pp JOIN party p ON p.id = pp.owner_party_id
       WHERE pp.ledger_id = lg AND p.kind IN ('MERCHANT','OPERATOR','PLATFORM') AND pp.net_claim <> 0;
      IF v > 0 THEN
        RAISE EXCEPTION '% commerçant(s), prestataire ou plateforme avec un droit net non nul', v USING ERRCODE = 'CL019';
      END IF;
      v := ledger_purpose_balance(lg, ARRAY['PAYOUT_PENDING']);
      IF v <> 0 THEN RAISE EXCEPTION 'Versements initiés non confirmés (%)', -v USING ERRCODE = 'CL019'; END IF;
    END IF;
    IF p_status = 'CLOSED' THEN
      -- seul peut rester dû : le compte légal (0104 : la destination NONE n'existe plus).
      -- Toutes les autres positions doivent être soldées, par partie (droit net) ou par compte sans titulaire.
      keep := ARRAY['LEGAL_BREAKAGE'];
      v := ledger_unsettled(lg, keep);
      IF v > 0 THEN
        RAISE EXCEPTION '% position(s) non soldée(s) hors soldes restants autorisés', v USING ERRCODE = 'CL019';
      END IF;
      rem := -ledger_purpose_balance(lg, keep);
      total_rem := total_rem + rem;
      IF ledger_unsettled(lg) = 0 THEN
        to_lock := to_lock || lg;
      ELSE                                   -- solde restant : seul le versement au compte légal
        UPDATE ledger SET status = 'CLOSING', locked_until = clock_timestamp() WHERE id = lg;
      END IF;
    ELSIF p_status IN ('CLOSING','RECONCILING','SETTLING') THEN
      UPDATE ledger SET status = 'CLOSING' WHERE id = lg;
    END IF;
  END LOOP;
  PERFORM set_config('app.event_status_change', 'on', true);
  UPDATE event SET status = p_status WHERE id = p_event;
  PERFORM set_config('app.event_status_change', '', true);
  FOREACH lg IN ARRAY to_lock LOOP
    UPDATE ledger SET status = 'CLOSING' WHERE id = lg AND status <> 'CLOSING';
    PERFORM lock_settled_ledger(lg);
  END LOOP;
  INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id, remaining)
  VALUES (ev.operator_id, p_event, ev.status, p_status, p_actor, CASE WHEN p_status = 'CLOSED' THEN total_rem END);
  RETURN p_status;
END $$;

