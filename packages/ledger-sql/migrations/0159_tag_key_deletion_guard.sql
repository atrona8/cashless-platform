-- Mission AL (alignement sur la SPEC), lot WP12 : destruction d'une clé de bracelets (SPEC §7.7,
-- ADR-439 ; AL-058). `tag_key_job_refusal` rend en plus un motif de report pour une désactivation
-- déjà faite dont la clé sert encore à un bracelet ou à un lot. Corps repris de la définition en
-- base ; seule la condition ajoutée change. Droits inchangés (CREATE OR REPLACE), aucun GRANT :
-- la commande d'administration des clés ne lit toujours pas les bracelets. Fichier à faire relire
-- par une personne (la destruction d'une clé est irréversible).

CREATE OR REPLACE FUNCTION public.tag_key_job_refusal(p_job uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  j tag_key_job%ROWTYPE;
  root tag_key_job%ROWTYPE;
  r approval_request%ROWTYPE;
  v_action text;
BEGIN
  SELECT * INTO j FROM tag_key_job WHERE id = p_job AND operator_id = v_operator;
  IF NOT FOUND THEN RETURN 'travail introuvable pour le prestataire de la session'; END IF;
  IF j.approval_request_id IS NULL THEN RETURN 'aucune demande d''approbation'; END IF;
  IF j.parent_job_id IS NULL THEN
    IF j.kind NOT IN ('CREATE_KEY','ROTATE_DEK','RETIRE_KEY') THEN
      RETURN 'un travail ' || j.kind || ' ne naît que de son travail parent';
    END IF;
    root := j;
  ELSE
    SELECT * INTO root FROM tag_key_job WHERE id = j.parent_job_id AND operator_id = v_operator;
    IF NOT FOUND OR root.parent_job_id IS NOT NULL OR root.key_index <> j.key_index
       OR root.approval_request_id IS DISTINCT FROM j.approval_request_id OR root.status <> 'DONE'
       OR (root.kind, j.kind) NOT IN (('ROTATE_DEK','REENCRYPT'),
                                      ('RETIRE_KEY','DISABLE_KMS_KEY')) THEN
      RETURN 'travail parent absent, inachevé ou non concordant';
    END IF;
  END IF;
  SELECT * INTO r FROM approval_request
   WHERE id = j.approval_request_id AND operator_id = v_operator;
  IF NOT FOUND THEN RETURN 'demande d''approbation introuvable'; END IF;
  IF r.status <> 'EXECUTED' THEN
    RETURN 'demande d''approbation ' || r.status || ', non exécutée';
  END IF;
  IF r.decided_by IS NULL OR r.decided_by = r.requested_by THEN
    RETURN 'auteur et valideur non distincts';
  END IF;
  v_action := CASE root.kind WHEN 'CREATE_KEY' THEN 'TAG_KEY_CREATE'
                             WHEN 'ROTATE_DEK' THEN 'TAG_DEK_ROTATE'
                             WHEN 'RETIRE_KEY' THEN 'TAG_KEY_RETIRE' END;
  IF r.action IS DISTINCT FROM v_action THEN
    RETURN 'demande ' || r.action || ' sans rapport avec un travail ' || root.kind;
  END IF;
  IF r.payload ->> 'operator_id' IS DISTINCT FROM v_operator::text THEN
    RETURN 'demande d''un autre prestataire';
  END IF;
  IF r.result ->> 'job_id' IS DISTINCT FROM root.id::text
     OR r.result ->> 'key_index' IS DISTINCT FROM root.key_index::text THEN
    RETURN 'le travail n''est pas celui que la demande a produit';
  END IF;
  IF root.kind <> 'CREATE_KEY'
     AND r.payload ->> 'key_index' IS DISTINCT FROM root.key_index::text THEN
    RETURN 'clé visée différente de celle de la demande';
  END IF;
  IF root.kind = 'CREATE_KEY'
     AND (root.payload ->> 'scope' IS DISTINCT FROM r.payload ->> 'scope'
          OR root.payload ->> 'dedicated_event_id'
             IS DISTINCT FROM r.payload ->> 'dedicated_event_id') THEN
    RETURN 'paramètres différents de ceux de la demande';
  END IF;
  IF j.payload ->> 'requested_by' IS DISTINCT FROM r.requested_by::text
     OR j.payload ->> 'approved_by' IS DISTINCT FROM r.decided_by::text THEN
    RETURN 'auteur ou valideur différent de ceux de la demande';
  END IF;
  IF j.kind = 'DISABLE_KMS_KEY'
     AND NOT EXISTS (SELECT 1 FROM tag_key
                      WHERE operator_id = v_operator AND key_index = j.key_index
                        AND status = 'RETIRED') THEN
    RETURN 'la clé n''est pas retirée';
  END IF;
  -- Clé déjà désactivée dans le service de clés : reste la destruction, irréversible. Aucune tant
  -- qu'un bracelet ou un lot en service dépend de cette clé, ou d'un autre index qui la désigne.
  -- Ce motif, rendu après tous les contrôles d'approbation, est le seul que l'exécutant reporte.
  IF j.kind = 'DISABLE_KMS_KEY'
     AND EXISTS (
       SELECT 1
         FROM tag_key k
         JOIN tag_key o ON o.operator_id = k.operator_id AND o.kms_key_ref = k.kms_key_ref
        WHERE k.operator_id = v_operator AND k.key_index = j.key_index
          AND k.kms_disabled_at IS NOT NULL
          AND (o.status <> 'RETIRED'
               OR EXISTS (SELECT 1 FROM media m
                           WHERE m.operator_id = o.operator_id AND m.key_index = o.key_index
                             AND m.status NOT IN ('RETIRED','REPLACED','DESTROYED'))
               OR EXISTS (SELECT 1 FROM media_batch b
                           WHERE b.operator_id = o.operator_id AND b.key_index = o.key_index
                             AND b.status <> 'CLOSED'))) THEN
    RETURN 'destruction de la clé reportée : un bracelet ou un lot en service en dépend';
  END IF;
  RETURN NULL;
END $function$;
