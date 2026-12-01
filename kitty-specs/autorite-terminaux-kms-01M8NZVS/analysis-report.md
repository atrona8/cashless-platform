---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: autorite-terminaux-kms-01M8NZVS
mission_id: 01M8NZVSQKH6PWSW59CDJTQCAP
generated_at: '2026-11-30T11:28:55.707851+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/autorite-terminaux-kms-01M8NZVS/spec.md
    sha256: d97da167c81bdf0404be7486ed8798bef1083d6720f1f50b312708a74d52b89c
  plan.md:
    path: kitty-specs/autorite-terminaux-kms-01M8NZVS/plan.md
    sha256: a1e08f68f49564a34c323b25758c44a12bbcdf2e0cabe38482201ef4e2aa0fab
  tasks.md:
    path: kitty-specs/autorite-terminaux-kms-01M8NZVS/tasks.md
    sha256: cb603826e0dc556e112d97a91c86c1f8f6bc6b030d1695898bd834191bc5736f
  charter:
    path:
    sha256:
verdict: ready
issue_counts:
  high: 0
  critical: 0
  low: 3
  medium: 3
  info: 0
findings:
- id: U1
  severity: medium
  category: underspecification
  summary: Le test d'architecture « l'API publique n'atteint aucun fichier du service de clés qui donne un port » (architecture.spec.ts l.160-173) interdit kms.module.ts, kms.ports.ts et fake-kms.ts ; la réécriture confiée à WP02 dit « dans le même sens » sans fixer la liste exacte des exemptions.
- id: I1
  severity: medium
  category: inconsistency
  summary: Le corps de WP06 (T026) demande encore de réécrire architecture.spec.ts, passé à WP02 ; seule la section des résolutions le corrige.
- id: U2
  severity: medium
  category: underspecification
  summary: La décision D4 (mode dégradé, états UNVERIFIED et MISMATCH, alarmes, vérification de fond) n'a pas d'exigence dans spec.md ; elle n'existe que dans plan, data-model et interfaces.
- id: I2
  severity: low
  category: inconsistency
  summary: interfaces.md §2 affirme encore que loadConfig reçoit le nom du processus ; §4 le corrige.
- id: I3
  severity: low
  category: inconsistency
  summary: SC-001 lie le démarrage de tag-keys à la levée des adaptateurs réels, alors que tag-keys démarre avec le seul JWKS (interfaces.md §6).
- id: I4
  severity: low
  category: inconsistency
  summary: contracts/ports.md ne cite ni createDeviceSigningKeys ni createSelfSignedAuthority, ajoutés à interfaces.md (qui fait foi).
---

## Specification Analysis Report

