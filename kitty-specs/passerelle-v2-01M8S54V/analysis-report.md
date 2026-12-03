---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: passerelle-v2-01M8S54V
mission_id: 01M8S54VKQPW5HC5EVB04PHCGG
generated_at: '2026-12-02T07:04:12.491525+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/passerelle-v2-01M8S54V/spec.md
    sha256: ccc4a9c267e90963bd8d75d44c061788125162e3ceee4b3dc99d7cdf0ee9f0bd
  plan.md:
    path: kitty-specs/passerelle-v2-01M8S54V/plan.md
    sha256: 15afacc0f1c89700813fa2b954208d1dc95796f5f14938b5b49fb8cf3e2c20d3
  tasks.md:
    path: kitty-specs/passerelle-v2-01M8S54V/tasks.md
    sha256: 23aadcb34ff55ba1d8e5fd57a54d7519957d82315bbc1d39d48a3b93e1ea035f
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  medium: 2
  critical: 0
  low: 3
  high: 0
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: "FR-003/SC-002 : les cinq opérations edge n'ont pas de réponse de refus propre ; en V1 elles sont injoignables (processus edge non démarré) ou refusées faute de passerelle inscrite."
- id: C1
  severity: medium
  category: charter
  summary: "Retrait du scan Trivy de l'image de la passerelle avec le job gateway-e2e : contrôle de sécurité retiré, non nommé dans la spec ni dans S3 ; à confirmer par le porteur avant WP05 (règle du 13/10)."
- id: I2
  severity: low
  category: inconsistency
  summary: "Spec, décision 2 : « le réglage qui l'autorisait disparaît » contredit D5 (champ gardé, toujours faux, deprecated) et FR-007 amendé."
- id: I3
  severity: low
  category: inconsistency
  summary: Plan IC-03 place la garde de démarrage dans main.edge.ts ; interfaces.md et WP04 la placent dans serve (bootstrap.ts), seul chemin prouvable par les tests.
- id: U1
  severity: low
  category: underspecification
  summary: 'WP04 retouche hors carte edge-fixtures.ts (propriété de WP03) : autorisée et nommée, à vérifier en relecture.'
---

## Specification Analysis Report — passerelle-v2-01M8S54V

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md:151, spec.md:193 ; contracts/api-changes.md ; WP03, WP04 | FR-003 et SC-002 demandent une « réponse stable » pour six opérations ; seule `requestDebitAuthorityChange` a un refus codé (`422 GATEWAY_V2_ONLY`). Les cinq autres sont servies par le processus `edge`, qui ne démarre pas en production (WP04) et ne peut identifier aucune passerelle tant que l'inscription est refusée (WP01). | Preuve de SC-002 pour les cinq opérations dans la matrice d'acceptation : refus de démarrer (WP04) + aucune passerelle inscrite (WP01) + contrat marqué V2 (WP02). Consigne ajoutée à la fiche commune. Pas de code supplémentaire. |
| C1 | Sécurité (règle du 13/10) | MEDIUM | WP05 T020 ; plan S3 | Le scan Trivy de l'image de la passerelle part avec le job. L'image n'est plus livrée en V1, mais c'est un contrôle retiré. | Faire confirmer par le porteur avant d'implémenter WP05 ; lancer d'abord WP01 et WP02. Consigner dans ADR-308 (WP06). |
| I2 | Inconsistency | LOW | spec.md:22 ; plan D5 ; FR-007 | Décision 2 de la spec dit que le réglage disparaît ; D5 le garde (toujours faux, `deprecated`). FR-007 est déjà amendé. | Aucune action bloquante ; FR-007 et D5 font foi. |
| I3 | Inconsistency | LOW | plan.md IC-03 ; interfaces.md §2.3 ; WP04 | Plan : garde dans `main.edge.ts` ; interfaces : dans `serve` (`listener: 'edge'`), atteint aussi par `startEdge` des tests. | `interfaces.md` fait foi (plus fort : couvre les deux points d'entrée). |
| U1 | Underspecification | LOW | WP04 ; WP03 owned_files | Retouche hors carte de `edge-fixtures.ts` par WP04. | Relecteur de WP04 : vérifier que le prestataire dédié n'est utilisé par aucun test de refus. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|---|---|---|---|
| FR-001 inscription refusée en base | Oui | T001-T005 | |
| FR-002 autorité toujours au central | Oui | T002, T004, T012, T014 | |
| FR-003 opérations refusées | Oui | T012, T014 (+ T016-T019) | voir I1 |
| FR-004 contrat marqué V2 | Oui | T006, T007, T009, T010 | |
| FR-005 démarrage refusé en production | Oui | T016-T019 | |
| FR-006 recharge espèces hors ligne refusée | Oui | T015 | déjà livrée (mission 7), preuve `processing.spec.ts` |
| FR-007 réglage obsolète | Oui | T008 | |
| FR-008 protocole aligné | Oui | T023 | |
| FR-009 SPEC incorporée | Oui | T024 | |
| FR-010 CI sans la passerelle | Oui | T020-T022 | voir C1 |
| FR-011 dette reclassée | Oui | T025 | |
| NFR-001 hors ligne inchangé | Oui | T015 | |
| NFR-002 aucune écriture sur un refus | Oui | T004, T014 | |
| NFR-003 durée de la CI | Oui | T020, T022 | |
| C-001 à C-006 | Oui | WP01, WP02, WP04, WP06 | |
| SC-001 à SC-005 | Oui | WP01, WP03, WP04, WP06 | |

**Charter Alignment Issues:** charter absent (`.kittify/charter/` inexistant) ; règles de `CLAUDE.md` appliquées : C1 relève de la règle 1 (écart de sécurité soumis avant d'être codé).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 11 FR, 3 NFR, 6 C, 5 SC
- Total Tasks : 26 (6 lots)
- Coverage : 100 %
- Ambiguity Count : 1 (I1)
- Duplication Count : 0
- Critical Issues Count : 0

**Next Actions:** verdict `ready`. Implémenter WP01 et WP02 ; WP05 après confirmation du porteur sur C1 ; preuve de SC-002 selon I1 dans la matrice d'acceptation.
