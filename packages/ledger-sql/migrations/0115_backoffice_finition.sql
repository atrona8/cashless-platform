-- Migration 0115 : back-office, finition (mission 14k, lot WP03 ; ADR-330 ; data-model « PlatformAdmin »).
-- Retrait d'un administrateur de la plateforme (revokePlatformAdmin). La LISTE (listPlatformAdmins) n'a pas de
-- fonction : le rôle de la plateforme lit déjà app_user et role_assignment par ses politiques nominatives
-- (post-roles.sql, operator_id IS NULL), sans droit nouveau.
-- Le garde-fou « jamais zéro administrateur » existait (role_assignment_guard, 0003) mais SANS verrou : deux retraits
-- concurrents des deux derniers voyaient chacun l'autre encore actif et réussissaient tous deux. Ici, la fonction
-- verrouille (FOR UPDATE, ordre des identifiants) toutes les attributions PLATFORM_ADMIN actives et les personnes
-- correspondantes AVANT de compter : le second retrait attend le premier puis relit l'état validé. Le verrou des
-- personnes sérialise aussi la désactivation d'une personne (app_user_guard) avec ce retrait.
-- Erreurs : CL001 (appelant non PLATFORM_ADMIN actif, 403), CL071 (retrait de sa propre attribution, 403),
-- CL072 (dernier administrateur, 403), CL073 (attribution déjà retirée, 409), CL074 (attribution inconnue ou qui
-- n'est pas PLATFORM_ADMIN, 404). L'API traduit ces codes elle-même.
-- Aucun nom de rôle dans cette migration : EXECUTE est accordé par post-roles.sql (§ 21).
-- A FAIRE RELIRE PAR UNE PERSONNE (fonction SECURITY DEFINER sur les droits d'administration de la plateforme).

CREATE FUNCTION revoke_platform_admin(p_actor uuid, p_assignment uuid, p_origin text DEFAULT NULL,
                                      p_request_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE ra role_assignment%ROWTYPE; u app_user%ROWTYPE; result jsonb;
BEGIN
  -- 1. Verrou de l'ensemble des administrateurs actifs (attributions et personnes), toujours dans le même ordre.
  PERFORM 1 FROM role_assignment a JOIN app_user p ON p.id = a.user_id
   WHERE a.role = 'PLATFORM_ADMIN' AND a.revoked_at IS NULL
   ORDER BY a.id
     FOR UPDATE OF a, p;
  -- 2. Appelant : attribution PLATFORM_ADMIN active et personne ACTIVE, lues APRÈS le verrou (état validé).
  IF p_actor IS NULL OR NOT EXISTS (
       SELECT 1 FROM role_assignment a JOIN app_user p ON p.id = a.user_id
        WHERE a.user_id = p_actor AND a.role = 'PLATFORM_ADMIN' AND a.revoked_at IS NULL AND p.status = 'ACTIVE') THEN
    RAISE EXCEPTION 'Retrait d''un administrateur de la plateforme : réservé à un PLATFORM_ADMIN' USING ERRCODE = 'CL001';
  END IF;
  -- 3. Cible.
  SELECT * INTO ra FROM role_assignment WHERE id = p_assignment AND role = 'PLATFORM_ADMIN' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attribution inconnue ou qui n''est pas PLATFORM_ADMIN' USING ERRCODE = 'CL074';
  END IF;
  IF ra.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Attribution déjà retirée' USING ERRCODE = 'CL073';
  END IF;
  IF ra.user_id = p_actor THEN
    RAISE EXCEPTION 'Retrait de sa propre attribution interdit' USING ERRCODE = 'CL071';
  END IF;
  -- 4. Il doit rester au moins un administrateur actif (même règle que role_assignment_guard, ici sous verrou).
  IF active_platform_admins(ra.id, NULL) = 0 THEN
    RAISE EXCEPTION 'Dernier administrateur de la plateforme : retrait interdit' USING ERRCODE = 'CL072';
  END IF;
  UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = p_actor WHERE id = ra.id
  RETURNING * INTO ra;
  SELECT * INTO u FROM app_user WHERE id = ra.user_id;
  result := jsonb_build_object(
    'assignment_id', ra.id, 'user_id', ra.user_id, 'display_name', u.display_name, 'email', u.email,
    'granted_at', ra.granted_at, 'granted_by', ra.granted_by, 'revoked_at', ra.revoked_at);
  -- Audit sans donnée personnelle (ni nom ni courriel) : identifiants et dates seulement.
  INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before, after, origin,
                         request_id)
  VALUES (NULL, p_actor, 'PLATFORM_ADMIN', 'PLATFORM_ADMIN_REVOKED', 'role_assignment', ra.id::text,
          jsonb_build_object('user_id', ra.user_id, 'revoked_at', NULL),
          jsonb_build_object('user_id', ra.user_id, 'revoked_at', ra.revoked_at), p_origin, p_request_id);
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION revoke_platform_admin(uuid, uuid, text, uuid) FROM PUBLIC;
-- EXECUTE : post-roles.sql § 21 (les rôles n'existent qu'après roles.sql).
