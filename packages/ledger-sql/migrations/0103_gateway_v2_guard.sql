-- Migration 0103 : passerelle locale reportée en V2 (mission A passerelle-v2, lot WP01 ; ADR-304 (P10),
-- ADR-307, ADR-308 ; décision D1 du porteur et amendement du 02/12/2026 « interrupteur par prestataire »).
-- C-001 : aucun objet de la passerelle n'est supprimé ; on les garde et on les désactive en base.
--   1. Table gateway_v2_switch : une ligne par prestataire (party), `enabled`. Absence de ligne = fermé
--      (défaut V1). Aucune ligne n'est insérée ici. Aucun rôle applicatif n'y a de droit (post-roles.sql § 17) :
--      seul le propriétaire de la base peut l'ouvrir (tests de la passerelle lancés à la main). Risque accepté
--      le 01/12/2026 (OP-N218).
--   2. Deux fonctions de lecture SECURITY DEFINER : gateway_v2_enabled(prestataire) et gateway_v2_any_enabled().
--   3. Garde CL070 « Passerelle locale reportée en V2 (ADR-304) » sur les trois enveloppes exécutables par un
--      rôle applicatif : register_edge_gateway (dernière définition : 0094), edge_grant_authority et
--      edge_ack_handover (0059). CREATE OR REPLACE : même signature, mêmes attributs, même OID (les GRANT de
--      post-roles.sql § 9c à 9e restent valables) ; corps repris à l'identique, seule la garde est insérée.
--   Non gardées volontairement : grant_edge_authority, set_debit_authority, ack_edge_handover (fonctions brutes
--   du kit, révoquées de tout rôle applicatif, appelées en propriétaire par la suite de référence générée).
-- La table des prestataires est `party` (operator_id y reference party(id), comme edge_gateway).
-- Aucun nom de rôle cashless_* ici (ils n'existent pas encore sur une base neuve) : droits dans post-roles.sql.
-- FICHIER À FAIRE RELIRE PAR UNE PERSONNE (droits de la base, interrupteur) : l'agent qui l'a écrit ne la
-- relit pas.

CREATE TABLE gateway_v2_switch (
  operator_id uuid PRIMARY KEY REFERENCES party(id),
  enabled     boolean NOT NULL,
  changed_at  timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON gateway_v2_switch FROM PUBLIC;

CREATE FUNCTION gateway_v2_enabled(p_operator uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT s.enabled FROM gateway_v2_switch s WHERE s.operator_id = p_operator), false)
$$;
REVOKE ALL ON FUNCTION gateway_v2_enabled(uuid) FROM PUBLIC;

CREATE FUNCTION gateway_v2_any_enabled() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM gateway_v2_switch s WHERE s.enabled)
$$;
REVOKE ALL ON FUNCTION gateway_v2_any_enabled() FROM PUBLIC;

CREATE OR REPLACE FUNCTION register_edge_gateway(p_operator uuid, p_event uuid, p_serial text, p_role text,
                                      p_cert_sha256 bytea, p_public_key bytea, p_agreement_public_key bytea,
                                      p_lan_url text, p_registered_by_label text)
