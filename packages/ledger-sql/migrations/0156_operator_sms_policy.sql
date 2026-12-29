-- Migration 0156 : compte SMS du prestataire, seulement si la plateforme l'autorise (mission AL, lot WP13 ;
-- ADR-434, qui modifie ADR-336 ; SPEC §3.2).
--  1. platform_sms_policy : une seule ligne, PLATFORM_ONLY par défaut ; ligne absente = fermé.
--  2. operator_sms_account.secret_origin : qui a saisi le secret en place (posé par la base).
--  3. La règle tient en base : tout écrit du prestataire (rôle sans lecture du réglage) verrouille le réglage en
--     partage et exige OPERATOR_CHOICE (CL041) ; un secret saisi par la plateforme ne suit pas un fournisseur ou un
--     expéditeur que le prestataire change (CL001) ; un compte au secret saisi par un prestataire ne s'active jamais
--     réglage fermé. Retrait : tous les comptes désactivés, contenu gardé, dans la transaction du changement.
--     Ordre des verrous : le réglage, puis les comptes.
--  4. ops_claim_deliveries : sans compte utilisable, la livraison SMS est rendue sans compte (envoi par la plateforme)
--     au lieu de SKIPPED/NOT_CONFIGURED.
-- Droits et politiques par rôle : post-roles.sql § 35. A FAIRE RELIRE PAR UNE PERSONNE (secret scellé, droits,
-- fonctions DEFINER).

CREATE TABLE platform_sms_policy (
  singleton            boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  sms_operator_choice  text NOT NULL DEFAULT 'PLATFORM_ONLY'
                       CHECK (sms_operator_choice IN ('PLATFORM_ONLY', 'OPERATOR_CHOICE')),
  updated_at           timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by           uuid
);
INSERT INTO platform_sms_policy DEFAULT VALUES;
-- Table de la plateforme, sans prestataire : les droits de table font la règle. La politique unique existe pour que les
-- fonctions DEFINER lisent aussi sous un propriétaire soumis à la RLS.
ALTER TABLE platform_sms_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_sms_policy FORCE ROW LEVEL SECURITY;
CREATE POLICY sms_policy_by_grant ON platform_sms_policy USING (true) WITH CHECK (true);
REVOKE ALL ON platform_sms_policy FROM PUBLIC;

ALTER TABLE operator_sms_account ADD COLUMN secret_origin text NOT NULL DEFAULT 'PLATFORM'
  CHECK (secret_origin IN ('PLATFORM', 'OPERATOR'));

CREATE FUNCTION operator_sms_choice_open() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT sms_operator_choice = 'OPERATOR_CHOICE' FROM platform_sms_policy), false)
$$;
REVOKE ALL ON FUNCTION operator_sms_choice_open() FROM PUBLIC;

-- Même réponse, en tenant le réglage jusqu'à la fin de la transaction : un retrait attend, et une écriture arrivée
-- pendant un retrait lit la valeur validée.
CREATE FUNCTION operator_sms_choice_lock() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v text;
BEGIN
  SELECT sms_operator_choice INTO v FROM platform_sms_policy WHERE singleton FOR SHARE;
  RETURN coalesce(v = 'OPERATOR_CHOICE', false);
END $$;
REVOKE ALL ON FUNCTION operator_sms_choice_lock() FROM PUBLIC;

