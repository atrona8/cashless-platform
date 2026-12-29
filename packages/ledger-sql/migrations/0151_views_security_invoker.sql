-- Migration 0151 : les vues appliquent les droits de leur lecteur (mission AL, WP04 ; FR-017,
-- ADR-439). A FAIRE RELIRE PAR UNE PERSONNE (droits de la base, empreintes de code).
--
-- vendor_public s'exécutait avec les droits de son propriétaire, parce qu'elle tire « locked » et
-- « pin_set » de locked_at et de pin_hash, que cashless_app ne lit pas (A20). En security_invoker,
-- le lecteur a besoin d'un droit sur chaque colonne citée : les deux booléens deviennent des
-- colonnes calculées de vendor. cashless_app les lit (droits par colonne de post-roles.sql, § 6a) ;
-- pin_hash, failed_attempts et locked_at restent illisibles. Mêmes lignes et colonnes qu'avant.
--
-- edge_device_seq_acked prend la même option, définition inchangée (ADR-439, SPEC §13.1). Son seul
-- lecteur est edge_replication_page (SECURITY DEFINER), qui la lit avec les droits du propriétaire.
-- cashless_edge perd son SELECT sur la vue (post-roles.sql, § 9d) au lieu de recevoir des droits sur
-- device, device_seq_registry et edge_gateway : un droit retiré, aucun ajouté.

-- Règle DDL de 0063 : des déclencheurs différés en attente refuseraient l'ALTER TABLE.
SET CONSTRAINTS ALL IMMEDIATE;

ALTER TABLE vendor
  ADD COLUMN locked boolean GENERATED ALWAYS AS (locked_at IS NOT NULL) STORED,
  ADD COLUMN pin_set boolean GENERATED ALWAYS AS (pin_hash IS NOT NULL) STORED;

-- La RLS de vendor s'applique maintenant aux lecteurs de la vue. Sa politique lisait un
-- paramètre vide (celui d'après un SET LOCAL) comme un uuid : erreur 22P02 au lieu d'aucune ligne.
ALTER POLICY tenant_isolation ON vendor
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);

-- Le filtre sur le prestataire reste : sans prestataire de session, aucune ligne, et un lecteur qui
-- ignore la RLS (propriétaire du poste local) ne voit pas tous les prestataires.
CREATE OR REPLACE VIEW vendor_public
  WITH (security_barrier = true, security_invoker = true) AS
  SELECT v.id, v.operator_id, v.merchant_id, v.display_name, v.status, v.locked, v.pin_set
    FROM vendor v
   WHERE v.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;

ALTER VIEW edge_device_seq_acked SET (security_invoker = true);
