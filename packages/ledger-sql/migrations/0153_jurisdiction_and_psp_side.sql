-- Mission AL (alignement sur la SPEC), lot WP06 : profil jamais rétroactif (FR-009 ; SPEC §4.1) et
-- sens des comptes PSP (FR-010 ; SPEC §5.2).
-- Fichier à faire relire par une personne (garde de la base, levée brève de la RLS forcée).
-- Aucun GRANT ; aucun rôle nommé ; aucun code SQLSTATE nouveau.

-- 1. Une version de profil ne prend jamais effet avant le jour (UTC) de sa création ---------------
-- Seule l'insertion est gardée (une version ne se modifie pas : jurisdiction_profile_immutable),
-- les lignes déjà écrites restent valables. Comme les gardes de 0128 et 0134 : le propriétaire des
-- tables (migrations, reprise, jeux d'essai) n'est pas visé. SECURITY INVOKER : current_user est le
-- rôle qui écrit.
CREATE FUNCTION jurisdiction_profile_not_retroactive() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user <> (SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid = TG_RELID)
     AND NEW.valid_from < (now() AT TIME ZONE 'UTC')::date THEN
    RAISE EXCEPTION 'Profil de législation : la date d''effet ne peut pas précéder le jour '
      'de création'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION jurisdiction_profile_not_retroactive() FROM PUBLIC;
CREATE TRIGGER jurisdiction_profile_not_retroactive BEFORE INSERT ON jurisdiction_profile
  FOR EACH ROW EXECUTE FUNCTION jurisdiction_profile_not_retroactive();

-- 2. Comptes PSP sans négatif permis --------------------------------------------------------------
-- Comptes chauds : aucune écriture n'est refusée, l'inversion se lit dans hot_account_side_check
-- (contrôle périodique HOT_ACCOUNT_SIDE de ops_ledger_controls).
-- Corps de la dernière définition (0037), à la seule valeur `allow_negative` près.
CREATE OR REPLACE FUNCTION open_psp_accounts(p_ledger uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  lg ledger%ROWTYPE;
BEGIN
  IF v_operator IS NULL OR p_ledger IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO lg FROM ledger l
   WHERE l.id = p_ledger AND l.operator_id = v_operator AND l.scope_type = 'EVENT';
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side,
                       allow_negative, hot)
  SELECT lg.operator_id, lg.id, psp_account_code(m), 'ASSET', 'PSP', lg.funds_holder_id, 'D',
         false, true
    FROM unnest(ARRAY['WAVE','ORANGE_MONEY','CARD']) AS m
  ON CONFLICT (ledger_id, code) DO NOTHING;
END $$;

-- 3. Comptes existants, chez tous les prestataires ------------------------------------------------
-- La RLS forcée cacherait les lignes à un propriétaire sans BYPASSRLS : elle est levée le temps de
-- cette mise à jour, sous le verrou exclusif de la transaction, puis rétablie (modèle 0146). Un
-- compte non chaud n'est pas touché : sans négatif, il refuserait des écritures.
ALTER TABLE account NO FORCE ROW LEVEL SECURITY;
UPDATE account SET allow_negative = false WHERE purpose = 'PSP' AND hot AND allow_negative;
ALTER TABLE account FORCE ROW LEVEL SECURITY;
