---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: rattrapage-spec20-01MACG2E
mission_id: 01MACG2EM9BWS64QGW37PWCY3B
generated_at: '2026-12-21T15:02:36.414374+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/rattrapage-spec20-01MACG2E/spec.md
    sha256: 2b6bd6aa907d9e0f15e37bb117d0c5019f60c59c54532b5575343b57e6ae2192
  plan.md:
    path: kitty-specs/rattrapage-spec20-01MACG2E/plan.md
    sha256: 630489f4ea2debcc6476ad6865a4c2efb1e0d8a873de2b8fe88978d21d699739
  tasks.md:
    path: kitty-specs/rattrapage-spec20-01MACG2E/tasks.md
    sha256: 1d95ff09d6659513b4f07c7848707614686f270fdc4d9ae68a3ef817bffe6797
  charter:
    path:
    sha256:
verdict: blocked
issue_counts:
  critical: 0
  low: 2
  high: 3
  medium: 2
  info: 0
findings:
- id: I1
  severity: high
  category: inconsistency
  summary: WP08 (repris de C) écrit encore sqlstate-map.ts et language.ts, désormais propriété de WP06.
- id: I2
  severity: high
  category: inconsistency
  summary: WP11 (repris de C) écrit encore bff/operations.ts, désormais propriété de WP06.
- id: I3
  severity: high
  category: inconsistency
  summary: WP20 T057 réécrit SPECIFICATION.md et la SPEC 2.0 cible, propriété de WP02 (SPEC d'abord) ; FR-118 rattachée à WP20.
- id: C1
  severity: medium
  category: coverage
  summary: action-roles.test.ts (back-office) lit SPEC §3.4 ; WP02 y ajoute OTHER_PAYMENT_LOSS mais aucun lot ne possède ce test.
- id: U1
  severity: medium
  category: underspecification
  summary: Les prompts repris de C citent des numéros de ligne et des comptes d'opérations du 11/12, périmés depuis la 14o.
- id: U2
  severity: low
  category: underspecification
  summary: FR-404 ne donne pas la borne 3 à 10 dans spec.md (elle est dans plan, interfaces et la décision du porteur).
- id: G1
  severity: low
  category: charter
  summary: 'Aucune charte Spec Kitty : vérification sautée, règles de CLAUDE.md appliquées à la place.'
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | tasks/WP08-api-achat-guichet.md:126, 204-207 | Le prompt fait écrire `sqlstate-map.ts` et `language.ts`, passés à WP06 (interfaces.md §4) | Remplacer par « vérifier que WP06 les a inscrits ; signaler un manque » |
| I2 | Inconsistency | HIGH | tasks/WP11-back-office.md:79, 184, 206 | Le prompt fait déclarer les opérations dans `bff/operations.ts`, passé à WP06 | Idem : WP06 les déclare ; WP11 les utilise |
| I3 | Inconsistency | HIGH | tasks/WP20-documents.md:66, 107-112 | T057 réécrit la SPEC, désormais écrite par WP02 ; FR-118 ne pointe que vers WP20 | T057 devient une vérification (signaler à l'orchestrateur tout écart) ; rattacher FR-118 à WP02 |
| C1 | Coverage | MEDIUM | apps/back-office/test/ui/approvals/action-roles.test.ts | Test lu par la SPEC §3.4, sans propriétaire | L'attribuer à WP11 (qui ajoute l'action côté back-office) |
| U1 | Underspecification | MEDIUM | tasks/WP03 à WP11, WP19, WP20 | Lignes et comptes du 11/12 | Mention en tête de chaque prompt repris : « numéros indicatifs, à revérifier » |
| U2 | Underspecification | LOW | spec.md FR-404 | Borne absente de la spec | Accepté : la décision et les interfaces font foi |
| G1 | Charter | LOW | .kittify/charter | Pas de charte | Aucun |

**Coverage Summary Table:** 38/38 exigences fonctionnelles rattachées à au moins un lot (map-requirements) ; 8/8 NFR ; 10/10 contraintes ; 6/6 critères de succès.

**Charter Alignment Issues:** aucune charte ; `CLAUDE.md` respecté (écart OP-N378 consigné avant le code, SPEC d'abord).

**Unmapped Tasks:** aucune.

**Metrics:**
- Total Requirements : 62 (38 FR, 8 NFR, 10 C, 6 SC)
- Total Tasks : 106 sous-tâches, 21 lots
- Coverage % : 100 %
- Ambiguity Count : 1
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions
- Corriger I1, I2, I3 (prompts WP08, WP11, WP20 ; FR-118 vers WP02), C1 et U1, puis relancer `/spec-kitty.analyze`.
