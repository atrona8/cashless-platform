---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-ecrans-restants-01M9EW0F
mission_id: 01M9EW0FB2T4P4ARTGB190QGYW
generated_at: '2026-12-10T03:31:25.851408+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-ecrans-restants-01M9EW0F/spec.md
    sha256: e47a01531cdfa3a2be65c8de6bba6ab592aaebfff345ea90c34ee5dc11e17a59
  plan.md:
    path: kitty-specs/back-office-ecrans-restants-01M9EW0F/plan.md
    sha256: 7e713b0ae195dbe70fac36f01dba1a358c05ea512df8f2d7836bf34e27b65119
  tasks.md:
    path: kitty-specs/back-office-ecrans-restants-01M9EW0F/tasks.md
    sha256: bd8187110a0d0b6597a9d3b33c52c01f49dad01bdc5989f99b6f603082c35eb1
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  critical: 0
  high: 0
  low: 3
  medium: 3
  info: 0
findings:
- id: F1
  severity: medium
  category: inconsistency
  summary: WP16 (semis de démonstration, axe sur dialogues ouverts, mesures NFR-005 sur la démo) ne dépend que des lots d'écrans alors qu'il a besoin des tables (WP02) et des API (WP03 à WP09).
- id: F2
  severity: medium
  category: inconsistency
  summary: La réauthentification à la validation SUP-08 (DM du plan) est dans plan.md, contract-additions.md et WP03, mais pas dans le texte de FR-002 de la spec.
- id: U1
  severity: medium
  category: underspecification
  summary: FR-008 (SMS) n'est pas satisfaisable en production tant qu'aucun fournisseur réel n'est choisi ; la limite doit être un OP explicite (prévu par WP01, à vérifier par WP15).
- id: U2
  severity: low
  category: underspecification
  summary: Chemins exacts des contrôleurs ajoutés à la liste OP-N277 fixés par WP01 sans liste préalable dans interfaces-lots.md.
- id: C1
  severity: low
  category: coverage
  summary: FR-017 (reportée à la mission E) et C-006 (hors périmètre) rattachés à WP02 par commodité de validation ; aucune tâche d'implémentation, c'est voulu.
- id: I1
  severity: low
  category: inconsistency
  summary: "tasks.md : les sous-tâches de WP17 (T068 à T070) sont dans une seconde table après les phases, hors de l'index principal."
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | tasks/WP16-menu-carte-demo.md (dependencies) | WP16 ne dépend que de WP10 à WP14 alors que semis, axe et NFR-005 exigent les tables et les API | Dans la lane de WP16, fusionner les lanes API (merge-deps) avant T063 et T064 ; ou faire tourner T063/T064 après WP15 (orchestrateur) |
| F2 | Inconsistency | MEDIUM | spec.md FR-002 ; plan.md « Décisions du plan » | Réauthentification de la validation SUP-08 absente du texte de FR-002 | Accepté comme amendement du plan (DM 01M9EXA445NS1437Q9VD38E7YN) ; le relecteur de WP03 la vérifie |
| U1 | Underspecification | MEDIUM | spec.md FR-008 ; research.md R4 | SMS non envoyé en production avant le choix d'un fournisseur | OP dédié (WP01) et report à la mission de recette (WP15) |
| U2 | Underspecification | LOW | interfaces-lots.md § 6 ; WP01 T006 | Chemins des contrôleurs de la liste OP-N277 non fixés à l'avance | WP01 les écrit dans la fiche ; les lots d'API s'y conforment |
| C1 | Coverage | LOW | tasks/WP02 requirement_refs | FR-017 et C-006 rattachés à WP02 sans tâche | Rien à faire (report voulu) |
| I1 | Inconsistency | LOW | tasks.md | Index des sous-tâches en deux tables | Cosmétique |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 à FR-003 (SUP-08) | Oui | T008, T009, T016 à T020, T044 | |
| FR-004, FR-005 (OPE-14) | Oui | T010, T021 à T024, T045 | |
| FR-006 à FR-008 (COM-08) | Oui | T011, T012, T025 à T028, T033 à T036, T047, T048 | SMS : U1 |
| FR-009 à FR-011 (commerçant) | Oui | T037, T051, T052 | MCH-06 sans serveur |
| FR-012 (PLT-09) | Oui | T013, T029 à T032, T049 | |
| FR-013, FR-014 | Oui | T038, T039, T054 | |
| FR-015 (COM-06) | Oui | T041, T055 | |
| FR-016 (ORG-12) | Oui | T013, T042, T056 | |
| FR-017 | Reportée | — | mission E |
| FR-018 à FR-021 | Oui | T058 à T061 | |
| FR-022 | Oui | T062 | |
| NFR-001 à NFR-006 | Oui | T046, T050, T053, T057, T063, T027, T043 | |
| C-001 à C-007 | Oui | T001 à T007, T014, T035, T065, T066 | |
| SC-001 à SC-006 | Oui | T068 à T070 | SC-002, SC-005 : essais de démonstration |

**Charter Alignment Issues:** aucune charte (`.kittify/charter/charter.md` absente). Règles de `CLAUDE.md` vérifiées : écarts soumis au porteur au plan (14 DM résolus), consignation prévue (WP01, WP15), aucun faux en production (WP07, T035), relecture humaine listée (interfaces § 8).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 22 FR + 6 NFR + 7 C + 6 SC = 41
- Total Tasks : 70 (17 lots)
- Coverage : 100 % des exigences actives (FR-017 reportée)
- Ambiguity Count : 0
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions

Aucun constat bloquant : l'implémentation peut commencer. F1 est traité par l'orchestrateur (fusion des lanes d'API dans la lane de WP16 avant ses mesures) ; F2 et U1 sont vérifiés en relecture de WP03 et WP15.
