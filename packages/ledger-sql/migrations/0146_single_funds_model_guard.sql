-- Mission MU (modèle d'argent unique), lot WP02 : ancien modèle refusé, titulaire de l'argent
-- vérifié. ADR-407, ADR-313 ; FR-001, FR-002, FR-005, C-004, C-005 ; interfaces.md §1 et §2.
-- Fichier à faire relire par une personne (titulaires des comptes d'argent).
-- Aucune donnée convertie ni modifiée ; aucun GRANT ; aucun rôle nommé. La colonne funds_model
-- reste jusqu'à 0149 (WP13).

SET CONSTRAINTS ALL IMMEDIATE;

-- 1. Arrêt sur une base non conforme. La RLS forcée cacherait les lignes à un propriétaire sans
-- BYPASSRLS, et le contrôle passerait à tort : elle est levée le temps de ces lectures, sous le
-- verrou exclusif de la transaction (aucune autre session ne lit ces tables), puis rétablie. Un
-- refus annule tout, ce réglage compris.
DO $$
DECLARE v_events bigint; v_ledgers bigint; v_accounts bigint;
BEGIN
  ALTER TABLE event NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE account NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE party NO FORCE ROW LEVEL SECURITY;

  SELECT count(*) INTO v_events FROM event WHERE funds_model = 'LEGACY';
  SELECT count(*) INTO v_ledgers FROM ledger WHERE funds_model = 'LEGACY';
  IF v_events + v_ledgers > 0 THEN
    RAISE EXCEPTION 'Modèle unique : % événement(s) et % grand(s) livre(s) de l''ancien '
      'modèle. Régénérer cette base ; rien n''a été modifié.',
      v_events, v_ledgers USING ERRCODE = 'CL001';
  END IF;

  SELECT count(*) INTO v_ledgers FROM ledger l
   WHERE l.scope_type IN ('EVENT', 'ORGANIZER')
     AND NOT EXISTS (SELECT 1 FROM party p WHERE p.id = l.funds_holder_id AND p.kind = 'PLATFORM');
  SELECT count(*) INTO v_accounts FROM account a JOIN ledger l ON l.id = a.ledger_id
   WHERE l.scope_type IN ('EVENT', 'ORGANIZER')
     AND (a.purpose IN ('BANK', 'PSP') OR a.code = 'A-BANQUE' OR a.code LIKE 'A-PSP-%')
     AND NOT EXISTS (SELECT 1 FROM party p
                      WHERE p.id = a.owner_party_id AND p.kind = 'PLATFORM');
  IF v_ledgers + v_accounts > 0 THEN
    RAISE EXCEPTION 'Modèle unique : % grand(s) livre(s) et % compte(s) de banque ou PSP non tenus '
      'par la plateforme. Régénérer cette base ; rien n''a été modifié.',
      v_ledgers, v_accounts USING ERRCODE = 'CL001';
  END IF;

  ALTER TABLE event FORCE ROW LEVEL SECURITY;
  ALTER TABLE ledger FORCE ROW LEVEL SECURITY;
  ALTER TABLE account FORCE ROW LEVEL SECURITY;
  ALTER TABLE party FORCE ROW LEVEL SECURITY;
END $$;

-- 2. Défaut et contrainte : remplacent ceux de 0106.
ALTER TABLE event
  DROP CONSTRAINT event_funds_model_check,
  ADD CONSTRAINT event_funds_model_check CHECK (funds_model = 'PLATFORM'),
  ALTER COLUMN funds_model SET DEFAULT 'PLATFORM';
ALTER TABLE ledger
  DROP CONSTRAINT ledger_funds_model_check,
  ADD CONSTRAINT ledger_funds_model_check CHECK (funds_model = 'PLATFORM'),
  ALTER COLUMN funds_model SET DEFAULT 'PLATFORM';

-- 3. Titulaire. SECURITY INVOKER : la partie plateforme est lisible de tous les rôles sous RLS
-- (politique tenant_read, kind = 'PLATFORM') et aucun rôle applicatif ne peut en créer une
-- (party_check et tenant_write ; platform_insert n'admet qu'OPERATOR).
CREATE FUNCTION ledger_platform_holder_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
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
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION ledger_platform_holder_guard() FROM PUBLIC;
CREATE TRIGGER ledger_platform_holder_guard
  BEFORE INSERT OR UPDATE OF funds_holder_id, scope_type ON ledger
  FOR EACH ROW WHEN (NEW.scope_type IN ('EVENT', 'ORGANIZER'))
  EXECUTE FUNCTION ledger_platform_holder_guard();

-- Comptes visés par leur purpose OU par leur code (le code désigne le compte dans les écritures).
-- Fermé par défaut : seul un grand livre de facturation reconnu comme tel est dispensé.
CREATE FUNCTION account_platform_holder_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM ledger l
                  WHERE l.id = NEW.ledger_id AND l.scope_type = 'OPERATOR_BILLING')
     AND NOT EXISTS (SELECT 1 FROM party p
                      WHERE p.id = NEW.owner_party_id AND p.kind = 'PLATFORM') THEN
    RAISE EXCEPTION 'Modèle unique : seule la plateforme tient la banque et les comptes PSP'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION account_platform_holder_guard() FROM PUBLIC;
CREATE TRIGGER account_platform_holder_guard
  BEFORE INSERT OR UPDATE OF owner_party_id, code, purpose, ledger_id ON account
  FOR EACH ROW
  WHEN (NEW.purpose IN ('BANK', 'PSP') OR NEW.code = 'A-BANQUE' OR NEW.code LIKE 'A-PSP-%')
  EXECUTE FUNCTION account_platform_holder_guard();
