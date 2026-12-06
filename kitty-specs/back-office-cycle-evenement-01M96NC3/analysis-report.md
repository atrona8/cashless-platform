---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: back-office-cycle-evenement-01M96NC3
mission_id: 01M96NC3ZT3NTFBRP11NT9CEQ0
generated_at: '2026-12-06T22:19:49.667533+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md
    sha256: 5e72b9fb28f70b5dbb17ea63f0c368dbb61c0e3d61f138413bb9a96ada82f3a9
  plan.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/plan.md
    sha256: acfeb8c114ddd5e4d84bead71037fe46d182ed4851f21b42eb427aa9dc029be3
  tasks.md:
    path: kitty-specs/back-office-cycle-evenement-01M96NC3/tasks.md
    sha256: 45299f0a096bdabb011c08da316372372bd781c4897d25bdc5d44248078ec8e3
  charter:
    path:
    sha256:
verdict: blocked
issue_counts:
  critical: 0
  medium: 4
  high: 1
  low: 5
  info: 0
findings:
- id: A1
  severity: high
  category: inconsistency
  summary: OrganizerOnly sur les pages existantes events/ et events/[eventId] casserait l'acces de PLATFORM_ADMIN, OPERATOR_ADMIN et SUPERVISOR (NFR-006)
- id: A2
  severity: medium
  category: underspecification
  summary: WP06 ignore les regles par role de updateEvent (cles d'un autre role 403, deux roles 422, LIVE 202, CLOSING 409, cle status 400)
- id: A3
  severity: medium
  category: constitution
  summary: Le mecanisme upstream PATCH/PUT du relais n'est ni au plan, ni dans research, ni dans une decision enregistree avant le code (CLAUDE.md regle 1)
- id: A4
  severity: medium
  category: coverage
  summary: 'FR-013/SC-003 : contrat, point de vente, vendeur absents de ObjectType ; SC-001 et SC-003 sans verification automatisee (captures non lancees)'
- id: A5
  severity: medium
  category: inconsistency
  summary: data-model.md decrit 4 etats ; EventStatus du contrat en a 6 et les etapes de cloture se font en SETTLING ; WP08 T034 ne le dit pas
- id: A6
  severity: low
  category: ownership
  summary: "WP09 : test/ui/shell/nav-ecritures.test.tsx et nav-model.test.ts:186 (ORG-04 soon) touches par le reclassement ; le premier n'est dans aucun owned_files"
- id: A7
  severity: low
  category: inconsistency
  summary: WP08 T033 traite un 202 pour executeEventClosingStep alors que le contrat ne l'annonce pas
- id: A8
  severity: low
  category: ambiguity
  summary: "NAME_SOURCES jurisdiction = country_code : ce n'est pas un nom, le libelle serait FR · abc12345"
- id: A9
  severity: low
  category: underspecification
  summary: 'NFR-007/WP02 : e-mail et telephone de listUsers transitent deja par le navigateur ; seule la conservation en cache est ecartee, a dire explicitement'
- id: A10
  severity: low
  category: traceability
  summary: 'requirement_refs de WP01 liste huit FR livres par WP05 a WP08 : tracabilite trop large'
---

# Specification Analysis Report

Mission `back-office-cycle-evenement-01M96NC3` (14e). Charte absente (`.kittify/charter/` inexistant) : regles de
`CLAUDE.md` appliquees (ecarts de securite soumis au porteur, dette nommee, relecture humaine). Aucun fichier de
planification ni de code modifie. Verifie contre le code : `operations.ts` (73 operations : 40 via `get()`/`post()` +
33 litterales), `api-client.ts`, `route.ts` (seuls `GET` et `POST` exportes), `openapi.yaml` (les 14 operations,
`ClosingStep`, `x-roles`), `features/**` et `src/app/**`.

## Constats

| ID | Categorie | Gravite | Emplacement | Resume | Recommandation |
|---|---|---|---|---|---|
| A1 | Incoherence | HIGH | `interfaces.md` §0.6 ; `tasks/WP05` T018, T020 (owned : `events/page.tsx`, `events/[eventId]/page.tsx`) ; `spec.md` FR-016, Edge Cases ; `tasks/WP09` T036 ; `screen-map.json` ORG-01 `nav.profiles` | §0.6 enveloppe « chaque page » dans `OrganizerOnly`. Or `events/page.tsx` et `events/[eventId]/page.tsx` existent et servent aussi PLT, OPE et SUP (`screen-map.json` ORG-01 : profils PLT, OPE, ORG, SUP ; `test/ui/events/events.test.tsx:125` rend `EventDetail` avec `SUPERVISOR` ; `getEvent` et `listEvents` ouverts a ces roles par `x-roles`). Les restreindre retire un acces existant (NFR-006). WP09 dit aussi « autres roles : absentes », faux pour ORG-01. | Preciser : `OrganizerOnly` sur `events/new`, `settings`, `offline`, `closing` seulement ; sur `events/` et `events/[eventId]` seules les nouvelles actions (creation, liens vers reglages, hors ligne, cloture) sont reservees. Corriger §0.6, T018/T020, FR-016, T036 (entrees ORG-01 inchangees pour PLT/OPE/SUP). |
| A2 | Sous-specification | MEDIUM | `tasks/WP06` T023-T025 ; `openapi.yaml` `updateEvent` (l. 8581+) | Le contrat dit : cle d'un autre role = `403` ; cles de deux roles = `422` (deux demandes) ; `DRAFT` = `200`, `LIVE` = `202`, des `CLOSING` = `409` ; cle `status` = `400`. WP06 propose des onglets mixtes et un seul `updateEvent` sans repartir les champs par role. | Ajouter a T023-T025 : champs editables repartis selon le role qui regle la cle, un envoi par role, `status` jamais envoye, lecture seule des `CLOSING`. |
| A3 | Constitution (regle 1/3) | MEDIUM | `interfaces.md` §1 ; `tasks/WP01` T002 ; `plan.md` IC-01 ; `research.md` ; `decisions/index.json` | Plan et recherche ne mentionnent ni `upstream` ni `PATCH`/`PUT` ; seul `interfaces.md` le decrit (« decision du porteur du 06/12/2026 » citee par WP01, aucun DM ne l'enregistre) ; l'ADR n'est ecrit qu'en WP09, apres le code. Technique jugee **coherente et sure** : le navigateur n'envoie que `POST` (`route.ts` n'exporte que `GET`/`POST`), `method: 'POST'` conserve origine, garde d'authentification recente, cle d'idempotence et `hasBody` de `api-client.ts` ; `upstream` n'est lu que par `api-client.ts` ; liste fermee bornee a 87 par test. | Ajouter IC-01 (plan) et R7 (research) pour `upstream` ; faire confirmer l'accord du porteur ; ajouter a `upstream-method.test.ts` l'assertion que `route.ts` n'exporte ni `PATCH` ni `PUT` ; garder la relecture humaine de `operations.ts`, `api-client.ts`, `validate.ts`. |
| A4 | Couverture | MEDIUM | `spec.md` US6, FR-013, SC-001, SC-003 ; `interfaces.md` §2 ; `tasks/WP03`, `WP04` ; `features/sales/sales-list.tsx` | US6/FR-013 citent « contrat » parmi les objets a libeller ; `ObjectType` n'a que 7 types et WP04 exclut les identifiants de contrat ; `pos_id`, `vendor_id`, `media_id`, `wallet_id` restent bruts. SC-003 (« 0 identifiant seul ») est donc inatteignable ; ni SC-001 (< 3 min) ni SC-003 n'ont de test automatise (captures ecrites, non lancees). | Aligner FR-013/US6 sur les 7 types (ou ajouter `contract`/`pos`) ; reformuler SC-003 ; dire que SC-001/SC-003 se verifient a la main sur les captures et le consigner en point ouvert (WP09 T038). |
| A5 | Incoherence | MEDIUM | `data-model.md` (cycle de vie) ; `openapi.yaml` `EventStatus` (DRAFT, LIVE, CLOSING, RECONCILING, SETTLING, CLOSED) et `ClosingStep` ; `tasks/WP08` T034 | Le diagramme n'a que 4 etats (« Ouvert », « EnCloture ») ; le contrat en a 6 et dit que les six etapes se font en `SETTLING`. | Corriger `data-model.md` ; T034 : transitions proposees d'apres `EventStatus` du contrat, piste executable seulement en `SETTLING` (sinon `409` nomme). |
| A6 | Propriete des fichiers | LOW | `tasks/WP09` owned_files ; `test/ui/nav/nav-model.test.ts:186` ; `test/ui/shell/nav-ecritures.test.tsx` | Le reclassement ORG-04/ORG-17 change la barre ; `nav-model.test.ts:186` attend ORG-04 `soon` (dans `test/ui/nav/**`, ok) ; `shell/nav-ecritures.test.tsx` (ORG, `/fr/events`) n'est dans aucun lot. Aucun chevauchement d'`owned_files` constate. | Ajouter ce test aux fichiers de WP09 et citer l'attente ORG-04 changee. |
| A7 | Incoherence | LOW | `tasks/WP08` T033 ; `contracts/bff-operations.md` ; `openapi.yaml` `executeEventClosingStep` | WP08 traite un `202` que le contrat ne declare pas. Traitement defensif sans danger. | Le garder et le signaler comme defensif dans la note. |
| A8 | Ambiguite | LOW | `interfaces.md` §2 `NAME_SOURCES` ; `research.md` R1 | `jurisdiction` → `country_code` n'est pas un nom : « FR · abc12345 ». | Decider : garder `country_code` (le dire) ou ne pas resoudre ce type. |
| A9 | Sous-specification | LOW | `tasks/WP02` T006, T009 ; `spec.md` NFR-007 ; `openapi.yaml` `listUsers` | La reponse `StaffUser` porte e-mail et telephone ; ils arrivent deja au navigateur, WP02 n'ecarte que leur conservation en cache et dans le DOM. `listUsers` est limite par le contrat au perimetre de `ORGANIZER_ADMIN` : les noms hors perimetre restent des identifiants. | Preciser dans NFR-007 que le transit est inchange et que la minimisation porte sur le cache et l'affichage. |
| A10 | Tracabilite | LOW | `tasks/WP01` frontmatter `requirement_refs` | WP01 porte FR-001, 003, 004, 007, 008, 011, 012, 013, livres par WP05 a WP08. | Ne garder que NFR-001, C-001, C-002 (et FR-013 pour `getMerchant`/`listUsers`). |

## Couverture des exigences

| Exigence | Lot(s) | Couverte ? | Remarque |
|---|---|---|---|
| FR-001 | WP05 (T018) | Oui | A1 |
| FR-002 | WP05 (T019) | Oui | |
| FR-003 | WP05 (T020) | Oui | |
| FR-004 | WP06 | Oui | A2 |
| FR-005 | WP06 (ORG-20) | Oui | |
| FR-006 | WP05, WP06, WP07, WP08 | Oui | |
| FR-007, FR-008 | WP07 | Oui | |
| FR-009 a FR-012 | WP08 | Oui | A5 |
| FR-013, FR-014 | WP02, WP03, WP04, WP05 | Partielle | A4 |
| FR-015 | WP09 | Oui | A6 |
| FR-016 | WP05 a WP08 | Oui | A1 |
| FR-017 | WP02 a WP08 | Oui | |
| NFR-001 | WP01 | Oui | bornes 73 puis 87 |
| NFR-002 | WP05 a WP08 | Oui | un test par famille |
| NFR-003, NFR-004 | WP02 (T009) | Oui | |
| NFR-005 | WP02 a WP08 | Oui | |
| NFR-006 | WP03, WP04, WP09 | Partielle | A1 |
| NFR-007 | WP02 (T009) | Oui | A9 |
| C-001 a C-005 | WP01, interfaces §0 | Oui | |
| SC-001 | WP05 | Non automatise | A4 |
| SC-002 | WP08 | Oui | |
| SC-003 | WP02, WP03, WP04, WP09 | Non automatise | A4 |
| SC-004 | WP06, WP08 | Oui | |

## Metriques

- Exigences : 17 FR, 7 NFR, 5 contraintes, 4 SC ; lots : 9 ; sous-taches : 39, toutes rattachees a un lot.
- Couverture FR : 17/17 rattachees (FR-013/014 partielle) ; SC verifiables automatiquement : 2/4.
- Relais : 73 operations aujourd'hui (40 + 33), 14 ajoutees (chemin, methode, roles conformes a `openapi.yaml`), 87 attendues ; `ClosingStep` : six valeurs identiques.
- Constats : 0 critique, 1 haute, 4 moyens, 5 bas.
- Chevauchements d'`owned_files` : aucun. Features existantes sans lot de libelles : aucune (les 16 dossiers de `features/` sont dans WP03, WP04 ou WP05) ; `src/app/**` ne contient que des pages minces sans affichage d'identifiant.
- Ordre et dependances : WP01, WP02, WP03 a WP08, WP09 ; coherents.

## Next Actions

1. Corriger A1 avant l'implementation (`interfaces.md` §0.6, WP05, WP09, FR-016) : sinon NFR-006 est violee.
2. Traiter A2 a A5 dans les prompts de lots, le plan, la recherche et `data-model.md` ; obtenir l'accord du porteur sur `upstream` (A3).
3. Reprendre les constats LOW dans la fiche commune ou les consigner en WP09.
4. Relecture humaine a conserver : `operations.ts`, `validate.ts`, `api-client.ts`, `features/closing/**`, `src/lib/names/**`.