RETURNS TABLE (gateway_id uuid, ledger_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE v_id uuid; v_ledger uuid; v_n int;
BEGIN
  PERFORM assert_tenant(p_operator);
  IF NOT gateway_v2_enabled(p_operator) THEN
    RAISE EXCEPTION 'Passerelle locale reportée en V2 (ADR-304)' USING ERRCODE = 'CL070';
  END IF;
  IF p_event IS NULL OR tenant_of_event(p_event) IS DISTINCT FROM p_operator THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  PERFORM edge_event_lock(p_event);                   -- verrou de l'événement d'abord (C-012)
  -- Grand livre de l'événement, sous le verrou : un seul, sinon rien n'est écrit (CL058).
  SELECT count(*), min(l.id::text)::uuid INTO v_n, v_ledger FROM ledger l
   WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND l.operator_id = p_operator;
  IF v_n = 0 THEN
    RAISE EXCEPTION 'Inscription : grand livre de l''événement introuvable' USING ERRCODE = 'CL058';
  ELSIF v_n > 1 THEN
    RAISE EXCEPTION 'Inscription : grand livre de l''événement ambigu (plusieurs devises)'
      USING ERRCODE = 'CL058';
  END IF;
  IF coalesce(btrim(p_registered_by_label), '') = '' THEN
    RAISE EXCEPTION 'Inscription : libellé de l''opérateur obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF coalesce(btrim(p_serial), '') = '' THEN
    RAISE EXCEPTION 'Inscription : numéro de série obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_role IS NULL OR p_role NOT IN ('PRIMARY','STANDBY') THEN
    RAISE EXCEPTION 'Inscription : rôle PRIMARY ou STANDBY' USING ERRCODE = 'CL001';
  END IF;
  IF p_cert_sha256 IS NULL OR octet_length(p_cert_sha256) <> 32 THEN
    RAISE EXCEPTION 'Inscription : empreinte de 32 octets exigée' USING ERRCODE = 'CL001';
  END IF;
  IF p_agreement_public_key IS NULL OR octet_length(p_agreement_public_key) <> 65 THEN
    RAISE EXCEPTION 'Inscription : clé d''accord de 65 octets exigée' USING ERRCODE = 'CL001';
  END IF;
  IF p_public_key IS NULL OR octet_length(p_public_key) = 0 THEN
    RAISE EXCEPTION 'Inscription : clé publique de signature des lots exigée' USING ERRCODE = 'CL001';
  END IF;
  IF p_role = 'PRIMARY' AND EXISTS (SELECT 1 FROM edge_gateway g
                                     WHERE g.event_id = p_event AND g.role = 'PRIMARY' AND g.status <> 'REVOKED') THEN
    RAISE EXCEPTION 'Inscription : une passerelle PRIMARY non révoquée existe déjà pour cet événement'
      USING ERRCODE = 'unique_violation';
  END IF;
  INSERT INTO edge_gateway (operator_id, event_id, serial, role, status, public_key, agreement_public_key,
                            cert_sha256, lan_url, registered_at, registered_by_label, role_changed_at)
  VALUES (p_operator, p_event, btrim(p_serial), p_role, 'ACTIVE', p_public_key, p_agreement_public_key,
          p_cert_sha256, p_lan_url, now(), btrim(p_registered_by_label), now())
  RETURNING id INTO v_id;
  PERFORM edge_admin_audit(p_operator, 'EDGE_GATEWAY_REGISTERED', v_id, btrim(p_registered_by_label),
            jsonb_build_object('event_id', p_event, 'serial', btrim(p_serial), 'role', p_role,
                               'ledger_id', v_ledger,
                               'cert_sha256_prefix',
                               encode(substring(p_cert_sha256 FROM 1 FOR 8), 'hex')),
            'EDGE_REGISTERED');
  RETURN QUERY SELECT v_id, v_ledger;
END $$;

CREATE OR REPLACE FUNCTION edge_grant_authority(p_ledger uuid, p_gateway uuid, p_actor uuid)
RETURNS debit_authority_handover
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_event uuid; h debit_authority_handover%ROWTYPE; w bigint;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  PERFORM assert_tenant(tenant_of_gateway(p_gateway));
  IF NOT gateway_v2_enabled(tenant_of_ledger(p_ledger)) THEN
    RAISE EXCEPTION 'Passerelle locale reportée en V2 (ADR-304)' USING ERRCODE = 'CL070';
  END IF;
  IF p_actor IS NULL THEN
    RAISE EXCEPTION 'Accord : acteur obligatoire' USING ERRCODE = 'CL001';
  END IF;
  SELECT event_id INTO v_event FROM edge_gateway WHERE id = p_gateway;
  PERFORM edge_event_lock(v_event);
  PERFORM pg_advisory_xact_lock(hashtextextended('debit-authority:' || p_ledger, 0));
  IF EXISTS (SELECT 1 FROM cash_session cs WHERE cs.ledger_id = p_ledger AND cs.status = 'CLOSING') THEN
    RAISE EXCEPTION 'Accord impossible : une session de caisse est en cours de fermeture' USING ERRCODE = 'CL013';
  END IF;
  h := grant_edge_authority(p_ledger, p_gateway, p_actor);
  SELECT max(c.change_seq) INTO w FROM edge_reference_change c WHERE c.ledger_id = p_ledger;
  IF w IS NULL THEN
    RAISE EXCEPTION 'Accord impossible : journal de référence vide, filigrane inconnu' USING ERRCODE = 'CL013';
  END IF;
  UPDATE debit_authority_handover SET reference_watermark_seq = w WHERE id = h.id RETURNING * INTO h;
  RETURN h;
END $$;

CREATE OR REPLACE FUNCTION edge_ack_handover(p_gateway uuid, p_handover uuid, p_epoch bigint, p_replicated bigint)
RETURNS debit_authority_handover
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g edge_gateway%ROWTYPE; h debit_authority_handover%ROWTYPE; lg ledger%ROWTYPE;
BEGIN
  g := edge_bind_gateway(p_gateway, true);
  IF NOT gateway_v2_enabled(g.operator_id) THEN
    RAISE EXCEPTION 'Passerelle locale reportée en V2 (ADR-304)' USING ERRCODE = 'CL070';
  END IF;
  h := edge_lock_handover(p_gateway, p_handover);
  SELECT * INTO lg FROM ledger WHERE id = h.ledger_id;
  IF h.direction <> 'TO_EDGE' THEN
    RAISE EXCEPTION 'Bascule % dans l''état %', p_handover, h.status USING ERRCODE = 'CL013';
  END IF;
  IF h.status = 'ACTIVE' THEN
    IF p_epoch IS NOT DISTINCT FROM h.epoch::bigint AND lg.debit_authority = 'EDGE'
       AND lg.edge_gateway_id = p_gateway AND lg.authority_epoch = h.epoch THEN
      RETURN h;                                           -- réponse perdue puis rejouée : état courant, sans écriture
    END IF;
    RAISE EXCEPTION 'Époque % ≠ époque courante %', p_epoch, lg.authority_epoch USING ERRCODE = 'CL015';
  END IF;
  IF h.status IN ('COMPLETED','FORCED') AND h.edge_seq_at_activation IS NOT NULL THEN
    RAISE EXCEPTION 'Autorité déjà rendue au central (époque %)', lg.authority_epoch USING ERRCODE = 'CL015';
  END IF;
  IF h.status <> 'GRANTED' THEN
    RAISE EXCEPTION 'Bascule % dans l''état %', p_handover, h.status USING ERRCODE = 'CL013';
  END IF;
  IF p_epoch IS DISTINCT FROM h.epoch::bigint OR lg.authority_epoch <> h.epoch THEN
    RAISE EXCEPTION 'Époque % ≠ époque courante %', p_epoch, lg.authority_epoch USING ERRCODE = 'CL015';
  END IF;
  IF p_replicated IS NULL THEN
    RAISE EXCEPTION 'Accusé : position de réplication obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF h.reference_watermark_seq IS NULL THEN
    RAISE EXCEPTION 'Accusé impossible : filigrane de référence absent' USING ERRCODE = 'CL013';
  END IF;
  SELECT * INTO g FROM edge_gateway WHERE id = p_gateway FOR UPDATE;
  IF g.reference_applied_seq < h.reference_watermark_seq THEN
    RAISE EXCEPTION 'Référence en retard (% < filigrane %)', g.reference_applied_seq, h.reference_watermark_seq
      USING ERRCODE = 'CL014';
  END IF;
  PERFORM ack_edge_handover(h.id, h.epoch, p_replicated);
  UPDATE debit_authority_handover SET edge_seq_at_activation = g.contiguous_edge_seq
   WHERE id = h.id RETURNING * INTO h;
  RETURN h;
END $$;

-- 4. Création d'un grand livre (interfaces.md §1.4 bis, relecture de WP01, cycle 2). cashless_app a INSERT sur ledger
--    (droit du kit) : il pouvait créer un grand livre déjà sous autorité EDGE sans passer par les enveloppes.
--    Déclencheur BEFORE INSERT : refus CL070 si l'autorité n'est pas CENTRAL ou si une passerelle est nommée, tant que
--    l'interrupteur du prestataire du grand livre est fermé. UPDATE non concerné (aucun droit UPDATE applicatif).
CREATE FUNCTION ledger_insert_central_only() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF (NEW.debit_authority IS DISTINCT FROM 'CENTRAL' OR NEW.edge_gateway_id IS NOT NULL)
     AND NOT gateway_v2_enabled(NEW.operator_id) THEN
    RAISE EXCEPTION 'Passerelle locale reportée en V2 (ADR-304)' USING ERRCODE = 'CL070';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION ledger_insert_central_only() FROM PUBLIC;

CREATE TRIGGER ledger_insert_central_only BEFORE INSERT ON ledger
  FOR EACH ROW EXECUTE FUNCTION ledger_insert_central_only();
