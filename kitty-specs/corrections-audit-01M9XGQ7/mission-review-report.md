# Rapport de revue post-fusion : `corrections-audit-01M9XGQ7`

**Relecteur** : Claude (agent de revue), lecture seule de la mission fusionnée ; synthèse pour le porteur.
**Date** : 2026-12-16
**Mission** : `corrections-audit-01M9XGQ7` (mission AU, corrections de l'audit UI/UX du back-office, n° 28)
**Base** : `dcf348e14` ; **squash** `ae4b3bdf9` ; **dans `main`** : PR #72, `65f54e630`
**Lots relus** : WP01 à WP19 (19 lots approuvés ; 395 événements de statut ; 8 refus d'un lot (WP01, WP03 ×2, WP06,
WP08, WP11, WP14, WP16), aucun arbitrage, aucune auto-approbation ; 10 transitions avec `force`, toutes de type
artefacts du runtime, voir RISK-6)
**Méthode** : lecture et recherche seulement. Aucun test relancé : les preuves d'exécution sont la matrice
d'acceptation (28/28 « pass »), le passage final du banc d'audit (45 tests, 44 conformes, 1 `fixme`, code de sortie 0,
`RESULTATS.md`) et la CI de la PR #72.

---

## Résultats des contrôles bloquants

- **Contrat** : test du contrat recalé à 608 admissions (`kc_sync_pending`, ADR-381) ; CI de la PR #72 verte.
  **PASS.**
- **Architecture et isolement** : balayages `x-roles-cases` et `backoffice-isolation-cases` recalés sur la mission
  (`merchant-admins.cases.ts`, `lectures-14m.cases.ts`). **PASS.**
- **Bout en bout** : banc Playwright local (31 scénarios, axe-core sans règle désactivée). **PASS**, avec les limites
  nommées (voir RISK-4).
- **Matrice des tickets** : `spec.md` ne cite aucun ticket GitHub. **Sans objet.**

---

## Couverture des exigences (FR par FR)

| Exigence | Preuve principale | Adéquation |
|---|---|---|
| FR-001 reprise de la PR #68 (migrations 0132/0133, renumérotation) | acceptation, CI | ADEQUATE |
| FR-002, FR-003 inviter, renvoyer, retirer (PLT-03, OPE-04, ORG-07) | scénarios CU-02 à CU-04, CU-22 | ADEQUATE |
| FR-002 pour MCH-08 (trois opérations ajoutées au contrat) | `merchant-admins-write.spec.ts`, balayages, MCH-08 au banc | ADEQUATE, mais DRIFT-1 |
| FR-004, FR-005 menu en 7 thèmes, accueil unique | `test/ui/nav/*`, `two-clicks.test.ts` | PARTIAL : SUP-09 à 3 clics (OP-N353) |
| FR-006 connexion perdue, session expirée | CU-25 | ADEQUATE |
| FR-007 à FR-020 écrans (plafonds, terminaux, fiches, redevance, correspondances, lots, journal, lectures) | scénarios CU-05 à CU-20, a11y | ADEQUATE ; limites des scénarios, voir RISK-4 |
| FR-021 lecture des vendeurs par l'organisateur (ADR-377) | `vendors.spec.ts`, `vendors.cases.ts` | ADEQUATE ; règle recopiée (DRIFT-2) |
| FR-022 borne de la réactivation sans session de prestataire (ADR-371) | `tests_au_corrections.sql`, migration `0134` | ADEQUATE |
| FR-023 compte miroir rattrapé (ADR-378, ADR-379) | `staff-mirror-reconcile.spec.ts`, `tests_au_corrections.sql` §5 bis | ADEQUATE |
| FR-024 réactivation rattrapée, marque « à synchroniser » | `user-lifecycle.spec.ts`, `tests_au_corrections.sql` | ADEQUATE ; borne de la pose (RISK-2) |
| FR-025 PIN rejouable après une coupure | `vendor-pin-idempotency.spec.ts`, `vendor-pin-call-replay.spec.ts` | ADEQUATE ; RISK-3 |
| FR-026 liste noire, autorité de débit, guichet | CU-19, rapport d'audit | PARTIAL : le lien de la recherche d'un bracelet vers sa fiche manque (OP-N354) |
| FR-027 carte et branche des maquettes | commit de WP, rapport | ADEQUATE (non revérifié en détail) |
| FR-028 revérification des 31 scénarios | `RESULTATS.md` | ADEQUATE avec limites nommées |
| NFR-001 deux clics | `two-clicks.test.ts` | PARTIAL (SUP-09, OP-N353) |
| NFR-002 axe-core | PLT, OPE, ORG, MCH, SUP : 0 grave ou critique | ADEQUATE ; `a11y-PLT.json` porte d'« autres violations » (RISK-5) |
| NFR-003 cinq langues | `i18n-translations.test.ts` | ADEQUATE |
| NFR-005 cloisonnement | balayages d'isolement | ADEQUATE |
| NFR-006 rattrapage en 2 passes | `staff-mirror-reconcile.spec.ts` | ADEQUATE |
| NFR-007 délai réseau gardé | `terminal-admin-bounds.spec.ts` | ADEQUATE |

