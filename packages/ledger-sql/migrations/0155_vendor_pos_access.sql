-- Migration 0155 : vendeurs habilités par point de vente (mission AL, WP10 ; FR-013, FR-014 ;
-- ADR-277, points 2, 6 et 7). A FAIRE RELIRE PAR UNE PERSONNE (droits de la base, argent).
--
-- vendor.pos_access : ALL (défaut : tous les points de vente du commerçant, y compris les futurs)
-- ou SELECTED (les seuls points de vente de vendor_pos_authorization, jamais une liste vide).
-- Un retrait ferme la ligne (revoked_at, revoked_by) sans la supprimer : à une heure donnée,
-- l'accès est SELECTED si une ligne était ouverte, ALL sinon. La base tient cette équivalence.
--
-- Fonctions reprises de pg_get_functiondef (base à jour) : assert_vendor_session,
-- assert_vendor_session_at (jugé à l'ouverture de la session), begin_vendor_pin_check et
-- open_vendor_session. Seuls changent les appels à vendor_allowed_at_pos, v_pos et v_now.
-- Plus bas : create_vendor, set_vendor_status (plafond) et lock_payment_request_for_pay.
--
-- Erreurs nouvelles : CL162 vendeur non habilité sur le point de vente du terminal
--                     -> 403 VENDOR_NOT_ALLOWED
--                     CL170 plus de 100 vendeurs actifs sur un point de vente
--                     -> 409 CONFLICT_STATE
-- Droits : post-roles.sql, section 33.

-- Règle DDL de 0063 : des déclencheurs différés en attente refuseraient l'ALTER TABLE.
SET CONSTRAINTS ALL IMMEDIATE;

ALTER TABLE vendor ADD COLUMN pos_access text NOT NULL DEFAULT 'ALL'
  CONSTRAINT vendor_pos_access CHECK (pos_access IN ('ALL', 'SELECTED'));

CREATE TABLE vendor_pos_authorization (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES party(id),
  vendor_id   uuid NOT NULL REFERENCES vendor(id),
  pos_id      uuid NOT NULL REFERENCES point_of_sale(id),
  granted_by  uuid NOT NULL REFERENCES app_user(id),
  granted_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by  uuid REFERENCES app_user(id),
  revoked_at  timestamptz,
  CONSTRAINT vendor_pos_authorization_revocation
    CHECK ((revoked_at IS NULL) = (revoked_by IS NULL) AND revoked_at >= granted_at)
);
CREATE UNIQUE INDEX vendor_pos_authorization_open
  ON vendor_pos_authorization (vendor_id, pos_id) WHERE revoked_at IS NULL;
CREATE INDEX vendor_pos_authorization_vendor_idx
  ON vendor_pos_authorization (vendor_id, granted_at);

ALTER TABLE vendor_pos_authorization ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendor_pos_authorization FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vendor_pos_authorization
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);

-- Historique : une ligne ne se supprime pas ; seule écriture : sa fermeture, une fois.
CREATE FUNCTION vendor_pos_authorization_keep() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL
     AND (NEW.id, NEW.operator_id, NEW.vendor_id, NEW.pos_id, NEW.granted_by, NEW.granted_at)
         IS NOT DISTINCT FROM
         (OLD.id, OLD.operator_id, OLD.vendor_id, OLD.pos_id, OLD.granted_by, OLD.granted_at) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Habilitation : historique non modifiable' USING ERRCODE =
    'insufficient_privilege';
END $$;
REVOKE ALL ON FUNCTION vendor_pos_authorization_keep() FROM PUBLIC;
CREATE TRIGGER vendor_pos_authorization_keep BEFORE UPDATE OR DELETE ON vendor_pos_authorization
  FOR EACH ROW EXECUTE FUNCTION vendor_pos_authorization_keep();

