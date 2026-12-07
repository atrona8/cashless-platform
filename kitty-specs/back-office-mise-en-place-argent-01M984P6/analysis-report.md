---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-mise-en-place-argent-01M984P6
mission_id: 01M984P630Y8JT6J13T5F66YFS
generated_at: '2026-12-07T12:42:35.168182+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md
    sha256: 8ae0deb53faf406a92e6f26fe5dfbad6944f29b4b07e754dc1f32bee1cc54926
  plan.md:
    path: kitty-specs/back-office-mise-en-place-argent-01M984P6/plan.md
    sha256: 13c73d0a00e52f019d74a8bc49e9709b1bce91e3d7e7671dda3a90b30e399856
  tasks.md:
    path: kitty-specs/back-office-mise-en-place-argent-01M984P6/tasks.md
    sha256: 7fe2404f85df604db1875e42e93713b02320c3dcd5c2cd6ac72e8bd0dc8e33a4
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  high: 0
  critical: 0
  medium: 3
  low: 3
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: spec.md non recalée sur trois contradictions tranchées au plan (SUP-09 sans montants, FR-004 code d'activation, US4 mode par événement).
- id: I2
  severity: medium
  category: inconsistency
  summary: 'SC-002 (22 écrans « servi ») inatteignable : ORG-12 et OPE-12 restent « partiel » ; plan.md annonce 21 « servi » au lieu de 20.'
- id: U1
  severity: medium
  category: underspecification
  summary: "ORG-16 : aucune lecture unitaire d'une anomalie au contrat ; WP10 T045 laisse le choix filtre ou page courante."
- id: I3
  severity: low
  category: inconsistency
  summary: "Alertes du tableau de bord : l'hypothèse de spec.md (retard de règlement) remplacée par EVENT_ENDED_STILL_LIVE (DM du plan)."
- id: I4
  severity: low
  category: inconsistency
  summary: data-model.md §3 by_method sans devise, interfaces.md §1 avec devise (interfaces fait foi).
- id: U2
  severity: low
  category: underspecification
  summary: "COM-04 « Mes demandes » : filtre local sur la page courante si le contrat n'a pas de filtre par demandeur, résultats incomplets possibles."
---

## Specification Analysis Report

Charte absente (`.kittify/charter/` inexistant) : alignement contrôlé sur les règles du projet (`CLAUDE.md`).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md US2 sc. 2, FR-004, FR-009, US4 ; plan.md « Contradictions signalées » | La spec garde « fermer avec les montants comptés », « code d'activation affiché une fois », réglage par événement ; le contrat prime (SPEC §0.3), le plan et les lots suivent le contrat | Pas de blocage : lots alignés sur le contrat. Consigner l'écart dans la revue et mettre la spec à jour à l'acceptation (note de WP13) |
| I2 | Inconsistency | MEDIUM | spec.md SC-002 ; plan.md Technical Context « 21 servi » ; WP13 T061 | ORG-12 (mission E) et OPE-12 (mission H) restent « partiel » par décision ; SC-002 ne peut valoir que 20/22 | Relecteur de WP13 : vérifier 20 « servi » + 2 « partiel » nommés ; écart à porter dans la matrice d'acceptation |
| U1 | Underspecification | MEDIUM | WP10 T045 ; contrat `listAnomalies` | Pas d'opération unitaire : l'implémenteur doit vérifier si `listAnomalies` filtre par identifiant | Si aucun filtre : recherche paginée bornée + « introuvable », noté ; aucune opération ajoutée |
| I3 | Inconsistency | LOW | spec.md Assumptions ; research.md R4 | Alerte « retard de règlement » reportée à G | Rien à faire ; OP par WP13 |
| I4 | Inconsistency | LOW | data-model.md §3 ; interfaces.md §1 | Devise absente de `by_method` dans le modèle | interfaces.md fait foi (devise incluse) |
| U2 | Underspecification | LOW | WP11 T051 | Onglet « Mes demandes » dépend d'un filtre par demandeur | Vérifier le contrat ; à défaut, le dire à l'écran (« sur la page chargée ») |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 commerçants et participations | Oui | T030, T031 | WP07 |
| FR-002 points de vente et catalogue | Oui | T032, T033 | WP07 |
| FR-003 codes d'enrôlement | Oui | T035, T036 | WP08 |
| FR-004 personnel et rôles | Oui | T037, T038 | WP08, sans code d'activation (I1) |
| FR-005 lots de bracelets | Oui | T040, T041 | WP09 |
| FR-006 détail d'anomalie | Oui | T045 | WP10 (U1) |
| FR-007 versements | Oui | T046, T047 | WP10 |
| FR-008 relevés et export | Oui | T048 | WP10 |
| FR-009 fermeture de caisse | Oui | T049 | WP10 (I1) |
| FR-010 vendeurs | Oui | T042, T043 | WP09 |
| FR-011 onglets et talon | Oui | T051, T052 | WP11 |
| FR-012 réglages du prestataire | Oui | T053 | WP11 |
| FR-013 mode de l'app | Oui | T006-T009, T054 | WP02, WP11 |
| FR-014 tableau de bord | Oui | T001, T010, T011, T056 | WP01, WP03, WP12 |
| FR-015 compte d'envoi | Oui | T015-T019, T057 | WP04, WP12 |
| FR-016 e-mail d'essai | Oui | T020-T025, T058 | WP05, WP12 |
| FR-017 grand livre de l'app | Oui | T012, T059 | WP03, WP12 |
| FR-018 demandes à deux | Oui | T031, T046, T053 | WP07 à WP11 |
| FR-019 navigation et carte | Oui | T061 | WP13 |
| NFR-001 secrets à affichage unique | Oui | T028, T039, T043, T060 | WP06, WP08, WP09, WP12 |
| NFR-002 mot de passe d'envoi | Oui | T016-T019, T025, T060 | WP04, WP05, WP12 |
| NFR-003 cloisonnement | Oui | T013, T019, T025 | balayage d'isolement |
| NFR-004 réauthentification | Oui | T017, T023, écrans | `useWrite` |
| NFR-005 temps de réponse | Oui | T014 | mesure p95 |
| NFR-006 langues | Oui | T034, T039, T044, T050, T055, T060, T062 | `i18n-keys` |
| C-001 à C-007 | Oui | T001-T005, T008, T024, T026-T029, T061-T065 | |
| SC-001 à SC-005 | Oui | WP07, WP08, WP13, WP03, WP12 | SC-002 : voir I2 |

**Charter Alignment Issues:** aucune (charte absente). Règles du projet : écart de sécurité accepté avant code (DM
`01M985VDHS3K4H731M0WV60XRA`), consigné par WP13 (ADR-322, OP) ; faux refusés en production (WP02, WP04, WP05).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 19 FR, 6 NFR, 7 C, 5 SC
- Total Tasks : 65 (13 lots)
- Coverage : 100 % des FR et NFR
- Ambiguity Count : 2 (U1, U2)
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions

Aucun constat critique ni haut : l'implémentation peut démarrer. I1 et I2 sont portés dans la fiche commune
(consignes) pour la revue et l'acceptation ; U1 et U2 sont des vérifications au contrat à faire dans le lot.