---

## Écarts de sécurité : contrôle des règles 1 à 4 du CLAUDE.md

| Écart | ADR | OP | Test qui échoue si la limite s'élargit | Report PRD / PROMPTS | Verdict |
|---|---|---|---|---|---|
| Lecture des vendeurs par l'`ORGANIZER_ADMIN` | ADR-377 | OP-N348 | `vendors.cases.ts` (externe, autre organisateur : 404), `vendors.spec.ts` | PRD §2.10, PROMPTS « Mission AU » | Conforme |
| Recherche par identifiant dans le royaume des terminaux | ADR-378 | OP-N349 | `terminal-admin-bounds.spec.ts` | idem | Conforme |
| `cashless_maint` enregistre un miroir retrouvé | ADR-379 | OP-N350 | `tests_execute_grants.sql` (liste fermée), `tests_au_corrections.sql` | idem | Conforme |
| `MERCHANT_ADMIN` gère les administrateurs du commerçant | ADR-380 | OP-N351 | balayages, `merchant-admins-write.spec.ts` | idem | Conforme |
| Marque « à synchroniser » affichée | ADR-381 | (suite d'OP-N350) | test du contrat (608 admissions) | idem | Conforme (renforcement) |
| `grantRole` pose encore `MERCHANT_ADMIN` sur un interne | ADR-382 | OP-N352 | cas 13 de `merchant-admins-write.spec.ts` | idem | Conforme |
| SUP-09 à 3 clics | (sans objet : navigation) | OP-N353 | `two-clicks.test.ts` | idem | Conforme |
| Pose de la marque sans l'acteur (WP02) | ADR-379 | OP-N350 | `tests_au_corrections.sql` lignes 86 à 102 | idem | Conforme, voir RISK-2 |
| Règle « interne » recopiée dans `vendors.service.ts` | ADR-377 | OP-N348 | `vendors.cases.ts` | idem | Conforme, voir DRIFT-2 |

**Aucun écart de sécurité non consigné trouvé. Aucun constat bloquant.**

**Aucun faux atteignable en production.** `tools/audit-ui/seed-activite.ts` importe des faux de
`apps/api/test` (`FakeIdp`, `startHttpsApp`, `test-terminal`, `media-fixtures`) et de `apps/api/src` (`FakeDeviceCa`),
mais : (1) `apps/api/tsconfig.build.json` n'inclut que `src`, et aucun fichier de `src`, de CI ni de Dockerfile ne
référence `tools/audit-ui` ; (2) le seed lève une erreur si `config.production`, et refuse toute base hors
`cashless_(au|audit)*` (lignes 100 à 104) ; (3) `guards.sh` refuse `NODE_ENV=production` et `BO_ENV=production`, avec une
liste d'autorisation de bases, le Keycloak et les ports du porteur, testé par `guards.test.mjs` ; (4) les faux de
`src` gardent leur refus de production existant (`config.ts` : `fake` refusé en production, `production-guard.spec.ts`).
Le seul manque est RISK-5 : le refus de production du seed n'a pas de test propre.

---

## Écarts au plan et à la spécification

### DRIFT-1 : trois opérations MCH-08 ajoutées au contrat, alors que le plan n'en annonçait aucune
**Gravité** : LOW (consigné). `listMerchantAdmins`, `inviteMerchantAdmin`, `removeMerchantAdmin` et leurs
indicateurs d'action : décision du porteur du 16/12/2026 (ADR-380, OP-N351). Ajout rétrocompatible, test du contrat
recalé. Aucune action.

### DRIFT-2 : règle « commerçant interne » recopiée, et ADR-377 la décrit autrement que le code
**Gravité** : LOW. ADR-377 écrit « au moins une participation `INTERNAL`, aucune `EXTERNAL` ». Le code
(`merchantInScope`, `vendors.service.ts`) et `vendor_admin_allowed` (0128, lignes 289 à 296) n'exigent que
l'absence de participation `EXTERNAL` ; un commerçant sans aucune participation est donc lisible et gérable par
l'organisateur parent. En revanche `merchant-admins.service.ts:160` exige bien une participation `INTERNAL`.
Les deux règles ne sont donc pas identiques entre vendeurs et administrateurs. L'effet est borné (même organisateur,
même prestataire, 404 ailleurs) mais le texte de l'ADR est inexact. Proposition : corriger l'ADR-377 (ou aligner
le code) à la prochaine mission qui factorise la règle (condition déjà consignée : test pgTAP lecture contre
écriture). Voir OP-N356.