-- Seul accès du rôle applicatif au secret scellé : celui de SON prestataire, réglage ouvert (essai d'envoi).
CREATE FUNCTION operator_sms_secret_for_test() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT operator_sms_choice_lock() THEN
    RAISE EXCEPTION 'Compte SMS : non autorisé par la plateforme' USING ERRCODE = 'CL041';
  END IF;
  RETURN (SELECT secret_sealed FROM operator_sms_account
           WHERE operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
END $$;
REVOKE ALL ON FUNCTION operator_sms_secret_for_test() FROM PUBLIC;

CREATE FUNCTION operator_sms_account_policy_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  -- Jugé sur les droits de l'écrivain, jamais sur un réglage de session : qui ne lit pas la table du réglage n'est ni
  -- la plateforme ni le propriétaire, donc écrit pour un prestataire.
  v_operator boolean := NOT has_table_privilege(current_user, 'platform_sms_policy', 'SELECT');
  v_new_secret boolean := TG_OP = 'INSERT';
BEGIN
  IF TG_OP = 'UPDATE' THEN v_new_secret := NEW.secret_sealed IS DISTINCT FROM OLD.secret_sealed; END IF;
  IF v_new_secret THEN
    NEW.secret_origin := CASE WHEN v_operator THEN 'OPERATOR' ELSE 'PLATFORM' END;
  ELSE
    NEW.secret_origin := OLD.secret_origin;
  END IF;
  IF v_operator THEN
    IF NOT operator_sms_choice_lock() THEN
      RAISE EXCEPTION 'Compte SMS : non autorisé par la plateforme' USING ERRCODE = 'CL041';
    END IF;
    IF NOT v_new_secret AND OLD.secret_sealed IS NOT NULL AND OLD.secret_origin = 'PLATFORM'
       AND (NEW.provider, NEW.sender_id) IS DISTINCT FROM (OLD.provider, OLD.sender_id) THEN
      RAISE EXCEPTION 'Compte SMS : un secret est exigé' USING ERRCODE = 'CL001';
    END IF;
  END IF;
  IF NEW.active AND NEW.secret_origin = 'OPERATOR' THEN
    IF (TG_OP = 'INSERT' OR NOT OLD.active) AND NOT operator_sms_choice_lock() THEN
      RAISE EXCEPTION 'Compte SMS : non autorisé par la plateforme' USING ERRCODE = 'CL041';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION operator_sms_account_policy_guard() FROM PUBLIC;
CREATE TRIGGER operator_sms_account_policy_guard BEFORE INSERT OR UPDATE ON operator_sms_account
  FOR EACH ROW EXECUTE FUNCTION operator_sms_account_policy_guard();

-- Retrait (SECURITY INVOKER : les droits de la plateforme suffisent, quel que soit le propriétaire). Toutes les lignes
-- sont prises avant la mise à jour : une activation en cours, validée pendant l'attente, est désactivée aussi.
CREATE FUNCTION platform_sms_policy_withdraw() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM 1 FROM operator_sms_account ORDER BY operator_id FOR UPDATE;
  UPDATE operator_sms_account SET active = false, updated_at = clock_timestamp(), updated_by = NEW.updated_by
   WHERE active;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION platform_sms_policy_withdraw() FROM PUBLIC;
CREATE TRIGGER platform_sms_policy_withdraw AFTER UPDATE ON platform_sms_policy
  FOR EACH ROW WHEN (OLD.sms_operator_choice = 'OPERATOR_CHOICE' AND NEW.sms_operator_choice = 'PLATFORM_ONLY')
  EXECUTE FUNCTION platform_sms_policy_withdraw();

-- Reprise de la définition en vigueur (0122) : seule la branche SMS change. SECURITY DEFINER, search_path et droits
-- inchangés.
CREATE OR REPLACE FUNCTION public.ops_claim_deliveries(p_worker text, p_limit integer)
 RETURNS SETOF delivery_job
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_now timestamptz := clock_timestamp();
  d notification_delivery%ROWTYPE; nt staff_notification%ROWTYPE; u app_user%ROWTYPE; ev event%ROWTYPE;
  es operator_email_settings%ROWTYPE; sa record;
  job delivery_job; v_skip text;
BEGIN
  IF p_worker IS NULL OR char_length(p_worker) NOT BETWEEN 1 AND 64 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Livraisons : travailleur ou limite invalide' USING ERRCODE = 'CL001';
  END IF;
  -- Bail expiré après la 5e tentative (le notifier a planté en envoyant) : la livraison ne sera plus jamais reprise
  -- (attempts < 5 exigé ci-dessous) ; elle passe en FAILED au lieu de rester PENDING (relecture de WP02).
  UPDATE notification_delivery SET status = 'FAILED', failure_code = 'TIMEOUT', claimed_until = NULL
   WHERE id IN (SELECT x.id FROM notification_delivery x
                 WHERE x.status = 'PENDING' AND x.attempts >= 5 AND x.claimed_until IS NOT NULL
                   AND x.claimed_until <= v_now
                 FOR UPDATE SKIP LOCKED);
  FOR d IN SELECT x.* FROM notification_delivery x
            WHERE x.status = 'PENDING' AND x.attempts < 5 AND x.next_attempt_at <= v_now
              AND (x.claimed_until IS NULL OR x.claimed_until <= v_now)
            ORDER BY x.next_attempt_at, x.id LIMIT p_limit FOR UPDATE OF x SKIP LOCKED LOOP
    SELECT * INTO nt FROM staff_notification WHERE id = d.notification_id;
    SELECT * INTO u FROM app_user WHERE id = nt.recipient_user_id;
    SELECT * INTO ev FROM event WHERE id = nt.event_id;
    v_skip := NULL;
    job := ROW(d.id, d.channel, d.operator_id, NULL, NULL, ev.name, nt.expected_step, nt.kind, nt.reminder_no, 'fr',
               NULL, NULL)::delivery_job;
    IF u.status IS DISTINCT FROM 'ACTIVE' THEN
      v_skip := 'NO_RECIPIENT';
    ELSIF d.channel = 'EMAIL' THEN
      SELECT * INTO es FROM operator_email_settings WHERE operator_id = d.operator_id;
      IF u.email IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSIF NOT FOUND OR es.password_sealed IS NULL OR es.last_test_ok IS NOT TRUE THEN v_skip := 'NOT_CONFIGURED';
      ELSE
        job.recipient_email := u.email;
        job.smtp_settings := jsonb_build_object('from_address', es.from_address, 'display_name', es.display_name,
          'smtp_host', es.smtp_host, 'smtp_port', es.smtp_port, 'smtp_username', es.smtp_username,
          'password_sealed', es.password_sealed);
      END IF;
    ELSIF d.channel = 'WHATSAPP' THEN
      -- Compte WhatsApp UNIQUE de la plateforme : sa configuration vit dans l'environnement du processus, pas en base ;
      -- le processus passe la livraison en SKIPPED/NOT_CONFIGURED s'il n'est pas configuré. Seul le numéro est rendu.
      IF u.phone IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSE job.recipient_phone := u.phone;
      END IF;
    ELSE
      -- ADR-434, ADR-288 : le compte du prestataire s'il est actif (et, saisi par lui, seulement si la
      -- plateforme l'autorise encore) ; sinon sms_account reste NULL : compte de la plateforme.
      SELECT * INTO sa FROM operator_sms_account WHERE operator_id = d.operator_id;
      IF u.phone IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSE
        job.recipient_phone := u.phone;
        IF sa.operator_id IS NOT NULL AND sa.active AND sa.secret_sealed IS NOT NULL
           AND (sa.secret_origin = 'PLATFORM' OR operator_sms_choice_open()) THEN
          job.sms_account := jsonb_build_object('provider', sa.provider, 'sender_id', sa.sender_id,
            'secret_sealed', sa.secret_sealed);
        END IF;
      END IF;
    END IF;
    IF v_skip IS NOT NULL THEN
      UPDATE notification_delivery SET status = 'SKIPPED', failure_code = v_skip, claimed_until = NULL WHERE id = d.id;
    ELSE
      UPDATE notification_delivery SET attempts = attempts + 1, claimed_until = v_now + interval '2 minutes',
             claimed_by = p_worker WHERE id = d.id;
      RETURN NEXT job;
    END IF;
  END LOOP;
  RETURN;
END $function$;
REVOKE ALL ON FUNCTION ops_claim_deliveries(text, int) FROM PUBLIC;
