-- Migration 0157 : contenu des notifications de paiement refusées (mission AL, lot WP14 ; ADR-435 ;
-- SPEC §11.1, §13.5). Contenu envoyé par un inconnu : jamais interprété ni affiché.
--  1. psp_rejected_body : octets coupés à 64 Kio, effacés à 30 jours. Ni en-tête ni adresse.
--  2. psp_rejected_body_quota : 1 000 lignes par jour (UTC) et par compte de paiement. Le compte
--     est lu en base : tout identifiant inconnu tombe dans UN seul compteur (uuid nul), qu'un
--     appelant ne peut donc pas multiplier.
--  3. keep_rejected_webhook_body : seule écriture ; purge_rejected_webhook_bodies : seul effacement.
--  4. record_rejected_body_drops : compte les contenus non gardés (file pleine, plafond, panne,
--     arrêt) dans psp_webhook_rejection, motif BODY_DROPPED (précision du porteur du 28/12/2026).
-- Aucun rôle ne lit ces tables (exploitation : le propriétaire de la base). Droits :
-- post-roles.sql § 36. A FAIRE RELIRE PAR UNE PERSONNE (donnée d'un inconnu, fonctions DEFINER).

CREATE TABLE psp_rejected_body (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket               uuid NOT NULL,
  psp_configuration_id uuid,
  reason               text NOT NULL CHECK (reason IN (
    'BODY_TOO_LARGE','UNKNOWN_CONFIG','CONFIG_NOT_ACTIVE','PROVIDER_MISMATCH','SECRET_UNAVAILABLE',
    'SIGNATURE_MISSING','SIGNATURE_MALFORMED','SIGNATURE_INVALID','TIMESTAMP_OUT_OF_TOLERANCE',
    'BODY_MALFORMED')),
  received_at          timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at           timestamptz NOT NULL,
  -- Taille reçue, avant la coupe.
  body_size            integer NOT NULL CHECK (body_size >= 1),
  body                 bytea NOT NULL CHECK (octet_length(body) BETWEEN 1 AND 65536),
  CONSTRAINT psp_rejected_body_retention CHECK (expires_at - received_at <= interval '30 days')
);
CREATE INDEX psp_rejected_body_expiry_idx ON psp_rejected_body (expires_at);

CREATE TABLE psp_rejected_body_quota (
  bucket uuid NOT NULL,
  day    date NOT NULL,
  kept   integer NOT NULL CHECK (kept BETWEEN 1 AND 1000),
  PRIMARY KEY (bucket, day)
);

-- Tables de l'exploitation : les droits de table font la règle. La politique unique existe pour que
-- les fonctions DEFINER écrivent aussi sous un propriétaire soumis à la RLS.
ALTER TABLE psp_rejected_body ENABLE ROW LEVEL SECURITY;
ALTER TABLE psp_rejected_body FORCE ROW LEVEL SECURITY;
CREATE POLICY rejected_body_by_grant ON psp_rejected_body USING (true) WITH CHECK (true);
ALTER TABLE psp_rejected_body_quota ENABLE ROW LEVEL SECURITY;
ALTER TABLE psp_rejected_body_quota FORCE ROW LEVEL SECURITY;
CREATE POLICY rejected_body_quota_by_grant ON psp_rejected_body_quota
  USING (true) WITH CHECK (true);
REVOKE ALL ON psp_rejected_body, psp_rejected_body_quota FROM PUBLIC;

-- Rend false sans erreur quand le plafond est atteint. Aucune erreur ne doit pouvoir citer le
-- contenu dans le journal du serveur : il est coupé ici, avant toute contrainte.
CREATE FUNCTION keep_rejected_webhook_body(p_config uuid, p_reason text, p_body bytea)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_bucket uuid := '00000000-0000-0000-0000-000000000000';
  v_cfg uuid;
  v_now timestamptz := clock_timestamp();
  v_day date := (v_now AT TIME ZONE 'UTC')::date;
BEGIN
  IF p_reason IS NULL OR p_reason NOT IN (
       'BODY_TOO_LARGE','UNKNOWN_CONFIG','CONFIG_NOT_ACTIVE','PROVIDER_MISMATCH',
       'SECRET_UNAVAILABLE','SIGNATURE_MISSING','SIGNATURE_MALFORMED','SIGNATURE_INVALID',
       'TIMESTAMP_OUT_OF_TOLERANCE','BODY_MALFORMED') THEN
    RAISE EXCEPTION 'Notification refusée : motif inconnu' USING ERRCODE = 'CL001';
  END IF;
  IF p_body IS NULL OR octet_length(p_body) = 0 THEN RETURN false; END IF;
  IF p_config IS NOT NULL THEN
    SELECT c.psp_configuration_id INTO v_cfg
      FROM psp_configuration c WHERE c.psp_configuration_id = p_config;
    IF v_cfg IS NOT NULL THEN v_bucket := v_cfg; END IF;
  END IF;
  -- Plafond atteint : ni verrou ni écriture (rafale).
  IF EXISTS (SELECT 1 FROM psp_rejected_body_quota q
              WHERE q.bucket = v_bucket AND q.day = v_day AND q.kept >= 1000) THEN
    RETURN false;
  END IF;
  -- Sous concurrence, le verrou de la ligne du compteur départage.
  INSERT INTO psp_rejected_body_quota AS q (bucket, day, kept) VALUES (v_bucket, v_day, 1)
  ON CONFLICT (bucket, day) DO UPDATE SET kept = q.kept + 1 WHERE q.kept < 1000;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO psp_rejected_body
    (bucket, psp_configuration_id, reason, received_at, expires_at, body_size, body)
  VALUES (v_bucket, v_cfg, p_reason, v_now, v_now + interval '30 days', octet_length(p_body),
          substring(p_body FROM 1 FOR 65536));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION keep_rejected_webhook_body(uuid, text, bytea) FROM PUBLIC;

-- Efface les contenus échus, par lots ; les compteurs des jours passés partent avec.
CREATE FUNCTION purge_rejected_webhook_bodies(p_limit integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_count integer;
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 5000 THEN
    RAISE EXCEPTION 'Purge des notifications refusées : lot de 1 à 5000' USING ERRCODE = 'CL001';
  END IF;
  DELETE FROM psp_rejected_body b
   WHERE b.id IN (SELECT o.id FROM psp_rejected_body o
                   WHERE o.expires_at <= clock_timestamp()
                   ORDER BY o.expires_at LIMIT p_limit FOR UPDATE SKIP LOCKED);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  DELETE FROM psp_rejected_body_quota q
   WHERE q.day < (clock_timestamp() AT TIME ZONE 'UTC')::date - 1;
  RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION purge_rejected_webhook_bodies(integer) FROM PUBLIC;

-- Contenus non gardés, comptés avec les refus (même table, même purge à 30 jours). Ce motif n'est
-- pas un refus de plus : chaque contenu abandonné a déjà été compté avec son motif de refus.
ALTER TABLE psp_webhook_rejection DROP CONSTRAINT psp_webhook_rejection_reason;
ALTER TABLE psp_webhook_rejection ADD CONSTRAINT psp_webhook_rejection_reason CHECK (reason IN (
  'BODY_TOO_LARGE','UNKNOWN_CONFIG','CONFIG_NOT_ACTIVE','PROVIDER_MISMATCH','SECRET_UNAVAILABLE',
  'SIGNATURE_MISSING','SIGNATURE_MALFORMED','SIGNATURE_INVALID','TIMESTAMP_OUT_OF_TOLERANCE',
  'BODY_MALFORMED','BODY_DROPPED'));

CREATE FUNCTION record_rejected_body_drops(p_config uuid, p_count integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_key uuid := '00000000-0000-0000-0000-000000000000';
  v_cfg uuid;
  v_operator uuid;
BEGIN
  IF p_count IS NULL OR p_count NOT BETWEEN 1 AND 1000000 THEN
    RAISE EXCEPTION 'Contenus abandonnés : nombre de 1 à 1000000' USING ERRCODE = 'CL001';
  END IF;
  IF p_config IS NOT NULL THEN
    SELECT c.psp_configuration_id, c.operator_id INTO v_cfg, v_operator
      FROM psp_configuration c WHERE c.psp_configuration_id = p_config;
    IF v_cfg IS NOT NULL THEN v_key := v_cfg; END IF;
  END IF;
  INSERT INTO psp_webhook_rejection AS r
    (config_key, psp_configuration_id, operator_id, reason, minute, count)
  VALUES (v_key, v_cfg, v_operator, 'BODY_DROPPED', date_trunc('minute', clock_timestamp()),
          p_count)
  ON CONFLICT (config_key, reason, minute) DO UPDATE SET count = r.count + excluded.count;
END $$;
REVOKE ALL ON FUNCTION record_rejected_body_drops(uuid, integer) FROM PUBLIC;
