-- 0148 : virement d'un PSP vers la banque, enregistré à deux personnes de la plateforme.
-- Mission MU (modele-unique-01MAMQCC), lot WP08 ; FR-008 à FR-011, NFR-004, C-001 ; ADR-429.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (argent, fonction SECURITY DEFINER, immuabilité, RLS) :
-- l'agent qui l'a écrit ne le relit pas.
-- 1. psp_settlement : une ligne par virement, en ajout seul, unique par demande, par écriture et par
--    (grand livre, PSP, référence sans espaces de bord ni casse).
-- 2. PSP_SETTLEMENT dans les actions à deux personnes.
-- 3. record_psp_settlement : seul chemin d'écriture, dans la transaction de l'écriture comptable.
-- Statuts admis de l'événement : inchangés (matrice de l'API) ; verrou et période : CL003 et CL005
-- de post_transaction. Aucun GRANT ni nom de rôle (post-roles.sql, section 31).

-- 1. psp_settlement -------------------------------------------------------------------------------
CREATE TABLE psp_settlement (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id         uuid NOT NULL REFERENCES party(id),
  ledger_id           uuid NOT NULL REFERENCES ledger(id),
  channel             text NOT NULL,
  amount              bigint NOT NULL CHECK (amount > 0),
  -- Ni contrôle, ni espace autre que l'espace ordinaire, ni caractère sans chasse ou de sens
  -- d'écriture : ils feraient passer deux fois la même référence pour deux références.
  bank_reference      text NOT NULL CONSTRAINT psp_settlement_bank_reference_check CHECK (
    char_length(bank_reference) <= 200 AND btrim(bank_reference) <> ''
    AND bank_reference !~ ('[\u0001-\u001F\u007F-\u00A0\u00AD\u034F\u061C\u115F\u1160\u1680'
      '\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164'
      '\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFB\U000E0000-\U000E0FFF]')),
  approval_request_id uuid NOT NULL REFERENCES approval_request(id),
  transaction_id      uuid NOT NULL,
  created_by          uuid NOT NULL REFERENCES app_user(id),
  approved_by         uuid NOT NULL REFERENCES app_user(id),
  created_at          timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT psp_settlement_two_persons CHECK (created_by <> approved_by),
  CONSTRAINT psp_settlement_transaction_fk
    FOREIGN KEY (ledger_id, transaction_id) REFERENCES journal_transaction (ledger_id, id)
);
-- L'ordre compte : un rejeu de la même demande est signalé par la demande, pas par la référence.
CREATE UNIQUE INDEX psp_settlement_request_once ON psp_settlement (approval_request_id);
CREATE UNIQUE INDEX psp_settlement_transaction_once ON psp_settlement (transaction_id);
CREATE UNIQUE INDEX psp_settlement_reference_once
  ON psp_settlement (ledger_id, channel, lower(btrim(bank_reference)));
ALTER TABLE psp_settlement ENABLE ROW LEVEL SECURITY;
ALTER TABLE psp_settlement FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON psp_settlement
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

CREATE TRIGGER psp_settlement_immutable BEFORE UPDATE OR DELETE ON psp_settlement
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER psp_settlement_no_truncate BEFORE TRUNCATE ON psp_settlement
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();

-- 2. Action à deux personnes ----------------------------------------------------------------------
-- Dernière définition 0138, reprise à l'identique ; PSP_SETTLEMENT ajoutée à la fin.
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT', 'DESK_DEBT_WRITEOFF',
  'EVENT_SETTLE', 'EVENT_CLOSE', 'OFFLINE_LIMITS_CHANGE', 'OTHER_PAYMENT_LOSS',
  'PSP_SETTLEMENT')) NOT VALID;

