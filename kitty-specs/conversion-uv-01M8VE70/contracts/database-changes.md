# Changements de base — migrations `0106` à `0109` (E2 : une migration par lot de base)

*(Aligné le 04/12/2026 sur `interfaces.md` §0 : E1, E2, E7, et sur la réalisation.)*
`0106_platform_ledger.sql` (WP01), `0107_conversion_guard.sql` (WP02),
`0108_platform_views_payout.sql` (WP03), `0109_desk_debt_open_at_definer.sql` (WP06, ADR-314).

- `ledger.funds_model` et `event.funds_model` (`LEGACY` | `PLATFORM`), `DEFAULT 'LEGACY'` (E1) ;
  `open_event_ledger` recopie la valeur de l'événement ; l'API de création d'événement pose toujours
  `PLATFORM` (E7) ; déclencheur `event_funds_model_frozen` (immuable après l'ouverture du grand
  livre).
- `open_event_ledger` : branche `PLATFORM` (émetteur et titulaire `A-*` = plateforme, `C-CONVERSION`) ; titulaires `A-CAISSE-*` (`open_cash_session`) et `A-TRANSIT` = détenteur du guichet en `PLATFORM`.
- `purpose` `CONVERSION` ; types `DESK_DEBT_TO_OPERATOR` (liste des types étendue par la migration).
- Garde de conversion dans `post_transaction` (`0107`, quatre contrôles dont le renforcement «
  argent entrant exigé » ; `CL001`, et `CL007` pour un `C-CONVERSION` non soldé) : invariants 1, 2
  et 2 bis du modèle.
- `0109` : `desk_debt_writeoff_open_at` en `SECURITY DEFINER` étroit, `assert_tenant` (ADR-314).
- `create_payout_batch` (`0108`) : branche `PLATFORM`, versement unique, retenue (somme signée des
  droits), bénéficiaires `OPERATOR`, `PLATFORM`, `LEGAL`.
- `CASH_DEPOSIT` inchangé : un dépôt supérieur à la dette est déjà refusé par le solde non négatif de `A-TRANSIT`.
- `event_transition_conditions` : condition `DESK_DEBT_OPEN` (`CL019`) vers `SETTLING`.
- Action d'approbation `DESK_DEBT_WRITEOFF` ; délai `desk_debt_writeoff_delay_days`.
- Vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` ; droits accordés au rôle applicatif, lecture plateforme seulement.
- Les droits d'exécution et de lecture sont dans `post-roles.sql` (aucune migration ne nomme de
  rôle).
- Aucun SQLSTATE nouveau ; aucun `.sql` généré modifié ; scénario de référence étendu par `scenario_reference.json` et les générateurs.
