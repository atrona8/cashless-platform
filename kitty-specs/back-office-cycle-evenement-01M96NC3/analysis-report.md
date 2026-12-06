---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-cycle-evenement-01M96NC3
mission_id: 01M96NC3ZT3NTFBRP11NT9CEQ0
generated_at: '2026-12-06T22:26:13.567876+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md
    sha256: 62d9993911c5ec7b9ff18262f0191b313e2af42f46ff2362509eefe4b475d9c3
  plan.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/plan.md
    sha256: e02d45f374d4127bda2a3d64e8947a80802fcc9ee50aef564e3798a22a289935
  tasks.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/tasks.md
    sha256: 45299f0a096bdabb011c08da316372372bd781c4897d25bdc5d44248078ec8e3
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  critical: 0
  medium: 3
  high: 0
  low: 1
  info: 0
findings:
- id: B1
  severity: medium
  category: ownership
  summary: 'A6 corrige a moitie : nav-ecritures.test.tsx est dans le frontmatter de WP09 mais pas dans interfaces.md §5 ni dans le write_scope de lane-i de lanes.json'
- id: B2
  severity: medium
  category: coverage
  summary: Avec la repartition par role (interfaces §3 bis), les onglets synchronisation/terminaux et app festivalier (FR-005, ORG-20) n'ont aucun champ editable par l'organisateur ; les cles correspondantes sont celles de OPERATOR_ADMIN
- id: B3
  severity: medium
  category: underspecification
  summary: "Correction A1 : la fiche reste ouverte a PLT, OPE, SUP ; WP05 T020 n'exige pas de garde can(op) par nouvelle carte (getEventOfflineRisk, getEventStatusConditions) : lectures refusees possibles"
- id: B4
  severity: low
  category: inconsistency
  summary: WP08 T033 cite un 422 pour executeEventClosingStep ; le contrat declare 200, 400, 401, 403, 404, 409
---

# Specification Analysis Report (seconde passe)

Mission `back-office-cycle-evenement-01M96NC3`, apres le commit `581eef615`. Charte absente : regles de `CLAUDE.md`.
Aucun fichier de planification ni de code modifie. Relu : spec, plan, research, data-model, interfaces, tasks, WP01-WP09,
fiche commune, DM `01M96Q6DP6BM1B8CWQP53D31DD`, `lanes.json`, et `openapi.yaml` (`EventUpdate`, `EventStatus`,
`transitionEventStatus`, `executeEventClosingStep`).

## Etat des constats de la premiere passe