-- SELECTED si et seulement si une habilitation est ouverte : sans cela, une liste vide voudrait
-- dire « tous » pour un jugement daté. Droits de l'écrivain (aucune élévation) : la vérification
-- différée lit ce que cashless_app lit déjà.
CREATE FUNCTION vendor_pos_access_consistent() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_vendor uuid := CASE TG_TABLE_NAME WHEN 'vendor' THEN to_jsonb(NEW) ->> 'id'
                                      ELSE to_jsonb(NEW) ->> 'vendor_id' END;
BEGIN
  PERFORM 1 FROM vendor v
   WHERE v.id = v_vendor
     AND (v.pos_access = 'SELECTED') IS DISTINCT FROM EXISTS (
       SELECT 1 FROM vendor_pos_authorization a WHERE a.vendor_id = v.id AND a.revoked_at IS NULL);
  IF FOUND THEN
    RAISE EXCEPTION 'Habilitation incohérente' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION vendor_pos_access_consistent() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER vendor_pos_access_consistent
  AFTER INSERT OR UPDATE OF pos_access ON vendor
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION vendor_pos_access_consistent();
CREATE CONSTRAINT TRIGGER vendor_pos_authorization_consistent
  AFTER INSERT OR UPDATE ON vendor_pos_authorization
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION vendor_pos_access_consistent();

-- Habilitation à l'heure p_at ('infinity' : maintenant). Toujours un point de vente du commerçant
-- du vendeur, dans le prestataire de la session ; point de vente ou heure absents : refus.
CREATE FUNCTION vendor_allowed_at_pos(p_vendor uuid, p_pos uuid, p_at timestamptz)
RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT p_at IS NOT NULL AND EXISTS (
    SELECT 1
      FROM vendor v
      JOIN point_of_sale p ON p.id = p_pos AND p.operator_id = v.operator_id
      JOIN merchant_participation mp
        ON mp.id = p.participation_id AND mp.merchant_id = v.merchant_id
     WHERE v.id = p_vendor
       AND v.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid
       AND (NOT EXISTS (SELECT 1 FROM vendor_pos_authorization a
                         WHERE a.vendor_id = v.id AND a.granted_at <= p_at
                           AND (a.revoked_at IS NULL OR a.revoked_at > p_at))
            OR EXISTS (SELECT 1 FROM vendor_pos_authorization a
                        WHERE a.vendor_id = v.id AND a.pos_id = p.id AND a.granted_at <= p_at
                          AND (a.revoked_at IS NULL OR a.revoked_at > p_at))))
$$;
REVOKE ALL ON FUNCTION vendor_allowed_at_pos(uuid, uuid, timestamptz) FROM PUBLIC;

-- Plafond (décision du porteur, 27/12/2026) : au plus 100 vendeurs ACTIVE habilités par point de
-- vente, borne de la liste d'un terminal. Seul un AJOUT est refusé (CL170) : un point de vente déjà
-- au-dessus ne perd rien. Toute écriture qui peut ajouter prend d'abord le verrou du commerçant,
-- puis compte dans une instruction suivante : elle voit ce que la précédente a validé.
CREATE FUNCTION vendor_cap_lock(p_merchant uuid) RETURNS void
LANGUAGE sql SET search_path = public, pg_temp AS $$
  SELECT pg_advisory_xact_lock(hashtextextended('vendor_cap:' || p_merchant::text, 0))
$$;
REVOKE ALL ON FUNCTION vendor_cap_lock(uuid) FROM PUBLIC;

-- Points de vente sur lesquels le vendeur compte aujourd'hui (aucun s'il n'est pas ACTIVE).
CREATE FUNCTION vendor_counted_pos(p_vendor uuid) RETURNS uuid[]
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(array_agg(p.id), '{}')
    FROM vendor v
    JOIN merchant_participation mp ON mp.merchant_id = v.merchant_id
    JOIN point_of_sale p ON p.participation_id = mp.id
   WHERE v.id = p_vendor AND v.status = 'ACTIVE'
     AND (v.pos_access = 'ALL' OR EXISTS (
       SELECT 1 FROM vendor_pos_authorization a
        WHERE a.vendor_id = v.id AND a.pos_id = p.id AND a.revoked_at IS NULL))
