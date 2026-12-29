-- 0162 : compensation à somme nulle d'une vente tardive ou d'une indemnisation réglée après le
-- versement unique.
-- Mission AL (alignement-spec-01MAR4RK), lot WP08 ; ADR-444, ADR-313, ADR-433 ; SPEC §5.3, §11.4,
-- §12.1 ; contracts/late-sale-compensation.md.
-- Indemnisation comprise (précision du porteur à l'ADR-444). Sans rien à verser : OP-N418.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (argent, fonctions SECURITY DEFINER) : l'agent qui l'a
-- écrit ne le relit pas.
-- Bornes : montants repris des lignes écrites ; une compensation par résolution ; les seuls droits
-- nés de cette résolution ; jamais avant le versement ; somme des lignes nulle.
-- Aucun GRANT ni nom de rôle (post-roles.sql, section 34). Fonctions reprises de
-- pg_get_functiondef.

CREATE TABLE anomaly_resolution_compensation (
  resolution_id   uuid PRIMARY KEY REFERENCES anomaly_resolution(id),
  operator_id     uuid NOT NULL REFERENCES party(id),
  ledger_id       uuid NOT NULL REFERENCES ledger(id),
  transaction_id  uuid NOT NULL UNIQUE,
  -- Versement qui avait soldé les droits au moment de la résolution.
  payout_id       uuid NOT NULL REFERENCES payout(id),
  merchant_id     uuid NOT NULL REFERENCES party(id),
  -- Net du commerçant, commission déduite, à régler hors du système : positif, le prestataire le
  -- lui paie ; nul, rien à payer ; négatif (commission au moins égale à la vente), il le doit.
  merchant_amount bigint NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT anomaly_resolution_compensation_transaction_fk
    FOREIGN KEY (ledger_id, transaction_id) REFERENCES journal_transaction (ledger_id, id)
);
ALTER TABLE anomaly_resolution_compensation ENABLE ROW LEVEL SECURITY;
ALTER TABLE anomaly_resolution_compensation FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anomaly_resolution_compensation
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
CREATE TRIGGER anomaly_resolution_compensation_immutable
  BEFORE UPDATE OR DELETE ON anomaly_resolution_compensation
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER anomaly_resolution_compensation_no_truncate
  BEFORE TRUNCATE ON anomaly_resolution_compensation
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();

-- Seul chemin d'une compensation, appelé par record_anomaly_resolution. Aucun rôle ne l'exécute.
-- Rend l'écriture, ou NULL quand rien n'est à compenser.
CREATE FUNCTION compensate_resolution(p_resolution uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  r anomaly_resolution%ROWTYPE; v_payout uuid; v_sum numeric; v_lines jsonb;
  v_merchant uuid; v_amount bigint; v_event uuid; v_tx uuid;
BEGIN
  PERFORM assert_tenant(v_operator);
  SELECT * INTO r FROM anomaly_resolution WHERE id = p_resolution AND operator_id = v_operator;
  IF NOT FOUND OR r.form NOT IN ('LATE_SALE', 'INDEMNITY') OR r.transaction_id IS NULL THEN RETURN NULL; END IF;
  -- Verrou de validate_payout et de la préparation (déjà pris par anomaly_resolution_lock).
  PERFORM pg_advisory_xact_lock(hashtextextended('payout-prepare:' || r.ledger_id, 0));
  -- Jamais avant le versement : ses écritures (PAYOUT_INITIATED) ont soldé les droits.
  SELECT po.id INTO v_payout FROM payout po
   WHERE po.ledger_id = r.ledger_id AND po.beneficiary_id = r.operator_id
     AND po.status IN ('INITIATED', 'CONFIRMED') AND po.initiated_tx_id IS NOT NULL
   ORDER BY po.initiated_at DESC, po.id LIMIT 1;
  IF v_payout IS NULL THEN RETURN NULL; END IF;
  -- Un droit reste à verser : le versement (complémentaire, ou refait) comprendra la résolution.
  IF payout_operator_entitlement(r.ledger_id) > 0 THEN RETURN NULL; END IF;
  -- Miroir des seules lignes de droits des parties (un portefeuille est aussi un compte CLAIM,
  -- sans titulaire) ; somme non nulle (part prélevée au portefeuille) : rien n'est compensé.
  SELECT sum(p.amount),
         jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', (-p.amount)::text,
                     'memo', 'Compensation après versement') ORDER BY p.line_no)
    INTO v_sum, v_lines
    FROM posting p JOIN account a ON a.id = p.account_id
   WHERE p.transaction_id = r.transaction_id AND a.family = 'CLAIM'
     AND a.owner_party_id IS NOT NULL;
  IF v_sum IS DISTINCT FROM 0 THEN RETURN NULL; END IF;
  SELECT mp.merchant_id, -sum(p.amount) INTO v_merchant, v_amount
    FROM posting p
    JOIN account a ON a.id = p.account_id AND a.purpose = 'MERCHANT'
    JOIN merchant_participation mp ON mp.id = a.participation_id
   WHERE p.transaction_id = r.transaction_id
   GROUP BY mp.merchant_id;
  SELECT t.event_id INTO v_event FROM journal_transaction t WHERE t.id = r.transaction_id;
  v_tx := post_transaction(r.ledger_id, 'ADJUSTMENT', 'resolution-compensation:' || r.id,
    clock_timestamp(), 'BACKOFFICE', v_lines, v_event, NULL, r.created_by, r.approved_by, NULL,
    NULL, NULL, jsonb_build_object('anomaly_id', r.anomaly_id,
      'compensates_tx', r.transaction_id, 'payout_id', v_payout));
  BEGIN
    INSERT INTO anomaly_resolution_compensation (resolution_id, operator_id, ledger_id,
      transaction_id, payout_id, merchant_id, merchant_amount)
    VALUES (r.id, v_operator, r.ledger_id, v_tx, v_payout, v_merchant, v_amount);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Compensation déjà écrite pour cette résolution' USING ERRCODE = 'CL163';
  END;
  RETURN v_tx;
