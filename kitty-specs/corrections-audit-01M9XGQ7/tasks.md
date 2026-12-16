# Work Packages: Corrections issues de l'audit UI/UX du back-office (mission AU)

**Inputs** : `kitty-specs/corrections-audit-01M9XGQ7/` — `spec.md`, `plan.md`, `research.md`, `data-model.md`,
`contracts/x-roles-vendors.md`, `quickstart.md`, **`interfaces.md` (fait foi entre lots)**.
**Fiche commune** : `docs/passation-AU/fiche-implementation.md` (à lire par chaque implémenteur et relecteur).
**Branche** : planification et fusion sur `feat/corrections-audit`. La reprise de la PR #68 (IC-00) y est déjà
(`85ea7eacc`, relue, tests ciblés verts) : FR-001, FR-013 et FR-006 sont livrés, et vérifiés par WP14.

**Tests** : exigés par la spec (chaque FR a « no-op passable : no » ; NFR-004 et NFR-005 demandent un test par écran
et par opération). Mode accéléré : tests ciblés par lot ; batterie complète par l'orchestrateur avant la PR ; scénarios
Playwright et axe-core en local (WP14, WP15).

**Organisation** :
- Fondations, en parallèle : WP01 (fiches et maquettes), WP02 (base `0134`), WP04 (PIN), WP06 (relais du BFF).
- Serveur : WP03 (comptes Keycloak) après WP02.
- Écrans, après WP06 : WP05 (vendeurs de l'organisateur, seul changement de contrat), WP09 (hors ligne, clôture),
  WP10 (fiches), WP11 (plateforme), WP12 (prestataire), WP13 (terrain) ; WP08 (accueils, réglages) après WP01 et WP09.
- Navigation : WP07, après tous les écrans.
- Revérification : WP14 (banc local, CU-01 à CU-15) puis WP15 (CU-16 à CU-31, accessibilité, rapport, consignation).

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Relevé de la branche `feat/back-office-maquettes-v2` (fichiers absents de `main`, utiles ou non) | WP01 | [P] |
| T002 | Fiches `screens.json` et maquettes de PLT-12, OPE-19, ORG-13b | WP01 | |
| T003 | Fiches des écrans hors maquette et des écrans fondus ou ajoutés (OPE-07, vendeurs ORG) | WP01 | |
| T004 | `carte-ecrans.md` et carte PDF régénérée (UX-042, UX-043) | WP01 | |
| T005 | `user_reactivate` resserré pour un acteur de la plateforme (DRIFT-1) | WP02 | |
| T006 | `kc_sync_pending`, pose et effacement de la marque, `app_user_kc_sync_pending`, `staff_mirror_missing`, remise à zéro à la désactivation | WP02 | |
| T007 | Droits dans `post-roles.sql` (EXECUTE seulement) | WP02 | |
| T008 | pgTAP `tests_au_corrections.sql` et gardes transverses | WP02 | |
| T009 | `findMirrorSubject` ; `bruteForceStatus` retiré ; liste fermée de même taille | WP03 | |
| T010 | Test du délai réseau du royaume des terminaux (RISK-3) | WP03 | [P] |
| T011 | `staff-mirror.ts` : plus d'erreur avalée, `409` → recherche puis enregistrement | WP03 | |
| T012 | Travailleur de rapprochement : miroirs manquants et réactivations à propager | WP03 | |
| T013 | `user-lifecycle.service.ts` : marque à l'échec ; code d'audit `USER_KC_SYNC_RECOVERED` | WP03 | |
| T014 | Tests d'intégration : pannes simulées rattrapées en deux passes au plus | WP03 | |
| T015 | Processus `vendor-pin` : résultat gardé par clé d'idempotence, sans PIN | WP04 | |
| T016 | Client de l'API : clé par opération, un seul rejeu, `503` | WP04 | |
| T017 | Tests : coupure simulée, rejeu sans essai compté, aucun PIN gardé | WP04 | |
| T018 | Contrat : `x-roles` de `listVendors` et `getVendor`, références, types et rôles générés | WP05 | |
| T019 | API : borne de l'`ORGANIZER_ADMIN` sur la lecture des vendeurs, `404` sans oracle | WP05 | |
| T020 | Tests de l'API : `x-roles`, isolement, `vendors.spec.ts` | WP05 | |
| T021 | Écran des vendeurs pour l'organisateur et fiche d'un vendeur (`getVendor`) | WP05 | |
| T022 | Tests d'interface et textes en cinq langues des vendeurs | WP05 | |
| T023 | Relais des lectures du §1 | WP06 | |
| T024 | Relais des écritures du §1 (PATCH, PUT, DELETE, corps `csv` et `none`) | WP06 | |
| T025 | `textParams` (fabricant, modèle) et leurs refus | WP06 | |
| T026 | `added-au.ts` et tests du relais | WP06 | |
| T027 | Cas d'isolement des opérations nouvellement servies (NFR-005) | WP06 | |
| T028 | `screen-map.json` : écrans ajoutés, fondus et routes nouvelles | WP07 | |
| T029 | Sept thèmes dans le même ordre pour tous les rôles ; PLT-09 au menu | WP07 | |
| T030 | Test : aucune route sans entrée de menu ni lien entrant | WP07 | |
| T031 | Test : chaque tâche fréquente en deux clics au plus | WP07 | |
| T032 | Un seul accueil par rôle (BO-01 fondu) | WP08 | |
| T033 | Configuration à trois niveaux fondue dans PLT-05, OPE-07 (nouvelle page) et ORG-04 | WP08 | |
| T034 | BO-16 fondu dans ORG-20 ; « Prestataires de paiement » | WP08 | |
| T035 | Poste du superviseur : lien vers la sortie de liste noire (Q-C) | WP08 | [P] |
| T036 | Message de `APP_USE_NOT_ALLOWED` en cinq langues | WP08 | [P] |
| T037 | Redirections des anciennes routes et tests | WP08 | |
| T038 | Panneau du plafond hors ligne du prestataire (`setOfflineCeiling`, `202`) | WP09 | |
| T039 | Politique hors ligne de l'organisateur (`setOrganizerOfflinePolicy`, `202`) | WP09 | |
| T040 | Clôture : terminaux à remonter vérifiés avant la demande de règlement | WP09 | |
| T041 | Tests d'états et textes | WP09 | |
| T042 | Fiche du prestataire modifiable (`updateOperator`) | WP10 | |
| T043 | Fiche de l'organisateur modifiable (`updateOrganizer`) | WP10 | |
| T044 | Fiche du commerçant modifiable (`updateMerchant`) | WP10 | |
| T045 | Participation : détail et modification (`getParticipation`, `updateParticipation`, `202`) | WP10 | |
| T046 | Point de vente : détail et renommage (`getPointOfSale`, `renamePointOfSale`) | WP10 | |
| T047 | MCH-08 : transféré à WP16 (T071 à T079), décision du porteur du 16/12/2026 | WP16 | |
| T048 | PLT-12 : règles de redevance (liste, création, remplacement) | WP11 | |
| T049 | PLT-07 : détail d'une ligne de redevance ; justificatif masqué (A10) | WP11 | |
| T050 | BO-05 : ajouter, modifier, retirer un modèle de téléphone | WP11 | |
| T051 | Tests d'états et textes de la plateforme | WP11 | |
| T052 | OPE-19 : correspondances comptables (versions, création) | WP12 | |
| T053 | OPE-08 : relance d'un travail de clé, contrôles quotidiens | WP12 | |
| T054 | OPE-09 : justificatif du versement unique | WP12 | |
| T055 | OPE-12 : lecture seule annoncée (A9) | WP12 | [P] |
| T056 | Tests d'états et textes du prestataire | WP12 | |
| T057 | ORG-13b : modifier un lot, commander les codes (secret, A11) | WP13 | |
| T058 | ORG-13b : importer les associations, rattrapage du préchargement | WP13 | |
| T059 | SUP-04 : résultat de l'import de journal | WP13 | |
| T060 | Détails d'un paiement et d'une recharge PSP | WP13 | |
| T061 | Tests d'états et textes du terrain | WP13 | |
| T062 | `tools/audit-ui/run-scenarios.sh` : pile locale, base recréée, Keycloak dédié | WP14 | |
| T063 | Semis : deux comptes par rôle, données des scénarios | WP14 | |
| T064 | Support Playwright commun (`e2e/audit/support.ts`) | WP14 | |
| T065 | Scénarios CU-01 à CU-15 | WP14 | |
| T066 | Scénarios CU-16 à CU-31 | WP15 | |
| T067 | axe-core sur tous les écrans servis (`e2e/a11y/ecrans-au.spec.ts`) | WP15 | |
| T068 | Passage complet, résultats et captures dans `docs/audit-ui-ux/` | WP15 | |
| T069 | Rapport d'audit : chaque UX-nnn levé ou rattaché ; décisions Q-C, Q-E, Q-G | WP15 | |
| T070 | Consignation : ADR, OP, libellés d'audit, `consignation-au.spec.ts` | WP15 | |
| T071 | Contrat : `inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin`, `MerchantAdmin` étendu ; fichiers dérivés | WP16 | |
| T072 | Briques de `UsersService` réutilisées (aucune règle recopiée) | WP16 | |
| T073 | API des administrateurs du commerçant (portée, réauth, idempotence, dernier administrateur) | WP16 | |
| T074 | Tests de l'API (écriture, concurrence, `404` sans oracle) | WP16 | |
| T075 | Balayages `x-roles` et isolement | WP16 | |
| T076 | Relais du back-office (trois opérations) | WP16 | |
| T077 | Écran MCH-08 : inviter, relancer, retirer | WP16 | |
| T078 | Tests d'interface et textes (cinq langues) | WP16 | |
| T079 | Revérifications, mutations, note du lot | WP16 | |
| T080 | Lien d'invitation expiré ou altéré : message qui dit quoi faire (thème Keycloak, cinq langues), CU-03 strict (porteur, 16/12) | WP15 | |
| T081 | MCH-06 : modifier un article (`updateCatalogItem`) | WP17 | |
| T082 | MCH-06 : consulter une version passée (`getCatalogVersion`) | WP17 | |
| T083 | Colonne Taxe : gabarit `{pct}` rempli | WP17 | |
| T084 | Focus rendu après fermeture du dialogue d'OPE-13 | WP17 | |
| T085 | Profil de législation : libellés au lieu des clés brutes | WP17 | |
| T086 | Contrat : `StaffUser.kc_sync_pending` (lecture seule, ADR-381) | WP18 | |
| T087 | API : valeur réelle, portée inchangée, `404` sans oracle | WP18 | |
| T088 | Back-office : marque « À synchroniser » dans la fiche, cinq langues | WP18 | |
| T089 | Consignation : ADR-381, A8 levé | WP18 | |
| T090 | Activité au banc par les vrais chemins (terminal, ventes, caisse, liste noire, KYC, versement) | WP19 | |
| T091 | Scénarios partiels de WP15 joués de bout en bout | WP19 | |
| T092 | Passage final complet avec accessibilité, sans `test.fail` de défaut corrigé | WP19 | |
| T093 | Rapport et consignation mis à jour | WP19 | |

---

## Phase 1 — Fondations

### WP01 — Fiches d'écran, maquettes, carte et branche v2 (`WP01-fiches-maquettes.md`)

- **Goal** : chaque écran nouveau a sa fiche et sa maquette avant son code (C-006) ; les écrans hors maquette sont
  décrits ; la carte est à jour ; la branche v2 peut être fermée sans rien perdre (FR-027).
- **Priority** : P1 (bloque WP08, WP11, WP12, WP13). **Independent test** : `screens.json` valide (schéma existant),
  fiches présentes pour PLT-12, OPE-19, ORG-13b ; relevé de branche écrit.
- **Subtasks** : T001, T002, T003, T004.
- **Dependencies** : aucune. **Parallel** : avec WP02, WP04, WP06.
- **Risks** : perdre une maquette utile en fermant la branche (relevé d'abord ; la fermeture est faite par
  l'orchestrateur après accord du porteur).
- **Estimated prompt** : ~150 lignes.

### WP02 — Base : migration `0134` (`WP02-base-0134.md`)

- **Goal** : borne d'ADR-371 tenue en base sans session de prestataire (FR-022) ; marque « à synchroniser » (FR-024).
- **Priority** : P1. **Independent test** : `tests_au_corrections.sql` (DRIFT-1 sans `app.operator_id`, marque posée,
  effacée, refusée hors prestataire, effacée à la désactivation).
- **Subtasks** : T005, T006, T007, T008.
- **Dependencies** : aucune. **Parallel** : avec WP01, WP04, WP06.
- **Risks** : nommer un rôle dans la migration ; droit direct sur la colonne ; `user_reactivate` plus large qu'avant.
- **Estimated prompt** : ~160 lignes.

### WP04 — PIN des vendeurs cohérent après une coupure (`WP04-pin-idempotent.md`)

- **Goal** : FR-025 (RISK-4).
- **Priority** : P2. **Independent test** : coupure simulée à 2 s, le rejeu rend le résultat gardé sans compter
  d'essai ; aucune structure gardée ne contient de PIN.
- **Subtasks** : T015, T016, T017.
- **Dependencies** : aucune. **Parallel** : avec WP01, WP02, WP06.
- **Risks** : garder un PIN ou une empreinte ; rejouer sans la même clé ; compter deux essais.
- **Estimated prompt** : ~150 lignes.

### WP06 — Relais du BFF pour toutes les opérations servies par AU (`WP06-relais-bff.md`)

- **Goal** : les 25 opérations du §1 d'`interfaces.md` passent par le relais, avec les bonnes gardes (A2) ; NFR-005.
- **Priority** : P1 (bloque tous les écrans). **Independent test** : `test/server/bff/*` verts avec `added-au.ts` ;
  refus des paramètres texte invalides.
- **Subtasks** : T023, T024, T025, T026, T027.
- **Dependencies** : aucune. **Parallel** : avec WP01, WP02, WP04.
- **Risks** : élargir la liste fermée hors §1 ; paramètre texte qui ouvre un autre chemin de l'API (fichier à faire
  relire par une personne).
- **Estimated prompt** : ~180 lignes.

## Phase 2 — Serveur

### WP03 — Comptes Keycloak rattrapés et délai réseau garanti (`WP03-comptes-keycloak.md`)

- **Goal** : FR-023 (RISK-1), FR-024 (RISK-2), NFR-006, NFR-007 (RISK-3).
- **Priority** : P2. **Independent test** : pannes simulées rattrapées en deux passes ; le test du délai échoue si
  `timeout` disparaît ; liste fermée de même taille.
- **Subtasks** : T009, T010, T011, T012, T013, T014.
- **Dependencies** : WP02.
- **Risks** : action Keycloak hors liste fermée ; erreur encore avalée ; rattrapage qui réactive un compte désactivé
  entre-temps.
- **Estimated prompt** : ~200 lignes.

## Phase 3 — Écrans

### WP05 — Vendeurs pour l'organisateur (`WP05-vendeurs-organisateur.md`)

- **Goal** : FR-021 (DRIFT-2, ADR-377, OP-N348) et le détail d'un vendeur (FR-020).
- **Priority** : P2. **Independent test** : liste et fiche réussies pour un commerçant interne ; `404` identique à
  l'inexistant pour un commerçant externe ou un autre organisateur.
- **Subtasks** : T018, T019, T020, T021, T022.
- **Dependencies** : WP06.
- **Risks** : droit plus large que les écritures ; oracle par le code ou le corps ; contrat modifié au-delà des deux
  `x-roles`.
- **Estimated prompt** : ~190 lignes.

### WP09 — Réglages hors ligne et clôture (`WP09-hors-ligne-cloture.md`)

- **Goal** : FR-007, FR-008 (UX-015, UX-019).
- **Priority** : P1. **Independent test** : `202` affiché comme demande en attente ; terminaux à remonter visibles
  avant la demande de règlement.
- **Subtasks** : T038, T039, T040, T041.
- **Dependencies** : WP06.
- **Risks** : présenter un `202` comme appliqué ; doublon avec le bloc déjà livré par AU-1.
- **Estimated prompt** : ~160 lignes.

### WP08 — Un seul accueil et un seul endroit par réglage (`WP08-accueils-reglages.md`)

- **Goal** : FR-005, FR-011, FR-026 (lien du superviseur) ; textes communs (A12).
- **Priority** : P2. **Independent test** : `/[locale]` mène à l'accueil du rôle ; anciennes routes de configuration
  redirigées ; message de `APP_USE_NOT_ALLOWED` dans les cinq langues.
- **Subtasks** : T032, T033, T034, T035, T036, T037.
- **Dependencies** : WP01, WP09.
- **Risks** : un e2e existant qui cherche un lien par son texte ; un réglage perdu à la fusion.
- **Estimated prompt** : ~200 lignes.

### WP10 — Fiches modifiables et administrateurs du commerçant (`WP10-fiches-modifiables.md`)

- **Goal** : FR-012, FR-020 (participation, point de vente), reste de FR-002/FR-003 (MCH-08).
- **Priority** : P1. **Independent test** : pour chaque écriture, un essai réussi au bon rôle, un refusé à un autre
  rôle, un refusé chez un autre prestataire ou organisateur (récit 3).
- **Subtasks** : T042, T043, T044, T045, T046 (T047 transféré à WP16 le 16/12/2026).
- **Dependencies** : WP06.
- **Risks** : champ modifiable hors schéma ; `409` qui écrase ; dernier administrateur retiré sans avertissement.
- **Estimated prompt** : ~210 lignes.

### WP11 — Plateforme : redevance et modèles de téléphone (`WP11-plateforme.md`)

- **Goal** : FR-014 (UX-016), FR-017 (UX-020).
- **Priority** : P2. **Independent test** : règle créée ; `409` d'une règle en vigueur → proposition de remplacement ;
  modèle ajouté, modifié, retiré.
- **Subtasks** : T048, T049, T050, T051.
- **Dependencies** : WP01, WP06.
- **Risks** : règle à deux ajoutée (hors périmètre) ; justificatif affiché à la plateforme (A10).
- **Estimated prompt** : ~170 lignes.

### WP12 — Prestataire : comptes, clés, justificatif, grand livre de l'app (`WP12-prestataire.md`)

- **Goal** : FR-009, FR-010, FR-015, FR-018 (UX-017, UX-021, UX-023, UX-024).
- **Priority** : P2. **Independent test** : version de correspondances créée ; travail de clé relancé ; justificatif
  ouvert depuis OPE-09 ; OPE-12 annonce la mission H.
- **Subtasks** : T052, T053, T054, T055, T056.
- **Dependencies** : WP01, WP06.
- **Risks** : action du grand livre codée sans opération au contrat ; écriture de correspondances par l'organisateur.
- **Estimated prompt** : ~180 lignes.

### WP13 — Terrain : lots, import de journal, détails (`WP13-terrain.md`)

- **Goal** : FR-016, FR-019, FR-020 (paiement, recharge PSP) (UX-018, UX-022, UX-046).
- **Priority** : P2. **Independent test** : codes commandés une fois (second appel `409`), fichier téléchargé et
  oublié ; import CSV avec lignes refusées listées ; rattrapage relancé tant que `processed` > 0.
- **Subtasks** : T057, T058, T059, T060, T061.
- **Dependencies** : WP01, WP06.
- **Risks** : code de rattachement gardé dans le navigateur (A11) ; boucle de rattrapage sans fin.
- **Estimated prompt** : ~190 lignes.

### WP16 — Administrateurs du commerçant par le `MERCHANT_ADMIN` (`WP16-admins-commercant.md`)

- **Goal** : reste de FR-002/FR-003 (MCH-08) ; ajouté le 16/12/2026 par décision du porteur (ADR-380, OP-N351).
- **Priority** : P1. **Independent test** : inviter, relancer, retirer dans son commerçant ; `404` identique ailleurs ;
  dernier administrateur protégé sous concurrence.
- **Subtasks** : T071, T072, T073, T074, T075, T076, T077, T078, T079.
- **Dependencies** : WP05, WP06, WP10.
- **Risks** : portée élargie ; oracle d'existence de compte (accepté, message neutre) ; course sur le dernier administrateur.
- **Estimated prompt** : ~300 lignes.

## Phase 4 — Navigation

### WP07 — Menu et navigation (`WP07-navigation.md`)

- **Goal** : FR-004 (reste), NFR-001, SC-003.
- **Priority** : P1. **Independent test** : test des routes sans entrée ; test des deux clics.
- **Subtasks** : T028, T029, T030, T031.
- **Dependencies** : WP05, WP08, WP10, WP11, WP12, WP13, WP16.
- **Risks** : thèmes qui divergent selon le rôle ; entrée vers une route qui n'existe plus.
- **Estimated prompt** : ~160 lignes.

## Phase 5 — Revérification et consignation

### WP14 — Banc local et scénarios CU-01 à CU-15 (`WP14-banc-scenarios-1.md`)

- **Goal** : FR-028 (première moitié), preuves de FR-001, FR-006, FR-013 ; SC-001.
- **Priority** : P1. **Independent test** : `run-scenarios.sh` monte la pile seule et joue CU-01 à CU-15 avec deux
  comptes par rôle.
- **Subtasks** : T062, T063, T064, T065.
- **Dependencies** : WP02, WP03, WP04, WP07, WP09.
- **Risks** : pile locale lourde ; données semées qui se recouvrent ; toucher au Keycloak partagé.
- **Estimated prompt** : ~190 lignes.

### WP15 — Scénarios CU-16 à CU-31, accessibilité, rapport, consignation (`WP15-scenarios-2-rapport.md`)

- **Goal** : FR-028 (seconde moitié), NFR-002, SC-001, SC-002, SC-004, SC-005, SC-006 ; FR-026 (texte du rapport) ;
  consignation (A13).
- **Priority** : P1. **Independent test** : 31 scénarios verts ; 0 violation grave ou critique ; chaque UX-nnn levé ou
  rattaché ; `consignation-au.spec.ts` vert.
- **Subtasks** : T066, T067, T068, T069, T070, T080.
- **Dependencies** : WP14.
- **Risks** : rapport qui déclare levé un défaut sans preuve ; écart de sécurité non consigné (constat bloquant).
- **Estimated prompt** : ~190 lignes.

### WP17 — Défauts du back-office du passage complet (`WP17-defauts-back-office.md`)

- **Goal** : FR-002 (MCH-06), FR-028, NFR-002, NFR-004 ; ajouté le 16/12/2026 par décision du porteur (les quatre défauts de WP15 corrigés dans AU).
- **Priority** : P1. **Independent test** : un test d'interface par défaut, rouge avant le code ; OPE-13 sans `test.fail` en accessibilité.
- **Subtasks** : T081, T082, T083, T084, T085.
- **Dependencies** : WP15.
- **Risks** : bouton affiché hors droit ; retouches hors carte sur des lots approuvés (justifiées).
- **Estimated prompt** : ~100 lignes.

### WP18 — Marque « à synchroniser » dans la fiche (`WP18-marque-a-synchroniser.md`)

- **Goal** : FR-024 (question A8 tranchée le 16/12/2026 : afficher), exception A16 au contrat (ADR-381).
- **Priority** : P2. **Independent test** : réactivation non répercutée → marque visible ; après rattrapage → absente ; hors portée → `404`.
- **Subtasks** : T086, T087, T088, T089.
- **Dependencies** : WP15.
- **Risks** : clé de plus dans `StaffUser` ; droit de base nécessaire (arrêt et signalement).
- **Estimated prompt** : ~100 lignes.

### WP19 — Banc avec activité réelle, passage final (`WP19-banc-activite-passage-final.md`)

- **Goal** : FR-028, SC-001, SC-004, SC-005 (décision du porteur du 16/12/2026 : scénarios partiels joués de bout en bout dans AU).
- **Priority** : P1. **Independent test** : passage final complet vert, scénarios partiels de WP15 complets (hors F, G, H).
- **Subtasks** : T090, T091, T092, T093.
- **Dependencies** : WP15, WP17, WP18.
- **Risks** : activité écrite hors des vrais chemins ; faux atteignable hors du banc ; secret dans un rapport.
- **Estimated prompt** : ~100 lignes.

## Parallélisme et chemin critique

- Départ simultané : WP01, WP02, WP04, WP06.
- Après WP06 : WP05, WP09, WP10, WP11 (+WP01), WP12 (+WP01), WP13 (+WP01). Après WP02 : WP03. Après WP01 et WP09 : WP08.
- Après WP05, WP06 et WP10 : WP16 (ajouté le 16/12/2026).
- Après WP15 : WP17 et WP18 en parallèle, puis WP19 (ajoutés le 16/12/2026, décisions du porteur).
- Chemin critique : WP06 → WP13 → WP07 → WP14 → WP15 ; WP16 → WP07. Trois sessions au plus en parallèle (base partagée).
- **MVP** : WP06 puis WP09 et WP10 (tâches impossibles de l'audit : plafond hors ligne, fiches).
