-- Migration 0168 : pertes « Autre » groupées et annulables, preuves et gardes en base (mission PE,
-- lot WP02 ; ADR-427, ADR-477, complète ADR-420 et ADR-426, modifie ADR-447 ; SPEC §11.3).
-- A FAIRE RELIRE PAR UNE PERSONNE : grand livre, argent, droits, fonctions DEFINER.
-- La perte groupée et l'annulation d'une perte s'écrivent sous une demande approuvée, relue ici ;
-- l'application n'écrit aucune des deux preuves. Toute perte, annulation et rapprochement d'une
-- session s'attendent sur le verrou `other-payment-loss-session:<session>`.
-- Reprises : définitions de la base au niveau 0167 (pg_get_functiondef), seules les différences
-- annoncées. Aucune migration ne nomme un rôle : les droits vont dans post-roles.sql (§44).

-- 1. Demandes d'approbation : deux actions ajoutées ----------------------------------------------
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT', 'DESK_DEBT_WRITEOFF',
  'APP_PSP_SELECTION', 'EVENT_SETTLE', 'EVENT_CLOSE', 'OFFLINE_LIMITS_CHANGE',
  'OTHER_PAYMENT_LOSS', 'PSP_SETTLEMENT', 'OTHER_PAYMENT_GROUP_LOSS',
  'OTHER_PAYMENT_LOSS_CANCELLATION')) NOT VALID;