$$;
REVOKE ALL ON FUNCTION vendor_counted_pos(uuid) FROM PUBLIC;

CREATE FUNCTION assert_vendor_cap(p_merchant uuid, p_added uuid[]) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM unnest(p_added) added(pos_id)
     WHERE (SELECT count(*) FROM vendor v
             WHERE v.merchant_id = p_merchant AND v.status = 'ACTIVE'
               AND (v.pos_access = 'ALL' OR EXISTS (
                 SELECT 1 FROM vendor_pos_authorization a
                  WHERE a.vendor_id = v.id AND a.pos_id = added.pos_id
                    AND a.revoked_at IS NULL))) > 100) THEN
    RAISE EXCEPTION 'Au plus 100 vendeurs actifs habilités par point de vente'
      USING ERRCODE = 'CL170';
  END IF;
END $$;
REVOKE ALL ON FUNCTION assert_vendor_cap(uuid, uuid[]) FROM PUBLIC;

-- Un point de vente neuf reçoit d'emblée les vendeurs ALL du commerçant. Droits de l'écrivain.
CREATE FUNCTION point_of_sale_vendor_cap() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_merchant uuid;
BEGIN
  SELECT merchant_id INTO v_merchant FROM merchant_participation WHERE id = NEW.participation_id;
  PERFORM pg_advisory_xact_lock(hashtextextended('vendor_cap:' || v_merchant::text, 0));
  IF (SELECT count(*) FROM vendor v
       WHERE v.merchant_id = v_merchant AND v.status = 'ACTIVE' AND v.pos_access = 'ALL') > 100 THEN
    RAISE EXCEPTION 'Au plus 100 vendeurs actifs habilités par point de vente'
      USING ERRCODE = 'CL170';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION point_of_sale_vendor_cap() FROM PUBLIC;
CREATE TRIGGER point_of_sale_vendor_cap BEFORE INSERT ON point_of_sale
  FOR EACH ROW EXECUTE FUNCTION point_of_sale_vendor_cap();

