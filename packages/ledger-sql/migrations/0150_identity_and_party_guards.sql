-- Mission AL (alignement sur la SPEC), lot WP03 : identification, hiérarchie des parties, actions à
-- deux personnes, émetteur du grand livre. FR-016, FR-018 ; AL-005, AL-014, AL-040, AL-049, AL-053,
-- AL-054 ; OP-N405. Fichier à faire relire par une personne (contrôles d'identité et d'argent).
-- Aucune donnée convertie ; aucun GRANT ; aucun rôle nommé (droits : post-roles.sql).

SET CONSTRAINTS ALL IMMEDIATE;

-- 1. Arrêt sur une base non conforme. Même méthode que 0146 : la RLS forcée cacherait les lignes à
-- un propriétaire sans BYPASSRLS ; elle est levée le temps des lectures puis rétablie, sous le
-- verrou exclusif de la transaction. Un refus annule tout.
DO $$
DECLARE v_merchants bigint; v_ledgers bigint;
BEGIN
  ALTER TABLE party NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger NO FORCE ROW LEVEL SECURITY;

  SELECT count(*) INTO v_merchants FROM party m
   WHERE m.kind = 'MERCHANT' AND m.parent_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM party p WHERE p.id = m.parent_id AND p.kind = 'ORGANIZER'
                        AND p.operator_id = m.operator_id);
  SELECT count(*) INTO v_ledgers FROM ledger l
   WHERE l.scope_type IN ('EVENT', 'ORGANIZER')
     AND NOT EXISTS (SELECT 1 FROM party p WHERE p.id = l.issuer_id AND p.kind = 'PLATFORM');
  IF v_merchants + v_ledgers > 0 THEN
    RAISE EXCEPTION '0150 : % commerçant(s) au parent incorrect et % grand(s) livre(s) non émis '
      'par la plateforme ; rien n''a été modifié.', v_merchants, v_ledgers USING ERRCODE = 'CL001';
  END IF;

  ALTER TABLE party FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger FORCE ROW LEVEL SECURITY;
END $$;

-- 2. Identification : un agent sans téléphone ne peut pas identifier (SPEC §6.3 ; AL-053). Le reste
-- de la fonction est la définition en place (0096).
CREATE OR REPLACE FUNCTION public.create_kyc_verification(p_wallet uuid, p_customer uuid,
  p_id_type text, p_id_country text, p_id_last4 text, p_id_expires_on date, p_agent uuid)
 RETURNS kyc_verification
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_customer uuid; v_phone text; v_agent_phone text;
  w wallet%ROWTYPE; r kyc_verification%ROWTYPE;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF (p_wallet IS NULL) = (p_customer IS NULL) THEN
    RAISE EXCEPTION 'Identification : un portefeuille ou un client, l''un des deux seulement'
      USING ERRCODE = 'CL062';
  END IF;
  IF p_wallet IS NOT NULL THEN
    SELECT * INTO w FROM wallet WHERE id = p_wallet AND operator_id = v_operator FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
    END IF;
    v_customer := w.customer_id;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM party WHERE id = p_customer AND kind = 'CUSTOMER'
                      AND operator_id = v_operator) THEN
      RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
    END IF;
    v_customer := p_customer;
  END IF;
  IF v_customer IS NULL THEN
    RAISE EXCEPTION 'Identification : compte festivalier exigé' USING ERRCODE = 'CL060';
  END IF;
  SELECT phone INTO v_phone FROM customer_identity
   WHERE customer_id = v_customer AND operator_id = v_operator;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Identification : compte festivalier exigé' USING ERRCODE = 'CL060';
  END IF;
  IF p_agent IS NULL THEN
    RAISE EXCEPTION 'Identification : agent absent' USING ERRCODE = 'CL001';
  END IF;
  -- Agent du prestataire de session, ou personne de la plateforme (operator_id NULL).
  SELECT phone INTO v_agent_phone FROM app_user
   WHERE id = p_agent AND (operator_id = v_operator OR operator_id IS NULL);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_agent_phone IS NULL THEN
    RAISE EXCEPTION 'Identification : un agent sans téléphone enregistré ne peut pas identifier'
      USING ERRCODE = 'CL061';
  END IF;
  IF v_agent_phone = v_phone THEN
    RAISE EXCEPTION 'Identification : l''agent ne peut pas identifier son propre compte'
      USING ERRCODE = 'CL061';
  END IF;
  IF p_id_type IS NULL OR p_id_type NOT IN ('NATIONAL_ID','PASSPORT','RESIDENCE_PERMIT',
                                            'DRIVING_LICENCE','OTHER')
     OR p_id_country IS NULL OR p_id_country !~ '^[A-Z]{2}$'
     OR p_id_last4 IS NULL OR upper(p_id_last4) !~ '^[0-9A-Z]{1,4}$'
     OR p_id_expires_on IS NULL OR p_id_expires_on < current_date THEN
    RAISE EXCEPTION 'Identification : pièce invalide ou expirée' USING ERRCODE = 'CL062';
  END IF;
  INSERT INTO kyc_verification (operator_id, customer_id, wallet_id, method, agent_id, id_type,
                                id_country, id_last4, id_expires_on)
  VALUES (v_operator, v_customer, p_wallet, 'DESK', p_agent, p_id_type, p_id_country,
          upper(p_id_last4), p_id_expires_on)
  RETURNING * INTO r;
  RETURN r;
