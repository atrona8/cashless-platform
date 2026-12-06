---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-maquettes-v2-01M95XY3
mission_id: 01M95XY3W9BZGW616W27K7H9D0
generated_at: '2026-12-06T15:53:57.813970+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-maquettes-v2-01M95XY3/spec.md
    sha256: 62b048105310f6f7a6da4225b067b5fccbe20917680ed6171521630187922e63
  plan.md:
    path: kitty-specs/back-office-maquettes-v2-01M95XY3/plan.md
    sha256: 90f3919f9fcb8b1d7b6a77b680ee0beb707c3f2796236a913c3c744ad23a9bce
  tasks.md:
    path: kitty-specs/back-office-maquettes-v2-01M95XY3/tasks.md
    sha256: 81050f49e3d68c9adf4880fb86c89e6bb84b74cbe0c5a1ceb64cf5b3e8c7f84a
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  critical: 0
  medium: 3
  high: 0
  low: 4
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: "Libellés des six étapes définis deux fois (common.*.json par WP04, messages d'événements par WP06) : risque de dérive."
- id: C1
  severity: medium
  category: coverage
  summary: NFR-001 et SC-001/SC-005 dépendent de captures qui exigent l'API partagée et Keycloak ; exécution laissée à l'orchestrateur, sans échéance.
- id: U1
  severity: medium
  category: underspecification
  summary: Globs owned_files contenant [locale] et (staff) signalés sans correspondance par finalize-tasks ; contrôle de propriété à la relecture moins fiable.
- id: C2
  severity: low
  category: coverage
  summary: SC-003 promet des contrôles positifs pour FR-002, FR-009 et FR-011 ; seul le contrôle positif de FR-004 est exigé explicitement (WP04).
- id: U2
  severity: low
  category: underspecification
  summary: "COM-02 « activation d'un compte invité » : aucun flux d'invitation configuré au royaume de démo ; la page de définition du mot de passe le représente (research R-09)."
- id: I2
  severity: low
  category: inconsistency
  summary: 'WP03 modifie apps/back-office/package.json et WP10 produit une capture dans le dossier de WP11 : retouches hors propriété déclarées dans interfaces §8 et dans le prompt, à vérifier à la relecture.'
- id: A1
  severity: low
  category: ambiguity
  summary: 'NFR-004 : contraste vérifié à la main par WP01 (ink3 ≈ 5,0:1 sur surface, 4,6:1 sur canvas) sans test automatisé.'
---

## Specification Analysis Report

Mission `back-office-maquettes-v2-01M95XY3` (14c), 06/12/2026. Charte Spec Kitty absente : règles du projet
(`CLAUDE.md`) appliquées à la place ; aucune violation.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | interfaces.md §6 et §7 ; WP04 T020, WP06 T027 | Libellés des étapes en double (coque et piste) | Le relecteur de WP04 et de WP06 compare les deux jeux ; WP11 vérifie l'égalité fr et en |
| C1 | Coverage | MEDIUM | spec NFR-001, SC-001, SC-005 ; WP11 T047 | Captures dépendantes de l'API partagée et de Keycloak | Lancer T047 avant l'acceptation ; sinon consigner un point ouvert (déjà prévu par T050) |
| U1 | Underspecification | MEDIUM | WP04 à WP09 `owned_files` | Globs à crochets non reconnus (même situation qu'en 14b) | Relecteurs : vérifier le diff par `git diff --stat` contre la répartition d'interfaces §8 |
| C2 | Coverage | LOW | spec SC-003 ; WP04, WP01, WP05 | Contrôles positifs de FR-002, FR-009, FR-011 non exigés en toutes lettres | Les relecteurs demandent la preuve qu'au moins un test de chaque échoue sur l'ancien code |
| U2 | Underspecification | LOW | spec FR-014 ; research R-09 | Invitation non configurée au royaume | Capture COM-02 = page de définition du mot de passe ; à noter dans la carte |
| I2 | Inconsistency | LOW | interfaces §8 ; WP03 T015, WP10 T046 | Deux retouches hors propriété prévues | Vérifier qu'elles se limitent à la ligne de script et au fichier de capture |
| A1 | Ambiguity | LOW | spec NFR-004 ; WP01 T001 | Contraste sans test automatisé | Garder la vérification manuelle chiffrée dans la note de WP01 |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 jetons-et-polices | Oui | T001, T002 | WP01 |
| FR-002 barre-par-profil | Oui | T018, T019 | WP04 |
| FR-003 entrees-grisees | Oui | T018, T019, T022 | WP04 |
| FR-004 aucun-ecran-perdu | Oui | T013, T016, T022 | WP03, WP04 (contrôle positif exigé) |
| FR-005 selecteur-espace | Oui | T017, T019 | WP04 |
| FR-006 barre-du-haut | Oui | T020 | WP04 |
| FR-007 composants-communs | Oui | T006-T010, T024-T040 | WP02 puis écrans |
| FR-008 etats-mots-colores | Oui | T006, écrans | WP02, WP08, WP09 |
| FR-009 formats | Oui | T004, T005 | WP01 |
| FR-010 or-reserve | Oui | T006, T025, T032, T036 | interfaces §0.3 |
| FR-011 talon | Oui | T023, T024, T026 | WP05 |
| FR-012 piste | Oui | T027, T028, T030 | WP06 |
| FR-013 icones | Oui | T003 | WP01 |
| FR-014 theme-connexion | Oui | T042-T044 | WP10 |
| FR-015 parcours-connexion-inchange | Oui | T043, T045, T046 | WP10 |
| FR-016 carte-ecrans | Oui | T012-T015 | WP03 |
| FR-017 barre-alignee-carte | Oui | T014, T018 | WP03, WP04 |
| FR-018 deux-langues | Oui | T021 et chaque lot | i18n-keys |
| FR-019 comportement-inchange | Oui | T009, T024, T032, T034-T040 | classes seulement |
| NFR-001 a NFR-007 | Oui | T047-T049, T002, T046, T001, T049, T021, T016 | NFR-001 dépend de C1 |
| C-001 a C-008 | Oui | T012, T002, T012, T049, T019, T034, T042, T050 | |
| SC-001 a SC-005 | Oui | WP11, WP04, WP03 | |

**Charter Alignment Issues:** aucune (charte absente ; règles du projet respectées : sécurité inchangée, aucun faux,
contrat inchangé, fichiers sensibles listés pour relecture humaine).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 19 FR, 7 NFR, 8 C, 5 SC (39)
- Total Tasks : 50 sous-tâches, 11 lots
- Coverage % : 100 %
- Ambiguity Count : 1
- Duplication Count : 1 (I1)
- Critical Issues Count : 0

### Next Actions

Aucun point critique ni élevé : l'implémentation peut démarrer. Les trois points moyens sont traités par la relecture
(I1, U1) et par l'orchestrateur (C1 : captures avant l'acceptation).
