---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-restes-servables-01M993VC
mission_id: 01M993VCR62BM56CG3XJ5JN6QS
generated_at: '2026-12-08T02:15:22.625784+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-restes-servables-01M993VC/spec.md
    sha256: 7d0a612204ed43b2ead3e693f5a53c28fa7edfcd0234a792e18c1331234bb6d3
  plan.md:
    path: kitty-specs/back-office-restes-servables-01M993VC/plan.md
    sha256: 67933b0376969cfe6dcdf798c6b0ec351f5f24d93668e304de71c2c4f5fb10ed
  tasks.md:
    path: kitty-specs/back-office-restes-servables-01M993VC/tasks.md
    sha256: a066fb8557c286fb1f814fb71d3df83c798025a898fffc1983356b9fd398bdc9
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  high: 0
  critical: 0
  low: 3
  medium: 2
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: data-model.md parle de ventes COMPLETED ; le contrat dit VALID/REVERSED (corrigé dans le prompt WP01 T003).
- id: C1
  severity: medium
  category: coverage
  summary: NFR-002 (2 s au p95) n'a pas de tâche de mesure ; seulement mentionné dans WP03.
- id: I2
  severity: low
  category: inconsistency
  summary: Le plan évoque un éventuel ajout au relais ; getVendor absent du relais, WP02 passe par listVendors borné, relais inchangé.
- id: U1
  severity: low
  category: underspecification
  summary: quickstart.md cite `gen:screen-map --check`, option non vérifiée ; WP05 régénère et contrôle le diff.
- id: U2
  severity: low
  category: underspecification
  summary: Ordre de listEventSales (plus récentes d'abord) non garanti par le contrat ; WP03 demande de ne pas l'affirmer.
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | data-model.md (HourlyBucket) ; WP01 T003 | `COMPLETED` au lieu de `VALID`/`REVERSED` | Suivre le prompt WP01 (fait foi) ; corriger data-model à l'addendum post-revue |
| C1 | Coverage | MEDIUM | spec.md NFR-002 ; WP03 | Aucune mesure du p95 | Mesure manuelle lors de la démonstration (quickstart), consignée dans la matrice d'acceptation |
| I2 | Inconsistency | LOW | plan.md IC-02 ; WP02 | Relais : « au plus des lectures déjà permises » vs relais strictement inchangé | WP02 n'ajoute rien au relais ; WP05 T022 vérifie le diff vide |
| U1 | Underspecification | LOW | quickstart.md | Option `--check` incertaine | WP05 T021 : régénérer puis `git diff --exit-code` |
| U2 | Underspecification | LOW | spec.md FR-004 ; WP03 T011 | Ordre de lecture des ventes | Mention neutre du plafond, déjà prescrite |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Oui | T006 | WP02 |
| FR-002 | Oui | T007 | WP02 |
| FR-003 | Oui | T002, T008 | WP01, WP02 |
| FR-004 | Oui | T003, T004, T011 | WP01, WP03 |
| FR-005 | Oui | T012 | WP03 |
| FR-006 | Oui | T001, T016 | WP01, WP04 |
| FR-007 | Oui | T001, T013 | WP01, WP03 |
| FR-008 | Oui | T014 | WP03 |
| FR-009 | Oui | T009 | WP02 |
| FR-010 | Oui | T017, T018 | WP04 |
| FR-011 | Oui | T020, T021 | WP05 |
| NFR-001 | Oui | T001, T005 | plafond testé |
| NFR-002 | Partiel | T011 | voir C1 |
| NFR-003 | Oui | T002, T008 | en-tête CSV figé par test |
| NFR-004 | Oui | T010, T015, T019 | tests des clés |
| NFR-005 | Oui | T004 | role=img + tableau |
| C-001..C-004 | Oui | T022 | diff vide, pas de style= |
| C-005 | Oui | T020 | manques restants nommés |
| SC-001..SC-004 | Oui | T020-T022 | WP05 |

**Charter Alignment Issues:** aucune charte de projet (`.kittify/charter/charter.md` absent) ; règles de `CLAUDE.md` respectées (aucun écart de sécurité, aucun ajout au contrat).

**Unmapped Tasks:** aucune.

**Metrics:** 21 exigences (11 FR, 5 NFR, 5 C) + 4 SC ; 22 tâches ; couverture 100 % (NFR-002 partielle) ; ambiguïtés 2 ; duplications 0 ; critiques 0.

**Next Actions:** aucune constatation bloquante ; implémentation possible. Corrections d'artefacts (I1, U1) à l'addendum post-revue.
