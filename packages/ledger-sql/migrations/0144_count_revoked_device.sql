-- Migration 0144 : comptage d'une caisse dont le terminal est révoqué (mission RS, relecture de WP19 ;
-- ADR-422, complète ADR-421). Un comptage périmé refuse la fermeture (CL102), et un terminal révoqué ne
-- compte plus jamais : la session restait ouverte et bloquait la clôture de l'événement.
-- count_cash_session admettait un comptage SANS terminal pour tout CASHIER, quel que soit l'état du
-- terminal (seule l'API l'empêchait). La base l'exige maintenant : terminal révoqué et SUPERVISOR.
-- Renforcement en base ; le fermeur reste étranger aux comptages (CL041), le comptage reste à l'aveugle.
-- Corps repris de 0137 ; droits conservés (CREATE OR REPLACE) ; aucun rôle nommé ici.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonction DEFINER, contrôle de caisse).

CREATE OR REPLACE FUNCTION count_cash_session(p_session uuid, p_amount bigint, p_actor uuid,
                                   p_device uuid DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
  v_note text := nullif(btrim(p_note), '');
  v_no int;
BEGIN
  IF v_operator IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO s FROM cash_session
   WHERE cash_session_id = p_session AND operator_id = v_operator FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Session de caisse non ouverte' USING ERRCODE = 'CL029';
  END IF;
  IF p_device IS NOT NULL AND p_device <> s.device_id THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_actor IS NULL
     OR NOT cash_actor_allowed(v_operator, s.event_id, p_actor, ARRAY['CASHIER','SUPERVISOR']) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- NOUVEAU (ADR-422) : sans terminal, seul le cas du terminal révoqué (état définitif, donc lu sans
  -- verrou) est admis, et par un SUPERVISOR de l'événement.
  IF p_device IS NULL THEN
    IF NOT EXISTS (SELECT 1 FROM device d WHERE d.id = s.device_id AND d.status = 'REVOKED') THEN
      RAISE EXCEPTION 'Comptage sans terminal : le terminal de la session n''est pas révoqué'
        USING ERRCODE = 'CL029';
    END IF;
    IF NOT cash_actor_allowed(v_operator, s.event_id, p_actor, ARRAY['SUPERVISOR']) THEN
      RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
    END IF;
  END IF;
  IF p_amount IS NULL OR p_amount < 0 THEN
    RAISE EXCEPTION 'Comptage : montant positif ou nul requis' USING ERRCODE = 'CL001';
  END IF;
  IF v_note IS NOT NULL AND length(v_note) > 200 THEN
    RAISE EXCEPTION 'Comptage : note de 200 caractères au plus' USING ERRCODE = 'CL001';
  END IF;
  SELECT coalesce(max(c.count_no), 0) + 1 INTO v_no
    FROM cash_session_count c WHERE c.cash_session_id = s.cash_session_id;
  IF v_no > 10 AND NOT cash_session_count_stale(s.cash_session_id) THEN
    RAISE EXCEPTION 'Session de caisse : 10 comptages au plus' USING ERRCODE = 'CL029';
  END IF;
  INSERT INTO cash_session_count (cash_session_id, count_no, counted_amount, counted_by, note,
                                  operator_id, activity_mark)
  VALUES (s.cash_session_id, v_no, p_amount, p_actor, v_note, v_operator,
          cash_session_activity(s.cash_session_id));
  RETURN v_no;
END $$;
