---
work_package_id: WP23
title: Écriture de versement liée à son ordre
dependencies:
- WP22
requirement_refs:
- FR-035
- NFR-001
- C-001
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T097
- T098
- T099
- T100
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-28T18:00:00Z'
  by: claude
  action: ajouté en cours de mission, décision du porteur du 28/12/2026
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0164_payout_entry_guard.sql
create_intent:
- packages/ledger-sql/migrations/0164_payout_entry_guard.sql
- packages/ledger-sql/tests/tests_al_payout_entry.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0164_payout_entry_guard.sql
- packages/ledger-sql/tests/tests_al_payout_entry.sql
role: implementer
tags: []
tracker_refs: []
---
# WP23 : Écriture de versement liée à son ordre

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-448, ADR-449, OP-N420, OP-N421 ; SPEC §3.4, §5.4, §11.4, §12.1 ; ADR-214, ADR-397, ADR-413
- dans la base à jour (`pg_get_functiondef`) : `create_payout_batch_core`, `validate_payout`, `settle_payout`, `validate_payout_result`,
  `payout_transition_guard`, `payout_scope_guard` ; `0163_reversal_exact_mirror.sql` pour le modèle de contrôle au `COMMIT`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`.

## Objectif

Une API compromise ne peut ni engager, ni payer, ni défaire un versement par une écriture directe.

## Contexte

- Prouvé par la relecture de WP22, avec une vraie connexion `cashless_app`, sans seconde personne : les lignes inverses d’un
  `PAYOUT_INITIATED` sont acceptées sous les types `PURCHASE`, `PAYOUT_FAILED` et `MERCHANT_DEBT_TRANSFER`.
- `cashless_app` ne fait que lire `payout` ; seules des fonctions `SECURITY DEFINER` y écrivent. Une ligne de `payout` est donc une preuve
  que l’API ne fabrique pas par une écriture directe : le contrôle s’appuie sur elle.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP22 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP23 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T097 : Inventaire des écritures de versement

- Toutes les voies qui écrivent un `PAYOUT_*` ou touchent un compte `PAYOUT_PENDING` : fonctions SQL, moteur de l’API, clôture, démonstration,
  scénario de référence, montages de test. Un lot de versements partage une seule écriture `PAYOUT_INITIATED`.
- Si une voie légitime n’a pas d’ordre : **arrête ce point et signale-le**. N’affaiblis pas le contrôle pour elle.

## Sous-tâche T098 : Tests qui échouent d’abord

- Avec une vraie connexion `cashless_app`, par `post_transaction`, pour chaque source : `PAYOUT_INITIATED`, `PAYOUT_CONFIRMED` et
  `PAYOUT_FAILED` sans ordre, avec un ordre d’un autre montant, compte, grand livre ou prestataire, ou déjà soldé : tous refusés.
- Les lignes inverses d’un `PAYOUT_INITIATED` sous chaque autre type de la contrainte : refusées.
- Les parcours normaux passent : lot à deux personnes, versement préparé par le système, résultat payé, résultat en échec, versement refait.

## Sous-tâche T099 : Contrôles en base

- Au `COMMIT` (déclencheur de contrainte différé, comme `0163`) : une écriture `PAYOUT_INITIATED` est celle d’un ou plusieurs ordres
  (`initiated_tx_id`), `PAYOUT_CONFIRMED` et `PAYOUT_FAILED` celle d’un seul (`settled_tx_id`, statut correspondant). Montants, comptes et
  grand livre concordent, et les personnes exigées par la SPEC sont sur l’ordre.
- Seuls les types `PAYOUT_*` écrivent sur un compte `PAYOUT_PENDING`, quel que soit l’appelant.
- Échec fermé si l’ordre est invisible. `SECURITY DEFINER`, `search_path` fixé, aucun droit nouveau. Résiste à `SET CONSTRAINTS`.
- Code d’erreur existant ; aucun changement du contrat d’API. Aucun coût sur une vente ou une recharge, sauf mesure à l’appui.

## Sous-tâche T100 : Limite restante et preuve

- Test de limite de l’ADR-449 : la liste exacte des types dont la base ne contrôle pas la forme. Il échoue si elle s’allonge.
- Suites `scenario/`, `invariants-cloture/`, versements, clôture, redevance ; toutes les suites pgTAP ; mutations ; coût mesuré d’un
  versement ; amorçages de démonstration ; `schema_consolide.sql` régénéré.

## Definition of Done

- L’essai du relecteur de WP22 échoue désormais pour les versements ; OP-N420 peut être levé
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : grand livre, versements, migration.
- Limite connue : la base n’authentifie pas les personnes (OP-N56) ; une API compromise peut encore appeler les fonctions de versement au
  nom d’autrui. Ce lot ne la lève pas : ne l’écris pas comme levée.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Deux résultats simultanés du même ordre ; un ordre d’un lot avec l’écriture d’un autre lot de même montant
- Ordre créé, écrit et soldé dans une seule transaction ; contraintes rendues immédiates par l’appelant