| ID | Etat | Verification |
|---|---|---|
| A1 | Leve | `OrganizerOnly` limite aux pages nouvelles et aux actions : `interfaces.md` §0.6 et §3, spec FR-016 et cas limites, research R6, plan IC-04, WP05 (Objective, T018, T020, tests, « a casser »), WP09 T036 (sauf ORG-01). Voir B3 pour une consequence. |
| A2 | Leve | `interfaces.md` §3 bis : liste des cles par role conforme au texte de `EventUpdate` du contrat ; WP06 T023-T026 (un envoi par role, `status` jamais envoye, 200/202/409/403/422/400 testes). Voir B2. |
| A3 | Leve | DM `01M96Q6DP6BM1B8CWQP53D31DD` (resolu) + `index.json`, plan IC-01, research R7, interfaces §1, WP01 (assertion que `route.ts` n'exporte ni PATCH ni PUT). |
| A4 | Leve | Liste fermee de 7 types dans US6, FR-013 ; hors perimetre explicite (pos, vendeurs, bracelets, contrats) ; SC-001 et SC-003 declares verifies par captures et parcours manuel. |
| A5 | Leve | `data-model.md` : 6 etats et transitions conformes a `transitionEventStatus` (DRAFT a LIVE en 202) ; WP08 T031/T034 : etapes executables en `SETTLING` seulement, lecture seule sinon. |
| A6 | Partiel | WP09 frontmatter et T036 : fichier ajoute, attente ORG-04 citee. Mais interfaces §5 et `lanes.json` non mis a jour : B1. |
| A7 | Leve | WP08 T033 : traitement defensif signale. Voir B4 (formulation). |
| A8 | Leve | `NAME_SOURCES`, R1 et US6 : libelle « SN · abcd1234 » assume. |
| A9 | Leve | NFR-007 et R1 : transit inchange, pas de conservation ni d'affichage. |
| A10 | Leve | `requirement_refs` de WP01 reduits (FR-013, NFR-001, C-001, C-002). |

## Nouveaux constats

| ID | Categorie | Gravite | Emplacement | Resume | Recommandation |
|---|---|---|---|---|---|
| B1 | Propriete des fichiers | MEDIUM | `interfaces.md` §5 (ligne WP09) ; `lanes.json` lane-i `write_scope` ; `tasks/WP09` frontmatter | `apps/back-office/test/ui/shell/nav-ecritures.test.tsx` est un fichier du lot WP09 (frontmatter) mais absent du tableau §5, qui fait foi, et du `write_scope` de la lane, qui peut servir de garde d'ecriture. | Ajouter le fichier a §5 ; recalculer ou completer `lanes.json` (ou rejouer la finalisation des taches) avant l'implementation. |
| B2 | Couverture | MEDIUM | `interfaces.md` §3 bis ; `tasks/WP06` T023 ; `data-model.md` (onglets) ; `spec.md` US3, FR-004, FR-005 ; `openapi.yaml` `EventUpdate` | Les cles de l'organisateur sont les 12 premieres de `EventUpdate` ; les delais de synchronisation, rejeu, plafonds carte (`tap_replay_window_seconds`, `sync_deadline_hours`, `card_*`) sont a l'operateur. L'onglet « synchronisation et terminaux » est donc entierement en lecture seule pour l'organisateur, et aucune cle du contrat n'est specifique a l'app festivalier : FR-005 et ORG-20 n'ont pas de contenu editable defini. | Dire dans spec/data-model/WP06 quels champs vont dans chaque onglet (ex. identite et modes d'activation dans l'onglet festivalier ou identite) et que l'onglet synchronisation est en lecture seule ; ajuster FR-004/FR-005 et US3 en consequence, ou soumettre au porteur. |
| B3 | Sous-specification | MEDIUM | `tasks/WP05` T020 ; `interfaces.md` §0.6 ; `openapi.yaml` `getEventOfflineRisk` (OPERATOR_ADMIN, ORGANIZER_ADMIN), `getEventStatusConditions` | La fiche reste accessible a PLT, OPE, SUP ; les cartes ajoutees par T020 appellent des lectures que certains de ces roles n'ont pas. Le `event-detail.tsx` existant garde chaque carte par `can(op)` ; T020 ne le reprend pas explicitement, ni dans les tests. | Ajouter a T020 : chaque carte nouvelle derriere `can(op)`, aucune requete refusee, carte absente sinon ; test par role (PLT, OPE, SUP). |
| B4 | Incoherence | LOW | `tasks/WP08` T033 | « seulement `200`, `409`, `422`... » : le contrat declare 200, 400, 401, 403, 404, 409 pour `executeEventClosingStep`. | Remplacer par la liste du contrat. |

## Metriques

- Exigences : 17 FR, 7 NFR, 5 contraintes, 4 SC ; lots : 9 ; sous-taches : 39.
- Constats de la premiere passe : 9 leves, 1 partiel (A6) ; nouveaux : 3 moyens, 1 bas ; 0 critique, 0 haute.
- Relais : toujours 73 puis 87 ; aucun changement de code.

## Next Actions

1. Mettre a jour interfaces §5 et `lanes.json` (B1), et preciser le garde `can` des cartes (B3).
2. Trancher le contenu editable des onglets synchronisation et app festivalier (B2), avec le porteur si FR-005 change.
3. Corriger la formulation de WP08 T033 (B4).
