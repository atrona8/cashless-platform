---
work_package_id: WP02
title: "Base : ancien modèle refusé, titulaire de l'argent vérifié"
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-005
- C-004
- C-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 4f2f4f7a1b9f99bb485164bb8eee7f120f327f2d
created_at: '2026-12-24T20:13:23.717769+00:00'
subtasks:
- T006
- T007
- T008
- T009
- T010
phase: Phase 1 - Fondations
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/
create_intent:
- packages/ledger-sql/migrations/0146_single_funds_model_guard.sql
- packages/ledger-sql/tests/tests_single_funds_model.sql
- packages/ledger-sql/tests/tests_single_funds_model_upgrade.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0146_single_funds_model_guard.sql
- packages/ledger-sql/tests/tests_single_funds_model.sql
- packages/ledger-sql/tests/tests_single_funds_model_upgrade.sql
role: implementer
---
# WP02 : Base : ancien modèle refusé, titulaire de l'argent vérifié

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §1 et §2 ; `<M>/data-model.md`
- `packages/ledger-sql/migrations/0106_platform_ledger.sql` (colonnes, `open_event_ledger`, comptes) et `0107_conversion_guard.sql`
- `packages/ledger-sql/src/migrate.ts` : une migration qui échoue est annulée en entier
- `packages/ledger-sql/tests/tests_desk_debt_open_at.sql` : modèle de suite

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Après cette migration, aucune écriture, même directe en base, ne crée un événement de l'ancien modèle ni ne donne la banque ou un compte PSP à une autre partie que la plateforme. Une base qui contient l'ancien modèle n'est ni convertie ni modifiée : la mise à jour s'arrête.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Aucune dépendance.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T006 : Tests qui échouent d'abord

- `tests_single_funds_model.sql` : insertion d'un `event` ou d'un `ledger` en `LEGACY` refusée ; mise à jour vers `LEGACY` refusée ; insertion sans la colonne : `PLATFORM`.
- Titulaire : `ledger.funds_holder_id`, `A-BANQUE` et `A-PSP-WAVE` à l'organisateur, au prestataire ou sans titulaire : refus `CL001` ; à la plateforme : accepté ; changement de titulaire après coup : refusé.
- Grand livre `ORGANIZER` : même règle. `OPERATOR_BILLING` : non concerné. `A-CAISSE-*`, `A-AUTRE-*`, `A-TRANSIT` au détenteur du guichet : acceptés.
- Constate l'échec avant la migration et note les intitulés rouges.

## Sous-tâche T007 : Arrêt sur une base de l'ancien modèle

- Première instruction de `0146` : compte les lignes `LEGACY` d'`event` et de `ledger` ; s'il y en a, `RAISE EXCEPTION` avec le nombre et la conduite à tenir (« régénérer cette base ; rien n'a été modifié »).
- Preuve dans `tests_single_funds_model_upgrade.sql` ou, si pgTAP ne s'y prête pas, par une base arrêtée à `0145` avec un grand livre `LEGACY` : la migration échoue, les lignes et le journal des migrations sont intacts. Décris la commande dans la note.

## Sous-tâche T008 : Défaut et contrainte

- Défaut `PLATFORM` et `CHECK (funds_model = 'PLATFORM')` sur les deux tables. Remplace la contrainte de `0106`, ne la double pas.
- Aucune mise à jour de données. La colonne reste jusqu'à WP13 : ne la supprime pas ici.

## Sous-tâche T009 : Contrôle du titulaire

- Les deux déclencheurs de `interfaces.md` §2, `SET search_path = public, pg_temp`, sans `SECURITY DEFINER` sauf nécessité prouvée : si la politique RLS de `party` cache la partie plateforme à `cashless_app`, dis-le et justifie la voie choisie.
- Vérifie les chemins réels qui créent ces comptes : `open_event_ledger`, création d'un compte PSP au choix d'une configuration, ouverture d'une caisse. `git grep -n "'PSP'" packages/ledger-sql/migrations` pour ne rien oublier.
- Contrôle aussi l'existant à la migration : un grand livre `PLATFORM` dont la banque a un autre titulaire fait échouer `0146` avec un message clair.

## Sous-tâche T010 : Mutations et liste des rouges

- Mutation vérifiée pour chaque déclencheur, la contrainte et l'arrêt.
- Lance `pgtap-par.sh` et écris dans la note la liste exacte des suites rouges, à remettre au vert par WP03 (écrites à la main), WP06 (scénario). La mesure du 24/12/2026 en comptait 17 sans le contrôle du titulaire : il y en aura plus.

## Definition of Done

- Les deux suites nouvelles vertes, `tests_platform_ledger.sql` inchangée ou signalée
- Liste des suites rouges remise à l'orchestrateur
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : titulaires de l'argent.
- Le contrôle ne doit pas bloquer un chemin `PLATFORM` réel : prouve-le avec `open_event_ledger` et une configuration PSP sous le rôle `cashless_app`.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un compte PSP créé avec un `purpose` ou un code qui contourne le contrôle ; un `UPDATE` du titulaire ; un grand livre d'organisateur
- Une base de l'ancien modèle à moitié migrée
- Un échec de lecture de `party` sous RLS pris pour un refus légitime
