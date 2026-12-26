-- Mission MU (modèle d'argent unique), lot WP13 : le modèle des fonds n'a plus de colonne.
-- ADR-407 ; FR-002, FR-003, C-004, C-005 ; interfaces.md §1.
-- Fichier à faire relire par une personne (suppression sans retour de deux colonnes).
-- Aucune donnée convertie ni modifiée ; aucun GRANT ; aucun rôle nommé ; aucun CASCADE (un objet
-- oublié qui dépendrait de la colonne fait échouer la série). Le contrôle du titulaire de l'argent
-- (0146 : ledger_platform_holder_guard, account_platform_holder_guard) ne change pas : c'est lui
-- qui refuse désormais l'ancien modèle.

SET CONSTRAINTS ALL IMMEDIATE;

-- 1. Dernière vérification. La RLS forcée cacherait les lignes à un propriétaire sans BYPASSRLS :
-- elle est levée le temps de ces lectures, sous le verrou exclusif de la transaction, puis
-- rétablie. Un refus annule tout, ce réglage compris.
DO $$
DECLARE v_events bigint; v_ledgers bigint;
BEGIN
  ALTER TABLE event NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger NO FORCE ROW LEVEL SECURITY;

  SELECT count(*) INTO v_events FROM event WHERE funds_model IS DISTINCT FROM 'PLATFORM';
  SELECT count(*) INTO v_ledgers FROM ledger WHERE funds_model IS DISTINCT FROM 'PLATFORM';
  IF v_events + v_ledgers > 0 THEN
    RAISE EXCEPTION 'Modèle unique : % événement(s) et % grand(s) livre(s) hors du modèle de la '
      'plateforme. Régénérer cette base ; rien n''a été modifié.',
      v_events, v_ledgers USING ERRCODE = 'CL001';
  END IF;

  ALTER TABLE event FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger FORCE ROW LEVEL SECURITY;
END $$;

-- 2. Retrait. Les contraintes d'une seule colonne et son défaut partent avec elle.
DROP TRIGGER event_funds_model_frozen ON event;
DROP FUNCTION event_funds_model_frozen();
ALTER TABLE event DROP COLUMN funds_model;
ALTER TABLE ledger DROP COLUMN funds_model;