-- 2. Preuves --------------------------------------------------------------------------------------
CREATE TABLE public.other_payment_group_loss (
  loss_tx_id          uuid        PRIMARY KEY,
  operator_id         uuid        NOT NULL REFERENCES public.party (id),
  ledger_id           uuid        NOT NULL REFERENCES public.ledger (id),
  cash_session_id     uuid        NOT NULL REFERENCES public.cash_session (cash_session_id),
  other_method        text        NOT NULL,
  amount              bigint      NOT NULL CHECK (amount > 0),
  other_payment_ids   uuid[]      NOT NULL CHECK (cardinality(other_payment_ids) >= 2),
  approval_request_id uuid        NOT NULL UNIQUE REFERENCES public.approval_request (id),
  requested_by        uuid        NOT NULL REFERENCES public.app_user (id),
  approved_by         uuid        NOT NULL REFERENCES public.app_user (id),
  reason              text        NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  created_at          timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (ledger_id, loss_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  CONSTRAINT other_payment_group_loss_two_people CHECK (approved_by <> requested_by)
);
CREATE TABLE public.other_payment_loss_cancellation (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id         uuid        NOT NULL REFERENCES public.party (id),
  ledger_id           uuid        NOT NULL REFERENCES public.ledger (id),
  cash_session_id     uuid        NOT NULL REFERENCES public.cash_session (cash_session_id),
  loss_tx_id          uuid        NOT NULL UNIQUE,
  reversal_tx_id      uuid        UNIQUE,
  other_payment_ids   uuid[]      NOT NULL CHECK (cardinality(other_payment_ids) >= 1),
  approval_request_id uuid        NOT NULL UNIQUE REFERENCES public.approval_request (id),
  requested_by        uuid        NOT NULL REFERENCES public.app_user (id),
  approved_by         uuid        NOT NULL REFERENCES public.app_user (id),
  reason              text        NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  created_at          timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (ledger_id, loss_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  FOREIGN KEY (ledger_id, reversal_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  CONSTRAINT other_payment_loss_cancellation_two_people CHECK (approved_by <> requested_by)
);
ALTER TABLE public.other_payment_group_loss ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.other_payment_group_loss FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.other_payment_group_loss
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
ALTER TABLE public.other_payment_loss_cancellation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.other_payment_loss_cancellation FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.other_payment_loss_cancellation
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
REVOKE ALL ON public.other_payment_group_loss, public.other_payment_loss_cancellation FROM PUBLIC;

-- Ajout seul, pour tout rôle (propriétaire compris).
CREATE TRIGGER other_payment_group_loss_append_only
  BEFORE UPDATE OR DELETE ON public.other_payment_group_loss
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER other_payment_group_loss_no_truncate
  BEFORE TRUNCATE ON public.other_payment_group_loss
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
-- Une seule modification admise : l'écriture inverse vient compléter la preuve.
CREATE FUNCTION public.other_payment_loss_cancellation_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.reversal_tx_id IS NULL AND NEW.reversal_tx_id IS NOT NULL
       AND to_jsonb(NEW) - 'reversal_tx_id' = to_jsonb(OLD) - 'reversal_tx_id' THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'Annulation de perte : ajout seul' USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION public.other_payment_loss_cancellation_append_only() FROM PUBLIC;
CREATE TRIGGER other_payment_loss_cancellation_append_only
  BEFORE UPDATE OR DELETE ON public.other_payment_loss_cancellation
  FOR EACH ROW EXECUTE FUNCTION public.other_payment_loss_cancellation_append_only();
CREATE TRIGGER other_payment_loss_cancellation_no_truncate
  BEFORE TRUNCATE ON public.other_payment_loss_cancellation
  FOR EACH STATEMENT EXECUTE FUNCTION public.other_payment_loss_cancellation_append_only();

-- Une écriture peut couvrir plusieurs achats : l'index unique devient un index, la garde passe dans
-- other_payment_immutable.
DROP INDEX public.other_payment_loss_tx_once;
CREATE INDEX other_payment_loss_tx_idx ON public.other_payment (loss_tx_id)
  WHERE loss_tx_id IS NOT NULL;
-- 3. Plafond : chaque écriture comptée une fois (une perte groupée couvre plusieurs achats) ----
CREATE OR REPLACE FUNCTION public.other_payment_loss_room(p_other_payment uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE WHEN s.status = 'CLOSED' THEN greatest(0,
           least(
             coalesce((SELECT c.declared_amount FROM cash_session_other_count c
                        WHERE c.cash_session_id = s.cash_session_id
                          AND c.other_method = o.other_method
                          AND c.count_no = (SELECT max(n.count_no) FROM cash_session_count n
                                             WHERE n.cash_session_id = s.cash_session_id)), 0),
             coalesce((SELECT x.expected FROM cash_session_other_totals(s.cash_session_id) x
                        WHERE x.other_method = o.other_method), 0))
           - coalesce((SELECT sum(m.amount) FROM other_payment m
                        WHERE m.cash_session_id = s.cash_session_id
                          AND m.other_method = o.other_method
                          AND EXISTS (SELECT 1 FROM external_statement_line l
                                       WHERE l.matched_tx_id = m.tx_id)), 0)
           + coalesce((SELECT sum(p.amount) FROM posting p
                         JOIN account a ON a.id = p.account_id AND a.code = 'A-TRANSIT'
                        WHERE p.transaction_id IN (
                          SELECT d.loss_tx_id FROM other_payment d
                           WHERE d.cash_session_id = s.cash_session_id
                             AND d.other_method = o.other_method)), 0)) END::bigint
    FROM other_payment o JOIN cash_session s ON s.cash_session_id = o.cash_session_id
   WHERE o.id = p_other_payment
$function$;

-- 4. Verrou et état d'une session -----------------------------------------------------------------
-- Première instruction de toute perte ou annulation ; rejouable dans la transaction.
CREATE FUNCTION public.other_payment_session_lock(p_session uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('other-payment-loss-session:' || p_session, 0));
END $$;
REVOKE ALL ON FUNCTION public.other_payment_session_lock(uuid) FROM PUBLIC;

-- INVOKER : la RLS de l'appelant s'applique ; aucune ligne pour une session qu'il ne voit pas.
-- shortfall : attendu moins déclaré au dernier comptage, 0 tant que la session n'est pas fermée.
CREATE FUNCTION public.other_payment_loss_state(p_session uuid, p_method text)
RETURNS TABLE (shortfall bigint, room bigint, remaining_ids uuid[])
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN s.status = 'CLOSED' THEN greatest(0,
           coalesce((SELECT x.expected FROM cash_session_other_totals(s.cash_session_id) x
                      WHERE x.other_method = p_method), 0)
           - coalesce((SELECT c.declared_amount FROM cash_session_other_count c
                        WHERE c.cash_session_id = s.cash_session_id AND c.other_method = p_method
                          AND c.count_no = (SELECT max(n.count_no) FROM cash_session_count n
                                             WHERE n.cash_session_id = s.cash_session_id)), 0))
         ELSE 0 END::bigint,
         CASE WHEN s.status = 'CLOSED' THEN coalesce(
           (SELECT other_payment_loss_room(o.id) FROM other_payment o
             WHERE o.cash_session_id = s.cash_session_id AND o.other_method = p_method
             LIMIT 1), 0) END::bigint,
         ARRAY(SELECT o.id FROM other_payment o
                WHERE o.cash_session_id = s.cash_session_id AND o.other_method = p_method
                  AND o.loss_tx_id IS NULL
                  AND NOT EXISTS (SELECT 1 FROM external_statement_line l
                                   WHERE l.matched_tx_id = o.tx_id)
                  AND NOT EXISTS (SELECT 1 FROM journal_transaction r
                                   WHERE r.reverses_id = o.tx_id)
                ORDER BY o.id)
    FROM cash_session s WHERE s.cash_session_id = p_session
$$;
REVOKE ALL ON FUNCTION public.other_payment_loss_state(uuid, text) FROM PUBLIC;

-- Deux personnes distinctes et actives, chacune administratrice de l'organisateur de l'événement
-- ou du partenaire. Interne : appelée par les fonctions DEFINER ci-dessous.
CREATE FUNCTION public.other_payment_two_admins(p_requester uuid, p_decider uuid, p_event uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  -- Deux personnes : le décompte de 2 identités distinctes l'exige.
  SELECT (
    SELECT count(DISTINCT u.id)
      FROM event e
      JOIN app_user u ON u.operator_id = e.operator_id
      JOIN role_assignment ra ON ra.user_id = u.id AND ra.operator_id = e.operator_id
     WHERE e.id = p_event AND u.id IN (p_requester, p_decider) AND u.status = 'ACTIVE'
       AND ra.revoked_at IS NULL
       AND ((ra.role = 'ORGANIZER_ADMIN' AND ra.scope_type = 'ORGANIZER'
             AND ra.scope_id = e.organizer_id)
            OR (ra.role = 'OPERATOR_ADMIN' AND ra.scope_type = 'OPERATOR'
                AND ra.scope_id = e.operator_id))) = 2
$$;
REVOKE ALL ON FUNCTION public.other_payment_two_admins(uuid, uuid, uuid) FROM PUBLIC;

-- 5. Perte groupée --------------------------------------------------------------------------------
-- L'ADJUSTMENT est écrit par l'appelant dans la même transaction, sous le verrou de la session. La
-- base relit la demande, recalcule la liste et le montant, contrôle l'écriture, écrit la preuve.
CREATE FUNCTION public.record_other_payment_group_loss(p_approval uuid, p_tx uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  ar approval_request%ROWTYPE; s cash_session%ROWTYPE; st record;
  v_method text; v_reason text; v_amount bigint; v_lines int; v_loss bigint; v_transit bigint;
BEGIN
  SELECT * INTO ar FROM approval_request WHERE id = p_approval AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF ar.action <> 'OTHER_PAYMENT_GROUP_LOSS' OR ar.target_id IS NULL THEN
    RAISE EXCEPTION 'Perte groupée : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  SELECT * INTO s FROM cash_session x
   WHERE x.cash_session_id = ar.target_id AND x.operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM other_payment_session_lock(s.cash_session_id);
  SELECT * INTO ar FROM approval_request WHERE id = p_approval FOR UPDATE;
  v_method := ar.payload ->> 'other_method';
  v_reason := btrim(ar.payload ->> 'reason');
  IF ar.status <> 'APPROVED'
     OR NOT other_payment_two_admins(ar.requested_by, ar.decided_by, s.event_id)
     OR (v_method IN ('WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER')) IS NOT TRUE
     OR jsonb_typeof(ar.payload -> 'reason') IS DISTINCT FROM 'string'
     OR char_length(v_reason) NOT BETWEEN 3 AND 500
     OR (ar.payload - 'amount' - 'other_payment_ids') IS DISTINCT FROM jsonb_build_object(
          'cash_session_id', s.cash_session_id, 'other_method', v_method,
          'reason', ar.payload -> 'reason', 'scope_type', 'EVENT', 'scope_id', s.event_id) THEN
    RAISE EXCEPTION 'Perte groupée : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  PERFORM 1 FROM other_payment o
   WHERE o.cash_session_id = s.cash_session_id AND o.other_method = v_method
   ORDER BY o.id FOR UPDATE;
  SELECT * INTO st FROM other_payment_loss_state(s.cash_session_id, v_method);
  -- Le plus petit du reste imputable et de la somme des achats restants.
  v_amount := least(st.room, (SELECT coalesce(sum(o.amount), 0) FROM other_payment o
                               WHERE o.id = ANY (st.remaining_ids)));
  IF st.room IS NULL OR st.shortfall = 0 OR cardinality(st.remaining_ids) < 2
     OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Perte groupée refusée : ni manque, ni deux achats restants, ni reste'
      USING ERRCODE = 'CL082';
  END IF;
  IF ar.payload -> 'other_payment_ids' IS DISTINCT FROM to_jsonb(st.remaining_ids)
     OR ar.payload -> 'amount' IS DISTINCT FROM to_jsonb(v_amount) THEN
    RAISE EXCEPTION 'Perte groupée refusée : la liste ou le montant a changé'
      USING ERRCODE = 'CL082';
  END IF;
  PERFORM 1 FROM journal_transaction t
   WHERE t.id = p_tx AND t.ledger_id = s.ledger_id AND t.event_id = s.event_id
     AND t.type = 'ADJUSTMENT' AND t.source = 'BACKOFFICE'
     AND t.idempotency_key = 'other-payment-group-loss:' || ar.id
     AND t.created_by = ar.requested_by AND t.approved_by = ar.decided_by
     AND row_of_current_transaction(t.xmin)
     -- Une écriture qui sert déjà une perte n'en sert pas une seconde.
     AND NOT EXISTS (SELECT 1 FROM other_payment o WHERE o.loss_tx_id = t.id);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perte groupée : l''écriture ne correspond pas' USING ERRCODE = 'CL001';
  END IF;
  SELECT count(*),
         coalesce(sum(p.amount) FILTER (WHERE a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES')), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)
    INTO v_lines, v_loss, v_transit
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = p_tx;
  IF v_lines <> 2 OR v_loss <> v_amount OR v_transit <> -v_amount THEN
    RAISE EXCEPTION 'Perte groupée : lignes de l''écriture invalides' USING ERRCODE = 'CL001';
  END IF;
  BEGIN
    INSERT INTO other_payment_group_loss (loss_tx_id, operator_id, ledger_id, cash_session_id,
      other_method, amount, other_payment_ids, approval_request_id, requested_by, approved_by,
      reason)
    VALUES (p_tx, v_operator, s.ledger_id, s.cash_session_id, v_method, v_amount,
      st.remaining_ids, ar.id, ar.requested_by, ar.decided_by, v_reason);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Perte groupée : demande déjà exécutée' USING ERRCODE = 'CL023';
  END;
  UPDATE other_payment SET loss_tx_id = p_tx WHERE id = ANY (st.remaining_ids);
END $$;
REVOKE ALL ON FUNCTION public.record_other_payment_group_loss(uuid, uuid) FROM PUBLIC;

-- 6. Annulation -----------------------------------------------------------------------------------
-- begin ouvre la preuve ; l'appelant écrit l'inverse ; finish l'attache et libère les achats ; le
-- COMMIT juge l'ensemble. Une perte est ce que désigne other_payment.loss_tx_id : un ADJUSTMENT
-- d'anomalie ou de compensation n'est désigné par aucun achat.
CREATE FUNCTION public.begin_other_payment_loss_cancellation(p_approval uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  ar approval_request%ROWTYPE; t journal_transaction%ROWTYPE; s cash_session%ROWTYPE;
  v_session uuid; v_status text; v_amount bigint; v_ids uuid[]; v_id uuid; v_constraint text;
BEGIN
  SELECT * INTO ar FROM approval_request WHERE id = p_approval AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF ar.action <> 'OTHER_PAYMENT_LOSS_CANCELLATION' OR ar.target_id IS NULL THEN
    RAISE EXCEPTION 'Annulation de perte : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  SELECT * INTO t FROM journal_transaction x
   WHERE x.id = ar.target_id AND x.operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  v_session := coalesce(
    (SELECT o.cash_session_id FROM other_payment o
      WHERE o.loss_tx_id = t.id AND o.operator_id = v_operator LIMIT 1),
    (SELECT k.cash_session_id FROM other_payment_loss_cancellation k
      WHERE k.loss_tx_id = t.id AND k.operator_id = v_operator));
  IF v_session IS NULL THEN
    RAISE EXCEPTION 'Annulation : l''écriture visée n''est pas une perte « Autre »'
      USING ERRCODE = 'CL001';
  END IF;
  PERFORM other_payment_session_lock(v_session);
  IF EXISTS (SELECT 1 FROM other_payment_loss_cancellation k WHERE k.loss_tx_id = t.id) THEN
    RAISE EXCEPTION 'Perte déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  SELECT * INTO s FROM cash_session x
   WHERE x.cash_session_id = v_session AND x.operator_id = v_operator;
  -- Statut de l'événement (SPEC §12.1), sous verrou partagé : avant ceux de l'écriture.
  SELECT e.status::text INTO v_status FROM event e WHERE e.id = s.event_id FOR SHARE;
  IF (v_status IN ('LIVE', 'RECONCILING')) IS NOT TRUE THEN
    RAISE EXCEPTION 'Annulation de perte refusée au statut % de l''événement', v_status
      USING ERRCODE = 'CL004';
  END IF;
  PERFORM 1 FROM other_payment o WHERE o.loss_tx_id = t.id ORDER BY o.id FOR UPDATE;
  SELECT array_agg(o.id ORDER BY o.id) INTO v_ids FROM other_payment o WHERE o.loss_tx_id = t.id;
  SELECT sum(p.amount) INTO v_amount
    FROM posting p JOIN account a ON a.id = p.account_id
   WHERE p.transaction_id = t.id AND a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES');
  SELECT * INTO ar FROM approval_request WHERE id = p_approval FOR UPDATE;
  IF ar.status <> 'APPROVED'
     OR NOT other_payment_two_admins(ar.requested_by, ar.decided_by, s.event_id)
     OR jsonb_typeof(ar.payload -> 'reason') IS DISTINCT FROM 'string'
     OR char_length(btrim(ar.payload ->> 'reason')) NOT BETWEEN 3 AND 500
     OR ar.payload IS DISTINCT FROM jsonb_build_object('loss_transaction_id', t.id,
          'amount', v_amount, 'reason', ar.payload -> 'reason', 'scope_type', 'EVENT',
          'scope_id', s.event_id) THEN
    RAISE EXCEPTION 'Annulation de perte : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  BEGIN
    INSERT INTO other_payment_loss_cancellation (operator_id, ledger_id, cash_session_id,
      loss_tx_id, other_payment_ids, approval_request_id, requested_by, approved_by, reason)
    VALUES (v_operator, t.ledger_id, v_session, t.id, v_ids, ar.id, ar.requested_by,
      ar.decided_by, btrim(ar.payload ->> 'reason'))
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'other_payment_loss_cancellation_approval_request_id_key' THEN
      RAISE EXCEPTION 'Annulation de perte : demande déjà exécutée' USING ERRCODE = 'CL023';
    END IF;
    RAISE EXCEPTION 'Perte déjà annulée' USING ERRCODE = 'CL035';
  END;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.begin_other_payment_loss_cancellation(uuid) FROM PUBLIC;

CREATE FUNCTION public.finish_other_payment_loss_cancellation(p_cancellation uuid,
                                                              p_reversal_tx uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  c other_payment_loss_cancellation%ROWTYPE;
BEGIN
  SELECT * INTO c FROM other_payment_loss_cancellation x
   WHERE x.id = p_cancellation AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF c.reversal_tx_id IS NOT NULL THEN
    RAISE EXCEPTION 'Perte déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  PERFORM 1 FROM journal_transaction t
   WHERE t.id = p_reversal_tx AND t.ledger_id = c.ledger_id AND t.type = 'REVERSAL'
     AND t.reverses_id = c.loss_tx_id AND t.source = 'BACKOFFICE'
     AND t.idempotency_key = 'other-payment-loss-cancellation:' || c.id
     AND t.created_by = c.requested_by AND t.approved_by = c.approved_by
     -- Même événement que la perte : sinon une liste par événement la verrait sans son annulation.
     AND t.event_id IS NOT DISTINCT FROM
         (SELECT x.event_id FROM journal_transaction x WHERE x.id = c.loss_tx_id)
     AND row_of_current_transaction(t.xmin);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Annulation de perte : écriture inverse absente ou différente'
      USING ERRCODE = 'CL001';
  END IF;
  UPDATE other_payment_loss_cancellation SET reversal_tx_id = p_reversal_tx WHERE id = c.id;
  UPDATE other_payment SET loss_tx_id = NULL WHERE loss_tx_id = c.loss_tx_id;
  -- Photo : échéance retirée si l'objet existe encore et n'est pas réservé à l'effacement. Le
  -- verrou de l'envoi fait passer son tour à la prise concurrente (SKIP LOCKED).
  PERFORM 1 FROM receipt_upload u
    JOIN receipt_photo r ON r.object_key = u.object_key
   WHERE r.other_payment_id = ANY (c.other_payment_ids)
   ORDER BY u.object_key FOR UPDATE OF u;
  UPDATE receipt_photo r SET purge_after = NULL
   WHERE r.other_payment_id = ANY (c.other_payment_ids) AND r.purged_at IS NULL
     AND r.purge_after IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM receipt_upload u
                      WHERE u.object_key = r.object_key AND u.claimed_at IS NOT NULL);
END $$;
REVOKE ALL ON FUNCTION public.finish_other_payment_loss_cancellation(uuid, uuid) FROM PUBLIC;

-- Jugée au COMMIT : preuve complète, achats libérés, inverse présent.
CREATE FUNCTION public.other_payment_loss_cancellation_commit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c other_payment_loss_cancellation%ROWTYPE;
BEGIN
  SELECT * INTO c FROM other_payment_loss_cancellation x WHERE x.id = NEW.id;
  IF NOT FOUND OR c.reversal_tx_id IS NULL
     OR EXISTS (SELECT 1 FROM other_payment o WHERE o.loss_tx_id = c.loss_tx_id)
     OR NOT EXISTS (SELECT 1 FROM journal_transaction t
                     WHERE t.id = c.reversal_tx_id AND t.type = 'REVERSAL'
                       AND t.reverses_id = c.loss_tx_id) THEN
    RAISE EXCEPTION 'Annulation de perte incomplète' USING ERRCODE = 'CL001';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.other_payment_loss_cancellation_commit() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER other_payment_loss_cancellation_commit
  AFTER INSERT ON public.other_payment_loss_cancellation
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION public.other_payment_loss_cancellation_commit();
-- 7. Perte simple : verrou de la session d'abord, écriture de la transaction, règle d'ADR-427 ---
-- Seules différences avec 0145 : le verrou passe en tête ; l'écriture doit être celle de la
-- transaction courante ; refus tant qu'un autre achat reste dans une caisse en manque ;
-- l'unicité de l'écriture est tenue par other_payment_immutable (l'index unique n'existe plus).
CREATE OR REPLACE FUNCTION public.record_other_payment_loss(p_other_payment uuid, p_tx uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  op other_payment%ROWTYPE; t journal_transaction%ROWTYPE;
  v_lines int; v_loss bigint; v_transit bigint; v_room bigint; st record;
BEGIN
  PERFORM assert_tenant((SELECT operator_id FROM other_payment WHERE id = p_other_payment));
  PERFORM other_payment_session_lock(
    (SELECT cash_session_id FROM other_payment WHERE id = p_other_payment));
  SELECT * INTO op FROM other_payment WHERE id = p_other_payment FOR UPDATE;
  IF op.loss_tx_id IS NOT NULL
     OR EXISTS (SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = op.tx_id)
     OR EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = op.tx_id) THEN
    RAISE EXCEPTION 'Perte refusée : achat rapproché, contre-passé ou déjà en perte'
      USING ERRCODE = 'CL082';
  END IF;
  SELECT * INTO t FROM journal_transaction WHERE id = p_tx;
  IF NOT FOUND OR t.type <> 'ADJUSTMENT' OR t.ledger_id <> op.ledger_id THEN
    RAISE EXCEPTION 'Perte : écriture absente, d''un autre type ou d''un autre grand livre'
      USING ERRCODE = 'CL001';
  END IF;
  -- Exactement deux lignes : le compte de pertes du payeur au débit, A-TRANSIT au crédit.
  SELECT count(*),
         coalesce(sum(p.amount) FILTER (WHERE a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES')
                                          AND p.amount > 0), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)
    INTO v_lines, v_loss, v_transit
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = t.id;
  IF v_lines <> 2 OR v_loss <= 0 OR v_transit <> -v_loss OR v_loss > op.amount THEN
    RAISE EXCEPTION 'Perte : lignes de l''écriture invalides ou montant supérieur à l''achat'
      USING ERRCODE = 'CL001';
  END IF;
  -- ADR-427 : dans une caisse en manque, aucune perte simple tant qu'un autre achat reste.
  SELECT * INTO st FROM other_payment_loss_state(op.cash_session_id, op.other_method);
  IF st.shortfall > 0 AND cardinality(array_remove(st.remaining_ids, op.id)) > 0 THEN
    RAISE EXCEPTION 'Perte refusée : % autre(s) achat(s) de la caisse en manque sans issue',
      cardinality(array_remove(st.remaining_ids, op.id)) USING ERRCODE = 'CL082';
  END IF;
  v_room := other_payment_loss_room(op.id);
  IF v_room IS NULL OR v_loss > v_room THEN
    RAISE EXCEPTION 'Perte refusée : session non fermée, ou manque déjà imputé à la fermeture'
      USING ERRCODE = 'CL082';
  END IF;
  -- L'écriture de la transaction : personne d'autre ne la voit, aucune autre perte ne la prend.
  IF NOT EXISTS (SELECT 1 FROM journal_transaction j
                  WHERE j.id = p_tx AND row_of_current_transaction(j.xmin)) THEN
    RAISE EXCEPTION 'Perte : écriture d''une autre transaction' USING ERRCODE = 'CL001';
  END IF;
  UPDATE other_payment SET loss_tx_id = t.id WHERE id = op.id;
END $function$;

-- 8. Rapprochement : verrou partagé de la session avant celui de l'achat ------------------------
-- Seule différence avec 0138 : les deux lectures préalables et le verrou.
CREATE OR REPLACE FUNCTION public.other_payment_match_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE op other_payment%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('other-payment-loss-session:'
                                                        || x.cash_session_id, 0))
     FROM other_payment x
    WHERE x.tx_id = NEW.matched_tx_id AND x.operator_id = NEW.operator_id;
  SELECT * INTO op FROM other_payment
   WHERE tx_id = NEW.matched_tx_id AND operator_id = NEW.operator_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  -- ADR-420 point 3 : la perte est confirmée ; l'argent arrivé ensuite reste une ligne non
  -- rapprochée, visible. Le verrou ci-dessus met en file une perte concurrente.
  IF op.loss_tx_id IS NOT NULL THEN
    RAISE EXCEPTION 'Rapprochement : achat déjà passé en perte' USING ERRCODE = 'CL082';
  END IF;
  IF NEW.amount <> op.amount THEN
    RAISE EXCEPTION 'Rapprochement : montant ou sens différent de celui de l''achat'
      USING ERRCODE = 'CL047';
  END IF;
  IF EXISTS (SELECT 1 FROM external_statement_line l
              WHERE l.matched_tx_id = NEW.matched_tx_id AND l.id <> NEW.id) THEN
    RAISE EXCEPTION 'Rapprochement : achat déjà rapproché d''une ligne' USING ERRCODE = 'CL047';
  END IF;
  RETURN NEW;
END $function$;

-- 9. Ligne « Autre » : une écriture pour un seul achat sauf perte groupée prouvée ; retour à nul
-- sous la preuve d'annulation de la transaction courante seulement.
CREATE OR REPLACE FUNCTION public.other_payment_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW) - 'loss_tx_id') = (to_jsonb(OLD) - 'loss_tx_id') THEN
      IF OLD.loss_tx_id IS NULL AND NEW.loss_tx_id IS NOT NULL THEN
        -- Un autre achat sur la même écriture, ou une preuve groupée qui ne couvre pas celui-ci.
        IF (CASE WHEN EXISTS (SELECT 1 FROM other_payment_group_loss g
                              WHERE g.loss_tx_id = NEW.loss_tx_id)
             THEN NOT EXISTS (SELECT 1 FROM other_payment_group_loss g
                               WHERE g.loss_tx_id = NEW.loss_tx_id
                                 AND NEW.id = ANY (g.other_payment_ids))
             ELSE EXISTS (SELECT 1 FROM other_payment o
                           WHERE o.loss_tx_id = NEW.loss_tx_id AND o.id <> NEW.id)
           END) THEN
          RAISE EXCEPTION 'Perte : écriture déjà rattachée à un autre achat'
            USING ERRCODE = 'CL001';
        END IF;
        RETURN NEW;
      END IF;
      IF OLD.loss_tx_id IS NOT NULL AND NEW.loss_tx_id IS NULL THEN
        IF EXISTS (SELECT 1 FROM other_payment_loss_cancellation k
                    WHERE k.loss_tx_id = OLD.loss_tx_id AND NEW.id = ANY (k.other_payment_ids)
                      AND k.reversal_tx_id IS NOT NULL
                      AND row_of_current_transaction(k.xmin)) THEN
          RETURN NEW;
        END IF;
      END IF;
    END IF;
  END IF;
  RAISE EXCEPTION 'Achat « Autre » : ligne immuable (% refusé)', TG_OP USING ERRCODE = 'CL001';
END $function$;

-- 10. Photo : l'échéance ne se retire que sous l'annulation de la transaction courante -----------
CREATE OR REPLACE FUNCTION public.receipt_photo_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.purge_after IS NOT NULL AND NEW.purge_after IS NULL AND OLD.purged_at IS NULL
       AND (to_jsonb(NEW) - 'purge_after') = (to_jsonb(OLD) - 'purge_after') THEN
      IF EXISTS (SELECT 1 FROM other_payment_loss_cancellation k
                  WHERE OLD.other_payment_id = ANY (k.other_payment_ids)
                    AND k.reversal_tx_id IS NOT NULL
                    AND row_of_current_transaction(k.xmin)) THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - 'purged_at' - 'purge_after')
         = (to_jsonb(OLD) - 'purged_at' - 'purge_after')
     AND (OLD.purged_at IS NULL OR NEW.purged_at IS NOT DISTINCT FROM OLD.purged_at)
     AND (OLD.purge_after IS NULL OR NEW.purge_after IS NOT DISTINCT FROM OLD.purge_after) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Photo de reçu : ligne immuable (% refusé)', TG_OP USING ERRCODE = 'CL001';
END $function$;

-- 11. Annulation : les deux portes de la liste fermée (ADR-447), à la seule perte prouvée --------
-- Seule différence : un ADJUSTMENT passe sous la preuve ouverte dans CETTE transaction qui le
-- désigne ; au COMMIT, sous la preuve qui désigne CETTE annulation.
CREATE OR REPLACE FUNCTION public.manual_transaction_reversal_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_type text;
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  IF (v_type = 'ADJUSTMENT' AND NOT EXISTS (
       SELECT 1 FROM other_payment_loss_cancellation k
        WHERE k.loss_tx_id = NEW.reverses_id AND k.reversal_tx_id IS NULL
          AND row_of_current_transaction(k.xmin)))
     OR (v_type = 'ANOMALY_RESOLUTION' AND NOT EXISTS (
       SELECT 1 FROM anomaly_resolution r
         JOIN journal_transaction s ON s.reverses_id = r.shortfall_tx_id
        WHERE r.transaction_id = NEW.reverses_id)) THEN
    RAISE EXCEPTION 'Une écriture manuelle ne se contre-passe pas' USING ERRCODE = 'CL001';
  END IF;
  -- Vente avec un manque : soldes de l'union (vente, comptes de pertes) pris d'avance dans l'ordre
  -- d'account_id ; une résolution ne peut plus se valider entre cette écriture et son COMMIT.
  IF v_type = 'PURCHASE' AND EXISTS (SELECT 1 FROM anomaly a
                                      WHERE a.kind = 'OFFLINE_SHORTFALL'
                                        AND a.transaction_id = NEW.reverses_id) THEN
    -- Ordre d'une vente : terminal, bracelet, soldes. Les clés étrangères de l'insertion
    -- demanderaient les deux premiers après les soldes : interblocage avec une vente en cours.
    PERFORM 1 FROM device WHERE id = NEW.device_id FOR KEY SHARE;
    PERFORM 1 FROM media WHERE id = NEW.media_id FOR KEY SHARE;
    INSERT INTO account_balance (account_id, operator_id)
      SELECT x.id, NEW.operator_id FROM account x
       WHERE x.ledger_id = NEW.ledger_id AND x.purpose IN ('OPE_PERTES', 'ORG_PERTES')
         AND NOT x.hot
    ON CONFLICT (account_id) DO NOTHING;
    PERFORM 1 FROM account_balance ab
     WHERE ab.account_id IN (
       SELECT p.account_id FROM posting p WHERE p.transaction_id = NEW.reverses_id
       UNION
       SELECT x.id FROM account x
        WHERE x.ledger_id = NEW.ledger_id AND x.purpose IN ('OPE_PERTES', 'ORG_PERTES'))
     ORDER BY ab.account_id FOR UPDATE;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.manual_transaction_reversal_commit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_type text; r anomaly_resolution%ROWTYPE; v_lines jsonb; v_mirror text[];
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  -- Liste fermée (ADR-447). IS NOT TRUE : une origine invisible est refusée.
  -- 0165 (ADR-475) : TOPUP_CASH seulement sous la correction qui désigne CETTE annulation ; sa
  -- complétude est jugée par cash_topup_correction_commit.
  IF (v_type IN ('PURCHASE', 'TOPUP_OTHER', 'ANOMALY_RESOLUTION')
      OR (v_type = 'TOPUP_CASH' AND EXISTS (
            SELECT 1 FROM cash_topup_correction k
             WHERE k.wrong_tx_id = NEW.reverses_id AND k.reversal_tx_id = NEW.id))
      -- 0168 (ADR-477) : ADJUSTMENT sous la seule annulation de perte qui désigne CETTE écriture.
      OR (v_type = 'ADJUSTMENT' AND EXISTS (
            SELECT 1 FROM other_payment_loss_cancellation p
             WHERE p.loss_tx_id = NEW.reverses_id
               AND p.reversal_tx_id = NEW.id))) IS NOT TRUE THEN
    RAISE EXCEPTION 'Contre-passation : cette écriture ne se contre-passe pas'
      USING ERRCODE = 'CL001';
  END IF;
  -- Lignes attendues : celles de l'origine, montants opposés. Une ligne par élément, triées :
  -- deux lignes sur un même compte restent deux lignes. Mêmes comptes = même grand livre (clés
  -- composites de posting). v_mirror NULL = origine invisible : sans ce test, NULL = NULL passe.
  SELECT array_agg(p.account_id::text || '|' || (-p.amount) ORDER BY p.account_id, -p.amount)
    INTO v_mirror FROM posting p WHERE p.transaction_id = NEW.reverses_id;
  IF v_mirror IS NULL
     OR v_mirror IS DISTINCT FROM
        (SELECT array_agg(p.account_id::text || '|' || p.amount ORDER BY p.account_id, p.amount)
           FROM posting p WHERE p.transaction_id = NEW.id) THEN
    RAISE EXCEPTION 'Contre-passation : miroir exact de l''écriture annulée exigé'
      USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM anomaly_resolution x
   WHERE x.form = 'SHORTFALL'
     AND (CASE WHEN v_type = 'PURCHASE' THEN x.shortfall_tx_id ELSE x.transaction_id END)
         = NEW.reverses_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_type = 'PURCHASE' AND NOT EXISTS (SELECT 1 FROM journal_transaction t
                                          WHERE t.reverses_id = r.transaction_id) THEN
    SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', (-p.amount)::text)
                     ORDER BY p.line_no)
      INTO v_lines FROM posting p WHERE p.transaction_id = r.transaction_id;
    -- Ses lignes n'existent pas encore au moment de son insertion : son contrôle attend, même si
    -- l'appelant a rendu les contraintes immédiates.
    SET CONSTRAINTS manual_transaction_reversal_commit_guard DEFERRED;
    PERFORM post_transaction(NEW.ledger_id, 'REVERSAL',
      'anomaly-resolution-reversal:' || r.anomaly_id, NEW.occurred_at, NEW.source, v_lines,
      NEW.event_id, r.transaction_id, NEW.created_by, NEW.approved_by, NULL, NEW.device_id, NULL,
      jsonb_build_object('anomaly_id', r.anomaly_id, 'sale_reversal_tx', NEW.id));
  END IF;
  RETURN NULL;
END $function$;
