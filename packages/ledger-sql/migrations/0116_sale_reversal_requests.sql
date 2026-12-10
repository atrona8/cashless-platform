-- Migration 0116 : demandes d'annulation d'une vente au-delà du délai (mission 14m, lot WP02 ; SUP-08 ; data-model
-- « sale_reversal_request » ; research R1 ; interfaces-lots § 4 ; ADR-333).
-- Un vendeur dont le délai d'annulation est dépassé demande, depuis son terminal, l'annulation d'une de ses ventes ;
-- un SUPERVISOR de portée EVENT la valide (le moteur écrit alors l'annulation, mode SUPERVISOR_REQUEST de
-- assert_reversible) ou la refuse. Modèle : appels des stands (0112).
-- Écriture UNIQUEMENT par fonctions SECURITY DEFINER : le rôle applicatif n'a que SELECT sur la table (post-roles
-- § 22). RLS forcée.
-- Erreurs : CL001 (validation), CL029 (état en conflit : événement non LIVE, demande déjà en attente), CL030 (terminal
-- non actif), CL035 (vente déjà annulée), CL036 (vente, terminal, session ou vendeur hors de la demande), CL041
-- (valideur non autorisé), CL075 (NOUVEAU : délai d'annulation non dépassé, utiliser l'annulation ordinaire), CL076
-- (NOUVEAU : demande déjà décidée), no_data_found (objet d'un autre prestataire ou absent).
-- A FAIRE RELIRE PAR UNE PERSONNE (RLS forcée, fonctions DEFINER, mode SUPERVISOR_REQUEST d'assert_reversible).

CREATE TABLE sale_reversal_request (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id       uuid NOT NULL REFERENCES party(id),
  event_id          uuid NOT NULL REFERENCES event(id),
  transaction_id    uuid NOT NULL REFERENCES journal_transaction(id),
  device_id         uuid NOT NULL REFERENCES device(id),
  vendor_id         uuid NOT NULL REFERENCES vendor(id),
  vendor_session_id uuid NOT NULL REFERENCES vendor_session(id),
  reason            text NOT NULL CHECK (reason IN ('INPUT_ERROR', 'CUSTOMER_CANCELLED', 'PRODUCT_UNAVAILABLE',
                                                    'DUPLICATE', 'OTHER')),
  note              text CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 140),
  status            text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VALIDATED', 'REFUSED')),
  decided_by        uuid REFERENCES app_user(id),
  decided_at        timestamptz,
  refusal_reason    text CHECK (refusal_reason IS NULL OR refusal_reason IN ('EVENT_CLOSED', 'ALREADY_REVERSED')
                                OR char_length(refusal_reason) BETWEEN 10 AND 200),
  reversal_tx_id    uuid REFERENCES journal_transaction(id),
  created_at        timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT sale_reversal_request_pending_shape CHECK (status <> 'PENDING' OR (decided_by IS NULL
    AND decided_at IS NULL AND refusal_reason IS NULL AND reversal_tx_id IS NULL)),
  CONSTRAINT sale_reversal_request_validated_shape CHECK (status <> 'VALIDATED' OR (decided_by IS NOT NULL
    AND decided_at IS NOT NULL AND refusal_reason IS NULL)),
  CONSTRAINT sale_reversal_request_refused_shape CHECK (status <> 'REFUSED' OR (decided_at IS NOT NULL
    AND refusal_reason IS NOT NULL AND reversal_tx_id IS NULL
    AND (decided_by IS NOT NULL OR refusal_reason = 'EVENT_CLOSED')))
);
-- Une seule demande en attente par vente ; une nouvelle demande est permise après un refus.
CREATE UNIQUE INDEX sale_reversal_request_one_pending ON sale_reversal_request (transaction_id)
  WHERE status = 'PENDING';
CREATE INDEX sale_reversal_request_event ON sale_reversal_request (event_id, status, created_at);
CREATE INDEX sale_reversal_request_device ON sale_reversal_request (device_id, created_at);

ALTER TABLE sale_reversal_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_reversal_request FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sale_reversal_request
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON sale_reversal_request FROM PUBLIC;

-- Une demande VALIDATED porte son écriture d'annulation à la fin de la transaction (renseignée par
-- record_reversal_request_attribution, après l'écriture du moteur) : contrainte différée.
CREATE FUNCTION sale_reversal_request_validated_has_tx() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_status text; v_tx uuid;
BEGIN
  -- Relit la ligne COURANTE : l'événement différé porte la version écrite par la décision, avant l'attribution.
  SELECT status, reversal_tx_id INTO v_status, v_tx FROM sale_reversal_request WHERE id = NEW.id;
  IF v_status = 'VALIDATED' AND v_tx IS NULL THEN
    RAISE EXCEPTION 'Demande d''annulation validée sans écriture d''annulation' USING ERRCODE = 'CL029';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION sale_reversal_request_validated_has_tx() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER sale_reversal_request_validated_has_tx AFTER INSERT OR UPDATE ON sale_reversal_request
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION sale_reversal_request_validated_has_tx();

-- Une demande décidée ne change plus (la seule écriture permise ensuite : reversal_tx_id d'une demande VALIDATED
-- qui n'en a pas encore, posé dans la transaction de la décision).
CREATE FUNCTION sale_reversal_request_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Demande d''annulation : suppression interdite' USING ERRCODE = 'CL076';
  END IF;
  IF OLD.status <> 'PENDING' AND NOT (OLD.status = 'VALIDATED' AND OLD.reversal_tx_id IS NULL
       AND NEW.reversal_tx_id IS NOT NULL
       AND (to_jsonb(NEW) - 'reversal_tx_id') = (to_jsonb(OLD) - 'reversal_tx_id')) THEN
    RAISE EXCEPTION 'Demande d''annulation : déjà décidée' USING ERRCODE = 'CL076';
  END IF;
  IF NEW.id <> OLD.id OR NEW.operator_id <> OLD.operator_id OR NEW.event_id <> OLD.event_id
     OR NEW.transaction_id <> OLD.transaction_id OR NEW.device_id <> OLD.device_id
     OR NEW.vendor_id <> OLD.vendor_id OR NEW.vendor_session_id <> OLD.vendor_session_id
     OR NEW.reason <> OLD.reason OR NEW.note IS DISTINCT FROM OLD.note OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Demande d''annulation : champ immuable' USING ERRCODE = 'CL076';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION sale_reversal_request_guard() FROM PUBLIC;
CREATE TRIGGER sale_reversal_request_guard BEFORE UPDATE OR DELETE ON sale_reversal_request
  FOR EACH ROW EXECUTE FUNCTION sale_reversal_request_guard();

-- Personne ACTIVE du prestataire détenant SUPERVISOR de portée EVENT, non retiré, sur l'événement (plus strict
-- qu'assert_reversible, qui admet aussi la portée ORGANIZER). INTERNE : jamais accordée.
CREATE FUNCTION sale_reversal_event_supervisor(p_operator uuid, p_event uuid, p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app_user u
      JOIN role_assignment a ON a.user_id = u.id AND a.revoked_at IS NULL
     WHERE u.id = p_user AND u.operator_id = p_operator AND u.status = 'ACTIVE'
       AND a.operator_id = p_operator AND a.role = 'SUPERVISOR'
       AND a.scope_type = 'EVENT' AND a.scope_id = p_event)
$$;
REVOKE ALL ON FUNCTION sale_reversal_event_supervisor(uuid, uuid, uuid) FROM PUBLIC;

-- Création par le terminal : terminal actif, session ouverte de ce terminal, vendeur actif non bloqué, vente PURCHASE
-- de ce terminal et de ce vendeur, non annulée, événement LIVE, délai dépassé (sinon CL075 : annulation ordinaire).
CREATE FUNCTION sale_reversal_request_create(p_device uuid, p_vendor_session uuid, p_tx uuid, p_reason text,
                                             p_note text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  d device%ROWTYPE; ev event%ROWTYPE; tx journal_transaction%ROWTYPE; s vendor_session%ROWTYPE;
  v_vendor uuid; v_vendor_status text; v_vendor_locked timestamptz; v_sold_by uuid;
  v_note text := nullif(btrim(p_note), ''); v_id uuid;
BEGIN
  SELECT * INTO d FROM device WHERE id = p_device FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(d.operator_id);
  IF p_tx IS NULL OR p_vendor_session IS NULL OR p_reason IS NULL
     OR p_reason NOT IN ('INPUT_ERROR', 'CUSTOMER_CANCELLED', 'PRODUCT_UNAVAILABLE', 'DUPLICATE', 'OTHER')
     OR (v_note IS NOT NULL AND char_length(v_note) > 140) THEN
    RAISE EXCEPTION 'Demande d''annulation : raison, note ou paramètres invalides' USING ERRCODE = 'CL001';
  END IF;
  IF d.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Demande d''annulation : terminal non actif' USING ERRCODE = 'CL030';
  END IF;
  SELECT * INTO tx FROM journal_transaction t WHERE t.id = p_tx AND t.operator_id = d.operator_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF tx.type <> 'PURCHASE' THEN
    RAISE EXCEPTION 'Demande d''annulation : seule une vente s''annule' USING ERRCODE = 'CL036';
  END IF;
  IF EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = p_tx) THEN
    RAISE EXCEPTION 'Vente déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  SELECT * INTO ev FROM event e WHERE e.id = tx.event_id AND e.operator_id = d.operator_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF ev.status <> 'LIVE' THEN
    RAISE EXCEPTION 'Demande d''annulation : événement non en cours (%)', ev.status USING ERRCODE = 'CL029';
  END IF;
  -- Session ouverte de ce terminal, vendeur actif non bloqué (vendeur puis session FOR SHARE : ordre d'assert_reversible).
  SELECT vs.vendor_id INTO v_vendor FROM vendor_session vs
   WHERE vs.id = p_vendor_session AND vs.operator_id = d.operator_id AND vs.device_id = p_device;
  IF v_vendor IS NULL THEN
    RAISE EXCEPTION 'Demande d''annulation : session de vendeur' USING ERRCODE = 'CL036';
  END IF;
  SELECT v.status, v.locked_at INTO v_vendor_status, v_vendor_locked FROM vendor v
   WHERE v.id = v_vendor AND v.operator_id = d.operator_id FOR SHARE;
  SELECT * INTO s FROM vendor_session vs WHERE vs.id = p_vendor_session AND vs.operator_id = d.operator_id FOR SHARE;
  IF s.id IS NULL OR s.device_id <> p_device OR s.vendor_id <> v_vendor
     OR s.closed_at IS NOT NULL OR s.expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'Demande d''annulation : session de vendeur' USING ERRCODE = 'CL036';
  END IF;
  SELECT a.vendor_id INTO v_sold_by FROM sale_attribution a
   WHERE a.transaction_id = p_tx AND a.operator_id = d.operator_id;
  IF tx.device_id IS DISTINCT FROM p_device OR v_sold_by IS DISTINCT FROM v_vendor
     OR v_vendor_status IS DISTINCT FROM 'ACTIVE' OR v_vendor_locked IS NOT NULL THEN
    RAISE EXCEPTION 'Demande d''annulation : autre terminal ou autre vendeur' USING ERRCODE = 'CL036';
  END IF;
  -- Délai, contrôlé en dernier (ADR-123 : un autre vendeur n'apprend pas l'âge de la vente) : doit être dépassé.
  IF clock_timestamp() <= tx.recorded_at + make_interval(mins => ev.reversal_window_minutes) THEN
    RAISE EXCEPTION 'Demande d''annulation : délai d''annulation non dépassé, annulation ordinaire' USING ERRCODE = 'CL075';
  END IF;
  BEGIN
    INSERT INTO sale_reversal_request (operator_id, event_id, transaction_id, device_id, vendor_id,
                                       vendor_session_id, reason, note)
    VALUES (d.operator_id, ev.id, p_tx, p_device, v_vendor, p_vendor_session, p_reason, v_note)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Demande d''annulation : une demande est déjà en attente pour cette vente' USING ERRCODE = 'CL029';
  END;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION sale_reversal_request_create(uuid, uuid, uuid, text, text) FROM PUBLIC;

-- Décision d'un SUPERVISOR de portée EVENT (relue ici, jamais crue sur parole) : PENDING seulement. Validation : la
-- demande passe VALIDATED ; l'écriture d'annulation suit dans la même transaction (moteur, mode SUPERVISOR_REQUEST),
-- puis record_reversal_request_attribution. Refus : motif de 10 à 200 caractères. Vente annulée entre-temps : la
-- demande est refusée (ALREADY_REVERSED) et la fonction la rend telle quelle.
CREATE FUNCTION sale_reversal_request_decide(p_request uuid, p_user uuid, p_validate boolean, p_refusal text)
RETURNS sale_reversal_request
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  r sale_reversal_request%ROWTYPE; ev_status event_status; v_refusal text := nullif(btrim(p_refusal), '');
BEGIN
  SELECT * INTO r FROM sale_reversal_request WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(r.operator_id);
  IF p_user IS NULL OR p_validate IS NULL THEN
    RAISE EXCEPTION 'Demande d''annulation : décision invalide' USING ERRCODE = 'CL001';
  END IF;
  IF NOT sale_reversal_event_supervisor(r.operator_id, r.event_id, p_user) THEN
    RAISE EXCEPTION 'Demande d''annulation : valideur non superviseur de l''événement' USING ERRCODE = 'CL041';
  END IF;
  IF r.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Demande d''annulation : déjà décidée' USING ERRCODE = 'CL076';
  END IF;
  IF p_validate AND v_refusal IS NOT NULL THEN
    RAISE EXCEPTION 'Demande d''annulation : motif de refus avec une validation' USING ERRCODE = 'CL001';
  END IF;
  IF NOT p_validate AND (v_refusal IS NULL OR char_length(v_refusal) NOT BETWEEN 10 AND 200) THEN
    RAISE EXCEPTION 'Demande d''annulation : motif de refus de 10 à 200 caractères' USING ERRCODE = 'CL001';
  END IF;
  SELECT status INTO ev_status FROM event WHERE id = r.event_id;
  IF ev_status NOT IN ('LIVE', 'CLOSING') THEN
    RAISE EXCEPTION 'Demande d''annulation : événement ni LIVE ni CLOSING' USING ERRCODE = 'CL029';
  END IF;
  IF NOT p_validate THEN
    UPDATE sale_reversal_request SET status = 'REFUSED', decided_by = p_user, decided_at = clock_timestamp(),
           refusal_reason = v_refusal WHERE id = r.id RETURNING * INTO r;
  ELSIF EXISTS (SELECT 1 FROM journal_transaction x WHERE x.reverses_id = r.transaction_id) THEN
    UPDATE sale_reversal_request SET status = 'REFUSED', decided_by = p_user, decided_at = clock_timestamp(),
           refusal_reason = 'ALREADY_REVERSED' WHERE id = r.id RETURNING * INTO r;
  ELSE
    UPDATE sale_reversal_request SET status = 'VALIDATED', decided_by = p_user, decided_at = clock_timestamp()
     WHERE id = r.id RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION sale_reversal_request_decide(uuid, uuid, boolean, text) FROM PUBLIC;

-- Refus automatique : les demandes en attente d'un événement qui quitte LIVE/CLOSING (renforcement : les passer à
-- RECONCILING ou au-delà les rendrait sans objet, l'annulation étant refusée hors LIVE/CLOSING).
CREATE FUNCTION sale_reversal_request_event_closed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE sale_reversal_request SET status = 'REFUSED', refusal_reason = 'EVENT_CLOSED', decided_by = NULL,
         decided_at = clock_timestamp()
   WHERE event_id = NEW.id AND operator_id = NEW.operator_id AND status = 'PENDING';
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION sale_reversal_request_event_closed() FROM PUBLIC;
CREATE TRIGGER sale_reversal_request_event_closed AFTER UPDATE OF status ON event
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status NOT IN ('LIVE', 'CLOSING'))
  EXECUTE FUNCTION sale_reversal_request_event_closed();

-- assert_reversible : signature à 7 paramètres (p_request), mode SUPERVISOR_REQUEST (research R1) ---------------------
-- Les modes VENDOR, SUPERVISOR_DEVICE et BACKOFFICE sont inchangés (corps de 0033 recopié) ; les appels positionnels à
-- six arguments restent valides (p_request a une valeur par défaut). SUPERVISOR_REQUEST : lève le délai et la session
-- ouverte ; exige la demande VALIDATED décidée DANS CETTE TRANSACTION (decided_at >= now()), sans écriture
-- d'annulation encore, visant la vente, dont le terminal et le vendeur sont ceux de la vente, décidée par une personne
-- ACTIVE détenant SUPERVISOR de portée EVENT non retiré sur l'événement (relu ici). Paramètres des autres modes
-- présents : CL001. Échec de preuve : CL036.
DROP FUNCTION assert_reversible(uuid, text, uuid, uuid, text, uuid);
CREATE FUNCTION assert_reversible(p_tx uuid, p_mode text, p_device uuid DEFAULT NULL,
                                  p_vendor_session uuid DEFAULT NULL, p_jti text DEFAULT NULL,
                                  p_approval_request uuid DEFAULT NULL, p_request uuid DEFAULT NULL)
  RETURNS TABLE (ledger_id uuid, event_id uuid, wallet_id uuid, media_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  tx journal_transaction%ROWTYPE;
  ev event%ROWTYPE;
  s vendor_session%ROWTYPE;
  q sale_reversal_request%ROWTYPE;
  v_vendor uuid;
  v_vendor_status text;
  v_vendor_locked timestamptz;
  v_sold_by uuid;
  v_device_event uuid;
  v_wallets uuid[];
BEGIN
  -- 0. Forme des paramètres.
  IF p_mode IS NULL OR p_mode NOT IN ('VENDOR','SUPERVISOR_DEVICE','BACKOFFICE','SUPERVISOR_REQUEST') THEN
    RAISE EXCEPTION 'Annulation : mode inconnu' USING ERRCODE = 'CL001';
  END IF;
  IF (p_mode IN ('VENDOR','SUPERVISOR_DEVICE')
      AND (p_device IS NULL OR p_vendor_session IS NULL OR p_approval_request IS NOT NULL
           OR p_request IS NOT NULL))
     OR (p_mode = 'VENDOR' AND p_jti IS NOT NULL)
     OR (p_mode = 'SUPERVISOR_DEVICE' AND p_jti IS NULL)
     OR (p_mode = 'BACKOFFICE'
         AND (p_device IS NOT NULL OR p_vendor_session IS NOT NULL OR p_jti IS NOT NULL
              OR p_approval_request IS NULL OR p_request IS NOT NULL))
     OR (p_mode = 'SUPERVISOR_REQUEST'
         AND (p_device IS NOT NULL OR p_vendor_session IS NOT NULL OR p_jti IS NOT NULL
              OR p_approval_request IS NOT NULL OR p_request IS NULL)) THEN
    RAISE EXCEPTION 'Annulation : paramètres incompatibles avec le mode %', p_mode
      USING ERRCODE = 'CL001';
  END IF;
  IF v_operator IS NULL OR p_tx IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- 1. Contrôles communs (tous les modes, A9).
  SELECT * INTO tx FROM journal_transaction t WHERE t.id = p_tx AND t.operator_id = v_operator;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF tx.type <> 'PURCHASE' THEN
    RAISE EXCEPTION 'Annulation refusée : seule une vente s''annule' USING ERRCODE = 'CL036';
  END IF;
  IF EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = p_tx) THEN
    RAISE EXCEPTION 'Vente déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  SELECT * INTO ev FROM event e WHERE e.id = tx.event_id AND e.operator_id = v_operator;
  IF NOT FOUND OR ev.status NOT IN ('LIVE','CLOSING') THEN
    RAISE EXCEPTION 'Annulation refusée : événement ni LIVE ni CLOSING' USING ERRCODE = 'CL001';
  END IF;
  -- 2. Terminal et session (VENDOR, SUPERVISOR_DEVICE) : vendeur puis session FOR SHARE (ordre
  --    global ; déjà pris par assert_vendor_session dans la même transaction : compatible).
  IF p_mode IN ('VENDOR','SUPERVISOR_DEVICE') THEN
    SELECT vs.vendor_id INTO v_vendor FROM vendor_session vs
     WHERE vs.id = p_vendor_session AND vs.operator_id = v_operator AND vs.device_id = p_device;
    IF v_vendor IS NULL THEN
      RAISE EXCEPTION 'Annulation refusée : session de vendeur' USING ERRCODE = 'CL036';
    END IF;
    SELECT v.status, v.locked_at INTO v_vendor_status, v_vendor_locked FROM vendor v
     WHERE v.id = v_vendor AND v.operator_id = v_operator FOR SHARE;
    SELECT * INTO s FROM vendor_session vs
     WHERE vs.id = p_vendor_session AND vs.operator_id = v_operator FOR SHARE;
    IF s.id IS NULL OR s.device_id <> p_device OR s.vendor_id <> v_vendor
       OR s.closed_at IS NOT NULL OR s.expires_at <= clock_timestamp() THEN
      RAISE EXCEPTION 'Annulation refusée : session de vendeur' USING ERRCODE = 'CL036';
    END IF;
  END IF;
  IF p_mode = 'VENDOR' THEN
    SELECT a.vendor_id INTO v_sold_by FROM sale_attribution a
     WHERE a.transaction_id = p_tx AND a.operator_id = v_operator;
    IF tx.device_id IS DISTINCT FROM p_device OR v_sold_by IS DISTINCT FROM v_vendor
       OR v_vendor_status IS DISTINCT FROM 'ACTIVE' OR v_vendor_locked IS NOT NULL THEN
      RAISE EXCEPTION 'Annulation refusée : autre terminal ou autre vendeur'
        USING ERRCODE = 'CL036';
    END IF;
    -- Fenêtre, contrôlée en dernier (ADR-123), à l'heure de la base et ancrée sur recorded_at (A5).
    IF clock_timestamp() > tx.recorded_at + make_interval(mins => ev.reversal_window_minutes) THEN
      RAISE EXCEPTION 'Fenêtre d''annulation dépassée' USING ERRCODE = 'CL040';
    END IF;
  ELSIF p_mode = 'SUPERVISOR_DEVICE' THEN
    SELECT d.event_id INTO v_device_event FROM device d
     WHERE d.id = p_device AND d.operator_id = v_operator;
    IF v_device_event IS DISTINCT FROM tx.event_id THEN
      RAISE EXCEPTION 'Annulation refusée : terminal d''un autre événement' USING ERRCODE = 'CL036';
    END IF;
    IF NOT EXISTS (
         SELECT 1 FROM approval_token_use u
           JOIN app_user p ON p.id = u.approver_id AND p.operator_id = v_operator
                          AND p.status = 'ACTIVE'
          WHERE u.jti = p_jti AND u.operator_id = v_operator
            AND u.operation_id = 'reversePayment'
            AND u.caller_id IS NULL AND u.caller_device_id = p_device
            AND u.caller_vendor_session_id = p_vendor_session
            AND u.target_id = p_tx
            AND u.used_at >= now()
            AND EXISTS (SELECT 1 FROM role_assignment r
                         WHERE r.user_id = u.approver_id AND r.operator_id = v_operator
                           AND r.role = 'SUPERVISOR' AND r.revoked_at IS NULL
                           AND ((r.scope_type = 'EVENT' AND r.scope_id = ev.id)
                                OR (r.scope_type = 'ORGANIZER' AND r.scope_id = ev.organizer_id))))
    THEN
      RAISE EXCEPTION 'Annulation refusée : aucun jeton sur place consommé pour cette vente'
        USING ERRCODE = 'CL036';
    END IF;
  ELSIF p_mode = 'SUPERVISOR_REQUEST' THEN
    -- Demande VALIDATED visant la vente, décidée dans cette transaction, terminal et vendeur identiques à ceux de la vente.
    SELECT * INTO q FROM sale_reversal_request x
     WHERE x.id = p_request AND x.operator_id = v_operator FOR UPDATE;
    SELECT a.vendor_id INTO v_sold_by FROM sale_attribution a
     WHERE a.transaction_id = p_tx AND a.operator_id = v_operator;
    IF NOT FOUND OR q.status <> 'VALIDATED' OR q.transaction_id <> p_tx OR q.event_id <> ev.id
       OR q.reversal_tx_id IS NOT NULL OR q.decided_at IS NULL OR q.decided_at < now()
       OR tx.device_id IS DISTINCT FROM q.device_id OR v_sold_by IS DISTINCT FROM q.vendor_id
       OR NOT sale_reversal_event_supervisor(v_operator, ev.id, q.decided_by) THEN
      RAISE EXCEPTION 'Annulation refusée : aucune demande validée dans cette transaction pour cette vente'
        USING ERRCODE = 'CL036';
    END IF;
  ELSE
    IF NOT EXISTS (
         SELECT 1 FROM approval_request q
          WHERE q.id = p_approval_request AND q.operator_id = v_operator
            AND q.action = 'SALE_REVERSAL' AND q.status = 'APPROVED'
            AND q.target_id = p_tx AND q.payload ->> 'transaction_id' = p_tx::text
            AND q.decided_by IS NOT NULL AND q.decided_by <> q.requested_by
            AND (SELECT count(*) FROM app_user p
                  WHERE p.id IN (q.requested_by, q.decided_by) AND p.operator_id = v_operator
                    AND p.status = 'ACTIVE'
                    AND EXISTS (SELECT 1 FROM role_assignment r
                                 WHERE r.user_id = p.id AND r.operator_id = v_operator
                                   AND r.role IN ('SUPERVISOR','ORGANIZER_ADMIN')
                                   AND r.revoked_at IS NULL
                                   AND ((r.scope_type = 'EVENT' AND r.scope_id = ev.id)
                                        OR (r.scope_type = 'ORGANIZER'
                                            AND r.scope_id = ev.organizer_id)))) = 2)
    THEN
      RAISE EXCEPTION 'Annulation refusée : aucune demande SALE_REVERSAL approuvée pour cette vente'
        USING ERRCODE = 'CL036';
    END IF;
  END IF;
  -- 3. Ce que le moteur relit.
  SELECT array_agg(DISTINCT a.wallet_id) INTO v_wallets
    FROM posting po JOIN account a ON a.id = po.account_id AND a.operator_id = v_operator
   WHERE po.transaction_id = p_tx AND po.operator_id = v_operator AND a.wallet_id IS NOT NULL;
  IF coalesce(cardinality(v_wallets), 0) > 1 THEN
    RAISE EXCEPTION 'Annulation refusée : vente sur plusieurs portefeuilles'
      USING ERRCODE = 'CL036';
  END IF;
  ledger_id := tx.ledger_id;
  event_id := tx.event_id;
  wallet_id := v_wallets[1];
  media_id := tx.media_id;
  RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION assert_reversible(uuid, text, uuid, uuid, text, uuid, uuid) FROM PUBLIC;

-- Attribution de l'annulation écrite sur demande validée : vendeur, session et terminal de la demande (celui de la
-- vente ; record_sale_attribution exige une session ouverte), valideur = auteur de la décision. Pose reversal_tx_id.
CREATE FUNCTION record_reversal_request_attribution(p_tx uuid, p_request uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  tx journal_transaction%ROWTYPE; q sale_reversal_request%ROWTYPE; v_channel text;
BEGIN
  IF v_operator IS NULL OR p_tx IS NULL OR p_request IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO q FROM sale_reversal_request x WHERE x.id = p_request AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO tx FROM journal_transaction t WHERE t.id = p_tx AND t.operator_id = v_operator;
  IF NOT FOUND OR tx.type <> 'REVERSAL' THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF q.status <> 'VALIDATED' OR q.reversal_tx_id IS NOT NULL OR tx.reverses_id IS DISTINCT FROM q.transaction_id
     OR tx.approved_by IS DISTINCT FROM q.decided_by OR q.decided_at < now() THEN
    RAISE EXCEPTION 'Attribution : écriture sans rapport avec la demande validée' USING ERRCODE = 'CL001';
  END IF;
  SELECT a.channel INTO v_channel FROM sale_attribution a
   WHERE a.transaction_id = q.transaction_id AND a.operator_id = v_operator;
  IF v_channel IS NULL THEN
    RAISE EXCEPTION 'Attribution : vente annulée sans attribution, canal requis' USING ERRCODE = 'CL001';
  END IF;
  INSERT INTO sale_attribution (transaction_id, operator_id, vendor_id, vendor_session_id, device_id, channel,
                                actor_user_id)
  VALUES (tx.id, v_operator, q.vendor_id, q.vendor_session_id, q.device_id, v_channel, q.decided_by);
  UPDATE sale_reversal_request SET reversal_tx_id = tx.id WHERE id = q.id;
END $$;
REVOKE ALL ON FUNCTION record_reversal_request_attribution(uuid, uuid) FROM PUBLIC;
