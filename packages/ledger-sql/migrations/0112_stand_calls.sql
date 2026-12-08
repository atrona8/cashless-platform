-- Migration 0112 : appels des stands (mission 14i, lot WP02 ; data-model « stand_call » ; interfaces-lots §2 ; ADR-328).
-- Un terminal rattaché à un point de vente appelle un superviseur ; le superviseur prend l'appel puis le clôt ; le
-- terminal peut l'annuler. Un seul appel non clos par terminal (index unique partiel).
-- Écriture UNIQUEMENT par quatre fonctions SECURITY DEFINER (stand_call_create, _cancel, _take, _close) : le rôle
-- applicatif n'a que SELECT sur la table (post-roles.sql § 20). Chaque fonction verrouille la ligne (FOR UPDATE) et
-- contrôle le statut de l'événement. C'est la PREMIÈRE écriture du rôle SUPERVISOR (prendre, clore un appel de son
-- événement non CLOSED) : écart accepté par le porteur le 08/12/2026, ADR-328.
-- Valeurs stockées : celles du contrat d'API (interfaces-lots §1), en anglais ; aucune correspondance dans l'API.
-- Aucune écriture au grand livre.
-- Erreurs : CL001 (validation), CL029 (état en conflit), CL030 (terminal non actif), CL041 (non autorisé : clore un
-- appel pris par un autre), no_data_found (objet d'un autre prestataire ou absent, via assert_tenant).
-- A FAIRE RELIRE PAR UNE PERSONNE (RLS forcée, fonctions DEFINER, première écriture du superviseur).

CREATE TABLE stand_call (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES party(id),
  event_id    uuid NOT NULL REFERENCES event(id),
  device_id   uuid NOT NULL REFERENCES device(id),
  pos_id      uuid NOT NULL REFERENCES point_of_sale(id),
  reason      text NOT NULL CHECK (reason IN ('CANCELLATION', 'WRISTBAND_REFUSED', 'TERMINAL', 'CASH', 'OTHER')),
  note        text CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 140),
  status      text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'TAKEN', 'CLOSED')),
  taken_by    uuid,
  taken_at    timestamptz,
  outcome     text CHECK (outcome IN ('RESOLVED', 'CANCELLATION_REQUESTED', 'REFERRED_TO_OPERATOR', 'NO_ACTION',
                                      'CANCELLED_BY_STAND')),
  closed_by   uuid,
  closed_at   timestamptz,
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT stand_call_taken_together CHECK ((taken_by IS NULL) = (taken_at IS NULL)),
  CONSTRAINT stand_call_open_shape CHECK (status <> 'OPEN' OR (taken_by IS NULL AND outcome IS NULL
                                                              AND closed_at IS NULL AND closed_by IS NULL)),
  CONSTRAINT stand_call_taken_shape CHECK (status <> 'TAKEN' OR (taken_by IS NOT NULL AND outcome IS NULL
                                                                AND closed_at IS NULL AND closed_by IS NULL)),
  CONSTRAINT stand_call_closed_shape CHECK (status <> 'CLOSED' OR (outcome IS NOT NULL AND closed_at IS NOT NULL
                                              AND ((outcome = 'CANCELLED_BY_STAND') = (closed_by IS NULL))))
);
CREATE UNIQUE INDEX stand_call_one_open_per_device ON stand_call (device_id) WHERE status <> 'CLOSED';
CREATE INDEX stand_call_event ON stand_call (event_id, status, created_at);

ALTER TABLE stand_call ENABLE ROW LEVEL SECURITY;
ALTER TABLE stand_call FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON stand_call
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON stand_call FROM PUBLIC;

