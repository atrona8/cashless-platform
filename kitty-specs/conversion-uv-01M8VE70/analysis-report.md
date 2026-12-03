---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: conversion-uv-01M8VE70
mission_id: 01M8VE70YFB39FMYQQAZRF8GZS
generated_at: '2026-12-03T15:35:30.785805+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/conversion-uv-01M8VE70/spec.md
    sha256: ab75e6af19c7fab5af36a5dc8f0c96e669956f22a79e87d0c21dd494363cccdc
  plan.md:
    path: kitty-specs/conversion-uv-01M8VE70/plan.md
    sha256: 34744408a69a86d4cbde710f58a706a679cbe7a33d7fb6a9538399c08ee8b433
  tasks.md:
    path: kitty-specs/conversion-uv-01M8VE70/tasks.md
    sha256: ad0fe898c73b8016ad7fb4de80adaebbf2e924f1f7f10759d2840e729dbcdef1
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  medium: 5
  high: 0
  critical: 0
  low: 2
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: 'data-model.md et contracts/database-changes.md disent funds_model PLATFORM par défaut et une seule migration 0106 ; interfaces.md (E1, E2, E7) fait foi : défaut LEGACY, colonne event.funds_model, trois migrations.'
- id: I2
  severity: medium
  category: inconsistency
  summary: spec US4 (montant = converti moins casse à la plateforme et frais) diverge du plan, précision 3 (somme des droits nets existants, casse selon le contrat).
- id: U1
  severity: medium
  category: underspecification
  summary: "Cas limite de la spec « devise différente du compte de la plateforme : refusé » sans lot : avec un grand livre par événement et une position par devise, il n'y a rien à refuser ; la spec n'est pas alignée."
- id: U2
  severity: medium
  category: coverage
  summary: NFR-002 (paiement p95 ≤ 200 ms inchangé) sans mesure ; la garde 3 de WP02 s'exécute pour tout type en PLATFORM, y compris PURCHASE.
- id: I3
  severity: medium
  category: inconsistency
  summary: "SC-001 « 100 % des achats d'UV » ne précise pas « événements du modèle plateforme » (P6, E7 : les événements LEGACY gardent leur circuit)."
- id: L1
  severity: low
  category: underspecification
  summary: Réponse de getDeskDebt sur un grand livre LEGACY non fixée (404 proposé par WP06, contrat de WP04 à suivre).
- id: L2
  severity: low
  category: inconsistency
  summary: WP03 T013 hésite sur la forme des lignes de versement alors que M/0085 construit déjà v_lines en SQL (WP07 le dit).
---

## Specification Analysis Report

Charte : absente (`.kittify/charter/charter.yaml`) ; règles de `CLAUDE.md` vérifiées à la place (écarts de sécurité soumis, dette nommée OP-N236, aucun faux en production) : aucun conflit.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | data-model.md l. 7 ; contracts/database-changes.md l. 1-3 ; interfaces.md §0 | Défaut `PLATFORM` et migration unique, remplacés par E1, E2, E7 | `interfaces.md` fait foi (dit en tête des lots) ; WP10 aligne data-model et contrats de base |
| I2 | Inconsistency | MEDIUM | spec.md l. ~108-110 (US4) ; plan.md « Précisions » 3 | Formule du versement unique | WP10 amende US4 selon la précision 3 |
| U1 | Underspecification | MEDIUM | spec.md l. 158 | Refus « devise différente » sans objet dans le modèle retenu | WP10 amende le cas limite (une position par devise, aucun refus) |
| U2 | Coverage | MEDIUM | spec NFR-002 ; WP02 T005 | Coût de la garde sur les paiements `PLATFORM` non mesuré | WP02 : garde 3 évaluée sur `p_lines` (sans requête) ; orchestrateur : test de latence existant lancé sur un événement `PLATFORM` avant la PR |
| I3 | Inconsistency | MEDIUM | spec.md SC-001 | Portée « modèle plateforme » implicite | WP10 précise SC-001 |
| L1 | Underspecification | LOW | WP06 T026 | Réponse `LEGACY` de `getDeskDebt` | Le contrat de WP04 tranche ; WP06 suit |
| L2 | Inconsistency | LOW | WP03 T013 | Forme des lignes déjà connue | Consigne à WP03 : lignes construites en SQL (`M/0085`) |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 compte de la plateforme | Oui | T002, T011, T036 | |
| FR-002 écriture de conversion | Oui | T005, T021 | |
| FR-003 achats PSP | Oui | T021, T024, T035 | |
| FR-004 dette du guichet | Oui | T003, T008, T026 | espèces ; « Autre » à C (amendement) |
| FR-005 réception des versements | Oui | T008, T028 | `CASH_DEPOSIT` existant |
| FR-006 règlement bloqué | Oui | T008, T025 | |
| FR-007 versement unique | Oui | T013, T029-T033 | |
| FR-008 couverture | Oui | T005, T011, T012, T025 | |
| FR-009 séparation par événement | Oui | T002, T015 | borne « un grand livre » |
| FR-010 détenteurs remplacés | Oui | T002, T016-T017, T042 | |
| FR-011 contrat et documents | Oui | T016-T019, T041-T044 | |
| NFR-001 couverture exacte | Oui | T015, T024 | E4 : scénario `PLATFORM` |
| NFR-002 paiement inchangé | Partiel | T005 | U2 |
| NFR-003 idempotence | Oui | T024 | 100 rejeux |

**Unmapped Tasks:** aucune (T039-T040 démo : SC-001, SC-004 ; T014 droits : support de T011-T013).

**Metrics:**

- Total Requirements : 11 FR, 3 NFR, 6 C, 5 SC
- Total Tasks : 44 sous-tâches, 10 lots
- Coverage : 100 % des FR (NFR-002 partiel)
- Ambiguity Count : 2
- Duplication Count : 0
- Critical Issues Count : 0

**Next Actions** : aucun constat bloquant ; l'implémentation peut partir. Consignes à porter dans la fiche commune : I1, I2, U1, I3 → WP10 ; U2 → WP02 et orchestrateur ; L1 → WP06 ; L2 → WP03.
