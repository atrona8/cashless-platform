-- Migration 0117 : déblocage d'un portefeuille par deux OPERATOR_ADMIN (mission 14m, lot WP02 ; OPE-14 ; research R2 ;
-- SPEC 2.0 § 3.4, ADR-304 ; décision du porteur du 09/12/2026 ; ADR-334).
-- unblock_wallet : corps de 0042 identique, sauf que l'auteur et le valideur (distincts, déjà contrôlés) doivent être
-- OPERATOR_ADMIN actifs du prestataire (psp_operator_admin, 0037) au lieu d'ORGANIZER_ADMIN de l'organisateur. Le refus
-- hors événement (CL023) est gardé. Renforcement : le droit passe à un rôle du prestataire, sans nouveau droit de base.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonction DEFINER du déblocage).

CREATE OR REPLACE FUNCTION unblock_wallet(p_wallet uuid, p_request uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := psp_session_operator();
  r approval_request%ROWTYPE;
  w wallet%ROWTYPE;
  v_organizer uuid;
  v_latest timestamptz;
BEGIN
  IF p_wallet IS NULL OR p_request IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO r FROM approval_request a WHERE a.id = p_request AND a.operator_id = v_operator
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO w FROM wallet x WHERE x.id = p_wallet AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT e.organizer_id INTO v_organizer FROM ledger l JOIN event e ON e.id = l.scope_id
   WHERE l.id = w.ledger_id AND l.scope_type = 'EVENT' AND e.operator_id = v_operator;
  IF v_organizer IS NULL THEN
    RAISE EXCEPTION 'Déblocage : portefeuille hors d''un événement' USING ERRCODE = 'CL023';
  END IF;
  IF r.action <> 'WALLET_UNBLOCK' OR r.status <> 'APPROVED'
     OR r.payload ->> 'wallet_id' IS DISTINCT FROM p_wallet::text
     OR r.decided_by IS NULL OR r.decided_by = r.requested_by
     OR r.decided_at IS NULL THEN
    RAISE EXCEPTION 'Déblocage : demande absente, non approuvée, sans rapport ou décidée par son auteur'
      USING ERRCODE = 'CL023';
  END IF;
  IF NOT psp_operator_admin(v_operator, r.requested_by)
     OR NOT psp_operator_admin(v_operator, r.decided_by) THEN
    RAISE EXCEPTION 'Déblocage : auteur et valideur, deux OPERATOR_ADMIN actifs du prestataire'
      USING ERRCODE = 'CL023';
  END IF;
  SELECT max(c.blocked_at) INTO v_latest FROM psp_chargeback c
    JOIN psp_topup t ON t.psp_topup_id = c.psp_topup_id
   WHERE t.wallet_id = p_wallet AND c.wallet_blocked AND c.unblocked_by_request IS NULL;
  IF w.status <> 'BLOCKED' OR v_latest IS NULL THEN
    RAISE EXCEPTION 'Déblocage : portefeuille non bloqué par une contestation' USING ERRCODE = 'CL029';
  END IF;
  IF w.other_block THEN
    RAISE EXCEPTION 'Déblocage : portefeuille aussi bloqué pour une autre cause' USING ERRCODE = 'CL029';
  END IF;
  IF r.decided_at <= v_latest THEN
    RAISE EXCEPTION 'Déblocage : demande antérieure au dernier blocage' USING ERRCODE = 'CL029';
  END IF;
  UPDATE wallet SET status = 'ACTIVE' WHERE id = p_wallet;
  UPDATE psp_chargeback c SET unblocked_by_request = p_request
   WHERE c.wallet_blocked AND c.unblocked_by_request IS NULL
     AND c.psp_topup_id IN (SELECT t.psp_topup_id FROM psp_topup t WHERE t.wallet_id = p_wallet);
END $$;
REVOKE ALL ON FUNCTION unblock_wallet(uuid, uuid) FROM PUBLIC;
