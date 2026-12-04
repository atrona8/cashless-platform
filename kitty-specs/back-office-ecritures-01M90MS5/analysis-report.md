---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-ecritures-01M90MS5
mission_id: 01M90MS5NTGTD6PYG5PBKVPWA0
generated_at: '2026-12-04T15:05:26.870044+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-ecritures-01M90MS5/spec.md
    sha256: 64068b15026eac8041079e233fb7033955f305f5c528c9db2f38bccc40b19deb
  plan.md:
    path: kitty-specs/back-office-ecritures-01M90MS5/plan.md
    sha256: d77d21af8b1ed8c3cc84f95a458825f9686df02425c63214dd37e2810e99ac12
  tasks.md:
    path: kitty-specs/back-office-ecritures-01M90MS5/tasks.md
    sha256: 398aa8c9bbee2e43b46fa086c8764e84a3477b27c922812ed1ee41616deaab31
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  high: 0
  medium: 4
  critical: 0
  low: 3
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: FR-006 et US3 décrivent une révocation directe de l'identification ; le contrat crée une demande à deux personnes KYC_REVOCATION (202). WP08 et data-model suivent le contrat.
- id: C1
  severity: medium
  category: coverage
  summary: "US3 scénario 2 : aucune route ne liste les identifications ; la révocation ne part que de l'identification créée dans la session ou d'un identifiant saisi (limite fonctionnelle consignée dans data-model)."
- id: F1
  severity: medium
  category: inconsistency
  summary: WP02 (page reauth/done) lit x-nonce posé par le middleware de WP03 sans dépendre de WP03 ; l'intégration CSP de la fenêtre de réauthentification n'est prouvée qu'en WP12.
- id: U1
  severity: medium
  category: underspecification
  summary: 'WP01 crée la base de test des sessions dans le job CI ledger-tests.yml : suppose un rôle propriétaire disponible dans cette étape ; à vérifier au premier push.'
- id: U2
  severity: low
  category: underspecification
  summary: WP05 masque la décision à l'auteur en comparant requested_by à StaffProfile.user_id ; égalité supposée, à confirmer sur l'API partagée (l'API refuse de toute façon).
- id: F2
  severity: low
  category: inconsistency
  summary: research.md R-05 garde un plafond global de 10 000 connexions en cours que interfaces.md §2 ne mentionne pas ; WP02 le reprend.
- id: A1
  severity: low
  category: ambiguity
  summary: 'WP12 doit prouver la réauthentification après 5 min avec une constante non configurable : recul de auth_time dans la base locale de test ou attente réelle ; aucune porte dérobée en production.'
---

## Specification Analysis Report

Mission `back-office-ecritures-01M90MS5` (14b). Charte Spec Kitty absente : règles de `CLAUDE.md` appliquées
(sécurité 1 à 4 : tenues par les lots WP01 à WP04 et WP13, fichiers à faire relire listés au plan).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md FR-006, US3 ; openapi `revokeKycVerification` | Révocation directe dans la spec, demande à deux dans le contrat | Contrat > spec (SPECIFICATION §0.3) : WP08 suit le contrat ; recaler FR-006 au post-review |
| C1 | Coverage | MEDIUM | spec.md US3 sc. 2 ; data-model § Identification | Pas de liste des identifications | Limite consignée ; à reporter dans la note aux équipes (WP12) |
| F1 | Inconsistency | MEDIUM | tasks/WP02 T010 ; tasks/WP03 | `reauth/done` dépend du nonce de WP03 | WP12 couvre l'intégration (Playwright) ; relecteur de WP02 vérifie le repli sans nonce hors production seulement |
| U1 | Underspecification | MEDIUM | tasks/WP01 T006 ; `.github/workflows/ledger-tests.yml` | Base de test des sessions en CI | Vérifier au premier push ; sinon tests pg sautés en CI et signalés |
| U2 | Underspecification | LOW | tasks/WP05 T024 | `requested_by` vs `user_id` | Confirmer sur l'API partagée ; l'API reste seule juge |
| F2 | Inconsistency | LOW | research.md R-05 ; interfaces.md §2 | Plafond global 10 000 | Garder (renforcement) ; ajouter à interfaces au besoin |
| A1 | Ambiguity | LOW | tasks/WP12 T045 | Preuve de la réauthentification après 5 min | Recul de `auth_time` en base locale de test seulement |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 à FR-003 décision | Oui | WP05 (T023-T025) | |
| FR-004 terminaux | Oui | WP06 (T026-T027) | |
| FR-005 bracelets | Oui | WP07 (T028-T030) | |
| FR-006 identification | Oui | WP08 (T031-T033) | I1, C1 |
| FR-007, FR-008 configuration | Oui | WP09 (T034-T037) | |
| FR-009 PSP | Oui | WP10 (T038-T040) | |
| FR-010 relevé | Oui | WP11 (T041-T043) | |
| FR-011 réauthentification | Oui | WP02, WP04 | |
| FR-012, FR-014 sessions | Oui | WP01 | |
| FR-013 plafond | Oui | WP02 | |
| FR-015 CSP | Oui | WP03 | |
| FR-016, FR-017 rôles, idempotence | Oui | WP04 + lots de fonctionnalités | |
| FR-018 deux langues | Oui | WP12 + chaque lot | |
| NFR-001 à NFR-006 | Oui | WP01, WP02, WP04, WP12 | NFR-005 mesuré en WP12 |
| C-001 à C-006 | Oui | WP01, WP04, WP13 | |
| SC-001 à SC-005 | Oui | WP12, WP13 | |

**Charter Alignment Issues:** aucune (charte absente ; règles de CLAUDE.md couvertes).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 18 FR, 6 NFR, 6 C, 5 SC
- Total Tasks : 50 sous-tâches, 13 lots
- Coverage : 100 % des FR
- Ambiguity Count : 1
- Duplication Count : 0
- Critical Issues Count : 0

**Next Actions:** aucun constat bloquant ; implémentation possible. I1 et C1 à recaler à l'addendum post-review ;
U1 à vérifier au premier push ; F1 et A1 couverts par WP12.
