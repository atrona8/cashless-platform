---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: personnel-droits-01M9R1ES
mission_id: 01M9R1ES3TAGHZYQ87VN528CZ4
generated_at: '2026-12-13T20:54:48.758017+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/personnel-droits-01M9R1ES/spec.md
    sha256: f0ab28e2af45700a0172979d2500f39a504c5bcb93ab01055a9df9bb0f98c04a
  plan.md:
    path: kitty-specs/personnel-droits-01M9R1ES/plan.md
    sha256: 2ef79b83183f9463ebd207a977766989bd0490a646679b37c895a929db0d9380
  tasks.md:
    path: kitty-specs/personnel-droits-01M9R1ES/tasks.md
    sha256: c68a08ee7e54276362a7da450ca837bfdc954acc3cf8a494704432207ddf3bf2
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  high: 0
  critical: 0
  medium: 4
  low: 3
  info: 0
findings:
- id: I1
  severity: medium
  category: inconsistency
  summary: spec.md FR-009/FR-013 parlent du caissier seul ; la décision du porteur DM-01M9RHY1R4K37NDP6RW866BXBG (interfaces.md E9) étend code d'activation et PIN au SUPERVISOR sans amender la spec.
- id: I2
  severity: medium
  category: inconsistency
  summary: 'spec.md FR-015 cite « superviseur ou organisateur présent » comme valideur ; R-16 tranché (OP-N336, E8) : SUPERVISOR seul sur terminal. Écart accepté, texte de la spec non amendé.'
- id: I3
  severity: medium
  category: inconsistency
  summary: interfaces.md §4.1 cite encore staff-session/terminal-client.ts et le client cashless-terminal dans identity-accounts.ts, alors que E12 place TerminalIdentity dans staff-accounts/terminal-identity.ts (WP06).
- id: U1
  severity: medium
  category: underspecification
  summary: NFR-001 (écart médian < 20 ms) n'est mesuré que par WP04 sur un poste dont l'horloge Docker dérive ; seuil de mesure et garde SKIP_LATENCY à préciser au lot.
- id: I4
  severity: low
  category: inconsistency
  summary: La ligne d'intention (PROMPTS-A-ENVOYER, spec) cite OFFLINE_LIMITS_CHANGE, enrollment_*, staff_session_*, vendor_idle_minutes, WALLET_UNBLOCK ; E7/E13 et plan.md l. 279 les excluent ou les disent déjà livrés.
- id: I5
  severity: low
  category: inconsistency
  summary: PROMPTS-A-ENVOYER.md (ligne du plan) cite OP-N331 à OP-N335 ; le plan et interfaces.md vont jusqu'à OP-N336.
- id: S1
  severity: low
  category: style
  summary: Prompts WP08 (183 l.) et WP10 (192 l.) au-delà de la cible de 180 lignes ; avertissements src/tests du contrôle de propriété dus au monorepo (apps/, packages/).
---

## Specification Analysis Report — `personnel-droits-01M9R1ES` (13/12/2026)

