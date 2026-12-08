---
work_package_id: WP09
title: Carte des écrans, matrice et vérification d'ensemble
dependencies: [WP02, WP03, WP04, WP05, WP06, WP07, WP08]
requirement_refs:
- FR-011
- SC-002
- SC-003
- SC-004
- NFR-001
- C-004
- C-005
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
subtasks: [T036, T037, T038]
phase: Phase 4 - Clôture
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
execution_mode: code_change
authoritative_surface: apps/back-office/src/lib/nav/
owned_files:
- apps/back-office/src/lib/nav/screen-map.json
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/back-office/test/ui/nav/**
- apps/api/test/support/mission-11b-operations.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/registry.ts
- apps/api/test/integration/end-to-end/media-isolation.spec.ts
- apps/api/test/integration/end-to-end/isolation-sweep.spec.ts
tags: []
---

# Work Package Prompt: WP09 — Carte des écrans, matrice et vérification d'ensemble

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §4 (routes), ce prompt, puis seulement :

- `spec.md` FR-011, SC-002, C-005 ; `plan.md` IC-09 ;
- `apps/back-office/src/lib/nav/screen-map.json` (entrées MCH-01, MCH-02, MCH-07, SUP-01, SUP-03, SUP-04, SUP-07,
  COM-06, COM-07, PLT-09), `screen-map.ts`, `scripts/gen-screen-map-md.mjs`, `test/ui/nav/` ;
- le dernier commit de clôture de la 14g sur la carte (`git log --oneline -3 -- apps/back-office/src/lib/nav/screen-map.json`).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP02 à WP08 : fusionner toutes leurs lanes par
`merge-deps.sh` avant de commencer. Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Relier les dix écrans à la navigation et à la carte publiée, avec le manque restant nommé quand il y en a un, puis
rejouer ce que les lots n'ont pas rejoué seuls : matrice `x-roles`, balayages d'isolement, suites ciblées.

## Subtask T036 — Carte des écrans

Pour chaque écran : `classement` (`servi` ou `partiel`), `route` (§4), `operations` (celles réellement appelées),
`manques` (ce qui reste, nommé) :

| Écran | Classement attendu | Manque restant |
|---|---|---|
| MCH-01 | servi | — (indicatif, plafonné) |
| MCH-02 | servi | — |
| MCH-07 | partiel | versements du commerçant absents (hors périmètre) |
| SUP-01 | partiel | appels des stands (mission 14i) |
| SUP-03 | servi | — |
| SUP-04 | partiel | `waiveSeqGap`, `importDeviceJournal` non servis (inchangé) |
| SUP-07 | servi | déblocage par le commerçant ou le prestataire (décision du porteur) |
| COM-06 | partiel | lecture croisée de l'audit par la plateforme (mission P, OP-N286) |
| COM-07 | servi | mot de passe, 2FA, sessions dans la console de compte |
| PLT-09 | partiel | compte SMS par prestataire absent (OP-N287) |

- `nav` : garder les groupes et ordres existants ; « Mes événements » du commerçant (`/merchant`) prend la place de
  MCH-01 dans `main` (ordre 0) si la carte n'a pas d'entrée dédiée : ne crée pas d'identifiant d'écran nouveau sans le
  dire dans le rapport.
- `npm run gen:screen-map -w @cashless/back-office` : carte publiée (`docs/maquettes-backoffice-v2/carte-ecrans.md`) régénérée ; relancé une 2e fois → aucun diff.
- `test/ui/nav/` : mettre à jour les attentes de classement et ajouter un test qui vérifie que chaque `route`
  déclarée a sa page sous `src/app/[locale]/(staff)/`.

## Subtask T037 — Matrice `x-roles` et balayages d'isolement

- Base dédiée `cashless_wp09` remise à zéro. Lancer seule, en série :
  `PGDATABASE=cashless_wp09 npx jest --runInBand test/integration/end-to-end/x-roles-matrix.spec.ts`, puis
  `backoffice-isolation.spec.ts`, `isolation-sweep.spec.ts`, `media-isolation.spec.ts`,
  `operator-console-isolation.spec.ts`.
- Un balayage qui énumère le contrat et casse sur les 4 opérations nouvelles : ajouter ces opérations à la liste
  d'exclusion **du balayage concerné** seulement si un cas d'isolement dédié existe pour elles (WP02 à WP04), avec un
  commentaire qui le dit (consigne de `CLAUDE.md` « listes d'exclusion à la main »). Jamais exclure pour faire passer
  un refus manquant : un vrai trou d'isolement est un écart de sécurité, à remonter (règle 1).

## Subtask T038 — Vérification d'ensemble

Depuis la racine de la lane, en lisant chaque **code de sortie** :
- `npm run lint` ; `npm run typecheck` ;
- les trois étapes de `tools/contract-stability` ; `npm run check -w @cashless/contracts` ;
- API : `npx jest test/unit` puis les suites de WP02 à WP04 sur `cashless_wp09` (`--runInBand`) ;
  `test/integration/devices` complet (non-régression des terminaux) ;
- back-office : `cd apps/back-office && npx jest` (suite complète, avec le relais à 123 opérations) ;
- `git diff feat/back-office-ajouts-contrat --stat -- packages/ledger-sql` : vide (aucune migration, aucun droit).

Consigner dans le rapport chaque commande et son résultat ; toute suite rouge étrangère à la mission est nommée avec
sa première erreur, sans correction hors périmètre.

## Definition of Done

- Carte régénérée et stable ; tests de la carte verts ; matrice et balayages verts ; vérification d'ensemble verte ou
  écarts nommés.

## Risques et consignes au relecteur

- Chaque exclusion ajoutée à un balayage a son cas d'isolement dédié (vérifier le fichier).
- Aucun écran classé « servi » ne cache un manque.
- Liste pour la relecture humaine (C-004, OP-N289) : `device-admin.service.ts`, `blocked-vendors.service.ts`,
  `audit-read.service.ts` (choix du rôle de base).
