-- 0109 : desk_debt_writeoff_open_at en SECURITY DEFINER « étroit » (mission J, lot WP06 ;
-- ADR-313 ; décision du porteur du 04/12/2026). Décisions P1 à P6 de plan.md : inchangées.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (droits de la base) : l'agent qui l'a écrit ne le relit
-- pas. Raison : la fonction de 0107 (SECURITY INVOKER) lit edge_platform_setting, fermée à l'API
-- (post-roles.sql, §9b) : getDeskDebt et la demande de passage en créance échouaient (42501).
-- Dernière définition : 0107_conversion_guard.sql. Signature, retour, STABLE, search_path et
-- logique identiques ; changent : SECURITY DEFINER, assert_tenant en tête (le grand livre doit
-- être celui du prestataire de la session, sinon « Objet introuvable »). Elle ne lit que le
-- réglage desk_debt_writeoff_delay_days et la date de fin de l'événement du grand livre. Sans
-- date de fin ou sans réglage : 'infinity' (refus fermé). Droits : post-roles.sql.
CREATE OR REPLACE FUNCTION desk_debt_writeoff_open_at(p_ledger uuid) RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  RETURN coalesce(
    (SELECT e.ends_at + make_interval(days => s.value::int)
       FROM ledger l
       JOIN event e ON l.scope_type = 'EVENT' AND e.id = l.scope_id
       JOIN edge_platform_setting s ON s.key = 'desk_debt_writeoff_delay_days'
      WHERE l.id = p_ledger),
    'infinity'::timestamptz);
END $$;
REVOKE ALL ON FUNCTION desk_debt_writeoff_open_at(uuid) FROM PUBLIC;