-- Création : terminal actif, rattaché à un point de vente et à un événement LIVE ; un seul appel non clos.
CREATE FUNCTION stand_call_create(p_device uuid, p_reason text, p_note text)
RETURNS stand_call
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE d device%ROWTYPE; ev event%ROWTYPE; r stand_call%ROWTYPE; v_note text := nullif(btrim(p_note), '');
BEGIN
  SELECT * INTO d FROM device WHERE id = p_device FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(d.operator_id);
  IF p_reason IS NULL OR p_reason NOT IN ('CANCELLATION', 'WRISTBAND_REFUSED', 'TERMINAL', 'CASH', 'OTHER')
     OR (v_note IS NOT NULL AND char_length(v_note) > 140) THEN
    RAISE EXCEPTION 'Appel de stand : raison ou note invalide' USING ERRCODE = 'CL001';
  END IF;
  IF d.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Appel de stand : terminal non actif' USING ERRCODE = 'CL030';
  END IF;
  IF d.pos_id IS NULL OR d.event_id IS NULL THEN
    RAISE EXCEPTION 'Appel de stand : terminal sans point de vente ou sans événement' USING ERRCODE = 'CL029';
  END IF;
  SELECT * INTO ev FROM event WHERE id = d.event_id FOR SHARE;
  IF NOT FOUND OR ev.operator_id <> d.operator_id THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF ev.status <> 'LIVE' THEN
    RAISE EXCEPTION 'Appel de stand : événement non en cours (%)', ev.status USING ERRCODE = 'CL029';
  END IF;
  IF EXISTS (SELECT 1 FROM stand_call WHERE device_id = p_device AND status <> 'CLOSED') THEN
    RAISE EXCEPTION 'Appel de stand : un appel est déjà ouvert pour ce terminal' USING ERRCODE = 'CL029';
  END IF;
  BEGIN
    INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason, note)
    VALUES (d.operator_id, d.event_id, d.id, d.pos_id, p_reason, v_note) RETURNING * INTO r;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Appel de stand : un appel est déjà ouvert pour ce terminal' USING ERRCODE = 'CL029';
  END;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION stand_call_create(uuid, text, text) FROM PUBLIC;

-- Annulation par le terminal : l'appel non clos du terminal passe à CLOSED / CANCELLED_BY_STAND (closed_by nul).
CREATE FUNCTION stand_call_cancel(p_device uuid)
RETURNS stand_call
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r stand_call%ROWTYPE;
BEGIN
  SELECT * INTO r FROM stand_call WHERE device_id = p_device AND status <> 'CLOSED' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(r.operator_id);
  UPDATE stand_call SET status = 'CLOSED', outcome = 'CANCELLED_BY_STAND', closed_by = NULL,
         closed_at = clock_timestamp()
   WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION stand_call_cancel(uuid) FROM PUBLIC;

-- Prise par un superviseur : OPEN -> TAKEN, événement non CLOSED.
CREATE FUNCTION stand_call_take(p_call uuid, p_user uuid)
RETURNS stand_call
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r stand_call%ROWTYPE; ev_status event_status;
BEGIN
  SELECT * INTO r FROM stand_call WHERE id = p_call FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(r.operator_id);
  IF p_user IS NULL THEN RAISE EXCEPTION 'Appel de stand : personne manquante' USING ERRCODE = 'CL001'; END IF;
  SELECT status INTO ev_status FROM event WHERE id = r.event_id;
  IF ev_status = 'CLOSED' THEN
    RAISE EXCEPTION 'Appel de stand : événement clos' USING ERRCODE = 'CL029';
  END IF;
  IF r.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Appel de stand : déjà pris ou clos' USING ERRCODE = 'CL029';
  END IF;
  UPDATE stand_call SET status = 'TAKEN', taken_by = p_user, taken_at = clock_timestamp()
   WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION stand_call_take(uuid, uuid) FROM PUBLIC;

-- Clôture par celui qui l'a pris : TAKEN -> CLOSED, issue parmi les quatre issues du superviseur.
CREATE FUNCTION stand_call_close(p_call uuid, p_user uuid, p_outcome text)
RETURNS stand_call
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r stand_call%ROWTYPE; ev_status event_status;
BEGIN
  SELECT * INTO r FROM stand_call WHERE id = p_call FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(r.operator_id);
  IF p_user IS NULL OR p_outcome IS NULL
     OR p_outcome NOT IN ('RESOLVED', 'CANCELLATION_REQUESTED', 'REFERRED_TO_OPERATOR', 'NO_ACTION') THEN
    RAISE EXCEPTION 'Appel de stand : personne ou issue invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT status INTO ev_status FROM event WHERE id = r.event_id;
  IF ev_status = 'CLOSED' THEN
    RAISE EXCEPTION 'Appel de stand : événement clos' USING ERRCODE = 'CL029';
  END IF;
  IF r.status <> 'TAKEN' THEN
    RAISE EXCEPTION 'Appel de stand : non pris ou déjà clos' USING ERRCODE = 'CL029';
  END IF;
  IF r.taken_by IS DISTINCT FROM p_user THEN
    RAISE EXCEPTION 'Appel de stand : pris par une autre personne' USING ERRCODE = 'CL041';
  END IF;
  UPDATE stand_call SET status = 'CLOSED', outcome = p_outcome, closed_by = p_user, closed_at = clock_timestamp()
   WHERE id = r.id RETURNING * INTO r;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION stand_call_close(uuid, uuid, text) FROM PUBLIC;
