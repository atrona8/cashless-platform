-- Mission RS, WP19 (ADR-351) : la route `createCashTopup` devient `createDeskTopup` dans l'audit des
-- jetons de personne tolérés (`EdgeSyncBatch.staff_token_audit`). Sans cette migration, le central
-- refuse la ligne d'une recharge servie par la passerelle, et tout son lot.
-- L'audit est immuable : les lignes de l'ancien nom restent, le CHECK les admet toujours. Un lot
-- renvoyé après la mise à jour de la passerelle porte le nouveau nom : il vaut la ligne d'origine.
-- Aucun GRANT ni nom de rôle : CREATE OR REPLACE garde les droits (post-roles.sql).
ALTER TABLE edge_staff_token_audit DROP CONSTRAINT edge_staff_token_audit_route_check;
ALTER TABLE edge_staff_token_audit ADD CONSTRAINT edge_staff_token_audit_route_check
  CHECK (route IN ('activateMedia', 'takeDeposit', 'createDeskTopup', 'createCashTopup'));

-- Dernière définition : 0063 (§5), reprise à l'identique, sauf les trois lignes de la route.
CREATE OR REPLACE FUNCTION edge_record_staff_token_audit(p_gateway uuid, p_batch uuid, p_rows jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g edge_gateway%ROWTYPE; b edge_sync_batch%ROWTYPE; r jsonb; v_seq bigint; v_n int := 0;
        v_at timestamptz; v_subject text; v_issuer text; v_jti text; v_secs int; v_route text; v_serial text;
        v_cash uuid; o edge_staff_token_audit%ROWTYPE; v_new boolean;
BEGIN
  g := edge_bind_gateway(p_gateway, false);
  SELECT * INTO b FROM edge_sync_batch WHERE batch_id = p_batch AND gateway_id = p_gateway;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Audit des jetons : tableau attendu' USING ERRCODE = 'CL001';
  END IF;
  IF jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'Audit des jetons : au plus 500 lignes' USING ERRCODE = 'check_violation';
  END IF;
  FOR r IN SELECT x FROM jsonb_array_elements(p_rows) x LOOP
    IF jsonb_typeof(r) <> 'object' OR coalesce(jsonb_typeof(r -> 'edge_seq'), '') <> 'number'
       OR coalesce(jsonb_typeof(r -> 'seconds_past_expiry'), '') <> 'number' THEN
      RAISE EXCEPTION 'Audit des jetons : ligne invalide' USING ERRCODE = 'CL001';
    END IF;
    BEGIN
      v_seq := (r ->> 'edge_seq')::bigint; v_secs := (r ->> 'seconds_past_expiry')::int;
      v_at := (r ->> 'at')::timestamptz; v_cash := nullif(r ->> 'cash_session_id', '')::uuid;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Audit des jetons : ligne invalide' USING ERRCODE = 'CL001';
    END;
    v_subject := r ->> 'subject'; v_issuer := r ->> 'issuer'; v_jti := r ->> 'jti';
    -- 0142 : l'ancien nom (ADR-351) vaut le nouveau, seul écrit.
    v_route := replace(r ->> 'route', 'createCashTopup', 'createDeskTopup'); v_serial := r ->> 'device_serial';
    IF v_at IS NULL OR coalesce(length(v_subject), 0) NOT BETWEEN 1 AND 512 OR coalesce(length(v_issuer), 0) NOT BETWEEN 1 AND 512
       OR coalesce(length(v_jti), 0) NOT BETWEEN 1 AND 512 OR v_secs < 1
       OR v_route IS NULL OR v_route NOT IN ('activateMedia', 'takeDeposit', 'createDeskTopup')
       OR coalesce(length(v_serial), 0) NOT BETWEEN 1 AND 128 THEN
      RAISE EXCEPTION 'Audit des jetons : ligne invalide' USING ERRCODE = 'CL001';
    END IF;
    IF v_seq < b.edge_seq_from OR v_seq > b.edge_seq_to THEN
      RAISE EXCEPTION 'Audit des jetons : numéro % hors de l''intervalle du lot', v_seq USING ERRCODE = 'check_violation';
    END IF;
    INSERT INTO edge_staff_token_audit (gateway_id, batch_id, edge_seq, operator_id, at, subject, issuer, jti,
                                        seconds_past_expiry, route, device_serial, cash_session_id)
    VALUES (p_gateway, p_batch, v_seq, g.operator_id, v_at, v_subject, v_issuer, v_jti, v_secs, v_route, v_serial, v_cash)
    ON CONFLICT (gateway_id, batch_id, edge_seq) DO NOTHING;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_new := v_n = 1;
    IF NOT v_new THEN
      SELECT * INTO o FROM edge_staff_token_audit WHERE gateway_id = p_gateway AND batch_id = p_batch AND edge_seq = v_seq;
      IF (o.at, o.subject, o.issuer, o.jti, o.seconds_past_expiry,
          replace(o.route, 'createCashTopup', 'createDeskTopup'), o.device_serial, o.cash_session_id)
         IS DISTINCT FROM (v_at, v_subject, v_issuer, v_jti, v_secs, v_route, v_serial, v_cash) THEN
        RAISE EXCEPTION 'Audit des jetons : numéro % déjà consigné avec un autre contenu', v_seq USING ERRCODE = 'CL002';
      END IF;
    ELSE
      -- Copie dans l'audit de la plateforme : jamais de jeton, seulement jti, sujet, émetteur.
      INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, after, origin)
      VALUES (g.operator_id, NULL, session_user::text, 'EDGE_STAFF_TOKEN_TOLERATED', 'EDGE_GATEWAY', p_gateway::text,
              jsonb_build_object('batch_id', p_batch, 'edge_seq', v_seq, 'subject', v_subject, 'issuer', v_issuer,
                                 'jti', v_jti, 'seconds_past_expiry', v_secs, 'route', v_route,
                                 'device_serial', v_serial, 'cash_session_id', v_cash),
              'edge');
    END IF;
  END LOOP;
END $$;