Mission `autorite-terminaux-kms-01M8NZVS` (12b-2), analyse du 30/11/2026 sur `spec.md`, `plan.md`, `tasks.md`,
`interfaces.md`, `contracts/` et les huit prompts de lots. Pas de charte Spec Kitty : les règles de `CLAUDE.md`
(écarts de sécurité, aucun faux en production, dette nommée, relecture humaine) servent de référence.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| U1 | Underspecification | MEDIUM | `apps/api/test/unit/architecture.spec.ts` l.160-173 ; `interfaces.md` §8 ; WP02 résolutions | La borne actuelle interdit au public `kms/kms.module.ts`, `kms/kms.ports.ts`, `kms/fake-kms.ts` et tout fichier qui nomme `KmsModule` ou un jeton de port. Avec `createDeviceSigningKms`, le public atteint ces trois fichiers. « Réécrire dans le même sens » laisse l'implémenteur choisir l'étendue de l'assouplissement d'une borne de sécurité. | Consigne pour WP02 : les seules exemptions sont `kms/kms.module.ts`, `kms/kms.ports.ts` et `kms/fake-kms.ts`, et seulement parce qu'ils sont atteints par `device-keys/device-keys.module.ts`. Aucun fichier hors de `kms/` atteint par le public ne nomme `KmsModule` ou un jeton de port (`SIGN_PORT` compris : `device-keys/` utilise le type `SignPort`, jamais le jeton). Le test « le droit de signer n'est atteignable que depuis snapshot-signer » (l.~208) reste inchangé et doit rester vert. |
| I1 | Inconsistency | MEDIUM | `tasks/WP06-garde-essais-bornes.md` T026 (l.~151-180) | Le corps décrit encore la réécriture du test (b), passée à WP02 ; la section « Résolutions » le corrige en fin de fichier. Risque : retouche hors carte. | Ajouter la consigne dans la fiche commune (section « Consignes issues de l'analyse ») : WP06 ne touche pas `architecture.spec.ts`. |
| U2 | Underspecification | MEDIUM | `spec.md` FR-005, FR-009 ; `plan.md` D4 ; `data-model.md` | Le mode dégradé décidé au plan (KMS injoignable au démarrage : démarrage, 503 et alarme ; discordance en fond : 503 et alarme) n'a pas d'exigence testable dans la spec. Il est bien couvert par WP02 (T009) et ses tests. | Pour la relecture et l'acceptation, prendre `data-model.md` (machine d'états) comme critère de D4, et le citer dans la fiche. Pas de changement de spec nécessaire avant l'implémentation. |
| I2 | Inconsistency | LOW | `interfaces.md` §2, puce 2 | La phrase « `loadConfig` reçoit déjà le nom du processus » est fausse ; la clause de repli et §4 font foi. | Laisser ; la fiche le rappelle. |
| I3 | Inconsistency | LOW | `spec.md` SC-001 ; `interfaces.md` §6 | `tag-keys` n'utilise aucun adaptateur à lever : il démarre en production avec le JWKS seul. | WP08 le consigne (déjà prévu) ; mesurer SC-001 sur le processus public. |
| I4 | Inconsistency | LOW | `contracts/ports.md` | Deux fabriques ajoutées à `interfaces.md` absentes du contrat. | `interfaces.md` fait foi ; aucune action. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 autorité réelle | Oui | T011-T012 | WP03 |
| FR-002 règles d'émission inchangées | Oui | T011 | test d'équivalence |
| FR-003 signataire réel | Oui | T017 | WP04 |
| FR-004 vérification locale | Oui | T018 | WP04 |
| FR-005 concordance au démarrage | Oui | T001-T004, T009 | WP01, WP02 |
| FR-006 recouvrement des autorités | Oui | T003, T013, T027 | WP01, WP03, WP06 |
| FR-007 recouvrement des jetons | Oui | T004, T018, T027 | WP01, WP04, WP06 |
| FR-008 une seule clé active | Oui | T003-T004, T008 | WP01, WP02 |
| FR-009 échec propre | Oui | T008, T014, T019 | WP02, WP03, WP04 |
| FR-010 commandes d'essai | Oui | T024 | WP06 |
| FR-011 garde levée service par service | Oui | T012, T018, T025 | WP03, WP04, WP06 |
| FR-012 échéance bornée | Oui | T013 | WP03 |
| FR-013 création des clés | Oui | T029-T031 | WP07 |
| FR-014 consignation de C-006 | Oui | T010, T026, T032 | WP02, WP06, WP08 |
| NFR-001 aucun réseau | Oui | tous, T028 | — |
| NFR-002 coût de vérification | Oui | T020 | WP04 |
| NFR-003 délai d'enrôlement | Oui | T015 | WP03 |
| NFR-004 limite de temps KMS | Oui | T008 | WP02 |
| NFR-005 rien de secret | Oui | T008, T024, T031 | — |
| C-001 à C-007 | Oui | T021-T023 (C-001), T010/T026 (C-006), T032 (C-005, C-007) | — |
| SC-001 à SC-005 | Oui | WP01, WP03, WP04, WP06, WP07, WP08 | mappés au finalize |

**Charter Alignment Issues:** aucune charte Spec Kitty. Règles de `CLAUDE.md` : C-006 soumis au porteur et décidé
avant tout code (D3) ; faux toujours refusés en production (T025, T028) ; dette nommée prévue (OP-N213, ADR-241,
test de borne, reports) ; liste des fichiers à faire relire par une personne prévue (WP08).

**Unmapped Tasks:** aucune.

**Metrics:**

- Total Requirements : 14 FR, 5 NFR, 7 C, 5 SC (31)
- Total Tasks : 34 sous-tâches, 8 lots
- Coverage % : 100 %
- Ambiguity Count : 2 (U1, U2)
- Duplication Count : 0
- Critical Issues Count : 0

### Next Actions

Verdict `ready` : aucun point bloquant. Avant de lancer l'implémentation, reporter U1, I1 et U2 dans la section
« Consignes issues de l'analyse » de `docs/passation-12b-2/fiche-implementation.md` (fichier hors des artefacts
analysés : la reprise ne rend pas ce rapport obsolète).
