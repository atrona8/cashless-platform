# Recherche — mission MU

Mesures du 24/12/2026 sur une base jetable (`cashless_wpmu`, PostgreSQL 17, migrations jusqu'à `0145`), code de `main` (`ab731e4b0`).

## R-01 — Ampleur réelle du modèle `LEGACY`

- **Constat.** Objets de la base qui lisent `funds_model` : 16 fonctions, 4 vues, 1 déclencheur ; droits d'écriture de `cashless_app` sur la colonne (`event` : INSERT, UPDATE ; `ledger` : INSERT). `createEvent` pose déjà `PLATFORM`. L'ancien modèle ne survit que par la valeur par défaut des colonnes (`0106`).
- **Fonctions** : `check_issuance_coverage`, `closing_new_conditions`, `create_payout_batch`, `create_payout_batch_core`, `ensure_other_payment_account`, `enter_payout_result`, `event_funds_model_frozen`, `open_cash_session`, `open_event_ledger`, `ops_prepare_due_payouts`, `payout_transition_guard`, `post_transaction`, `royalty_payout_link_guard`, `settle_payout`, `validate_payout_result`, `validate_payout`. **Vues** : `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification`.

## R-02 — Tests qui dépendent du défaut `LEGACY`

- **Méthode.** Défaut des deux colonnes basculé sur `PLATFORM`, sans autre changement, puis suites rejouées. Passe témoin sans le changement.
- **pgTAP.** 17 suites cassent sur 120. 3 autres échouent aussi dans la passe témoin (`tests_refund_drops`, `tests_14k_rights`, `tests_9b_rights` : un rôle `cashless_*` de trop sur ce serveur local) : sans lien avec MU.
- **Suites touchées** : `tests_grand_livre_cashless` et `scenario_reference_test` (générées), `tests_platform_ledger`, `tests_edge_post_transaction`, `tests_edge_counter_ops`, `tests_edge_fixes`, `tests_edge_replication`, `tests_edge_sync`, `tests_event_ledger`, `tests_psp_configurations`, `tests_psp_topups`, `tests_cash_psp_rights`, `tests_cash_sessions`, `tests_offline_snapshots`, `tests_offline_snapshot_source_candidates`, `tests_payouts`, `tests_14i_royalty`.
- **API.** 187 suites des dossiers d'argent rejouées (4 autres ignorées) : 58 rouges avec le défaut `PLATFORM`. Ces 58 rejouées avec le défaut `LEGACY` : 57 vertes. **57 suites cassent donc à cause du modèle.** La 58e, `media/claim-code-order.spec.ts`, dépasse 5 s dans les deux passes : poste chargé, sans lien avec MU. Répartition (la 58e comprise) : bout en bout 10, bracelets 8, versements 8, hors ligne 7, recharges 5, paiements 5, contre-passations 3, conversion 3, autres 9. Les suites hors des dossiers d'argent n'ont pas été rejouées ; la CI le fera au premier lot.
- **Cause principale.** « Conversion en UV : écriture incomplète » : grands livres montés à la main sans `C-CONVERSION`, avec l'organisateur pour titulaire.
- **Limite.** La mesure ne couvre pas le contrôle du titulaire (P3), qui touchera d'autres montages manuels.

## R-03 — Retirer ou figer la colonne

- Decision: la retirer, en dernier.
- Rationale: figée, elle garde un cas mort dans chaque lecture et dans le schéma consolidé.
- Alternatives considered: la figer à `PLATFORM` (moins de reprises, mais FR-003 non tenu) ; la retirer d'abord (tout casse en une fois).

## R-04 — Empêcher le retour de l'ancien modèle

- Decision: contrôle en base du titulaire des comptes `A-BANQUE` et `A-PSP-*` et de `ledger.funds_holder_id`.
- Rationale: le modèle est défini par le titulaire de l'argent, pas par une étiquette.
- Alternatives considered: contrôle dans l'API seulement (contourné par un accès direct).

## R-05 — Virement PSP

- Decision: demande et approbation, comme `CASH_DEPOSIT`, réservées à `PLATFORM_ADMIN` ; table dédiée pour l'unicité de la référence.
- Rationale: l'argent est à la plateforme (ADR-313) ; aucune protection nouvelle à inventer.
- Alternatives considered: écriture automatique à l'import du relevé bancaire (règle d'argent nouvelle, hors C-001) ; référence gardée dans `metadata` seulement (unicité non garantie en base).
- **Accès de la plateforme (constat du 24/12/2026).** `approval.controller.ts` traite une personne de la plateforme au seul niveau plateforme : elle ne voit ni n'approuve une demande rattachée à un prestataire (OP-N237, reste ouvert pour `DESK_DEBT_WRITEOFF`). Le virement reprend le procédé de `payouts/payout-target.ts`, borné à cette action (plan, P10).
- **Conséquence à connaître.** `PSP_SETTLEMENT` n'est admis qu'en `LIVE` et `RECONCILING` : l'événement reste en rapprochement tant que le PSP n'a pas viré. C'est l'ordre d'ADR-309.

## R-06 — Schéma consolidé

- Decision: `pg_dump --schema-only` 17 normalisé, comparé en CI après les migrations.
- Rationale: le client 17 est déjà disponible en CI ; sortie complète, droits compris.
- Alternatives considered: script maison sur les catalogues (à maintenir) ; outil tiers (dépendance nouvelle).
- **Piège.** Les versions récentes de `pg_dump` écrivent des lignes `\restrict` au contenu aléatoire : à retirer.

## R-07 — Chaîne d'approvisionnement

Aucune dépendance ajoutée, mise à jour ou retirée : contrôles de DIRECTIVE_051 sans objet.
