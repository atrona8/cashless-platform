-- 0138 : photo du reçu, écarts, perte confirmée d'un achat « Autre ». Mission RS, lot WP05 (repris
-- de la mission C, lot WP03) ; ADR-351, ADR-352, ADR-411 ; FR-109, FR-113 à FR-115, NFR-003,
-- NFR-004, C-001, C-003 à C-005 ; écarts E4 de interfaces-guichet.md §0.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (photo chiffrée, effacement hors prestataire, fonctions
-- SECURITY DEFINER, perte d'argent confirmée) : l'agent qui l'a écrit ne le relit pas.
-- 1. receipt_upload et receipt_photo : AUCUN octet de photo en base (ADR-417) : l'API chiffre et
--    range l'objet dans un stockage S3 privé ; la base garde la clé d'objet et l'empreinte du
--    chiffré. Envoi déclaré avant l'objet ; photo exigée quand proof_kind = PHOTO (différé).
-- 2. purge_after : rapprochement ou perte confirmée + 90 jours, jamais repoussé ; la maintenance
--    réserve les clés à supprimer puis confirme la suppression.
-- 3. Vue other_payment_gap : achats sans contre-passation, sans ligne rapprochée, sans perte.
-- 4. OTHER_PAYMENT_LOSS et record_other_payment_loss.
-- 5. Gardes de l'argent : rapprochement d'un achat au montant exact et par une seule ligne ; perte
--    et contre-passation exclusives. Contre-passation d'un achat : sa photo reste sans échéance
--    (décision du porteur du 22/12/2026, ADR-416).
-- Aucun GRANT ni nom de rôle (post-roles.sql, section 28).

-- 1. receipt_upload, receipt_photo ----------------------------------------------------------------
-- Un envoi est déclaré (et validé) AVANT l'envoi de l'objet : un objet jamais rattaché à un achat
-- est ainsi connu et effacé. claimed_at : réservé pour suppression, plus jamais rattachable.
CREATE TABLE receipt_upload (
  object_key  text PRIMARY KEY CHECK (object_key
    ~ '^receipts/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  operator_id uuid NOT NULL REFERENCES party(id),
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  linked_at   timestamptz,
  claimed_at  timestamptz,
  deleted_at  timestamptz,
  CONSTRAINT receipt_upload_deleted_after_claim CHECK (deleted_at IS NULL OR claimed_at IS NOT NULL)
);
CREATE INDEX receipt_upload_pending_idx ON receipt_upload (created_at) WHERE deleted_at IS NULL;
ALTER TABLE receipt_upload ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipt_upload FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON receipt_upload
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- size_bytes et sha256 : du CLAIR. cipher_sha256 : de l'objet chiffré, contrôlé par l'API à la
-- lecture.
CREATE TABLE receipt_photo (
  other_payment_id uuid PRIMARY KEY REFERENCES other_payment(id),
  operator_id      uuid NOT NULL REFERENCES party(id),
  object_key       text NOT NULL UNIQUE REFERENCES receipt_upload(object_key),
  cipher_sha256    text NOT NULL CHECK (cipher_sha256 ~ '^[0-9a-f]{64}$'),
  kid              text NOT NULL CHECK (length(kid) BETWEEN 1 AND 64),
  media_type       text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png')),
  size_bytes       int NOT NULL CHECK (size_bytes BETWEEN 1 AND 2097152),
  sha256           text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  purge_after      timestamptz,
  purged_at        timestamptz
);
ALTER TABLE receipt_photo ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipt_photo FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON receipt_photo
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- Seuls changent : purge_after et purged_at (NULL -> valeur, une fois).
CREATE FUNCTION receipt_photo_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - 'purged_at' - 'purge_after')
         = (to_jsonb(OLD) - 'purged_at' - 'purge_after')
     AND (OLD.purged_at IS NULL OR NEW.purged_at IS NOT DISTINCT FROM OLD.purged_at)
     AND (OLD.purge_after IS NULL OR NEW.purge_after IS NOT DISTINCT FROM OLD.purge_after) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Photo de reçu : ligne immuable (% refusé)', TG_OP USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION receipt_photo_immutable() FROM PUBLIC;
CREATE TRIGGER receipt_photo_immutable BEFORE UPDATE OR DELETE ON receipt_photo
  FOR EACH ROW EXECUTE FUNCTION receipt_photo_immutable();
CREATE TRIGGER receipt_photo_no_truncate BEFORE TRUNCATE ON receipt_photo
  FOR EACH STATEMENT EXECUTE FUNCTION receipt_photo_immutable();

CREATE FUNCTION begin_receipt_upload(p_object_key text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  PERFORM assert_tenant(v_operator);
  INSERT INTO receipt_upload (object_key, operator_id) VALUES (p_object_key, v_operator);
END $$;
REVOKE ALL ON FUNCTION begin_receipt_upload(text) FROM PUBLIC;

-- Rattachement. La base n'a ni la clé ni l'objet (format contrôlé dans l'API). Le verrou de l'envoi
-- est commun avec claim_receipt_deletions : un envoi réservé (puis effacé) n'est jamais rattaché.
CREATE FUNCTION store_receipt_photo(p_other_payment uuid, p_object_key text, p_cipher_sha256 text,
                                    p_kid text, p_media_type text, p_size int, p_sha256 text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE op other_payment%ROWTYPE; u receipt_upload%ROWTYPE;
BEGIN
  SELECT * INTO op FROM other_payment WHERE id = p_other_payment;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo de reçu : achat inconnu' USING ERRCODE = 'CL001';
  END IF;
  PERFORM assert_tenant(op.operator_id);
  IF op.proof_kind IS DISTINCT FROM 'PHOTO' THEN
    RAISE EXCEPTION 'Photo de reçu : la preuve de cet achat n''est pas une photo'
      USING ERRCODE = 'CL001';
  END IF;
  IF p_size IS NULL OR p_size NOT BETWEEN 1 AND 2097152 THEN
    RAISE EXCEPTION 'Photo de reçu : taille invalide' USING ERRCODE = 'CL001';
  END IF;
  IF p_media_type IS NULL OR p_media_type NOT IN ('image/jpeg', 'image/png') THEN
    RAISE EXCEPTION 'Photo de reçu : type de média refusé' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO u FROM receipt_upload
   WHERE object_key = p_object_key AND operator_id = op.operator_id FOR UPDATE;
  IF NOT FOUND OR u.linked_at IS NOT NULL OR u.claimed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Photo de reçu : envoi inconnu, déjà rattaché ou réservé à l''effacement'
      USING ERRCODE = 'CL001';
  END IF;
  INSERT INTO receipt_photo (other_payment_id, operator_id, object_key, cipher_sha256, kid,
                             media_type, size_bytes, sha256)
  VALUES (op.id, op.operator_id, u.object_key, p_cipher_sha256, p_kid, p_media_type, p_size,
          p_sha256)
  ON CONFLICT (other_payment_id) DO NOTHING;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo de reçu : une photo existe déjà' USING ERRCODE = 'CL001';
  END IF;
  UPDATE receipt_upload SET linked_at = clock_timestamp() WHERE object_key = u.object_key;
END $$;
REVOKE ALL ON FUNCTION store_receipt_photo(uuid, text, text, text, text, int, text) FROM PUBLIC;

-- Seul chemin de lecture de la clé d'objet. Aucune ligne : absente, ou d'un autre prestataire.
-- Échue (dès l'échéance, objet encore présent) ou effacée : object_key NULL. Le rôle du lecteur et
-- l'audit sont tenus par l'API.
CREATE FUNCTION read_receipt_photo(p_other_payment uuid)
RETURNS TABLE (object_key text, cipher_sha256 text, kid text, media_type text,
               purged_at timestamptz, expired boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  PERFORM assert_tenant(v_operator);
  RETURN QUERY
    SELECT CASE WHEN r.purged_at IS NULL AND NOT x.expired THEN r.object_key END,
           r.cipher_sha256, r.kid, r.media_type, r.purged_at, x.expired
      FROM receipt_photo r
     CROSS JOIN LATERAL (SELECT coalesce(r.purge_after <= statement_timestamp(), false)
                                  AS expired) x
     WHERE r.other_payment_id = p_other_payment AND r.operator_id = v_operator;
END $$;
REVOKE ALL ON FUNCTION read_receipt_photo(uuid) FROM PUBLIC;

-- Renforcement : un achat dont la preuve est une photo a sa photo à la validation.
CREATE FUNCTION other_payment_photo_required() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM receipt_photo r WHERE r.other_payment_id = NEW.id) THEN
    RAISE EXCEPTION 'Une preuve du paiement est exigée' USING ERRCODE = 'CL094';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION other_payment_photo_required() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER other_payment_photo_required AFTER INSERT ON other_payment
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.proof_kind = 'PHOTO')
  EXECUTE FUNCTION other_payment_photo_required();

-- 2. Échéance d'effacement et effacement ----------------------------------------------------------
-- Rapprochement d'une ligne sur la transaction de l'achat (montant contrôlé en section 5).
CREATE FUNCTION receipt_photo_purge_on_match() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE receipt_photo r SET purge_after = clock_timestamp() + interval '90 days'
    FROM other_payment o
   WHERE o.tx_id = NEW.matched_tx_id AND o.operator_id = NEW.operator_id
     AND r.other_payment_id = o.id AND r.purge_after IS NULL;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION receipt_photo_purge_on_match() FROM PUBLIC;
CREATE TRIGGER receipt_photo_purge_on_match AFTER UPDATE OF matched_tx_id
  ON external_statement_line FOR EACH ROW
  WHEN (OLD.matched_tx_id IS NULL AND NEW.matched_tx_id IS NOT NULL)
  EXECUTE FUNCTION receipt_photo_purge_on_match();

CREATE FUNCTION receipt_photo_purge_on_loss() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE receipt_photo SET purge_after = clock_timestamp() + interval '90 days'
   WHERE other_payment_id = NEW.id AND purge_after IS NULL;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION receipt_photo_purge_on_loss() FROM PUBLIC;
CREATE TRIGGER receipt_photo_purge_on_loss AFTER UPDATE OF loss_tx_id ON other_payment
  FOR EACH ROW WHEN (OLD.loss_tx_id IS NULL AND NEW.loss_tx_id IS NOT NULL)
  EXECUTE FUNCTION receipt_photo_purge_on_loss();

-- Effacement (processus de maintenance), en trois temps : réserver, supprimer dans S3, confirmer.
-- Sans prestataire de session, à l'heure du serveur : suppose un propriétaire qui ignore la RLS
-- forcée (limite héritée des ops_*, post-roles § 12c) ; sinon elles échouent au lieu de ne rien
-- rendre (photos gardées en silence). La maintenance ne reçoit que des clés d'objet.
-- Les clés jamais essayées passent d'abord : une suppression qui échoue sans cesse ne bloque pas les
-- autres.
CREATE FUNCTION claim_receipt_deletions(p_limit int) RETURNS SETOF text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Effacement des photos : taille de lot invalide' USING ERRCODE = 'CL001';
  END IF;
  IF row_security_active('public.receipt_upload') THEN
    RAISE EXCEPTION 'Effacement des photos : le propriétaire est soumis à la RLS'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    UPDATE receipt_upload c SET claimed_at = clock_timestamp()
     WHERE c.object_key IN (
       SELECT u.object_key FROM receipt_upload u
        WHERE u.deleted_at IS NULL
          AND (u.claimed_at IS NULL
               OR u.claimed_at <= clock_timestamp() - interval '15 minutes')
          AND ((u.linked_at IS NULL AND u.created_at <= clock_timestamp() - interval '24 hours')
               OR EXISTS (SELECT 1 FROM receipt_photo p
                           WHERE p.object_key = u.object_key
                             AND p.purge_after <= clock_timestamp()))
        ORDER BY u.claimed_at NULLS FIRST, u.created_at LIMIT p_limit
          FOR UPDATE SKIP LOCKED)
    RETURNING c.object_key;
END $$;
REVOKE ALL ON FUNCTION claim_receipt_deletions(int) FROM PUBLIC;

-- L'objet est supprimé : on date l'effacement. Rejouable ; refusé pour une clé non réservée.
CREATE FUNCTION confirm_receipt_deletion(p_object_key text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF row_security_active('public.receipt_upload') THEN
    RAISE EXCEPTION 'Effacement des photos : le propriétaire est soumis à la RLS'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE receipt_upload SET deleted_at = coalesce(deleted_at, clock_timestamp())
   WHERE object_key = p_object_key AND claimed_at IS NOT NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Effacement des photos : clé non réservée' USING ERRCODE = 'CL001';
  END IF;
  UPDATE receipt_photo SET purged_at = clock_timestamp()
   WHERE object_key = p_object_key AND purged_at IS NULL;
END $$;
REVOKE ALL ON FUNCTION confirm_receipt_deletion(text) FROM PUBLIC;

-- 3. Écarts ---------------------------------------------------------------------------------------
-- Index d'appui de l'anti-jointure (et des recherches par transaction rapprochée) : les index de
-- 0083 ne couvrent que les lignes NON rapprochées ou le compte.
CREATE INDEX external_statement_line_matched_tx_idx ON external_statement_line (matched_tx_id)
  WHERE matched_tx_id IS NOT NULL;

-- security_invoker : la RLS des trois tables s'applique à l'appelant.
CREATE VIEW other_payment_gap WITH (security_barrier = true, security_invoker = true) AS
SELECT o.id AS other_payment_id, o.ledger_id, o.tx_id, o.other_method, o.amount, o.created_at,
       o.cash_session_id
  FROM other_payment o
 WHERE o.loss_tx_id IS NULL
   AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = o.tx_id)
   AND NOT EXISTS (SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = o.tx_id);

-- 4. Perte confirmée ------------------------------------------------------------------------------
-- Dernière définition 0132, reprise à l'identique ; OTHER_PAYMENT_LOSS ajoutée à la fin.
ALTER TABLE approval_request DROP CONSTRAINT approval_request_action_check;
ALTER TABLE approval_request ADD CONSTRAINT approval_request_action_check CHECK (action IN (
  'ADJUSTMENT', 'ANOMALY_RESOLUTION', 'WAIVE_SEQ_GAP', 'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA', 'PAYOUT', 'DEVICE_JOURNAL_IMPORT', 'KYC_REVOCATION', 'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION', 'EVENT_GO_LIVE', 'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE', 'PARTICIPATION_CHANGE', 'FEE_RULE_CHANGE', 'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION', 'JURISDICTION_LIMITS_CHANGE', 'TAG_KEY_CREATE', 'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE', 'SALE_REVERSAL', 'WALLET_UNBLOCK', 'CASH_DEPOSIT', 'DESK_DEBT_WRITEOFF',
  'EVENT_SETTLE', 'EVENT_CLOSE', 'OFFLINE_LIMITS_CHANGE', 'OTHER_PAYMENT_LOSS')) NOT VALID;

-- Une écriture de perte ne vaut que pour un achat.
CREATE UNIQUE INDEX other_payment_loss_tx_once ON other_payment (loss_tx_id)
  WHERE loss_tx_id IS NOT NULL;

-- L'ADJUSTMENT est déjà écrit ; les contraintes de journal_transaction garantissent sa source
-- BACKOFFICE et ses deux personnes, son grand livre fixe le prestataire. On contrôle le reste et on
-- rattache la perte. Verrou de l'achat, puis relecture du rapprochement, de la
-- contre-passation et de la perte.
CREATE FUNCTION record_other_payment_loss(p_other_payment uuid, p_tx uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  op other_payment%ROWTYPE; t journal_transaction%ROWTYPE;
  v_lines int; v_loss bigint; v_transit bigint;
BEGIN
  PERFORM assert_tenant((SELECT operator_id FROM other_payment WHERE id = p_other_payment));
  SELECT * INTO op FROM other_payment WHERE id = p_other_payment FOR UPDATE;
  IF op.loss_tx_id IS NOT NULL
     OR EXISTS (SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = op.tx_id)
     OR EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = op.tx_id) THEN
    RAISE EXCEPTION 'Perte refusée : achat rapproché, contre-passé ou déjà en perte'
      USING ERRCODE = 'CL082';
  END IF;
  SELECT * INTO t FROM journal_transaction WHERE id = p_tx;
  IF NOT FOUND OR t.type <> 'ADJUSTMENT' OR t.ledger_id <> op.ledger_id THEN
    RAISE EXCEPTION 'Perte : écriture absente, d''un autre type ou d''un autre grand livre'
      USING ERRCODE = 'CL001';
  END IF;
  -- Exactement deux lignes : le compte de pertes du payeur au débit, A-TRANSIT au crédit.
  SELECT count(*),
         coalesce(sum(p.amount) FILTER (WHERE a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES')
                                          AND p.amount > 0), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)
    INTO v_lines, v_loss, v_transit
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = t.id;
  IF v_lines <> 2 OR v_loss <= 0 OR v_transit <> -v_loss OR v_loss > op.amount THEN
    RAISE EXCEPTION 'Perte : lignes de l''écriture invalides ou montant supérieur à l''achat'
      USING ERRCODE = 'CL001';
  END IF;
  BEGIN
    UPDATE other_payment SET loss_tx_id = t.id WHERE id = op.id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Perte : écriture déjà rattachée à un autre achat' USING ERRCODE = 'CL001';
  END;
END $$;
REVOKE ALL ON FUNCTION record_other_payment_loss(uuid, uuid) FROM PUBLIC;

-- 5. Gardes de l'argent ---------------------------------------------------------------------------
-- SPEC « Comptes Autre » (ADR-351) : un achat se rapproche d'UNE ligne de même montant et de même
-- sens (ligne positive : entrée sur le compte). Sans quoi une ligne quelconque sortirait l'achat
-- des écarts, poserait l'échéance de la photo et interdirait la perte à deux. Le verrou de l'achat
-- met en file une seconde ligne, ou une perte, concurrentes. Les autres transactions ne changent
-- pas.
CREATE FUNCTION other_payment_match_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE op other_payment%ROWTYPE;
BEGIN
  SELECT * INTO op FROM other_payment
   WHERE tx_id = NEW.matched_tx_id AND operator_id = NEW.operator_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  -- ADR-420 point 3 : la perte est confirmée ; l'argent arrivé ensuite reste une ligne non
  -- rapprochée, visible. Le verrou ci-dessus met en file une perte concurrente.
  IF op.loss_tx_id IS NOT NULL THEN
    RAISE EXCEPTION 'Rapprochement : achat déjà passé en perte' USING ERRCODE = 'CL082';
  END IF;
  IF NEW.amount <> op.amount THEN
    RAISE EXCEPTION 'Rapprochement : montant ou sens différent de celui de l''achat'
      USING ERRCODE = 'CL047';
  END IF;
  IF EXISTS (SELECT 1 FROM external_statement_line l
              WHERE l.matched_tx_id = NEW.matched_tx_id AND l.id <> NEW.id) THEN
    RAISE EXCEPTION 'Rapprochement : achat déjà rapproché d''une ligne' USING ERRCODE = 'CL047';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION other_payment_match_guard() FROM PUBLIC;
CREATE TRIGGER other_payment_match_guard BEFORE UPDATE OF matched_tx_id
  ON external_statement_line FOR EACH ROW
  WHEN (OLD.matched_tx_id IS NULL AND NEW.matched_tx_id IS NOT NULL)
  EXECUTE FUNCTION other_payment_match_guard();

-- Perte et contre-passation d'un même achat ne coexistent pas (la dette du guichet baisserait deux
-- fois). post_transaction ne verrouille pas other_payment : ce verrou, commun avec
-- record_other_payment_loss, couvre les deux ordres. Ordre des verrous : la contre-passation prend
-- l'achat AVANT les soldes (A-AUTRE, C-CONVERSION, portefeuille) ; la perte tient les soldes de
-- A-TRANSIT et du payeur, qu'une contre-passation d'achat ne touche pas, puis l'achat.
CREATE FUNCTION other_payment_reversal_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_loss uuid;
BEGIN
  SELECT loss_tx_id INTO v_loss FROM other_payment
   WHERE tx_id = NEW.reverses_id AND operator_id = NEW.operator_id FOR UPDATE;
  IF v_loss IS NOT NULL THEN
    RAISE EXCEPTION 'Contre-passation refusée : achat déjà passé en perte' USING ERRCODE = 'CL082';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION other_payment_reversal_guard() FROM PUBLIC;
CREATE TRIGGER other_payment_reversal_guard BEFORE INSERT ON journal_transaction
  FOR EACH ROW WHEN (NEW.type = 'REVERSAL')
  EXECUTE FUNCTION other_payment_reversal_guard();