END $$;
REVOKE ALL ON FUNCTION compensate_resolution(uuid) FROM PUBLIC;

-- Verrous : autorité de débit puis versements, comme validate_payout, avant les soldes.
CREATE OR REPLACE FUNCTION public.anomaly_resolution_lock(p_anomaly uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_device uuid; v_media uuid; v_ledger uuid;
BEGIN
  SELECT a.ledger_id INTO v_ledger FROM anomaly a
   WHERE a.id = p_anomaly
     AND a.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
  IF v_ledger IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || v_ledger, 0));
    PERFORM pg_advisory_xact_lock(hashtextextended('payout-prepare:' || v_ledger, 0));
  END IF;
  SELECT a.device_id, coalesce(a.media_id, t.media_id) INTO v_device, v_media
    FROM anomaly a LEFT JOIN journal_transaction t ON t.id = a.transaction_id
   WHERE a.id = p_anomaly
     AND a.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
  PERFORM 1 FROM device WHERE id = v_device FOR SHARE;
  PERFORM 1 FROM media WHERE id = v_media FOR SHARE;
END $function$;

CREATE OR REPLACE FUNCTION public.record_anomaly_resolution(p_anomaly uuid, p_approval_request uuid, p_transaction uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  a anomaly%ROWTYPE; ar approval_request%ROWTYPE;
  v_plan jsonb; v_fault boolean; v_reason text; v_expected text[]; v_written text[]; v_id uuid;
BEGIN
  PERFORM assert_tenant(v_operator);
  PERFORM anomaly_resolution_lock(p_anomaly);
  SELECT * INTO a FROM anomaly WHERE id = p_anomaly AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Anomalie introuvable' USING ERRCODE = 'CL066';
  END IF;
  IF a.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Anomalie déjà traitée' USING ERRCODE = 'CL068';
  END IF;

  SELECT * INTO ar FROM approval_request
   WHERE id = p_approval_request AND operator_id = v_operator FOR UPDATE;
  v_reason := btrim(ar.payload ->> 'reason');
  IF ar.id IS NULL OR ar.status <> 'APPROVED' OR ar.target_id IS DISTINCT FROM a.id
     OR ar.action <> (CASE WHEN a.kind = 'OFFLINE_SHORTFALL' THEN 'ANOMALY_RESOLUTION'
                           ELSE 'ADJUSTMENT' END)
     OR ar.decided_by IS NULL OR ar.decided_by = ar.requested_by
     OR jsonb_typeof(ar.payload -> 'reason') IS DISTINCT FROM 'string'
     OR v_reason IS NULL OR char_length(v_reason) NOT BETWEEN 1 AND 500
     OR coalesce(jsonb_typeof(ar.payload -> 'software_fault'), 'boolean') <> 'boolean' THEN
    RAISE EXCEPTION 'Résolution : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  IF (SELECT count(DISTINCT u.id) FROM app_user u
        JOIN role_assignment ra ON ra.user_id = u.id
       WHERE u.id IN (ar.requested_by, ar.decided_by) AND u.status = 'ACTIVE'
         AND u.operator_id = v_operator AND ra.operator_id = v_operator
         AND ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL) <> 2 THEN
    RAISE EXCEPTION 'Résolution : deux administrateurs du prestataire exigés'
      USING ERRCODE = 'CL023';
  END IF;

  v_fault := coalesce((ar.payload ->> 'software_fault')::boolean, false);
  v_plan := anomaly_resolution_compute(a.id, v_fault, p_transaction, true);

  IF jsonb_array_length(v_plan -> 'lines') = 0 THEN
    IF p_transaction IS NOT NULL THEN
      RAISE EXCEPTION 'Résolution : perte au commerçant, aucune écriture' USING ERRCODE = 'CL001';
    END IF;
  ELSE
    PERFORM 1 FROM journal_transaction t
     WHERE t.id = p_transaction AND t.ledger_id = a.ledger_id AND t.type = v_plan ->> 'type'
       AND t.source = 'BACKOFFICE' AND t.idempotency_key = v_plan ->> 'idempotency_key'
       AND t.event_id = (v_plan ->> 'event_id')::uuid AND t.reverses_id IS NULL
       AND t.created_by = ar.requested_by AND t.approved_by = ar.decided_by
       AND t.metadata ->> 'anomaly_id' = a.id::text
       AND t.metadata ->> 'approval_request_id' = ar.id::text;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Résolution : l''écriture ne correspond pas' USING ERRCODE = 'CL001';
    END IF;
    -- Lignes exactement celles du calcul : comptes, montants, règle de frais.
    SELECT array_agg(k ORDER BY k) INTO v_expected FROM (
      SELECT concat_ws('|', l ->> 'account_id', l ->> 'amount', l ->> 'fee_rule_id') AS k
        FROM jsonb_array_elements(v_plan -> 'lines') l) x;
    SELECT array_agg(k ORDER BY k) INTO v_written FROM (
      SELECT concat_ws('|', p.account_id, p.amount, p.fee_rule_id) AS k
        FROM posting p WHERE p.transaction_id = p_transaction) x;
    IF v_written IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'Résolution : lignes différentes du montant ou des comptes de l''anomalie'
        USING ERRCODE = 'CL001';
    END IF;
  END IF;

  BEGIN
    INSERT INTO anomaly_resolution (operator_id, ledger_id, anomaly_id, approval_request_id,
      transaction_id, form, amount, debited_party, wallet_debit, software_fault, device_id, seq,
      shortfall_tx_id, created_by, approved_by)
    VALUES (v_operator, a.ledger_id, a.id, ar.id, p_transaction, v_plan ->> 'form', a.amount,
      v_plan ->> 'debited_party', (v_plan ->> 'wallet_debit')::bigint,
      v_fault AND v_plan ->> 'form' = 'INDEMNITY', a.device_id, a.seq,
      CASE WHEN v_plan ->> 'form' = 'SHORTFALL' THEN a.transaction_id END,
      ar.requested_by, ar.decided_by)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Résolution : anomalie, demande ou opération déjà résolue'
      USING ERRCODE = 'CL068';
  END;
  UPDATE anomaly SET status = 'RESOLVED', resolution_tx_id = p_transaction WHERE id = a.id;
  PERFORM compensate_resolution(v_id); -- ADR-444
  RETURN v_id;
END $function$;

CREATE OR REPLACE FUNCTION public.manual_transaction_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM anomaly_resolution r WHERE r.transaction_id = NEW.id)
     OR EXISTS (SELECT 1 FROM anomaly_resolution_compensation c WHERE c.transaction_id = NEW.id)
     OR (NEW.type = 'ADJUSTMENT'
         AND EXISTS (SELECT 1 FROM other_payment o
                      WHERE o.loss_tx_id = NEW.id AND o.operator_id = NEW.operator_id)) THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'Écriture manuelle sans résolution d''anomalie ni perte confirmée'
    USING ERRCODE = 'CL001';
END $function$;