-- 3. Écriture du virement -------------------------------------------------------------------------
-- Auteur et valideur ne sont pas des paramètres : ils sont lus dans la demande. La base croit
-- cependant les identités que l'API a posées sur la demande (OP-N393).
CREATE FUNCTION record_psp_settlement(p_ledger uuid, p_channel text, p_amount bigint,
  p_bank_reference text, p_approval_request uuid, p_transaction uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  lg ledger%ROWTYPE; ar approval_request%ROWTYPE;
  v_lines int; v_bank int; v_psp int; v_account uuid; v_id uuid; v_constraint text;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  SELECT * INTO lg FROM ledger WHERE id = p_ledger AND scope_type = 'EVENT';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;

  -- Pendant l'exécution la demande est APPROVED (l'API la passe EXECUTED ensuite).
  SELECT * INTO ar FROM approval_request
   WHERE id = p_approval_request AND operator_id = lg.operator_id FOR UPDATE;
  IF NOT FOUND OR ar.action <> 'PSP_SETTLEMENT' OR ar.status <> 'APPROVED'
     OR lower(ar.payload->>'ledger_id') IS DISTINCT FROM p_ledger::text
     OR ar.payload->>'channel' IS DISTINCT FROM p_channel
     OR ar.payload->'amount' IS DISTINCT FROM to_jsonb(p_amount)
     OR ar.payload->>'bank_reference' IS DISTINCT FROM p_bank_reference THEN
    RAISE EXCEPTION 'Virement PSP : la demande ne correspond pas' USING ERRCODE = 'CL104';
  END IF;
  PERFORM payout_require_platform_admin(ar.requested_by);
  PERFORM payout_require_platform_admin(ar.decided_by);

  PERFORM 1 FROM journal_transaction t
   WHERE t.id = p_transaction AND t.ledger_id = p_ledger AND t.type = 'PSP_SETTLEMENT'
     AND t.source = 'BACKOFFICE' AND t.idempotency_key = 'psp-settlement:' || ar.id
     AND t.created_by = ar.requested_by AND t.approved_by = ar.decided_by;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Virement PSP : l''écriture ne correspond pas' USING ERRCODE = 'CL104';
  END IF;
  -- Exactement deux lignes : la banque au débit, le compte du PSP au crédit, du montant demandé.
  SELECT count(*),
         count(*) FILTER (WHERE a.code = 'A-BANQUE' AND p.amount = p_amount),
         count(*) FILTER (WHERE a.code = 'A-PSP-' || p_channel AND a.purpose = 'PSP'
                            AND p.amount = -p_amount),
         (array_agg(a.id) FILTER (WHERE a.code = 'A-PSP-' || p_channel))[1]
    INTO v_lines, v_bank, v_psp, v_account
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = p_transaction;
  IF v_lines <> 2 OR v_bank <> 1 OR v_psp <> 1 THEN
    RAISE EXCEPTION 'Virement PSP : lignes de l''écriture incohérentes' USING ERRCODE = 'CL104';
  END IF;

  -- Jamais au-delà du solde du PSP. Son compte est « chaud » et admet un solde négatif (une
  -- contestation peut l'y mener) : post_transaction ne borne rien. Le verrou met en file les
  -- virements d'un même PSP ; le solde est relu après lui, écriture en cours comprise.
  PERFORM pg_advisory_xact_lock(
    hashtextextended('psp-settlement:' || p_ledger || ':' || p_channel, 0));
  IF (SELECT sum(amount) FROM posting WHERE account_id = v_account) < 0 THEN
    RAISE EXCEPTION 'Virement PSP : montant supérieur au solde du PSP' USING ERRCODE = 'CL007';
  END IF;

  BEGIN
    INSERT INTO psp_settlement (operator_id, ledger_id, channel, amount, bank_reference,
      approval_request_id, transaction_id, created_by, approved_by)
    VALUES (lg.operator_id, p_ledger, p_channel, p_amount, p_bank_reference, ar.id, p_transaction,
      ar.requested_by, ar.decided_by)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'psp_settlement_reference_once' THEN
      RAISE EXCEPTION 'Virement PSP : référence déjà enregistrée' USING ERRCODE = 'CL103';
    END IF;
    RAISE EXCEPTION 'Virement PSP : demande ou écriture déjà enregistrée' USING ERRCODE = 'CL104';
  END;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION record_psp_settlement(uuid, text, bigint, text, uuid, uuid) FROM PUBLIC;
