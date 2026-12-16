---
work_package_id: WP15
title: Scénarios CU-16 à CU-31, accessibilité, rapport et consignation
dependencies: [WP14]
requirement_refs:
- FR-028
- FR-026
- NFR-002
- SC-001
- SC-002
- SC-004
- SC-005
- SC-006
- C-001
- C-005
- C-003
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 1fd291af87af4022bb9ee775cce23c031e1db5f6
created_at: '2026-12-16T15:26:21.310439+00:00'
subtasks: [T066, T067, T068, T069, T070, T080]
phase: Phase 5 - Revérification
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/audit-ui-ux/
create_intent: [apps/back-office/e2e/a11y/ecrans-au.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: ['apps/back-office/e2e/audit/cu-1[6-9].spec.ts', apps/back-office/e2e/audit/cu-2*.spec.ts, apps/back-office/e2e/audit/cu-3*.spec.ts, apps/back-office/e2e/a11y/ecrans-au.spec.ts, docs/audit-ui-ux/**, docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md, apps/back-office/src/features/operator-audit/**, apps/api/test/integration/invariants-cloture/consignation-au.spec.ts, tools/keycloak/themes/cashless/login/messages/messages_*.properties, apps/back-office/e2e/audit/cu-03.spec.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP15 : Scénarios CU-16 à CU-31, accessibilité, rapport et consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A12, A13, §4 ; `<M>/spec.md` FR-026, FR-028, NFR-002, SC-001 à SC-006, C-003, C-007 ; décisions
  `<M>/decisions/` (Q-C, Q-E, Q-F, Q-G, redevance, FCFA).
- `docs/audit-ui-ux/` : `AUDIT_UI_UX_BACK-OFFICE.md` (UX-nnn, §4.1 opérations « écran à créer ou compléter »),
  `SCENARIOS_TEST.md` CU-16 à CU-31, `PLAN_CORRECTION.md`.
- Banc de WP14 : `tools/audit-ui/run-scenarios.sh`, `e2e/audit/support.ts`, `seed.ts`.
- Notes de **tous** les lots (textes à consigner, tableaux opération → cas d'isolement de WP06) ;
  `docs/DECISIONS_ADR.md` (ADR-371, 373 à 378), `docs/POINTS_OUVERTS.md` (OP-N344 à N349) ;
  `apps/api/test/integration/invariants-cloture/consignation-au.spec.ts`.

## Objective

Les 31 scénarios passent de bout en bout ; aucune violation d'accessibilité grave ou critique ; chaque défaut UX-nnn est
levé ou rattaché à une mission nommée ; tout ce que la mission a changé est consigné (FR-028, SC-001 à SC-006, C-003).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP14. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP15 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T066 — CU-16 à CU-31

- Mêmes règles que WP14 (un fichier par scénario, deux comptes par rôle, refus croisés, `test.fixme` avec la mission
  nommée si une autre mission le bloque : G pour CU-24, H pour une partie de CU-21, F pour le calendrier de CU-16).

### T067 — Accessibilité (NFR-002)

- `e2e/a11y/ecrans-au.spec.ts` : axe-core (`@axe-core/playwright`, déjà installé) sur **toutes** les routes servies
  (liste tirée de `screen-map.json`, une page par profil qui la sert) ; échec sur toute violation `serious` ou
  `critical` ; fenêtres ouvertes au clavier (Tab, Échap) sur les dialogues nouveaux de la mission. Corrige toi-même un
  défaut d'accessibilité **seulement** dans les fichiers de ce lot ; sinon note-le avec l'écran et le lot propriétaire.

### T068 — Passage complet

- `bash tools/audit-ui/run-scenarios.sh --a11y` (par tranches `--only` si besoin, chacune sous 45 min) ; résultats
  (JSON, HTML) et captures dans `docs/audit-ui-ux/resultats-2026-12-JJ/` ; tableau CU-01 à CU-31 : passé, `fixme`
  (mission), échoué (cause).

### T069 — Rapport d'audit

- `AUDIT_UI_UX_BACK-OFFICE.md` : chaque UX-nnn marqué « levé » (preuve : scénario, test ou commit) ou « rattaché à
  <mission> » (raison) ; aucune exception (SC-005). §4.1 : chaque opération « écran à créer ou compléter » a un appel
  dans l'interface ou une décision écrite « hors back-office » avec la mission qui la porte (SC-002).
- Décisions Q-C (fusion gardée, lien du superviseur), Q-E (autorité de débit hors V1), Q-G (guichet au terminal
  seulement), redevance (contrat), FCFA (UX-048 clos), branche v2 (fermée après relevé) : écrites avec leur raison
  (FR-026, C-007).

### T070 — Consignation (A13, règle 3 et 4 de CLAUDE.md)

- `docs/DECISIONS_ADR.md` et `docs/POINTS_OUVERTS.md` : précision d'ADR-371 et d'OP-N344 (borne tenue en base, WP02,
  renforcement) ; OP-N349 (test de borne de WP03) ; RISK-1 à RISK-4 et DRIFT-1, DRIFT-2 de la revue de E notés levés
  avec leurs tests (SC-006) ; question A8 si le porteur ne l'a pas tranchée ; tout écart signalé par un lot et accepté
  par le porteur (ADR-379 et OP-N350 et suivants).
- Libellés d'audit dans `src/features/operator-audit/messages.*.json` pour tout code ajouté par la mission
  (`USER_KC_SYNC_RECOVERED`, …), cinq langues.
- `consignation-au.spec.ts` étendu à tout ADR ou OP nouveau ; vert. Liste, dans la note, des écarts de sécurité ouverts
  et des fichiers à faire relire par une personne (règle 4).

### T080 — Lien d'invitation expiré ou altéré : dire quoi faire (décision du porteur du 16/12/2026)

Constat de WP14 (CU-03) : un lien d'invitation réellement expiré affiche seulement « Nous sommes désolés… Action
expirée. » (thème `tools/keycloak/themes/cashless`), sans dire quoi faire. Le porteur a choisi de le corriger dans AU.
- Surcharger, dans les cinq `messages_*.properties` du thème, les messages Keycloak de lien d'action expiré ou invalide
  (vérifie les clés réelles dans le thème parent de la version du banc, par exemple `expiredActionTokenNoSessionMessage`,
  `expiredActionMessage`, `expiredActionTokenSessionExistsMessage`, et celle d'un jeton illisible) : le lien a expiré ou
  n'est plus valable, et il faut demander une nouvelle invitation à la personne qui l'a envoyée. Aucune donnée du jeton,
  de la personne ni de l'adresse dans le message (A11). Cinq langues, valeur non vide.
- `e2e/audit/cu-03.spec.ts` (fichier de WP14, transféré à ce lot pour cette seule retouche) : le constat devient une
  assertion stricte sur le **panneau du message** (et non les 300 premiers caractères de la page, qui sont le panneau de
  gauche : c'est ce qui a fait croire à une absence de message), pour le lien réellement expiré et le lien altéré ;
  retirer l'annotation `défaut` et le constat devenus sans objet. Mutation : retirer la surcharge fr → CU-03 rouge.
- `tools/keycloak/verifier-theme.sh` si une vérification du thème doit suivre ; ne jamais toucher au Keycloak partagé du
  porteur (`exports/keycloak`) : le thème y sera repris à son prochain redémarrage, à signaler dans la note.
- Rapport (T069) : le défaut est noté levé, avec la capture du passage complet.

## Points de sécurité du lot

- Un écart non consigné est un constat bloquant : le test de consignation le prouve. Aucun défaut déclaré levé sans
  preuve.

## Ce que le relecteur doit tenter de casser

Un UX-nnn sans état ou « levé » sans preuve ; une opération §4.1 sans appel ni décision ; un scénario retiré au lieu
d'être marqué ; une violation axe-core grave masquée (règle désactivée) ; un ADR ou OP de la mission absent du tableau,
sans risque, levée ou test ; un code d'audit sans libellé dans une langue.

## Definition of Done

- T066 à T070 et T080 faits ; passage complet joint ; `consignation-au.spec.ts`, `consignation.spec.ts`, tests i18n verts.
- Commit `feat(WP15): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
