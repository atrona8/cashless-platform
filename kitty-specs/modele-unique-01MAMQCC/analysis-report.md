---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: modele-unique-01MAMQCC
mission_id: 01MAMQCCQDCPFHYPPPXZM5YH74
generated_at: '2026-12-24T20:10:30.574094+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/modele-unique-01MAMQCC/spec.md
    sha256: 1fb77d845c4f03058d9e04a029e43eda1c7752cf4f88b606efcc4c3b042156af
  plan.md:
    path: kitty-specs/modele-unique-01MAMQCC/plan.md
    sha256: 499ae2cf1cd3c512355c7d4fa94bd743b622cdb0ea3b48e4a963ced16bbb74bc
  tasks.md:
    path: kitty-specs/modele-unique-01MAMQCC/tasks.md
    sha256: ac0f4b911a1d80e00f91e1557a3d6a1a183ebdb5d180afb17589c598942fc471
  charter:
    path:
    sha256:
verdict: blocked
issue_counts:
  critical: 0
  low: 2
  medium: 2
  high: 1
  info: 0
findings:
- id: E1
  severity: high
  category: coverage
  summary: Environ 120 fichiers de tests de l'API (identity, vendors, chargebacks, end-to-end, etc.) utilisent les montages communs sans appartenir à un lot ; trois fichiers qui montent un grand livre sont aussi orphelins. Rien n'assure leur retour au vert.
- id: F1
  severity: medium
  category: inconsistency
  summary: C-002 dit « aucun droit élargi » ; P10 en élargit un, accepté par le porteur le 24/12/2026.
- id: F2
  severity: medium
  category: inconsistency
  summary: La connexion récente exigée (401 REAUTH_REQUIRED) et le 403 de la même personne ne figurent pas dans la liste des refus du virement.
- id: E2
  severity: low
  category: coverage
  summary: C-006 (relecture humaine) et C-007 (hors périmètre) ne sont cités par aucun lot.
- id: E3
  severity: low
  category: coverage
  summary: FR-014 est cité par WP14, mais aucune étape n'y compare les écrans ; WP11 le fait.
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|---|---|---|---|---|---|
| E1 | coverage | HIGH | tasks/WP04, WP05 ; plan IC-02 | Environ 120 fichiers de tests de l'API (identity, vendors, chargebacks, end-to-end, etc.) utilisent les montages communs sans appartenir à un lot ; trois fichiers qui montent un grand livre sont aussi orphelins. Rien n'assure leur retour au vert. | Donner ces dossiers à WP05, les trois fichiers à WP03 et WP04, et finir WP05 par la batterie complète de l'API |
| F1 | inconsistency | MEDIUM | spec C-002 ; plan P10 ; ADR-430 | C-002 dit « aucun droit élargi » ; P10 en élargit un, accepté par le porteur le 24/12/2026. | Nommer l'exception ADR-430 dans C-002 |
| F2 | inconsistency | MEDIUM | contracts/contract-delta.md A1 ; interfaces §4 | La connexion récente exigée (401 REAUTH_REQUIRED) et le 403 de la même personne ne figurent pas dans la liste des refus du virement. | Compléter le texte de la liste ; codes existants, aucun ajout au contrat accepté |
| E2 | coverage | LOW | spec C-006, C-007 | C-006 (relecture humaine) et C-007 (hors périmètre) ne sont cités par aucun lot. | C-006 est porté par la fiche commune et tasks.md ; C-007 est une borne : aucun lot requis |
| E3 | coverage | LOW | tasks/WP14 | FR-014 est cité par WP14, mais aucune étape n'y compare les écrans ; WP11 le fait. | Reprendre dans preuves.md le résultat de WP11 |

**Coverage Summary Table:**

| Requirement Key | Has Task? | WP | Notes |
|---|---|---|---|
| FR-001 | oui | WP02 |  |
| FR-002 | oui | WP02, WP13 |  |
| FR-003 | oui | WP07, WP09, WP13 |  |
| FR-004 | oui | WP01, WP05, WP07, WP09 |  |
| FR-005 | oui | WP02 |  |
| FR-006 | oui | WP06 |  |
| FR-007 | oui | WP03 à WP06, WP14 | voir E1 |
| FR-008 | oui | WP08, WP10 |  |
| FR-009 | oui | WP08, WP10 |  |
| FR-010 | oui | WP08, WP10 |  |
| FR-011 | oui | WP08, WP10 |  |
| FR-012 | oui | WP11 |  |
| FR-013 | oui | WP01, WP09 |  |
| FR-014 | oui | WP11, WP14 | voir E3 |
| FR-015 | oui | WP01 |  |
| FR-016 | oui | WP13 |  |
| FR-017 | oui | WP13 |  |
| FR-018 | oui | WP12 |  |
| FR-019 | oui | WP15 |  |
| NFR-001 | oui | WP06, WP14 |  |
| NFR-002 | oui | WP07, WP14 |  |
| NFR-003 | oui | WP13 |  |
| NFR-004 | oui | WP08, WP10 |  |
| NFR-005 | oui | WP03, WP04, WP05, WP14 | voir E1 |

**Charter Alignment Issues:** aucune charte dans le dépôt.

**Unmapped Tasks:** aucune.

**Metrics:**

- Exigences : 19 fonctionnelles, 5 non fonctionnelles
- Lots : 15
- Couverture : 100 %
- Ambiguïtés : 0
- Doublons : 0
- Points critiques : 0