### DRIFT-3 : références d'ADR et textes de scénarios
**Gravité** : LOW. (a) `vendor-pin-idempotency.ts` cite ADR-378, qui traite de la recherche par identifiant ; la
décision R-05 n'a pas d'ADR propre (elle figure dans `architecture-notes.md`). (b) Le rapport relève des textes de
scénario périmés : CU-05 (2 étapes au lieu de 4), CU-11 (libellé du refus d'auteur), CU-06 et CU-15 (« en attente de
[nom] » non affiché). Voir OP-N356.

### DRIFT-4 : NFR-001 non tenue pour SUP-09
**Gravité** : LOW, consigné (OP-N353, test qui fige 3 clics).

---

## Risques

### RISK-1 : `cashless_maint` peut rattacher un sujet Keycloak arbitraire à une personne éligible
**Gravité** : MEDIUM, consigné (ADR-379, OP-N350). Borne en base (`staff_mirror_missing_op` : ACTIVE, CASHIER ou
SUPERVISOR, code émis, aucun miroir ; longueur du sujet 1 à 200), liste fermée testée. Pas de contrôle que le sujet
appartient au royaume des terminaux : la vérification est dans le travailleur. **À relire par une personne.**

### RISK-2 : la pose de la marque `kc_sync_pending` ne reçoit pas l'acteur
**Gravité** : LOW, consigné (ADR-379, OP-N350). Le test pgTAP (lignes 98 à 102) fige l'acceptation d'une personne
de la même organisation : il ne tombe pas si la limite s'élargit encore vers un autre prestataire sans session.
Condition de levée écrite : passer `p_actor` à la prochaine migration de `user_reactivate`.

### RISK-3 : idempotence du processus `vendor-pin` gardée en mémoire du processus
**Gravité** : LOW. Le cache `{status, code, scope, expiresAt}` (10 min, 10 000 entrées) ne contient aucun secret
(le code relu le confirme : pas de condensat du corps). Mais avec plusieurs instances du processus ou après un
redémarrage, un rejeu retombe sur le comportement d'avant (essai recompté). Pas d'ADR ni d'OP propre : à consigner
dans OP-N356. **Fichier à faire relire.**

