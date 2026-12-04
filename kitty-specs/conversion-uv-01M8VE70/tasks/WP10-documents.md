---
work_package_id: WP10
title: Documents et consignation
dependencies: [WP09]
requirement_refs:
- FR-010
- FR-011
- C-002
- C-005
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: 76d5c0bb57d301d25e27244adf0af3daa8f9251a
created_at: '2026-12-04T10:21:57.976641+00:00'
subtasks: [T041, T042, T043, T044]
phase: Phase 4 - Démo et documents
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: [docs/passation-J/note-equipes.md]
execution_mode: code_change
model: sonnet
owned_files: [docs/SPECIFICATION.md, docs/SPECIFICATION-2.0-CIBLE.md, docs/DECISIONS_ADR.md, docs/POINTS_OUVERTS.md, docs/passation-J/note-equipes.md, PRD.md, PROMPTS-A-ENVOYER.md]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP10 : Documents et consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md` (dont « Consignes issues de l'analyse
et des relectures » : les points à consigner remontés par les lots y sont), ce prompt, puis seulement :

- `<M>/spec.md`, `<M>/plan.md` (décisions, précisions), `<M>/interfaces.md` §0 (E1 à E7) ;
- les notes de lane de WP01 à WP09 (`spec-kitty agent tasks status --mission conversion-uv-01M8VE70` puis les notes
  `move-task`) ;
- `docs/DECISIONS_ADR.md` (ADR-313, ADR-294, ADR-70, ADR-298), `docs/POINTS_OUVERTS.md` (OP-N236, OP-B3),
  `docs/SPECIFICATION.md` §4.4, §5.2, §5.3, §6.5, §11.1, §11.2, §11.4, §12.1 ; `docs/SPECIFICATION-2.0-CIBLE.md`
  (sections correspondantes) ; `docs/passation-B/note-equipes.md` (forme de la note aux équipes) ;
  `PRD.md` (§2.8, flux 4), `PROMPTS-A-ENVOYER.md` (missions J, C, F, H).

## Objective

Les documents normatifs décrivent ce que J a **réellement** livré : modèle `PLATFORM`, conversion, dette du guichet,
passage en créance, versement unique, lectures de la plateforme, retrait d'`issuer` ; les écarts et renforcements sont
consignés ; les équipes clientes sont prévenues ; C, F et H savent ce dont elles héritent.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP09 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- Documents seulement (`owned_files`). Pas de nouvel ADR sauf si un lot a pris une décision non couverte par ADR-313 :
  dans ce cas, complète ADR-313 (section « Précisions de la réalisation ») plutôt que d'en ouvrir un autre.
- Tout ce qui est écrit est vérifié contre le code de la lane (`grep`), pas contre le plan.

## Subtask T041 — `SPECIFICATION.md` et SPEC 2.0 cible

- `SPECIFICATION.md` : §4.4 (détenteur des fonds : modèle `PLATFORM`, détenteur du guichet), §5.2 (`C-CONVERSION`,
  titulaires), §5.3 (`DESK_DEBT_TO_OPERATOR`, achats à deux temps), §11.2 (dette du guichet, dépôt), §11.4 (versement
  unique), §12.1 (condition `DESK_DEBT_OPEN`) ; chaque ajout cite ADR-313 ; le modèle `LEGACY` reste décrit pour les
  événements anciens.
- SPEC 2.0 cible : mêmes points, et les passages sur les deux détenteurs et la compensation marqués « remplacé par
  ADR-313 ».

## Subtask T042 — ADR et points ouverts

- ADR-313 : section « Précisions de la réalisation » : E1 à E7 (`interfaces.md` §0), forme réelle du versement, choix
  de transaction pour l'anomalie de couverture (WP06), renforcement E5.
- OP-N236 : noms réels des tests de borne (WP03) ; tout point remonté par les lots (fiche commune) consigné en point
  ouvert numéroté à la suite (`OP-N237`…), avec risque, mission qui le lève, condition de levée.
- `consignation.spec.ts` (s'il existe) doit rester vert : les tests cités existent.

## Subtask T043 — Note aux équipes

- `docs/passation-J/note-equipes.md` : ce qui change pour les clients (application festivalier : relevé à deux temps ;
  back-office : dette, passage en créance, versement unique, lectures de plateforme ; terminaux : aucun changement de
  protocole), routes ajoutées, `issuer` retiré, `funds_holder` = détenteur du guichet, `funds_model` en lecture ;
  configurations PSP au nom de la plateforme (E5).

## Subtask T044 — `PRD.md` et `PROMPTS-A-ENVOYER.md`

- `PRD.md` §2.8 et flux 4 : état « livré par J » ; `PROMPTS-A-ENVOYER.md` : cases de J cochées jusqu'à l'état réel ;
  entrées C (`TOPUP_OTHER` sur le modèle de dette), F (versement unique, plus de compensation), H (même émetteur)
  complétées de ce qu'elles héritent concrètement.

## Validation

- `npx prettier --check` sur les fichiers Markdown si le dépôt le configure ; liens et numéros d'ADR/OP vérifiés par
  `grep` ; `consignation.spec.ts` (Jest) vert.

## Definition of Done

- Documents commités ; liste des points ouverts créés dans la note.

## Reviewer Guidance

- Chaque phrase normative ajoutée correspond au code de la lane ; aucun écart de sécurité non consigné (règle 4 du
  porteur : constat bloquant sinon).
