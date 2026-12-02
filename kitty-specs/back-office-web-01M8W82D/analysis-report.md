---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-web-01M8W82D
mission_id: 01M8W82DT6863DMJW0MW3B7ZTG
generated_at: '2026-12-02T22:15:32.716296+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-web-01M8W82D/spec.md
    sha256: c2567e614ac949ba0bbd7ebc1d0180dddb72ee523bc9609ec6699dd9006ef686
  plan.md:
    path: kitty-specs/back-office-web-01M8W82D/plan.md
    sha256: 42656993c3f4702800e84e9c1d058e25c0785710038f1519e84a14eb4c330d50
  tasks.md:
    path: kitty-specs/back-office-web-01M8W82D/tasks.md
    sha256: d2c72840f8c93f16adf0a0ed14f6f15d24c4b893c70938ad48fd65ad51fdd3b2
  charter:
    path:
    sha256:
verdict: blocked
issue_counts:
  critical: 0
  medium: 5
  high: 1
  low: 4
  info: 0
findings:
- id: F1
  severity: high
  category: inconsistency
  summary: WP05 importe require-session (WP03) mais sa lane ne dépend que de WP01 ; typecheck et build des lanes e, f, g, h impossibles alors que leur DoD les exige.
- id: E1
  severity: medium
  category: coverage
  summary: NFR-002 (action masquée aussi refusée par l'API, au moins une par profil) n'a aucun test qui appelle l'API pour une opération refusée.
- id: C1
  severity: medium
  category: underspecification
  summary: "Données de démo : la spec dit que le plan précise ce qu'il faut ajouter ; seul le personnel est prévu (ventes > 50, anomalies classables, caisses, versements non vérifiés)."
- id: C2
  severity: medium
  category: underspecification
  summary: Cas limite « rôles révoqués en cours de session → écran aucun accès » couvert seulement pour getStaffProfile ; un 403 sur un autre écran affiche « accès refusé » local.
- id: E2
  severity: medium
  category: coverage
  summary: NFR-005 et SC-004 dépendent du redéploiement de l'API partagée reliée à Keycloak, porté par l'orchestrateur hors de tout lot et soumis à l'accord du porteur.
- id: F2
  severity: medium
  category: inconsistency
  summary: FR-004 (retour à l'écran visé) repose sur un en-tête x-pathname que le gabarit lit mais que la sous-tâche du middleware (T026) ne demande pas de poser.
- id: F3
  severity: low
  category: inconsistency
  summary: Rapprochement en lecture (getLedgerReconciliation) inclus dans WP08 alors que C-005 renvoie « rapprochement » au second lot et que la décision DM ne le cite pas.
- id: B1
  severity: low
  category: ambiguity
  summary: "US8 scénario 1 « montants par nature » : le schéma des lignes de relevé ne porte qu'un type ; WP08 laisse le regroupement conditionnel."
- id: B2
  severity: low
  category: ambiguity
  summary: 'US3 scénario 2 « le terminal et le vendeur » : SaleDetail ne rend que des identifiants ; affichage par identifiant court.'
- id: C3
  severity: low
  category: underspecification
  summary: 'Cookie __Host- Secure sur http://localhost : refusé par Safari ; démonstration limitée à Chrome ou Firefox, non écrit dans quickstart.'
---

## Specification Analysis Report

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | HIGH | tasks/WP05 « Périmètre », T026 ; lanes.json (lane-e ← lane-a) ; DoD WP06-WP08 | Le gabarit `(staff)` de WP05 importe `@/server/auth/require-session` (WP03), absent des lanes e, f, g, h : typecheck et `next build` échouent alors que les DoD de WP06 à WP08 exigent un typecheck propre. | Faire dépendre WP05 de WP03 (WP03 est court), ou garder le parallélisme et demander dans WP05-WP08 `merge-deps.sh <lettre> c` dès WP03 approuvé, DoD « typecheck propre après fusion de lane-c ». |
| E1 | Coverage | MEDIUM | spec NFR-002 ; WP04 T021 ; WP09 T046 | Aucun test ne prouve qu'une opération masquée est refusée par l'API (les tests du relais simulent l'API ; l'accès direct de WP09 est bloqué par l'écran avant tout appel). | Ajouter à WP09 un appel direct `GET /api/bff/<op>` par profil pour une opération hors de ses rôles (ex. `SUPERVISOR` → `getPartyStatement`, `ORGANIZER_ADMIN` → `listPhoneModels` si refusé…) attendant `403` de l'API. |
| C1 | Underspecification | MEDIUM | spec « Assumptions » ; plan IC-03 ; WP09 T046, WP08 DoD | Le parcours suppose plus de 50 ventes, une anomalie classable, des caisses et des versements ; rien ne vérifie que `seed-demo.ts` les fournit. | Faire constater par WP02 (T010) le contenu des données de démo pour l'événement A et décider tôt s'il faut un complément (hors `seed-demo.ts`, ou en accord avec le porteur). |
| C2 | Underspecification | MEDIUM | spec « Edge Cases » 1 ; WP05 T025, T027 | Un `403` d'une page (rôles retirés) affiche `AccessDenied` dans la page ; l'écran « aucun accès » n'apparaît qu'au rechargement du profil. | Dans WP05 : sur un `403`, invalider la requête `staff` ; si le profil revient vide ou en 403, rediriger vers `no-access`. |
| E2 | Coverage | MEDIUM | spec NFR-005, SC-004 ; tasks.md « Ordre » ; WP09 | La démonstration sur l'API partagée exige son redémarrage relié à Keycloak, sans lot ni date. | Obtenir l'accord du porteur et planifier ce redémarrage avant WP09 (fenêtre annoncée aux autres équipes). |
| F2 | Inconsistency | MEDIUM | interfaces §4 ; WP05 T026 | Le gabarit lit `x-pathname` ; T026 ne demande pas au `middleware` de le poser (`NextResponse.next({ request: { headers } })`). | Ajouter à T026 : le `middleware` pose `x-pathname` (chemin + requête) sur toute requête de page. |
| F3 | Inconsistency | LOW | spec C-005 ; DM `01M8W8VJHBDM710GEQCHR6H8DS` ; WP08 T043 | Rapprochement en lecture ajouté au-delà de la décision. | Garder (lecture seule, utile au directeur) en le signalant au porteur, ou le retirer de WP08. |
| B1 | Ambiguity | LOW | spec US8 sc. 1 ; WP08 T041 | « Par nature » non garanti par le schéma. | Regrouper par type d'écriture traduit ; accepter un filtre par type. |
| B2 | Ambiguity | LOW | spec US3 sc. 2 ; WP06 T032 | Terminal et vendeur affichés par identifiant. | Acceptable pour le premier lot ; noms au second lot si le contrat les rend. |
| C3 | Underspecification | LOW | contracts/session.md ; quickstart | Safari refuse `Secure` en `http://localhost`. | Écrire dans quickstart : démonstration sur Chrome. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 connexion | Oui | T007-T010, T011-T016 | |
| FR-002 menus selon rôles | Oui | T025, T026 | |
| FR-003 aucun accès | Oui | T026 | voir C2 |
| FR-004 session expirée | Oui | T015, T022, T026 | voir F2 |
| FR-005 événements | Oui | T029, T030 | |
| FR-006 ventes | Oui | T031, T032 | |
| FR-007 anomalies | Oui | T033 | |
| FR-008 recherche | Oui | T035 | |
| FR-009 terminaux | Oui | T036, T037 | |
| FR-010 demandes | Oui | T038 | |
| FR-011 erreurs lisibles | Oui | T019, T022, T024 | |
| FR-012 deux langues | Oui | T023 | |
| FR-013 montants et dates | Oui | T024, T029-T045 | |
| FR-014 finances | Oui | T040-T045 | |
| NFR-001 jeton hors navigateur | Oui | T012, T016, T019, T021, T047 | |
| NFR-002 serveur seul juge | Partiel | T019, T025 | voir E1 |
| NFR-003 réactivité | Oui | T047 | mesure, pas de seuil bloquant |
| NFR-004 textes FR/EN | Oui | T023 | |
| NFR-005 démonstration | Oui | T046, T049 | voir E2 |
| C-001 à C-005 | Oui | T017, T001, T011, T005, T017 | |
| SC-001 à SC-004 | Oui | T046-T049 | |

**Charter Alignment Issues:** aucune charte (`.kittify/charter/` absent). Règles de `CLAUDE.md` respectées : aucun écart de sécurité affaiblissant prévu, garde de production (T011), dettes consignées (T048), fichiers à relire par une personne listés.

**Unmapped Tasks:** aucune (T006 ESLint et T049 répétition rattachées à C-002 et NFR-005).

**Metrics:**

- Total Requirements : 28 (14 FR, 5 NFR, 5 C, 4 SC)
- Total Tasks : 49
- Coverage : 100 % (27 complètes, 1 partielle : NFR-002)
- Ambiguity Count : 2
- Duplication Count : 0
- Critical Issues Count : 0

## Next Actions

- Résoudre F1 (HIGH) avant `/spec-kitty.implement` : dépendance WP05 → WP03, ou fusion de lane-c prescrite.
- Corriger de préférence E1, C2, F2 dans les prompts (quelques lignes) ; décider E2 et C1 avec le porteur.
- Les LOW peuvent être consignés sans changement.