-- La liste entière est remplacée ; les lignes gardées ne sont pas réécrites. Verrou du vendeur :
-- une vente en cours (FOR SHARE) finit avant le retrait, la suivante le voit.
CREATE FUNCTION set_vendor_pos_access(p_vendor uuid, p_access text, p_pos_ids uuid[], p_actor uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
  v_ids uuid[] := coalesce(p_pos_ids, '{}');
  v_now timestamptz;
  v_before uuid[];
BEGIN
  IF v_operator IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  PERFORM vendor_cap_lock(x.merchant_id) FROM vendor x
    WHERE x.id = p_vendor AND x.operator_id = v_operator;
  SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR p_actor IS NULL
     OR NOT vendor_admin_allowed(v_operator, v.merchant_id, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_access IS NULL OR p_access NOT IN ('ALL', 'SELECTED')
     OR (p_access = 'ALL' AND cardinality(v_ids) <> 0)
     OR (p_access = 'SELECTED' AND (cardinality(v_ids) NOT BETWEEN 1 AND 100
          OR (SELECT count(DISTINCT x) FROM unnest(v_ids) x) <> cardinality(v_ids))) THEN
    RAISE EXCEPTION 'Habilitation : ALL sans liste, ou SELECTED avec 1 à 100 points de vente'
      USING ERRCODE = 'CL001';
  END IF;
  IF (SELECT count(*) FROM point_of_sale p
        JOIN merchant_participation mp ON mp.id = p.participation_id
       WHERE p.id = ANY (v_ids) AND p.operator_id = v_operator AND mp.operator_id = v_operator
         AND mp.merchant_id = v.merchant_id) <> cardinality(v_ids) THEN
    RAISE EXCEPTION 'Habilitation : point de vente inconnu pour ce commerçant'
      USING ERRCODE = 'CL001';
  END IF;
  v_before := vendor_counted_pos(v.id);
  v_now := clock_timestamp();
  UPDATE vendor_pos_authorization a SET revoked_at = v_now, revoked_by = p_actor
   WHERE a.vendor_id = v.id AND a.operator_id = v_operator AND a.revoked_at IS NULL
     AND NOT a.pos_id = ANY (v_ids);
  INSERT INTO vendor_pos_authorization (operator_id, vendor_id, pos_id, granted_by, granted_at)
  SELECT v_operator, v.id, x, p_actor, v_now FROM unnest(v_ids) x
   WHERE NOT EXISTS (SELECT 1 FROM vendor_pos_authorization a
                      WHERE a.vendor_id = v.id AND a.pos_id = x AND a.revoked_at IS NULL);
  UPDATE vendor x SET pos_access = p_access, updated_at = now()
   WHERE x.id = v.id AND x.operator_id = v_operator;
  PERFORM assert_vendor_cap(v.merchant_id, ARRAY(
    SELECT unnest(vendor_counted_pos(v.id)) EXCEPT SELECT unnest(v_before)));
END $$;
REVOKE ALL ON FUNCTION set_vendor_pos_access(uuid, text, uuid[], uuid) FROM PUBLIC;

-- Reprises de pg_get_functiondef ; seuls ajouts : verrou et plafond.
CREATE OR REPLACE FUNCTION public.create_vendor(
  p_merchant uuid, p_display_name text, p_pin_hash text, p_actor uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_name text := btrim(p_display_name);
  v_id uuid;
BEGIN
  IF v_operator IS NULL OR p_merchant IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Vendeur : nom de 1 à 80 caractères' USING ERRCODE = 'CL001';
  END IF;
  -- Message sans la valeur : l'empreinte n'apparaît jamais dans une erreur.
  IF p_pin_hash IS NOT NULL
     AND (p_pin_hash NOT LIKE '$argon2id$v=19$%' OR length(p_pin_hash) > 200) THEN
    RAISE EXCEPTION 'Vendeur : empreinte du PIN invalide' USING ERRCODE = 'CL001';
  END IF;
  PERFORM 1 FROM party WHERE id = p_merchant AND kind = 'MERCHANT' AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_actor IS NULL OR NOT vendor_admin_allowed(v_operator, p_merchant, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  PERFORM vendor_cap_lock(p_merchant);
  INSERT INTO vendor (operator_id, merchant_id, display_name, pin_hash, status, failed_attempts,
                      created_by, created_at, updated_at)
  VALUES (v_operator, p_merchant, v_name, p_pin_hash, 'ACTIVE', 0, p_actor, now(), now())
  RETURNING id INTO v_id;
  PERFORM assert_vendor_cap(p_merchant, vendor_counted_pos(v_id));
  RETURN v_id;
END $function$
;

CREATE OR REPLACE FUNCTION public.set_vendor_status(p_vendor uuid, p_status text, p_actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
BEGIN
  IF v_operator IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('ACTIVE','DISABLED') THEN
    RAISE EXCEPTION 'Statut de vendeur inconnu' USING ERRCODE = 'CL001';
  END IF;
  -- 0155 : verrou du commerçant avant celui du vendeur (même ordre partout).
  PERFORM vendor_cap_lock(x.merchant_id) FROM vendor x
    WHERE x.id = p_vendor AND x.operator_id = v_operator;
  SELECT * INTO v FROM vendor WHERE id = p_vendor AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_actor IS NULL OR NOT vendor_admin_allowed(v_operator, v.merchant_id, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF v.status = p_status THEN
    RETURN;
  END IF;
  UPDATE vendor SET status = p_status, updated_at = now()
   WHERE id = v.id AND operator_id = v_operator;
  IF p_status = 'ACTIVE' THEN
    PERFORM assert_vendor_cap(v.merchant_id, vendor_counted_pos(v.id));
  END IF;
  IF p_status = 'DISABLED' THEN
    DELETE FROM vendor_pin_check
     WHERE vendor_id = v.id AND operator_id = v_operator AND used_at IS NULL;
    UPDATE vendor_session SET closed_at = now(), closed_reason = 'VENDOR_DISABLED'
     WHERE vendor_id = v.id AND operator_id = v_operator AND closed_at IS NULL;
  END IF;
END $function$
;

-- QR commerçant (mission AL, WP10) : reprise de pg_get_functiondef ; seul ajout : l'habilitation.
CREATE OR REPLACE FUNCTION public.lock_payment_request_for_pay(
  p_id uuid, p_nonce_hash bytea, p_wallet uuid, p_customer uuid)
 RETURNS TABLE(device_id uuid, vendor_session_id uuid, vendor_id uuid, event_id uuid,
               ledger_id uuid, amount bigint, currency character, idempotency_key text,
               lines jsonb, catalog_version integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_device uuid;
  v_session uuid;
  v_vendor uuid;
  d device%ROWTYPE;
  v vendor%ROWTYPE;
  s vendor_session%ROWTYPE;
  r payment_request%ROWTYPE;
  k payment_request_detail%ROWTYPE;
  w wallet%ROWTYPE;
  l ledger%ROWTYPE;
  ev event%ROWTYPE;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_id IS NULL OR p_nonce_hash IS NULL OR p_wallet IS NULL OR p_customer IS NULL THEN
    RAISE EXCEPTION 'Demande de paiement indisponible' USING ERRCODE = 'CL037';
  END IF;
  -- 1. Lecture sans verrou : terminal, session et vendeur de la demande.
  SELECT pr.device_id, dt.vendor_session_id, vs.vendor_id INTO v_device, v_session, v_vendor
    FROM payment_request pr
    JOIN payment_request_detail dt ON dt.payment_request_id = pr.id
                                  AND dt.operator_id = v_operator
    JOIN vendor_session vs ON vs.id = dt.vendor_session_id AND vs.operator_id = v_operator
   WHERE pr.id = p_id AND pr.operator_id = v_operator AND pr.direction = 'MERCHANT_QR';
  IF v_device IS NULL OR v_session IS NULL OR v_vendor IS NULL THEN
    RAISE EXCEPTION 'Demande de paiement indisponible' USING ERRCODE = 'CL037';
  END IF;
  -- 2. Verrous dans l'ordre global.
  SELECT * INTO d FROM device x WHERE x.id = v_device AND x.operator_id = v_operator FOR SHARE;
  SELECT * INTO v FROM vendor x WHERE x.id = v_vendor AND x.operator_id = v_operator FOR SHARE;
  SELECT * INTO s FROM vendor_session x
   WHERE x.id = v_session AND x.operator_id = v_operator FOR SHARE;
  SELECT * INTO r FROM payment_request x
   WHERE x.id = p_id AND x.operator_id = v_operator FOR UPDATE;
  SELECT * INTO w FROM wallet x WHERE x.id = p_wallet AND x.operator_id = v_operator FOR SHARE;
  -- 3. Contrôles.
  SELECT * INTO k FROM payment_request_detail x
   WHERE x.payment_request_id = p_id AND x.operator_id = v_operator;
  SELECT * INTO ev FROM event x WHERE x.id = r.event_id AND x.operator_id = v_operator;
  SELECT * INTO l FROM ledger x WHERE x.id = w.ledger_id AND x.operator_id = v_operator;
  IF r.id IS NULL OR r.direction <> 'MERCHANT_QR' OR r.status <> 'PENDING'
     OR r.expires_at <= clock_timestamp() OR r.nonce_hash <> p_nonce_hash
     OR r.device_id IS DISTINCT FROM d.id OR k.payment_request_id IS NULL
     OR w.id IS NULL OR w.customer_id IS DISTINCT FROM p_customer OR w.status <> 'ACTIVE'
     OR l.id IS NULL OR ev.id IS NULL OR l.currency <> r.currency
     OR NOT ((l.scope_type = 'EVENT' AND l.scope_id = ev.id)
             OR (l.scope_type = 'ORGANIZER' AND l.scope_id = ev.organizer_id))
     OR d.id IS NULL OR d.status <> 'ACTIVE'
     OR s.id IS NULL OR s.id <> k.vendor_session_id OR s.device_id <> d.id
     OR s.vendor_id <> v_vendor OR s.closed_at IS NOT NULL OR s.expires_at <= clock_timestamp()
     OR v.id IS NULL OR v.status <> 'ACTIVE' OR v.locked_at IS NOT NULL
     -- 0155 : habilitation sur le point de vente actuel du terminal, jugée au paiement.
     OR NOT vendor_allowed_at_pos(v.id, d.pos_id, 'infinity') THEN
    RAISE EXCEPTION 'Demande de paiement indisponible' USING ERRCODE = 'CL037';
  END IF;
  UPDATE payment_request x SET wallet_id = w.id WHERE x.id = r.id AND x.operator_id = v_operator;
  RETURN QUERY SELECT d.id, s.id, v.id, ev.id, l.id, r.amount, r.currency, k.idempotency_key,
                      k.lines, k.catalog_version;
END $function$
;

-- La vue rend aussi pos_access (colonne ajoutée en fin, options de 0151 gardées).
CREATE OR REPLACE VIEW vendor_public
  WITH (security_barrier = true, security_invoker = true) AS
  SELECT v.id, v.operator_id, v.merchant_id, v.display_name, v.status, v.locked, v.pin_set,
         v.pos_access
    FROM vendor v
   WHERE v.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;

-- Contrôles de session ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_vendor_session(p_device uuid, p_session uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_vendor uuid;
  v_status text;
  v_locked timestamptz;
  s vendor_session%ROWTYPE;
  v_pos uuid;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_device IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  SELECT vendor_id INTO v_vendor FROM vendor_session
   WHERE id = p_session AND operator_id = v_operator AND device_id = p_device;
  IF v_vendor IS NULL THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  SELECT status, locked_at INTO v_status, v_locked FROM vendor
   WHERE id = v_vendor AND operator_id = v_operator FOR SHARE;
  SELECT * INTO s FROM vendor_session WHERE id = p_session AND operator_id = v_operator FOR SHARE;
  IF v_status IS DISTINCT FROM 'ACTIVE' OR v_locked IS NOT NULL OR s.id IS NULL
     OR s.device_id <> p_device OR s.vendor_id <> v_vendor OR s.closed_at IS NOT NULL
     OR s.expires_at <= now() THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  -- 0155 : habilitation sur le point de vente actuel du terminal (ADR-277), après le verrou
  -- du vendeur : un retrait validé est vu par la requête suivante.
  SELECT pos_id INTO v_pos FROM device WHERE id = p_device AND operator_id = v_operator;
  IF NOT vendor_allowed_at_pos(v_vendor, v_pos, 'infinity') THEN
    RAISE EXCEPTION 'Vendeur non habilité sur ce point de vente' USING ERRCODE = 'CL162';
  END IF;
  RETURN v_vendor;
END $function$;

CREATE OR REPLACE FUNCTION public.assert_vendor_session_at(
  p_device uuid, p_session uuid, p_at timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_vendor uuid;
  v_status text;
  v_locked timestamptz;
  s vendor_session%ROWTYPE;
  v_pos uuid;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_device IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  IF p_at IS NULL THEN
    RAISE EXCEPTION 'Heure de l''opération requise' USING ERRCODE = 'CL001';
  END IF;
  SELECT vendor_id INTO v_vendor FROM vendor_session
   WHERE id = p_session AND operator_id = v_operator AND device_id = p_device;
  IF v_vendor IS NULL THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  SELECT status, locked_at INTO v_status, v_locked FROM vendor
   WHERE id = v_vendor AND operator_id = v_operator FOR SHARE;
  SELECT * INTO s FROM vendor_session WHERE id = p_session AND operator_id = v_operator FOR SHARE;
  IF s.id IS NULL OR s.device_id <> p_device OR s.vendor_id <> v_vendor
     OR s.opened_at > p_at OR s.expires_at <= p_at
     OR (s.closed_at IS NOT NULL AND s.closed_at <= p_at)
     OR (v_locked IS NOT NULL AND v_locked <= p_at)
     OR (s.closed_at IS NULL AND (v_status IS DISTINCT FROM 'ACTIVE' OR v_locked IS NOT NULL)) THEN
    RAISE EXCEPTION 'Session de vendeur invalide' USING ERRCODE = 'CL032';
  END IF;
  -- 0155 : habilitation jugée à l'ouverture de la session (s.opened_at), sur le point de vente
  -- actuel du terminal : un retrait postérieur ne rejette pas une vente hors ligne (ADR-277).
  SELECT pos_id INTO v_pos FROM device WHERE id = p_device AND operator_id = v_operator;
  IF NOT vendor_allowed_at_pos(v_vendor, v_pos, s.opened_at) THEN
    RAISE EXCEPTION 'Vendeur non habilité sur ce point de vente' USING ERRCODE = 'CL162';
  END IF;
  RETURN v_vendor;
END $function$;

CREATE OR REPLACE FUNCTION public.begin_vendor_pin_check(p_vendor uuid, p_device uuid)
 RETURNS TABLE(check_id uuid, pin_hash text, locked boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  d device%ROWTYPE;
  v vendor%ROWTYPE;
  v_merchant uuid;
  v_attempts int;
  v_check uuid;
BEGIN
  IF v_operator IS NULL OR p_device IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO d FROM device WHERE id = p_device AND operator_id = v_operator FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF d.status = 'REVOKED' THEN
    RAISE EXCEPTION 'Terminal révoqué' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF d.status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Terminal suspendu' USING ERRCODE = 'CL030';
  END IF;
  IF p_vendor IS NULL OR d.pos_id IS NULL OR d.app_mode NOT IN ('CATALOG_POS','KEYPAD_TPE') THEN
    RETURN;
  END IF;
  SELECT mp.merchant_id INTO v_merchant
    FROM point_of_sale p JOIN merchant_participation mp ON mp.id = p.participation_id
   WHERE p.id = d.pos_id AND p.operator_id = v_operator AND mp.operator_id = v_operator;
  IF v_merchant IS NULL THEN
    RETURN;
  END IF;
  SELECT * INTO v FROM vendor
   WHERE id = p_vendor AND operator_id = v_operator AND merchant_id = v_merchant FOR UPDATE;
  -- 0155 : non habilité sur ce point de vente, aucun essai compté (comme un autre commerçant).
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.locked_at IS NOT NULL
     OR NOT vendor_allowed_at_pos(v.id, d.pos_id, 'infinity') THEN
    RETURN;
  END IF;
  v_attempts := v.failed_attempts + 1;
  IF v_attempts >= 5 THEN
    UPDATE vendor SET failed_attempts = 5, locked_at = now()
     WHERE id = v.id AND operator_id = v_operator;
    DELETE FROM vendor_pin_check
     WHERE vendor_id = v.id AND operator_id = v_operator AND used_at IS NULL;
    UPDATE vendor_session SET closed_at = now(), closed_reason = 'VENDOR_LOCKED'
     WHERE vendor_id = v.id AND operator_id = v_operator AND closed_at IS NULL;
  ELSE
    UPDATE vendor SET failed_attempts = v_attempts WHERE id = v.id AND operator_id = v_operator;
  END IF;
  INSERT INTO vendor_pin_check (operator_id, vendor_id, device_id, created_at, expires_at)
  VALUES (v_operator, v.id, d.id, now(), now() + interval '30 seconds')
  RETURNING id INTO v_check;
  RETURN QUERY SELECT v_check,
    -- Empreinte factice : sel de 16 octets (argon2 refuse un sel court, ce qui rendait un 500).
    coalesce(v.pin_hash, '$argon2id$v=19$m=19456,t=2,p=1$ZmFjdGljZTAxMjlzZWwwMQ$'
                         || repeat('A', 43)),
    v_attempts >= 5;
END $function$;

CREATE OR REPLACE FUNCTION public.open_vendor_session(p_check uuid, p_device uuid)
 RETURNS TABLE(vendor_session_id uuid, vendor_id uuid, vendor_display_name text,
               expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  d device%ROWTYPE;
  v vendor%ROWTYPE;
  c vendor_pin_check%ROWTYPE;
  v_vendor uuid;
  v_merchant uuid;
  v_session uuid;
  v_expires timestamptz;
  v_now timestamptz;
BEGIN
  IF v_operator IS NULL OR p_device IS NULL OR p_check IS NULL THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO d FROM device WHERE id = p_device AND operator_id = v_operator FOR SHARE;
  IF NOT FOUND OR d.status <> 'ACTIVE' OR d.pos_id IS NULL
     OR d.app_mode NOT IN ('CATALOG_POS','KEYPAD_TPE') THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT mp.merchant_id INTO v_merchant
    FROM point_of_sale p JOIN merchant_participation mp ON mp.id = p.participation_id
   WHERE p.id = d.pos_id AND p.operator_id = v_operator AND mp.operator_id = v_operator;
  SELECT k.vendor_id INTO v_vendor FROM vendor_pin_check k
   WHERE k.id = p_check AND k.operator_id = v_operator AND k.device_id = d.id;
  IF v_vendor IS NULL OR v_merchant IS NULL THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = v_vendor AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.locked_at IS NOT NULL
     OR v.merchant_id <> v_merchant OR v.pin_hash IS NULL
     OR NOT vendor_allowed_at_pos(v.id, d.pos_id, 'infinity') THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO c FROM vendor_pin_check k
   WHERE k.id = p_check AND k.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR c.vendor_id <> v.id OR c.device_id <> d.id OR c.used_at IS NOT NULL
     OR c.expires_at <= now() THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  UPDATE vendor_pin_check k SET used_at = now() WHERE k.id = c.id AND k.operator_id = v_operator;
  UPDATE vendor x SET failed_attempts = 0 WHERE x.id = v.id AND x.operator_id = v_operator;
  UPDATE vendor_session s SET closed_at = now(), closed_reason = 'REPLACED'
   WHERE s.device_id = d.id AND s.operator_id = v_operator AND s.closed_at IS NULL;
  -- 0155 : heure de la transaction, sauf si une habilitation a changé après son début (ouverture
  -- qui a attendu le verrou) : le jugement hors ligne « à l'ouverture » voit alors ce changement.
  SELECT greatest(now(), max(greatest(a.granted_at, a.revoked_at))) INTO v_now
    FROM vendor_pos_authorization a WHERE a.vendor_id = v.id AND a.operator_id = v_operator;
  INSERT INTO vendor_session (operator_id, vendor_id, device_id, opened_at, expires_at)
  VALUES (v_operator, v.id, d.id, v_now, v_now + interval '12 hours')
  RETURNING id, vendor_session.expires_at INTO v_session, v_expires;
  RETURN QUERY SELECT v_session, v.id, v.display_name, v_expires;
END $function$;