END $function$;

-- 3. Révocation : la base exige la demande approuvée et la relit (AL-054). Auteur et motif viennent
-- de la demande, plus de l'appelant. L'ancienne signature disparaît avec ses droits. La base croit
-- les identités posées par l'API sur la demande (même limite que OP-N393).
DROP FUNCTION revoke_kyc_verification(uuid, uuid, text);
CREATE FUNCTION revoke_kyc_verification(p_id uuid, p_approval_request uuid)
RETURNS kyc_verification
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  r kyc_verification%ROWTYPE; ar approval_request%ROWTYPE; v_reason text;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_approval_request IS NULL THEN
    RAISE EXCEPTION 'Révocation : demande approuvée exigée' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM kyc_verification
   WHERE id = p_id AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- Pendant l'exécution la demande est APPROVED (l'API la passe EXECUTED ensuite).
  SELECT * INTO ar FROM approval_request
   WHERE id = p_approval_request AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR ar.action <> 'KYC_REVOCATION' OR ar.status <> 'APPROVED'
     OR ar.target_id IS DISTINCT FROM p_id
     OR lower(ar.payload->>'kyc_verification_id') IS DISTINCT FROM p_id::text
     OR ar.decided_by IS NULL OR ar.decided_by = ar.requested_by THEN
    RAISE EXCEPTION 'Révocation : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  v_reason := btrim(ar.payload->>'reason');
  IF v_reason IS NULL OR length(v_reason) < 10 THEN
    RAISE EXCEPTION 'Révocation : motif de 10 caractères au moins exigé' USING ERRCODE = 'CL062';
  END IF;
  IF r.status = 'REVOKED' THEN
    RAISE EXCEPTION 'Révocation : identification déjà révoquée' USING ERRCODE = 'CL063';
  END IF;
  UPDATE kyc_verification
     SET status = 'REVOKED', revoked_at = clock_timestamp(), revoked_by = ar.requested_by,
         revoked_reason = v_reason
   WHERE id = p_id AND operator_id = v_operator
  RETURNING * INTO r;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION revoke_kyc_verification(uuid, uuid) FROM PUBLIC;

-- 4. Marge de recharge : la date de l'opération est obligatoire (SPEC §5.3 ; AL-049). Sans elle, le
-- niveau retombait à NONE et le total du mois valait zéro. Le reste est la définition de 0143.
CREATE OR REPLACE FUNCTION public.wallet_topup_headroom(p_wallet uuid,
  p_occurred timestamp with time zone)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE w wallet%ROWTYPE; j jurisdiction_profile; acc uuid; lvl text; cap bigint; mcap bigint; bal bigint; mtot bigint;
        h bigint := NULL;
BEGIN
  PERFORM assert_tenant(tenant_of_wallet(p_wallet));
  IF p_occurred IS NULL THEN
    RAISE EXCEPTION 'Marge de recharge : date de l''opération obligatoire' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO w FROM wallet WHERE id = p_wallet;
  j := ledger_jurisdiction(w.ledger_id);
  IF j.id IS NULL THEN RETURN NULL; END IF;
  SELECT id INTO acc FROM account WHERE wallet_id = p_wallet AND purpose = 'WALLET_PAID';
  INSERT INTO account_balance (account_id, operator_id) VALUES (acc, w.operator_id) ON CONFLICT (account_id) DO NOTHING;
  PERFORM 1 FROM account_balance WHERE account_id = acc FOR UPDATE;
  lvl := wallet_kyc_level(p_wallet, p_occurred::date);
  cap  := CASE lvl WHEN 'VERIFIED' THEN j.max_wallet_balance ELSE j.unidentified_max_balance END;
  mcap := CASE lvl WHEN 'VERIFIED' THEN j.identified_monthly_limit ELSE j.unidentified_monthly_limit END;
  SELECT coalesce(-sum(amount), 0) INTO bal FROM posting WHERE account_id = acc;
  IF cap IS NOT NULL THEN h := greatest(cap - bal, 0); END IF;
  IF mcap IS NOT NULL THEN
    SELECT coalesce(-sum(p.amount), 0) INTO mtot
      FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
     WHERE p.account_id = acc AND p.amount < 0 AND t.type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER')
       AND date_trunc('month', t.occurred_at AT TIME ZONE 'UTC') = date_trunc('month', p_occurred AT TIME ZONE 'UTC');
    h := least(coalesce(h, greatest(mcap - mtot, 0)), greatest(mcap - mtot, 0));
  END IF;
  RETURN h;
