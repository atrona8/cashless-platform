---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-ajouts-contrat-01M99TK8
mission_id: 01M99TK8AB03SSZYG2KZXFPQK5
generated_at: '2026-12-08T09:59:10.488614+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-ajouts-contrat-01M99TK8/spec.md
    sha256: 210778044f189dfccf726b0b904834309c64cf73ae12743694c9bc7799358ffe
  plan.md:
    path: kitty-specs/back-office-ajouts-contrat-01M99TK8/plan.md
    sha256: 30dd769c58f708048cce789a73a31a71456fa7d4ba06318f820959a96bedd533
  tasks.md:
    path: kitty-specs/back-office-ajouts-contrat-01M99TK8/tasks.md
    sha256: fd24c1faccecfbd356821ea002978238a3de5f79473fce004412383a52fe3fc9
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  medium: 4
  critical: 0
  low: 2
  high: 0
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: spec US3 et FR-007 disent que la plateforme voit tout ; plan (DM 01M99W4R) et WP04 la limitent à ses lignes.
- id: I2
  severity: medium
  category: inconsistency
  summary: 'Formes de data-model.md modifiées par interfaces-lots.md : merchant_name ajouté, approval_token_ttl_seconds renommé approval_token_max_seconds, per_operator_sms_account ajouté.'
- id: I3
  severity: medium
  category: inconsistency
  summary: Chemins du plan (apps/api/src/merchants/, apps/api/src/platform/) différents de ceux des lots (events/merchant-events/, organization/platform/).
- id: C1
  severity: medium
  category: coverage
  summary: "NFR-003, volet écrans < 2 s au p95 : aucune sous-tâche ne le mesure (seule la latence de l'API est testée)."
- id: U1
  severity: low
  category: underspecification
  summary: "FR-006 : « accès aux bracelets » du poste de supervision sans écran cible nommé ; WP06 laisse le choix à l'implémenteur."
- id: U2
  severity: low
  category: underspecification
  summary: "FR-005 : l'heure du blocage vient de l'audit VENDOR_LOCKED (contradiction déjà signalée au plan) ; valeurs exactes de object_type à vérifier par WP03."
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md US3 sc. 1, FR-007 ; plan.md « Contradictions signalées » ; WP04, WP07 | La spec dit « la plateforme voit tout » ; la décision du porteur au plan limite la plateforme à ses lignes (`operator_id IS NULL`). Le plan fait foi sur la portée et le signale ; WP04/WP07 appliquent le plan, WP01 écrit ADR-327 et OP-N286. | Aucune action bloquante ; à la revue post-fusion, citer ADR-327 contre FR-007. |
| I2 | Inconsistency | MEDIUM | data-model.md ; contracts/interfaces-lots.md §1 | `BlockedVendor.merchant_name` ajouté (FR-005 « son commerçant ») ; `approval_token_ttl_seconds` → `approval_token_max_seconds` (l'API borne, Keycloak fixe) ; `per_operator_sms_account` nomme le manque. Ajouts dans des schémas neufs déjà acceptés, sans secret ni droit. | Interfaces-lots fait foi pour les lots ; consigner l'écart au data-model dans l'addendum post-review. |
| I3 | Inconsistency | MEDIUM | plan.md « Project Structure » ; tasks WP02, WP04 | Le plan nommait `apps/api/src/merchants/` et `apps/api/src/platform/` ; les lots rattachent aux modules existants (`events/merchant-events/`, `organization/platform/`) pour ne pas toucher `app.module.ts`. | Aucune action ; noter l'écart plan/implémentation à la review. |
| C1 | Coverage | MEDIUM | spec.md NFR-003 ; WP05 à WP08 | Les lectures API ont un test de latence (WP02, WP04) ; le temps d'écran < 2 s n'est mesuré nulle part. | Mesure de démonstration (Playwright ou chronométrage manuel) au WP09 ou à la revue ; sinon consigner NFR-003 écrans comme non mesuré. |
| U1 | Underspecification | LOW | spec.md FR-006 ; WP06 T025 | « Accès aux bracelets » sans écran cible. | WP06 choisit l'écran existant permis au superviseur et le dit. |
| U2 | Underspecification | LOW | spec.md FR-005 ; plan.md ; WP03 T012 | Heure du blocage lue dans l'audit ; `object_type`/`object_id` réellement écrits par `vendor-pin` à vérifier. | Déjà demandé dans WP03 ; `null` → « heure inconnue ». |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Oui | T006, T007, T020 | |
| FR-002 | Oui | T008, T022, T023 | |
| FR-003 | Oui | T021 | indicatif, plafonné |
| FR-004 | Oui | T010, T011, T026 | |
| FR-005 | Oui | T012, T013, T027 | U2 |
| FR-006 | Oui | T025 | U1 |
| FR-007 | Oui | T015, T016, T029, T030 | I1 |
| FR-008 | Oui | T031 | |
| FR-009 | Oui | T033 | |
| FR-010 | Oui | T017, T018, T034 | |
| FR-011 | Oui | T036 | |
| NFR-001 | Oui | T007, T011, T013, T016, T037 | |
| NFR-002 | Oui | T011, T013, T016, T018 | |
| NFR-003 | Partiel | T007, T016 | C1 |
| NFR-004 | Oui | T024, T028, T032, T035 | |
| NFR-005 | Oui | T006, T012, T015 | |
| C-001 | Oui | T001, T002, T004 | |
| C-002 | Oui | T001, T004, T010, T011 | test de borne |
| C-003 | Oui | T011, T026, T027 | |
| C-004 | Oui | T002 (OP-N289), WP09 | |
| C-005 | Oui | T002, T036 | |
| SC-001 à SC-004 | Oui | WP05, WP09, WP03, WP01 | |

**Charter Alignment Issues:** aucune charte (`.kittify/charter/charter.md` absent) ; règles de `CLAUDE.md` respectées (élargissement décidé par le porteur, ADR, point ouvert, test de borne ; aucun faux nouveau ; relecture humaine listée).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 25 (11 FR, 5 NFR, 5 C, 4 SC)
- Total Tasks : 38 (9 lots)
- Coverage : 100 % (NFR-003 partiel)
- Ambiguity Count : 1 (U1)
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions

Aucun constat bloquant : l'implémentation peut commencer (WP01 d'abord). I2, I3 et C1 sont à reprendre dans l'addendum post-review et la revue post-fusion.
