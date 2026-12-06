---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-prestataire-plateforme-01M96BW6
mission_id: 01M96BW6NPP73HW2EN57B9A76G
generated_at: '2026-12-06T19:21:48.758872+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md
    sha256: 2f45808b041bc89dd3fe282d19972db2c2113b173a535048c48d69bf716fc564
  plan.md:
    path: kitty-specs/back-office-prestataire-plateforme-01M96BW6/plan.md
    sha256: 29f717c81be5b11074f503b670bbb6515e33d4e3110ecda7c63a2b0074b1736b
  tasks.md:
    path: kitty-specs/back-office-prestataire-plateforme-01M96BW6/tasks.md
    sha256: 09251aaea46905b5f65e8e914f506ea729832c0c6040a8c350f9276d469f388b
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  critical: 0
  high: 0
  medium: 2
  low: 3
  info: 0
findings:
- id: C1
  severity: medium
  category: coverage
  summary: "NFR-004 (API seule juge) ne se prouve qu'avec l'API réelle ; les tests Jest simulent le relais : preuve de bout en bout laissée aux captures et à la démonstration."
- id: U1
  severity: medium
  category: underspecification
  summary: "createJurisdictionProfileVersion rend 201 ou 202 selon l'API : les deux cas sont prévus (WP04) mais la règle qui choisit l'un ou l'autre n'est pas connue du back-office."
- id: I1
  severity: low
  category: inconsistency
  summary: 'OPE-03 (nouvel organisateur) est un formulaire de la liste (WP05) alors que la maquette en fait un écran : classé fenêtre (nav null) dans la carte.'
- id: U2
  severity: low
  category: underspecification
  summary: 'Données de démonstration de plateforme.demo non vérifiées (prestataires, profils, trésorerie) : les captures PLT peuvent être vides.'
- id: A1
  severity: low
  category: ambiguity
  summary: "Unité d'affichage des plafonds des profils (unités mineures) : devise lue du schéma si présente, sinon valeur brute avec mention ; à confirmer sur les données."
---

## Specification Analysis Report

Mission `back-office-prestataire-plateforme-01M96BW6` (14d), 06/12/2026. Charte absente : règles du projet appliquées.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage | MEDIUM | spec NFR-004 ; WP03 à WP06 | API seule juge prouvée seulement de bout en bout | Démonstration avec un rôle sans droit lors des captures (WP07) |
| U1 | Underspecification | MEDIUM | contrat `createJurisdictionProfileVersion` ; WP04 T014 | 201 ou 202 selon l'API | Traiter les deux réponses sans supposer ; tester les deux |
| I1 | Inconsistency | LOW | maquette OPE-03 ; interfaces §4 | Écran en formulaire | Carte : fenêtre, `nav: null` |
| U2 | Underspecification | LOW | quickstart ; WP07 T024 | Données de démo de la plateforme | Signaler les écrans vides dans l'index des captures |
| A1 | Ambiguity | LOW | WP04 T013 | Unité des plafonds | Règle écrite dans le prompt WP04 |

**Coverage Summary Table:** FR-001 à FR-018 couverts (WP01 à WP07) ; NFR-001 à NFR-006 couverts ; C-001 à C-007
couverts ; SC-001 à SC-004 couverts (map-requirements : 18/18 FR).

**Charter Alignment Issues:** aucune (élargissement du relais décidé par le porteur, borné par test).

**Unmapped Tasks:** aucune.

**Metrics:** 18 FR, 6 NFR, 7 C, 4 SC ; 25 sous-tâches, 7 lots ; couverture 100 % ; ambiguïté 1 ; duplication 0 ;
critiques 0.

### Next Actions
Aucun point bloquant : implémentation possible.