END $function$;

-- 5. Hiérarchie : le parent d'un commerçant est un organisateur du même prestataire (SPEC §3.1 ;
-- AL-005). Le parent obligatoire reste tenu par party_merchant_has_parent (0131). SECURITY
-- INVOKER : sous RLS, un parent d'un autre prestataire est invisible, donc refusé.
CREATE FUNCTION party_parent_kind_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.kind = 'MERCHANT' AND NEW.parent_id IS NOT NULL THEN
    -- FOR SHARE : une requalification concurrente du parent attend, ou est attendue puis relue.
    -- Compatible avec lui-même : les créations simultanées ne s'attendent pas. Exige UPDATE sur
    -- party, que cashless_app a déjà.
    PERFORM 1 FROM party p
     WHERE p.id = NEW.parent_id AND p.kind = 'ORGANIZER' AND p.operator_id = NEW.operator_id
       FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Hiérarchie : le parent doit être un organisateur du même prestataire'
        USING ERRCODE = 'CL001';
    END IF;
  END IF;
  -- Le même lien vu du parent : il ne change ni de nature ni de prestataire sous ses commerçants.
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.kind <> OLD.kind OR NEW.operator_id IS DISTINCT FROM OLD.operator_id)
       AND EXISTS (SELECT 1 FROM party c WHERE c.parent_id = NEW.id AND c.kind = 'MERCHANT'
                      AND (NEW.kind <> 'ORGANIZER'
                           OR c.operator_id IS DISTINCT FROM NEW.operator_id)) THEN
      RAISE EXCEPTION 'Hiérarchie : des commerçants dépendent de cet organisateur'
        USING ERRCODE = 'CL001';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION party_parent_kind_guard() FROM PUBLIC;
CREATE TRIGGER party_parent_kind_guard
  BEFORE INSERT OR UPDATE OF parent_id, kind, operator_id ON party
  FOR EACH ROW EXECUTE FUNCTION party_parent_kind_guard();

-- 6. Actions à deux personnes : la liste du contrat (ApprovalAction ; AL-014). NOT VALID comme
-- depuis 0138 : les lignes d'anciennes actions retirées restent lisibles, toute écriture est tenue.
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT', 'DESK_DEBT_WRITEOFF',
  'APP_PSP_SELECTION', 'EVENT_SETTLE', 'EVENT_CLOSE', 'OFFLINE_LIMITS_CHANGE',
  'OTHER_PAYMENT_LOSS', 'PSP_SETTLEMENT')) NOT VALID;

-- 7. Émetteur des UV : la plateforme seule (SPEC §4.4 ; OP-N405). Étend la garde de 0146.
CREATE OR REPLACE FUNCTION public.ledger_platform_holder_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Second terme : un grand livre requalifié ne garde pas une banque ou un PSP d'une autre partie.
  IF NOT EXISTS (SELECT 1 FROM party p WHERE p.id = NEW.funds_holder_id AND p.kind = 'PLATFORM')
     OR EXISTS (SELECT 1 FROM account a
                 WHERE a.ledger_id = NEW.id
                   AND (a.purpose IN ('BANK', 'PSP') OR a.code = 'A-BANQUE'
                        OR a.code LIKE 'A-PSP-%')
                   AND NOT EXISTS (SELECT 1 FROM party p
                                    WHERE p.id = a.owner_party_id AND p.kind = 'PLATFORM')) THEN
    RAISE EXCEPTION 'Modèle unique : seule la plateforme tient la banque et les comptes PSP'
      USING ERRCODE = 'CL001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM party p WHERE p.id = NEW.issuer_id AND p.kind = 'PLATFORM') THEN
    RAISE EXCEPTION 'Modèle unique : seule la plateforme émet les UV' USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $function$;
DROP TRIGGER ledger_platform_holder_guard ON ledger;
CREATE TRIGGER ledger_platform_holder_guard
  BEFORE INSERT OR UPDATE OF funds_holder_id, issuer_id, scope_type ON ledger
  FOR EACH ROW WHEN (NEW.scope_type IN ('EVENT', 'ORGANIZER'))
  EXECUTE FUNCTION ledger_platform_holder_guard();

-- 8. Ancien champ d'émetteur de l'événement, retiré (SPEC §4.4, ADR-307 ; AL-040). Lu par aucune
-- fonction, vue, route, ni générateur ; sa contrainte event_issuer part avec lui.
ALTER TABLE event DROP COLUMN issuer;