### RISK-4 : scénarios restés partiels au banc
**Gravité** : MEDIUM pour la confiance, sans effet sur le code. CU-28 (`ISSUANCE_COVERAGE_GAP` jamais produite :
accepté par le porteur le 16/12/2026), CU-10 (enrôlement par attestation), CU-13 (blocage par anomalie non joué),
CU-14 (clôture sans versement), CU-21, CU-29, CU-31 ; CU-24 en `fixme` (mission G). Le blocage du règlement par une
anomalie ouverte n'est donc prouvé que par les tests d'intégration. Voir OP-N357.

### RISK-5 : refus de production du seed du banc sans test, `a11y-PLT.json` non résumé
**Gravité** : LOW. `seed-activite.ts` refuse `config.production` mais seul `guards.sh` est testé. Le tableau
d'accessibilité renvoie à `a11y-PLT.json` pour les « autres violations » de PLT sans les chiffrer. Voir OP-N357.

### RISK-6 : 10 transitions `force` dans le journal de statut
**Gravité** : LOW. Cohérent avec la consigne du porteur (`--force` autorisé pour les seuls artefacts du runtime) ;
aucun arbitrage ni auto-approbation. Non vérifié transition par transition.

---

## Défauts de l'application trouvés par le banc et laissés ouverts

| Défaut (RESULTATS.md) | Repris avant cette revue ? | Consignation |
|---|---|---|
| Recherche d'un bracelet sans lien vers sa fiche (SUP-06) | Non (FR-026 demandait ce lien) | OP-N354 |
| « Le solde est insuffisant. » à la confirmation d'un versement, sans consigne | Non | OP-N354 |
| Versement au prestataire : un seul lot à la fois ; lot Wave refusé sans compte Wave au grand livre | Non | OP-N355 |
| Clés brutes dans la fiche d'un profil de législation ; 27 codes d'audit sans libellé | Non (« antérieurs ») | OP-N356 |
| CU-02 pas d'état invité ; CU-06 et CU-15 sans nom attendu ; textes de scénario périmés | Non | OP-N356 |
| UX-047 autorité de débit | Oui (mission « passerelle locale (V2) », Q-E) | déjà rattaché |
| CU-16 calendrier des versements ; CU-21 grand livre de l'app ; CU-24 | Oui (missions F, H, G) | déjà rattachés |

---

## Fichiers à faire relire par une personne

1. `packages/ledger-sql/migrations/0134_audit_corrections.sql` (quatre fonctions `SECURITY DEFINER`, borne de
   `user_reactivate`, déclencheur `app_user_kc_sync_guard`).
2. `packages/ledger-sql/post-roles.sql` (section 0134, droits EXECUTE de `cashless_app` et `cashless_maint`).
3. `apps/api/src/identity/staff-mirror/staff-mirror-reconcile.worker.ts` (sujet rattaché, rejeu de `setEnabled`).
4. `apps/api/src/identity/staff-accounts/terminal-identity.ts` (liste fermée du compte de service Keycloak).
5. `apps/api/src/vendor-pin/vendor-pin-idempotency.ts` (rien de secret gardé, bornes).
6. `apps/api/src/merchants/merchant-admins.service.ts` et `merchant-admins.controller.ts` (nouveau droit, portée).
7. `tools/audit-ui/seed-activite.ts` et `guards.sh` (refus de production, bases permises).

---

## Verdict final

**PASS WITH NOTES.** Les 28 exigences sont couvertes, l'acceptation est 28/28, le contrat et les balayages
d'isolement sont verts, tous les écarts de sécurité ont leur ADR, leur OP, leur test et leur report dans `PRD.md` et
`PROMPTS-A-ENVOYER.md`, et aucun faux n'est atteignable en production. Aucun constat CRITICAL ni HIGH. Les notes :
l'inexactitude d'ADR-377 (DRIFT-2), les défauts du banc laissés sans mission (OP-N354 à OP-N357, consignés par cette
revue, à rattacher à une mission par le porteur) et la relecture humaine des sept fichiers ci-dessus.

## Rappel de rétrospective

`retrospective.yaml` existe dans `kitty-specs/corrections-audit-01M9XGQ7/` (capturé à la fusion,
`0486f09e1`). Vérifier puis lancer `spec-kitty retrospect summary` (avec `LC_ALL=C LANG=C`).
