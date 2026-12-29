-- Coupure des transactions de plus de 60 s (mission AL, lot WP15 ; ADR-436 et ses précisions,
-- SPEC §13.7, FR-026).
-- Seules les sessions des rôles de la liste sont coupées, dans la base courante, jamais la session
-- de l'appelant. La liste est posée par post-roles.sql, section 37 : ici elle est VIDE (aucune
-- coupure sans le rejeu des droits). AUCUN GRANT ici (post-roles.sql, section 37). Aucune de ces
-- fonctions ne rend ni ne lit le texte d'une requête.
-- DROIT DE COUPER (porteur, 28/12/2026) : PostgreSQL ne laisse couper la session d'un autre rôle
-- qu'à un membre qui HÉRITE de ce rôle. Les trois fonctions de coupure appartiennent à un rôle
-- dédié, sans connexion, seul membre des rôles de la liste (post-roles.sql, section 37). Jamais le
-- propriétaire du schéma : il subirait les politiques RLS de ces rôles. Un propriétaire trop
-- puissant (superutilisateur, BYPASSRLS, pg_signal_backend, propriétaire d'une table) ou un
-- réglage incomplet : une ligne de configuration et AUCUNE coupure.
-- A FAIRE RELIRE PAR UNE PERSONNE (droits de la base, OP-N410) : tout le fichier.

CREATE FUNCTION long_transaction_cut_roles() RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$ SELECT ARRAY[]::text[] $$;

-- Les critères de coupure, écrits une seule fois. La durée minimale n'est pas un paramètre.
CREATE FUNCTION long_transaction_candidates()
RETURNS TABLE (pid int, backend_start timestamptz, xact_start timestamptz, usename text,
               application_name text, xact_seconds numeric)
LANGUAGE sql VOLATILE SET search_path = public, pg_temp AS $$
  SELECT a.pid, a.backend_start, a.xact_start, a.usename::text, a.application_name::text,
         round(extract(epoch FROM clock_timestamp() - a.xact_start)::numeric, 3)
    FROM pg_stat_activity a
   WHERE a.datname = current_database()
     AND a.pid <> pg_backend_pid()
     AND a.backend_type = 'client backend'
     AND a.usename::text = ANY (long_transaction_cut_roles())
     AND clock_timestamp() - a.xact_start > interval '60 seconds'
   ORDER BY a.xact_start, a.pid
$$;

-- Revérifie juste avant de couper : même processus (backend_start), même transaction (xact_start),
-- tous les critères. pg_stat_activity est figé pour la transaction : sans pg_stat_clear_snapshot,
-- la revérification relirait le passé.
CREATE FUNCTION cut_long_transaction(
  p_pid int, p_backend_start timestamptz, p_xact_start timestamptz)
RETURNS boolean
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_stat_clear_snapshot();
  IF NOT EXISTS (SELECT 1 FROM long_transaction_candidates() c
                  WHERE c.pid = p_pid AND c.backend_start = p_backend_start AND c.xact_start = p_xact_start)
  THEN
    RETURN false;
  END IF;
  RETURN pg_terminate_backend(p_pid);
END $$;

-- Coupe et rend ce qui a été coupé. Colonnes : pid, usename (rôle technique), application_name,
-- xact_seconds (durée), outcome : TERMINATED, REFUSED (PostgreSQL a refusé) ou CONFIG (pid nul,
-- usename '?config', application_name = ce qui ne va pas, aucune coupure).
-- LA GARDE juge current_user, c'est-à-dire le propriétaire de cette fonction : une migration qui la
-- recrée la rendrait au propriétaire du schéma, qui est refusé ici tant que post-roles.sql n'a pas
-- été rejoué. 'MEMBER' pour les droits en trop (même sans héritage) ; 'USAGE' pour le droit requis
-- (une appartenance sans héritage ne permet pas de couper).
CREATE FUNCTION ops_terminate_long_transactions()
RETURNS TABLE (pid int, usename text, application_name text, xact_seconds numeric, outcome text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_roles text[] := long_transaction_cut_roles();
  v_owner text; v_missing text; v_problem text; s record;
BEGIN
  SELECT concat_ws(',',
           CASE WHEN r.rolsuper THEN 'superuser' END,
           CASE WHEN r.rolbypassrls THEN 'bypassrls' END,
           CASE WHEN pg_has_role(current_user, 'pg_signal_backend', 'MEMBER')
                THEN 'pg_signal_backend' END,
           CASE WHEN EXISTS (
             SELECT 1 FROM pg_class c
              WHERE c.relkind IN ('r', 'p') AND c.relpersistence <> 't'
                AND c.relnamespace NOT IN ('pg_catalog'::regnamespace,
                                           'information_schema'::regnamespace)
                AND pg_has_role(current_user, c.relowner, 'MEMBER')) THEN 'tables' END)
    INTO v_owner FROM pg_roles r WHERE r.rolname = current_user;
  SELECT string_agg(r.rolname::text, ',' ORDER BY r.rolname) INTO v_missing
    FROM pg_roles r
   WHERE r.rolname::text = ANY (v_roles) AND NOT pg_has_role(current_user, r.oid, 'USAGE');
  IF cardinality(v_roles) = 0 THEN v_missing := 'long_transaction_cut_roles'; END IF;
  v_problem := concat_ws(';', 'owner:' || nullif(v_owner, ''), 'membership:' || v_missing);
  IF v_problem <> '' THEN
    pid := NULL; usename := '?config'; application_name := v_problem;
    xact_seconds := 0; outcome := 'CONFIG';
    RETURN NEXT;
    RETURN;
  END IF;
  PERFORM pg_stat_clear_snapshot();
  FOR s IN SELECT * FROM long_transaction_candidates() LOOP
    BEGIN
      IF NOT cut_long_transaction(s.pid, s.backend_start, s.xact_start) THEN CONTINUE; END IF;
      outcome := 'TERMINATED';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'REFUSED';
    END;
    pid := s.pid; usename := s.usename; application_name := s.application_name;
    xact_seconds := s.xact_seconds;
    RETURN NEXT;
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION
  long_transaction_cut_roles(), long_transaction_candidates(),
  cut_long_transaction(int, timestamptz, timestamptz), ops_terminate_long_transactions()
FROM PUBLIC;
