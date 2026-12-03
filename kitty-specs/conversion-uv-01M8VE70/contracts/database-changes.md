# Changements de base — migration `0106_platform_conversion.sql`

- `ledger.funds_model` (`LEGACY` | `PLATFORM`) ; rétro-remplissage `LEGACY` ; défaut `PLATFORM` pour les ouvertures suivantes.
- `open_event_ledger` : branche `PLATFORM` (émetteur et titulaire `A-*` = plateforme, `C-CONVERSION`) ; titulaires `A-CAISSE-*` (`open_cash_session`) et `A-TRANSIT` = détenteur du guichet en `PLATFORM`.
- `purpose` `CONVERSION` ; types `DESK_DEBT_TO_OPERATOR` (liste des types étendue par la migration).
- Garde de fin de transaction (déclencheur de contrainte différé) : invariants 1 et 2 du modèle.
- `CASH_DEPOSIT` inchangé : un dépôt supérieur à la dette est déjà refusé par le solde non négatif de `A-TRANSIT`.
- `event_transition_conditions` : condition `DESK_DEBT_OPEN` (`CL019`) vers `SETTLING`.
- Action d'approbation `DESK_DEBT_WRITEOFF` ; délai `desk_debt_writeoff_delay_days`.
- Vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` ; droits accordés au rôle applicatif, lecture plateforme seulement.
- Aucun SQLSTATE nouveau ; aucun `.sql` généré modifié ; scénario de référence étendu par `scenario_reference.json` et les générateurs.
