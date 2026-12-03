---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: retrait-remboursements-01M8VDPK
mission_id: 01M8VDPKQ43DMRB9R304DB9ZTB
generated_at: '2026-12-02T15:55:37.993760+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/retrait-remboursements-01M8VDPK/spec.md
    sha256: c3747c1324caac765d829b8bea7cab395cb9608e38ae3198657f602ef348a75e
  plan.md:
    path: kitty-specs/retrait-remboursements-01M8VDPK/plan.md
    sha256: e00032b08f8716259f7c45d79b00be240ee177afbca06433d4e933e389a9a102
  tasks.md:
    path: kitty-specs/retrait-remboursements-01M8VDPK/tasks.md
    sha256: 7355ab2f19826dd165aad575fc958448c01837352ced8393c264c09241260355
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  medium: 3
  low: 3
  high: 0
  critical: 0
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: Plan, contracts/database-changes.md et docs/architecture-notes.md nomment une migration unique 0104_refund_removal.sql ; tasks et interfaces.md en font deux (0104_refund_guards.sql, 0105_refund_drops.sql).
- id: U1
  severity: medium
  category: underspecification
  summary: 'Cas limite « lot hors ligne portant une opération retirée : refusé comme un type inconnu » sans test nommé dans aucun lot.'
- id: U2
  severity: medium
  category: underspecification
  summary: "FR-008 (« les comptes de casse ne peuvent plus passer en négatif ») : les comptes déjà créés gardent allow_negative (C-001) ; la portée de l'exigence n'est pas dite dans la spec."
- id: T1
  severity: low
  category: inconsistency
  summary: 'Liste des SQLSTATE réutilisés : plan (CL001, CL003, CL008, CL018, CL020) plus courte que la fiche commune (ajoute CL007, CL019, CL047) ; C-003 de la spec prévoit un nouveau code, le plan le déclare sans objet.'
- id: C1
  severity: low
  category: coverage
  summary: NFR-001 et SC-005 ne sont prouvés que par la batterie complète de fin de mission (mode accéléré décidé par le porteur), pas par un lot.
- id: C2
  severity: low
  category: coverage
  summary: "WP03 ne possède que des générateurs et des .sql générés (avertissement d'ownership de finalize-tasks) : attendu par C-002, sans action."
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | plan.md:38,82,244 ; contracts/database-changes.md:1 ; docs/architecture-notes.md:7,24 ; interfaces.md:13-14 | Une migration au plan, deux dans les lots | interfaces.md fait foi (rappelé dans WP01 et WP02) ; aligner plan, contrat de base et notes d'architecture à l'addendum post-review, en particulier la liste des fichiers à faire relire (0104 et 0105) |
| U1 | Underspecification | MEDIUM | spec.md Edge Cases (lot hors ligne) | Aucun test nommé | Couvert de fait par la garde de post_transaction « toute source » (WP01, T001) ; le relecteur de WP01 vérifie qu'un cas de source hors ligne figure dans tests_refund_removal.sql |
| U2 | Underspecification | MEDIUM | spec.md FR-008 ; plan.md IC-01 ; WP02 l.138 | Comptes existants inchangés | Lire FR-008 comme « comptes créés après la migration » (C-001, aucun événement réel) ; le préciser dans SPECIFICATION.md (WP10) |
| T1 | Inconsistency | LOW | plan.md Technical Context ; fiche-implementation.md | Listes de SQLSTATE différentes | La fiche (plus complète) fait foi pour les lots ; aucun code nouveau |
| C1 | Coverage | LOW | spec.md NFR-001, SC-005 | Preuve en fin de mission | Batterie complète avant la PR, par l'orchestrateur |
| C2 | Coverage | LOW | tasks/WP03 | Avertissement d'ownership | Aucune |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Oui | WP02 (T008), WP04 (T019), WP09 | |
| FR-002 | Oui | WP01 (T001), WP05 (T024) | |
| FR-003 | Oui | WP05 (T027) | |
| FR-004 | Oui | WP05 (T026), WP02 (index) | |
| FR-005 | Oui | WP01 (T005), WP06 (T030) | |
| FR-006 | Oui | WP01 (T002), WP04 | |
| FR-007 | Oui | WP01 (T005), WP06 (T032) | |
| FR-008 | Oui | WP02 (T010), WP06 | voir U2 |
| FR-009 | Oui | WP05 (T025) | |
| FR-010 | Oui | WP02 (T009), WP05 (T026) | |
| FR-011 | Oui | WP01 (T004), WP07 | |
| FR-012 | Oui | WP01 (T003), WP04 (T020) | écart accepté OP-N222 |
| FR-013 | Oui | WP08, WP09 | |
| FR-014 | Oui | WP10 | |
| NFR-001 | Oui | WP07, batterie finale | voir C1 |
| NFR-002 | Oui | WP02 (T013), WP07 (T037) | |
| NFR-003 | Oui | WP01, WP03 | |
| C-001..C-006 | Oui | WP01-WP09 | |

**Charter Alignment Issues:** aucun (charter absent ; règles de CLAUDE.md respectées au plan : écart D3 soumis et accepté, consigné OP-N222 / ADR-309).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 14 FR, 3 NFR, 6 C, 5 SC
- Total Tasks : 49 (10 lots)
- Coverage : 100 %
- Ambiguity Count : 0
- Duplication Count : 0
- Critical Issues Count : 0

**Next Actions:** aucun constat bloquant : l'implémentation peut démarrer. I1 et U2 à reprendre dans l'addendum post-review et WP10 ; U1 à vérifier par le relecteur de WP01.