Pas de charte (`.kittify/charter/` absent) : les règles du projet (CLAUDE.md : écarts de sécurité, aucun faux en
production, dette nommée) sont vérifiées par le plan (Charter Check) et la fiche `docs/passation-E/fiche-implementation.md`.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md FR-009, FR-013 ; interfaces.md E9 | Activation et PIN étendus au `SUPERVISOR` par décision du porteur, spec non amendée | WP14 reporte E9 dans SPECIFICATION §3.3 ; note dans spec.md à la clôture |
| I2 | Inconsistency | MEDIUM | spec.md FR-015 ; research R-16 ; OP-N336 | Valideur sur terminal : `SUPERVISOR` seul (écart accepté) | Rappel dans SPECIFICATION par WP14 ; test de borne de WP10 (jeton d'un `ORGANIZER_ADMIN` refusé) |
| I3 | Inconsistency | MEDIUM | interfaces.md §4.1 ; E12 ; WP06 | Emplacement de `TerminalIdentity` : E12 fait foi | E12 prime (règle de `interfaces.md` §0) ; corriger §4.1 à la prochaine retouche |
| U1 | Underspecification | MEDIUM | spec.md NFR-001 ; WP04 | Mesure de temps sans oracle sensible à l'horloge Docker | Mesure médiane sur N essais dans le même processus, sous `SKIP_LATENCY` comme les autres tests de latence |
| I4 | Inconsistency | LOW | spec.md (intention) ; interfaces.md E7, E13 ; plan.md l. 279 | Éléments hors périmètre encore cités dans la ligne d'intention | Aucun : exclusions nommées ; WP14 met PRD/PROMPTS à jour |
| I5 | Inconsistency | LOW | PROMPTS-A-ENVOYER.md (ligne du plan) | OP-N336 manquant dans la liste | Corriger au report de WP14 |
| S1 | Style | LOW | tasks/WP08, WP10 ; finalize-tasks | Longueur de prompts, avertissements de chemins | Aucun |

**Coverage Summary Table**

| Requirement Key | Has Task? | WPs | Notes |
|-----------------|-----------|-----|-------|
| FR-001 qui gère qui | Oui | WP01, WP02, WP04, WP05, WP12, WP14 | matrice SC-001 en WP14 |
| FR-002 descendance en lecture | Oui | WP02, WP04, WP12, WP14 | |
| FR-003 portée EVENT, réductions | Oui | WP01, WP02, WP04, WP09, WP13, WP14 | |
| FR-004 liste | Oui | WP01, WP04, WP12 | |
| FR-005 fiche | Oui | WP01, WP04, WP12 | |
| FR-006 création | Oui | WP04, WP12, WP13 | |
| FR-007 désactiver/réactiver | Oui | WP02, WP05, WP12 | |
| FR-008 retrait hors règle | Oui | WP02, WP14 | |
| FR-009 renvoyer l'accès | Oui | WP01, WP03, WP07, WP12, WP13 | I1 ; invitation des administrateurs existante |
| FR-010 activation du caissier | Oui | WP03, WP06, WP07 | |
| FR-011 PIN des vendeurs | Oui | WP01, WP03, WP09, WP13 | |
| FR-012 règles du PIN | Oui | WP07, WP09 | |
| FR-013 session du caissier | Oui | WP01, WP03, WP06, WP08, WP11 | |
| FR-014 blocage/déblocage | Oui | WP01, WP03, WP08, WP09, WP10, WP12, WP13 | |
| FR-015 jeton d'approbation | Oui | WP01, WP03, WP06, WP10 | I2 |
| FR-016 ORG-12 | Oui | WP13 | |
| FR-017 réauthentification | Oui | WP04, WP05, WP07, WP08, WP09, WP13, WP14 | |
| FR-018 écrans du back-office | Oui | WP12 | |
| NFR-001 sans oracle | Oui | WP02, WP04, WP05, WP07, WP08, WP14 | U1 |
| NFR-002 0 secret journalisé | Oui | WP03, WP07–WP10, WP13, WP14 | |
| NFR-003 retrait immédiat | Oui | WP02–WP05, WP08, WP10, WP11, WP14 | |
| NFR-004 2 000 personnes < 1 s | Oui | WP04 | |
| NFR-005 essais comptés en base | Oui | WP03, WP05–WP10, WP14 | |
| NFR-006 cinq langues | Oui | WP12, WP13 | |
| C-001 à C-006 | Oui | voir requirement_refs | |
| SC-001 à SC-005 | Oui | WP13, WP14 | |

**Charter Alignment Issues** : aucune (pas de charte ; règles de CLAUDE.md respectées par le plan : écarts ADR-358 à
ADR-362, OP-N331 à OP-N336, tous soumis et acceptés ; aucun écart nouveau aux tâches).

**Unmapped Tasks** : aucune (T001 à T072 rattachées à un lot qui porte des requirement_refs).

**Metrics**

- Total Requirements : 35 (18 FR, 6 NFR, 6 C, 5 SC)
- Total Tasks : 72 sous-tâches, 14 lots, 14 lanes
- Coverage : 100 %
- Ambiguity Count : 1 (U1)
- Duplication Count : 0
- Critical Issues Count : 0

**Next Actions** : aucun point bloquant ; l'implémentation peut partir (WP01, WP02, WP06). I1, I2, I5 sont reportés par
WP14 (SPECIFICATION, PROMPTS) ; I3 : E12 fait foi ; U1 : à préciser à l'implémenteur de WP04.
