# Audit UI et UX du back-office Xaamga

Date : 11 décembre 2026. Audit en lecture seule : aucun code, aucune maquette modifiés.

## Revérification du 16 décembre 2026 (mission AU, lot WP15)

Cette section remplace la « Limite principale » ci-dessous : **les 31 scénarios ont été joués** dans l'application, sur une pile locale dédiée (banc `tools/audit-ui/run-scenarios.sh`), avec deux comptes par rôle ; l'accessibilité des routes servies a été contrôlée par axe-core. Détail, captures et fichiers JSON : [`resultats-2026-12-16/`](resultats-2026-12-16/RESULTATS.md).

- **Passage complet, en série : 45 tests, 44 conformes à l'attendu, 1 `fixme`, 0 échec.** CU-24 (rappels et escalade de la clôture) est marqué `fixme` : mission G. Plusieurs scénarios sont joués **à vide** faute de vente, terminal, caisse ou versement au banc (CU-16, CU-18, CU-19, CU-26, CU-27, CU-28, CU-31) : ils ne sont pas déclarés réussis de bout en bout.
- **Accessibilité : 89 pages analysées, 0 violation grave ou critique, aucune règle désactivée.** Défaut noté : au clavier, la fenêtre « Retirer ce rôle » d'OPE-13 ne rend pas le focus au bouton à sa fermeture (lot WP12).
- **Défauts de l'application trouvés par les scénarios** (non corrigés ici) : MCH-06 ne permet pas de modifier un article ni de lire une version passée du catalogue (UX-013 en partie) ; la colonne Taxe de MCH-06 affiche « {pct} % » ; clés techniques brutes dans la fiche d'un profil de législation ; 27 codes d'audit sans libellé.
- **Décisions écrites (FR-026, C-007)** : Q-C, fusion gardée avec le lien du poste du superviseur vers la sortie de liste noire ; Q-E, l'autorité de débit est hors V1 et hors back-office ; Q-G, le guichet se tient au terminal seulement ; règle de redevance : par le contrat (PLT-12, remplacement) ; FCFA gardé (UX-048 clos) ; branche `feat/back-office-maquettes-v2` fermée après le relevé de `docs/maquettes-backoffice-v2/RELEVE_BRANCHE_V2.md`.
- **Chaque défaut ci-dessous porte son statut « Statut après AU »** : levé avec sa preuve, ou rattaché à une mission nommée. UX-013 est **levé** (WP17, preuve CU-20) ; UX-047 est rattaché à la mission « passerelle locale (V2) ».

### Opérations « écran à créer ou compléter » du §4.1 : appel dans l'interface ou décision

Sur 38 opérations de cette catégorie, 35 ont un appel dans `apps/back-office/src/features/` (vérifié par recherche du nom d'opération : un fichier cité par opération dans le tableau ci-dessous), `getDebitAuthority` et `requestDebitAuthorityChange` sont **hors back-office** (décision Q-E, mission ultérieure), et `getCatalogVersion` n'a aucun appel : lecture d'une version passée du catalogue non offerte, soumise au porteur (UX-013).

| Opération | Défaut | Appel dans l'interface ou décision |
|---|---|---|
| getEventDeviceSyncStatus | UX-019 | `features/closing/device-sync.tsx` |
| getPayment | UX-046 | `features/sales/payment-card.tsx` |
| getVendor | UX-046 | `features/vendors/vendor-detail.tsx` |
| getPspTopup | UX-046 | `features/anomalies/psp-topup-link.tsx` |
| getOperatorPayoutJustification | UX-023 | `features/payouts/justification-panel.tsx` |
| getRoyaltyLine | UX-016 | `features/royalty/royalty-screen.tsx` |
| getDeviceJournalImport | UX-022 | `features/devices/journal-import.tsx` |
| getOfflineCeiling | UX-015 | `features/offline-policy/level-panel.tsx` |
| setOfflineCeiling | UX-015 | `features/offline-policy/level-panel.tsx` |
| getOrganizerOfflinePolicy | UX-015 | `features/offline-policy/organizer-policy-panel.tsx` |
| setOrganizerOfflinePolicy | UX-015 | `features/offline-policy/organizer-policy-panel.tsx` |
| getDebitAuthority | UX-047 | décision Q-E : hors back-office (mission ultérieure) |
| requestDebitAuthorityChange | UX-047 | décision Q-E : hors back-office (mission ultérieure) |
| getUser | UX-045 | `features/staff/staff-screen.tsx` |
| disableUser | UX-045 | `features/staff/user-actions.tsx` |
| updateOperator | UX-014 | `features/operators/edit-operator-dialog.tsx` |
| listPlatformFeeRules | UX-016 | `features/platform-fee-rules/fee-rules-screen.tsx` |
| createPlatformFeeRule | UX-016 | `features/platform-fee-rules/fee-rules-screen.tsx` |
| updateOrganizer | UX-014 | `features/organizers/organizer-detail.tsx` |
| updateMerchant | UX-014 | `features/merchants/edit-merchant-dialog.tsx` |
| getParticipation | UX-046 | `features/events/participation-detail.tsx` |
| updateParticipation | UX-014 | `features/events/participation-detail.tsx` |
| getPointOfSale | UX-046 | `features/merchants/pos-detail.tsx` |
| renamePointOfSale | UX-014 | `features/merchants/pos-detail.tsx` |
| updateCatalogCategory | UX-013 | `features/merchants/catalog-panel.tsx` |
| updateCatalogItem | UX-013 | `features/merchants/catalog-panel.tsx` |
| getCatalogVersion | UX-013 | aucun appel : décision à prendre par le porteur |
| setCatalogPolicy | UX-013 | `features/merchants/catalog-panel.tsx` |
| retryTagKeyJob | UX-021 | `features/tag-keys/tag-key-jobs.tsx` |
| listTagKeyCheckRuns | UX-021 | `features/tag-keys/tag-key-checks.tsx` |
| updateMediaBatch | UX-018 | `features/media-batches/batch-edit-dialog.tsx` |
| issueClaimCodeOrder | UX-018 | `features/media-batches/claim-codes.tsx` |
| importClaimCodeAssociations | UX-018 | `features/media-batches/claim-associations.tsx` |
| catchUpBatchPreload | UX-018 | `features/media-batches/preload-catchup.tsx` |
| listAccountMappings | UX-017 | `features/account-mappings/account-mappings-screen.tsx` |
| createAccountMappingVersion | UX-017 | `features/account-mappings/account-mappings-screen.tsx` |
| upsertPhoneModel | UX-020 | `features/phone-models/phone-models-screen.tsx` |
| deletePhoneModel | UX-020 | `features/phone-models/phone-models-screen.tsx` |

---

## Limite principale, à lire d'abord

**Aucun parcours n'a été joué dans l'application.** Le prompt laissait entre crochets l'adresse de test et les comptes. Le démarrage local est impossible ici (pas de démon Docker pour le serveur d'identité Keycloak, pas de base PostgreSQL de test). L'audit est donc une **lecture du code** : carte des écrans, modèle de navigation, contrat OpenAPI, composants, tests. Conséquences :
- aucun cas d'usage n'est `REUSSI` ; ceux dont le chemin existe dans le code sont `NON_VERIFIABLE` (à rejouer avec `SCENARIOS_TEST.md`) ;
- `BLOQUE` signifie ici : le code prouve qu'une étape n'a pas d'interface (preuve = fichier et ligne) ;
- aucune capture : `captures/` est vide. Les captures de démonstration du dépôt (`docs/maquettes-backoffice-v2/captures-14*`) ne sont pas des preuves de cet audit ;
- les chemins de clics, états visuels, contrastes, focus clavier et textes à l'écran ne sont pas vérifiés.

## Les deux branches

| Branche | Commit | Contenu | Rôle dans l'audit |
|---|---|---|---|
| `main` | 5f364fc, 11/12/2026 (PR #64), un seul commit | 77 pages, 91 écrans dans la carte (84 servis, 7 partiels), 74 fiches dans `screens.json`, `CORRECTIONS_UX_v2.1.md` | **Référence de l'audit** |
| `feat/back-office-maquettes-v2` | f82debc, 6/12/2026 | 24 pages, 75 écrans dans la carte (13 servis, 22 partiels, 40 manquants) | Obsolète : **non fusionnée** dans `main` (vérifié par `git merge-base`) et très en retrait |

Le précédent audit (7 décembre : « 40 écrans sur 62 non codés ») décrit la branche, pas `main`. Sur `main`, **les 40 écrans sont codés** ; ses constats B1, B3, B5, M1 à M3, M5 et Q4 (en partie) sont levés. Voir §« Ce qui a changé depuis le 7 décembre ».

## 1. Résumé

- **Cas d'usage : 31.** `REUSSI` 0 · `REUSSI_AVEC_DEFAUTS` 0 · `BLOQUE` 5 · `NON_VERIFIABLE` 26.
- **Défauts : 33.** Bloquants 4 · Majeurs 20 · Mineurs 9.
- **Contrat :** 228 opérations ouvertes au back-office ; **52 sans aucun écran** (dont une partie sert aux terminaux).
- **Les 5 défauts les plus graves :**
  1. UX-001 : la plateforme ne peut pas inviter le premier administrateur d'un prestataire (fiche PLT-03).
  2. UX-002 : le prestataire ne peut pas inviter ni retirer les administrateurs d'un organisateur (OPE-04, décision Q1 non réalisée).
  3. UX-003 : l'organisateur ne peut pas inviter le premier administrateur d'un commerçant (ORG-07).
  4. UX-004 : le commerçant ne peut ni inviter ni retirer ses administrateurs (MCH-08 en lecture seule ; contrat qui refuse encore le rôle, Q4 incomplète).
  5. UX-025 et UX-026 : menus fourre-tout et doublons (19 entrées dans un groupe sans titre pour le prestataire).
- **Pourquoi les quatre premiers sont bloquants :** la chaîne d'invitation (§3 du prompt) est coupée à trois maillons sur quatre. Sans administrateurs d'organisateur, aucun passage à deux (`EVENT_GO_LIVE`, `EVENT_SETTLE`, `EVENT_CLOSE`) ne peut être validé.
- **Bonne nouvelle :** les autres maillons existent et les 3 passages d'étape à deux, les versements, la supervision et les approbations sont codés et testés (tests d'interface et e2e).

## 2. Tableau des cas d'usage

Résultat établi par lecture du code, pas par parcours réel (voir limite).

| CU | Cas | Rôle(s) | Résultat | Étape de blocage | Défauts |
|---|---|---|---|---|---|
| CU-01 | Créer le prestataire | PLATFORM_ADMIN | NON_VERIFIABLE | — | — |
| CU-02 | Inviter l'administrateur du prestataire | PLATFORM_ADMIN | BLOQUE | 1 : fiche PLT-03 | UX-001 |
| CU-03 | Activer le compte (invitation 72 h) | invité | NON_VERIFIABLE | — | UX-012 |
| CU-04 | Inviter deux administrateurs d'organisateur | OPERATOR_ADMIN x2 | BLOQUE | 1 : fiche OPE-04 | UX-002 |
| CU-05 | Créer l'événement | ORGANIZER_ADMIN | NON_VERIFIABLE | — | — |
| CU-06 | Régler l'événement | ORGANIZER_ADMIN x2 | NON_VERIFIABLE | — | UX-015 |
| CU-07 | Ajouter commerçants, points de vente, 1er administrateur | ORGANIZER_ADMIN | BLOQUE | invitation du 1er administrateur | UX-003 |
| CU-08 | Créer superviseurs et caissiers | ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-029 |
| CU-09 | Gérer vendeurs et administrateurs du commerçant | MERCHANT_ADMIN | BLOQUE | administrateurs : lecture seule | UX-004 |
| CU-10 | Enrôler les terminaux | ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-027 |
| CU-11 | Brouillon vers En cours (à deux) | ORGANIZER_ADMIN x2 | NON_VERIFIABLE | — | UX-019 |
| CU-12 | En cours vers Fin des ventes puis Rapprochement | ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-019 |
| CU-13 | Rapprochement vers Règlement (à deux) | ORGANIZER_ADMIN x2 | NON_VERIFIABLE | — | UX-019 |
| CU-14 | Règlement vers Clôturé (à deux) | ORGANIZER_ADMIN x2 | NON_VERIFIABLE | — | — |
| CU-15 | Action à deux : demander, valider, refuser, auteur, expiration | tous | NON_VERIFIABLE | — | UX-027 |
| CU-16 | Versements : demander, valider, confirmer, échec, contestation | ORGANIZER_ADMIN, OPERATOR_ADMIN, MERCHANT_ADMIN, PLATFORM_ADMIN | NON_VERIFIABLE | — | UX-016, UX-023 |
| CU-17 | Supervision : terminaux, appels, personnel bloqué | SUPERVISOR | NON_VERIFIABLE | — | — |
| CU-18 | Ventes et annulation | SUPERVISOR, ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-046 |
| CU-19 | Caisses, numéros manquants, liste noire | SUPERVISOR | NON_VERIFIABLE | — | UX-022, UX-028 |
| CU-20 | Commerçant : catalogue, vendeurs, ventes, relevés | MERCHANT_ADMIN | NON_VERIFIABLE | — | UX-013 |
| CU-21 | App festivalier : mode, paiement, frais, interrupteurs, grand livre | OPERATOR_ADMIN, ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-024 |
| CU-22 | Retirer un rôle ou une personne, renvoyer une invitation | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN | BLOQUE | retrait d'un admin d'organisateur ou de commerçant | UX-002, UX-004, UX-012, UX-045 |
| CU-23 | Plusieurs rôles : changer d'espace | tout rôle | NON_VERIFIABLE | — | — |
| CU-24 | Notifications : rappels de clôture et escalade (Q9) | ORGANIZER_ADMIN, OPERATOR_ADMIN | NON_VERIFIABLE | — | — |
| CU-25 | Session expirée et perte de connexion (Q6, Q12) | tout rôle | NON_VERIFIABLE | — | UX-011 |
| CU-26 | Révoquer une identification KYC | OPERATOR_ADMIN, ORGANIZER_ADMIN | NON_VERIFIABLE | — | — |
| CU-27 | Débloquer un portefeuille de l'app | OPERATOR_ADMIN x2 | NON_VERIFIABLE | — | — |
| CU-28 | Anomalies et ISSUANCE_COVERAGE_GAP | ORGANIZER_ADMIN | NON_VERIFIABLE | — | — |
| CU-29 | Contrats, législation, versions à deux | PLATFORM_ADMIN, OPERATOR_ADMIN | NON_VERIFIABLE | — | UX-014 |
| CU-30 | Clés des bracelets (à deux) | OPERATOR_ADMIN x2 | NON_VERIFIABLE | — | UX-021 |
| CU-31 | Bracelets : lots, codes, inventaire | ORGANIZER_ADMIN | NON_VERIFIABLE | — | UX-018 |

### Catalogue des cas d'usage

Pour chaque cas, les étapes détaillées, comptes et résultats attendus sont dans `SCENARIOS_TEST.md` (format Étant donné / Quand / Alors). Références : SPEC 2.0 §3 (rôles), §12.1 (notifications) ; carte de navigation p.1 à p.5 ; décisions Q1 à Q12 ; `screens.json`.

| CU | Écrans de départ | Préalable | Références |
|---|---|---|---|
| CU-01 | PLT-02 | compte PLATFORM_ADMIN | SPEC §3.2 |
| CU-02 | PLT-03, PLT-10 | prestataire créé | SPEC §3.2 ; carte p.2 |
| CU-03 | COM-02 | invitation envoyée | carte p.1 (72 h) |
| CU-04 | OPE-02, OPE-03, OPE-04 | administrateur prestataire actif | Q1 ; carte p.2 |
| CU-05 | ORG-01, ORG-02 | 2 administrateurs d'organisateur | carte p.3 |
| CU-06 | ORG-04, ORG-20, ORG-05, OPE-07 | événement en Brouillon | carte p.3 ; Q10 |
| CU-07 | ORG-06, ORG-07, ORG-08 | événement | carte p.2 |
| CU-08 | ORG-11, ORG-12 | événement | carte p.2 |
| CU-09 | MCH-04, MCH-05, MCH-08 | premier MERCHANT_ADMIN actif | carte p.2 ; Q4 |
| CU-10 | ORG-09, ORG-10 | événement, caissiers | carte p.2 |
| CU-11 à CU-14 | ORG-17, COM-05 | configuration complète | carte p.3 ; SPEC §5 |
| CU-15 | COM-04, COM-05 | une action à deux en attente | carte p.4 ; CL023 |
| CU-16 | ORG-18, OPE-09, PLT-07, MCH-07 | événement en règlement | carte p.5 |
| CU-17 à CU-19 | SUP-01 à SUP-09, BO-02, BO-04 | événement en cours | carte p.6 |
| CU-20 | MCH-02 à MCH-07 | commerçant inscrit | carte p.6 |
| CU-21 | OPE-06, BO-16, OPE-17, OPE-12, ORG-20 | mode permis (SPEC §6.7) | ADR-233 à 241 |
| CU-22 | OPE-04, OPE-13, PLT-10, MCH-08, ORG-11 | personnes invitées | Q2 ; carte p.2 |
| CU-23 | COM-03 | personne à plusieurs rôles | carte p.1 |
| CU-24 | COM-08, OPE-01 | événement dépassant l'heure de fin | Q9 ; SPEC §12.1 |
| CU-25 | coque | session ouverte | Q6 ; Q12 |
| CU-26 | OPE-15, ORG-21 | identification existante | Q3, Q5 |
| CU-27 | OPE-14 | mode APP_WALLET permis | Q3 bis |
| CU-28 | ORG-15, ORG-16, ORG-17 | anomalie ouverte | Q10 |
| CU-29 | PLT-04, PLT-05, PLT-06, OPE-05 | — | carte p.4 |
| CU-30 | OPE-08 | — | carte p.4 |
| CU-31 | ORG-13 | événement | carte p.2 |

## 3. Liste des défauts

Capture : aucune (audit sans exécution). La preuve est le fichier et la ligne cités.


### Bloquants

#### UX-001 — Pas d'invitation du premier administrateur du prestataire
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-02 (bouton « Inviter un administrateur » sur PLT-03, lien reçu au courrier du banc).
- **Rôle et écran :** PLATFORM_ADMIN ; PLT-03 ; URL /fr/operators/{operatorId}
- **Pour le reproduire :** Accueil plateforme > Prestataires > ouvrir un prestataire.
- **Attendu :** Chaîne §3 maillon 1 : la plateforme invite l'administrateur du prestataire (PLT-02, PLT-03, PLT-10). SPEC §3.2.
- **Constat :** La fiche n'a aucune action d'invitation : ses opérations sont getOperator, listOrganizers, listPlatformContracts. createUser et grantRole ne sont appelées que par l'écran Personnel (staff), absent de la barre du profil PLT.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json (PLT-03, ORG-11 : nav.profiles = ORG) ; features/staff/staff-screen.tsx:49 (choix du prestataire réservé à PLATFORM_ADMIN, sans entrée de menu)
- **Correction proposée :** Ajouter à PLT-03 un onglet Administrateurs : inviter, retirer (createUser + grantRole). Voir ecrans_manquants.json.

#### UX-002 — Pas d'onglet Administrateurs sur la fiche de l'organisateur
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-04 (deux invitations depuis OPE-04).
- **Rôle et écran :** OPERATOR_ADMIN ; OPE-04 ; URL /fr/organizers/{organizerId}
- **Pour le reproduire :** Prestataire > Organisateurs > ouvrir un organisateur.
- **Attendu :** Décision Q1 : OPE-04 a un onglet Administrateurs avec Inviter et Retirer. Chaîne maillon 2 : deux administrateurs d'organisateur requis pour les passages à deux.
- **Constat :** La fiche n'appelle que getOrganizer et listOrganizerContracts. La création d'un organisateur (createOrganizer) n'invite personne. Aucun moyen dans le menu OPE d'inviter un ORGANIZER_ADMIN.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json (OPE-03, OPE-04 : operations) ; features/organizers/organizer-detail.tsx (aucune occurrence de createUser/grantRole)
- **Correction proposée :** Réaliser l'onglet Administrateurs de OPE-04 comme décidé en Q1 ; bandeau quand il n'y a qu'un administrateur.

#### UX-003 — Pas d'invitation du premier administrateur du commerçant
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-07 (invitation du premier administrateur depuis la participation).
- **Rôle et écran :** ORGANIZER_ADMIN ; ORG-07 ; URL (fenêtre dans ORG-06)
- **Pour le reproduire :** Événement > Commerçants > Ajouter un commerçant.
- **Attendu :** Chaîne maillon 3 : l'organisateur invite le premier MERCHANT_ADMIN de chaque commerçant (ORG-07).
- **Constat :** ORG-07 n'appelle que createMerchant et createParticipation. Le commerçant créé n'a personne pour se connecter.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json (ORG-07 operations) ; recherche : aucun appel createUser/grantRole dans features/merchants
- **Correction proposée :** Ajouter à ORG-07 le champ « e-mail du premier administrateur » (createUser + grantRole MERCHANT_ADMIN) ou une action Inviter sur ORG-08.

#### UX-004 — Le commerçant ne peut ni inviter ni retirer ses administrateurs
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-09 et MCH-08 (inviter, relancer, retirer ; ADR-380, OP-N351).
- **Rôle et écran :** MERCHANT_ADMIN ; MCH-08 ; URL /fr/merchant/admins
- **Pour le reproduire :** Commerçant > Administrateurs du commerçant.
- **Attendu :** Chaîne maillon 4 : le commerçant gère ses vendeurs et ses autres administrateurs (MCH-05, MCH-08). Décision Q4 : MERCHANT_ADMIN autorisé sur grantRole et revokeRole.
- **Constat :** L'écran est en lecture seule (listMerchantAdmins). Le contrat refuse encore grantRole et revokeRole à MERCHANT_ADMIN : la décision Q4 n'est appliquée qu'à listDevices et getDevice pour SUPERVISOR.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json (MCH-08) ; apps/back-office/src/generated/operation-roles.ts:161 (grantRole), :294 (revokeRole), :298 (setCatalogPolicy) sans MERCHANT_ADMIN ; :76 et :177 ont SUPERVISOR
- **Correction proposée :** Corriger le contrat (grantRole, revokeRole, setCatalogPolicy pour MERCHANT_ADMIN, limité à son commerçant), puis ajouter Inviter et Retirer à MCH-08.


### Majeurs

#### UX-010 — Écran Identité et SMS sans aucun chemin de clic
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : menu de la plateforme : « Identité et SMS » (CU-17 à CU-31 et accessibilité PLT : route atteinte par le menu).
- **Rôle et écran :** PLATFORM_ADMIN ; PLT-09 ; URL /fr/platform/identity
- **Pour le reproduire :** Accueil plateforme : chercher « Identité et SMS » dans la barre ou l'accueil.
- **Attendu :** Les écrans de la carte sont atteints depuis la barre latérale ou un autre écran (carte p.1).
- **Constat :** La route existe mais nav = null et aucun lien ne la cite : chemin caché (URL seule). Sur la branche v2 l'entrée existait dans la barre PLT.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json:226-234 ; recherche de « platform/identity » : aucun lien dans features
- **Correction proposée :** Ajouter l'entrée dans le thème Réglages du profil PLT (voir menus) ou un lien depuis PLT-01.

#### UX-011 — Aucun bandeau « Connexion perdue »
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-25 (bandeau « Connexion perdue », écritures désactivées, retour à la page après reconnexion).
- **Rôle et écran :** tous ; coque ; URL tous
- **Pour le reproduire :** Couper le réseau pendant une session ouverte.
- **Attendu :** Décision Q6 : deux composants communs ; bandeau « Connexion perdue. Les données affichées datent de HH:MM. », écritures désactivées (carte p.1).
- **Constat :** Aucune chaîne « Connexion perdue » ni écoute des événements en ligne/hors ligne dans le code. Seule la session expirée (401) redirige vers la connexion.
- **Preuve :** recherche dans apps/back-office/src (aucun résultat) ; lib/api/bff-client.ts:134-141 (SESSION_EXPIRED)
- **Correction proposée :** Ajouter le bandeau à la coque et désactiver les boutons d'écriture hors connexion.

#### UX-012 — Renvoi d'invitation ou invitation expirée sans moyen
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-03 (message du lien expiré ou altéré, T080), MCH-08 et fiches (« Renvoyer l’invitation »).
- **Rôle et écran :** OPERATOR_ADMIN, ORGANIZER_ADMIN, PLATFORM_ADMIN ; OPE-04, PLT-03 ; URL —
- **Pour le reproduire :** Inviter un administrateur, attendre 72 h, tenter de renvoyer.
- **Attendu :** Carte p.1 : lien d'invitation valable 72 h. Écran OPE-04 : « Renvoyer l'invitation ».
- **Constat :** Le contrat n'a qu'une opération de renvoi, resendCashierAccess, pour les caissiers. Rien pour les autres rôles.
- **Preuve :** packages/contracts/openapi.yaml:14646 ; features/staff/staff-screen.tsx:174
- **Correction proposée :** Question à trancher Q-A : nouvelle opération de renvoi, ou recréer l'invitation.

#### UX-013 — Le catalogue ne se modifie pas et sa gestion ne se délègue pas
- **Statut après AU (WP19, 16/12/2026) : levé.** Preuve : création, délégation, **modification du prix par le commerçant** (« Modifier », prix modifié visible) et lecture d'une version passée du catalogue (liste « Version consultée », `getCatalogVersion` relayée) : lot WP17, joués par CU-20 (les deux `test.fail` de WP15 sont retirés et passent). Reste de WP15 : dette de la ligne précédente close.
- **Rôle et écran :** MERCHANT_ADMIN, ORGANIZER_ADMIN ; MCH-06, ORG-08 ; URL /fr/merchant/catalog
- **Pour le reproduire :** Commerçant > Catalogue ; ou Événement > Commerçants > point de vente.
- **Attendu :** SPEC : catalogue géré par l'organisateur ou délégué au commerçant (setCatalogPolicy) ; modification de prix et désactivation d'article.
- **Constat :** Seules la création de catégorie et d'article existent. updateCatalogItem, updateCatalogCategory, setCatalogPolicy et getCatalogVersion n'ont aucun écran : un prix faux ne se corrige pas, « si autorisé » ne peut jamais être autorisé.
- **Preuve :** features/merchant-catalog/merchant-catalog-screen.tsx:182,205 ; liste des opérations sans écran (rapport §4)
- **Correction proposée :** Ajouter modifier, désactiver, historique des versions et bascule de délégation.

#### UX-014 — Les fiches ne sont pas modifiables
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : boutons « Modifier » des fiches (CU-29, accessibilité PLT/OPE/ORG) ; opérations appelées par `features/operators`, `organizers`, `merchants`, `events/participation-detail`.
- **Rôle et écran :** OPERATOR_ADMIN, ORGANIZER_ADMIN ; PLT-03, OPE-04, ORG-08 ; URL —
- **Pour le reproduire :** Ouvrir une fiche prestataire, organisateur, commerçant, participation ou point de vente.
- **Attendu :** Corriger une faute de saisie sans recréer l'objet.
- **Constat :** updateOperator, updateOrganizer, updateMerchant, updateParticipation, renamePointOfSale sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Ajouter Modifier aux fiches (les participations changent à deux en cours d'événement : PARTICIPATION_CHANGE).

#### UX-015 — Plafond hors ligne du prestataire et politique de l'organisateur sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-06 et écrans OPE-07 (plafond) et ORG-05 (politique), opérations appelées par `features/offline-policy`.
- **Rôle et écran :** OPERATOR_ADMIN, ORGANIZER_ADMIN ; OPE-07, ORG-05 ; URL —
- **Pour le reproduire :** Réglages hors ligne.
- **Attendu :** Carte p.2 : plafonds hors ligne maximaux (prestataire, à deux en cours), politique de l'événement (organisateur).
- **Constat :** Seuls les niveaux événement et terminal ont un écran (offline-policy). getOfflineCeiling, setOfflineCeiling, getOrganizerOfflinePolicy, setOrganizerOfflinePolicy n'en ont pas.
- **Preuve :** rapport §4
- **Correction proposée :** Ajouter les deux niveaux manquants à OPE-07 et ORG-05.

#### UX-016 — Règles de redevance de la plateforme sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-16 (PLT-07), écran PLT-12 `features/platform-fee-rules`.
- **Rôle et écran :** PLATFORM_ADMIN, OPERATOR_ADMIN ; PLT-07 ; URL /fr/platform/royalty
- **Pour le reproduire :** Plateforme > Redevance.
- **Attendu :** La plateforme fixe la redevance qu'elle perçoit (carte p.2 « Redevance »).
- **Constat :** On valide des versements (PLT-07) mais createPlatformFeeRule, listPlatformFeeRules et getRoyaltyLine n'ont pas d'écran : le taux ne se règle pas.
- **Preuve :** rapport §4
- **Correction proposée :** Ajouter une liste des règles et un détail de ligne ; SPEC à relire pour les champs.

#### UX-017 — Correspondances comptables sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : OPE-19 `features/account-mappings` (CU-16 à CU-31, accessibilité OPE).
- **Rôle et écran :** OPERATOR_ADMIN, ORGANIZER_ADMIN ; — ; URL —
- **Pour le reproduire :** Prestataire > Finances.
- **Attendu :** Export comptable : correspondance des comptes versionnée (SPEC §comptabilité, OP-N3).
- **Constat :** listAccountMappings et createAccountMappingVersion n'ont aucun écran ; l'export (exportAccounting) existe.
- **Preuve :** rapport §4
- **Correction proposée :** Nouvel écran proposé OPE-19.

#### UX-018 — Lots de bracelets : codes de rattachement et rattrapage sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : écrans ORG-13 et ORG-13b `features/media-batches` ; CU-31 joué en partie (création d’un lot : clé dédiée requise).
- **Rôle et écran :** ORGANIZER_ADMIN ; ORG-13 ; URL /fr/media/batches
- **Pour le reproduire :** Événement > Bracelets : lots.
- **Attendu :** Commander les codes de rattachement, importer la correspondance de l'imprimeur, modifier un lot commandé, rattraper le préchargement.
- **Constat :** issueClaimCodeOrder, importClaimCodeAssociations, updateMediaBatch, catchUpBatchPreload sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Compléter ORG-13.

#### UX-019 — Remontée des terminaux avant règlement invisible
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-13 et bloc `features/closing/device-sync.tsx`.
- **Rôle et écran :** ORGANIZER_ADMIN ; ORG-17 ; URL /fr/events/{evt}/closing
- **Pour le reproduire :** Clôture : passage au règlement.
- **Attendu :** Les lots hors ligne remontent avant le règlement (carte p.3).
- **Constat :** getEventDeviceSyncStatus n'a aucun écran : l'organisateur ne voit pas quels terminaux n'ont pas remonté avant de demander le règlement.
- **Preuve :** rapport §4
- **Correction proposée :** Ajouter un bloc « Terminaux à remonter » dans ORG-17.

#### UX-020 — Modèles de téléphone en lecture seule
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : BO-05 `features/phone-models` (bouton « Ajouter un modèle »).
- **Rôle et écran :** PLATFORM_ADMIN ; BO-05 ; URL /fr/phone-models
- **Pour le reproduire :** Plateforme > Modèles de téléphone.
- **Attendu :** Le contrat réserve upsertPhoneModel et deletePhoneModel à PLATFORM_ADMIN.
- **Constat :** Aucun écran d'ajout ni de retrait.
- **Preuve :** rapport §4
- **Correction proposée :** Ajouter Ajouter, Modifier, Retirer à BO-05 (profil PLT).

#### UX-021 — Travaux de clé : relance et contrôles quotidiens sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-30 (demande à deux de clé), sections Travaux et Contrôles quotidiens d’OPE-08.
- **Rôle et écran :** OPERATOR_ADMIN ; OPE-08 ; URL /fr/tag-keys
- **Pour le reproduire :** Prestataire > Clés des bracelets.
- **Attendu :** Relancer un travail en échec ; lire les comptes rendus du contrôle quotidien.
- **Constat :** retryTagKeyJob et listTagKeyCheckRuns sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Compléter OPE-08.

#### UX-022 — Résultat de l'import de journal introuvable
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : `features/devices/journal-import.tsx` ; non joué de bout en bout (aucun terminal au banc).
- **Rôle et écran :** SUPERVISOR, ORGANIZER_ADMIN ; SUP-04 ; URL /fr/devices/{deviceId}
- **Pour le reproduire :** Terminal révoqué > Importer le journal.
- **Attendu :** Voir l'état et le résultat de l'import.
- **Constat :** getDeviceJournalImport n'a aucun écran (importDeviceJournal en a un).
- **Preuve :** rapport §4
- **Correction proposée :** Afficher l'état après l'envoi et dans la fiche.

#### UX-023 — Justificatif du versement unique au prestataire sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : `features/payouts/justification-panel.tsx` ; CU-16 joué à vide (aucun versement au banc).
- **Rôle et écran :** PLATFORM_ADMIN, OPERATOR_ADMIN ; OPE-09, PLT-07 ; URL —
- **Pour le reproduire :** Versements.
- **Attendu :** Le payeur voit sur quoi repose le versement.
- **Constat :** getOperatorPayoutJustification sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Lien « Justificatif » dans la ligne de versement.

#### UX-024 — Grand livre de l'app sans action
- **Statut après AU (WP15, 16/12/2026) : rattaché à la mission H.** Preuve : OPE-12 en lecture seule avec le message « Les actions arrivent avec la mission H » (CU-21) ; serveur du grand livre de l’app = mission H.
- **Rôle et écran :** OPERATOR_ADMIN ; OPE-12 ; URL /fr/app-ledger
- **Pour le reproduire :** Prestataire > Grand livre de l'app.
- **Attendu :** Carte p.2 : écritures du grand livre de l'app (remboursement à la main), à deux.
- **Constat :** Écran en lecture seule, classé partiel par la carte du code : « attend la mission H ».
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json:403
- **Correction proposée :** Livrer la mission H, puis les demandes à deux.

#### UX-025 — Menus fourre-tout et mal classés par thème
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : menu en sept thèmes sur les cinq rôles (relevé du banc, `docs/audit-ui-ux/resultats-2026-12-16/`) ; test `test/ui/nav` (WP07).
- **Rôle et écran :** tous ; barre latérale ; URL —
- **Pour le reproduire :** Ouvrir la barre de chaque profil (voir §Menus).
- **Attendu :** Entrées groupées par thème, mêmes thèmes pour tous les rôles ; tâche fréquente à deux clics au plus.
- **Constat :** OPE : 19 entrées dans le groupe « main » (accueil, recherche, bracelets, configuration, paiements, redevance, versements…), ORG : 7 de ses 24 entrées dans « main ». Les groupes visibles se nomment seulement Événement, Contrôle, Personnel ; « main » n'a pas de titre.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json (nav.group) ; shell.group.* dans i18n/common.fr.json:58-60 ; lib/nav/nav-model.ts
- **Correction proposée :** Adopter l'arborescence par thème proposée au §Menus.

#### UX-026 — Deux accueils et trois endroits pour les mêmes réglages
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : un accueil par rôle, un écran par réglage (WP08) ; CU-06 et CU-21.
- **Rôle et écran :** PLT, OPE, ORG, SUP, MCH ; barre latérale ; URL —
- **Pour le reproduire :** Ouvrir la barre OPE.
- **Attendu :** Un thème au même endroit et sous le même nom (étape 4).
- **Constat :** Accueil : « Tableau de bord » (BO-01) et « Tableau de bord du prestataire » (OPE-01). Configuration : BO-06, OPE-07, ORG-04. Paiements en ligne : BO-09, OPE-06, BO-16. Événements : « Mes événements » (ORG-01) et BO-14 pour le commerçant.
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json
- **Correction proposée :** Fusionner les doublons (voir §Menus, écrans hors maquette).

#### UX-027 — Identifiants tronqués à la place des noms
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : filtres nommés (`approvals-screen.tsx`, `vendors-screen.tsx`, `enrollment-dialog.tsx` : nom, huit caractères seulement en repli).
- **Rôle et écran :** tous ; filtres ; URL —
- **Pour le reproduire :** Demandes d'approbation : filtre Événement ; Vendeurs : filtre commerçant ; fenêtre d'enrôlement.
- **Attendu :** Des noms lisibles (carte : libellés compréhensibles sans connaître le système).
- **Constat :** Les listes montrent les 8 premiers caractères d'un identifiant.
- **Preuve :** features/approvals/approvals-screen.tsx:120 ; features/vendors/vendors-screen.tsx:75 ; features/enrollment/enrollment-dialog.tsx:252 ; features/psp/psp-list.tsx:152
- **Correction proposée :** Charger le nom de l'objet (listEvents, listMerchants) pour les options.

#### UX-028 — Pas d'écran dédié à la sortie de liste noire
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : décision Q-C : fusion gardée, lien « Sortir un bracelet de la liste noire » du poste du superviseur (CU-19).
- **Rôle et écran :** SUPERVISOR ; SUP-06 ; URL —
- **Pour le reproduire :** Superviseur > Bracelet.
- **Attendu :** SUP-06 : recherche d'un bracelet et sortie de liste noire à deux.
- **Constat :** Servi par la recherche (BO-02) et la fiche bracelet (BO-04).
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json:909
- **Correction proposée :** Décider : garder la fusion (Q-C) ou maquetter.

#### UX-029 — Activation du caissier : mission E pas livrée
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : CU-08 (code d’activation affiché une seule fois).
- **Rôle et écran :** ORGANIZER_ADMIN ; ORG-12 ; URL —
- **Pour le reproduire :** Personnel > Nouveau caissier.
- **Attendu :** Code d'activation affiché une fois.
- **Constat :** Classé partiel : « mission E (connexion du personnel) ».
- **Preuve :** apps/back-office/src/lib/nav/screen-map.json:691
- **Correction proposée :** Livrer ou décider.


### Mineurs

#### UX-048 — Montants : « FCFA » au lieu de « F »
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : décision : « FCFA » gardé, clos.
- **Rôle et écran :** tous ; montants
- **Attendu :** format `1 184 500 F` (étape 5, maquettes)
- **Constat :** le code écrit « FCFA ».
- **Preuve :** apps/back-office/src/lib/format.ts:43-46
- **Correction proposée :** décider du libellé et l'appliquer partout.

#### UX-040 — Un code d'erreur sans message : APP_USE_NOT_ALLOWED
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : message `errors.APP_USE_NOT_ALLOWED` en cinq langues (`src/i18n/errors.*.json`).
- **Rôle et écran :** tous ; erreurs ; URL —
- **Pour le reproduire :** Provoquer l'erreur.
- **Attendu :** Chaque code des maquettes a un message.
- **Constat :** 35 codes sur 36 ont un message ; APP_USE_NOT_ALLOWED n'en a pas.
- **Preuve :** apps/back-office/src/i18n/errors.fr.json et messages des features
- **Correction proposée :** Ajouter le message.

#### UX-041 — Cinq langues dans le code pour un cahier des charges fr et en
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : décision : cinq langues obligatoires (règle du projet, test `i18n-translations`).
- **Rôle et écran :** tous ; coque ; URL —
- **Pour le reproduire :** —
- **Attendu :** SPEC : fr/en (à confirmer).
- **Constat :** Le code livre fr, en, es, it, pt (test i18n-translations).
- **Preuve :** apps/back-office/src/i18n/*.json ; CLAUDE.md:100
- **Correction proposée :** Question Q-D.

#### UX-042 — 17 écrans codés hors maquette
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : fiches `screens.json` et maquettes des écrans nouveaux (WP01).
- **Rôle et écran :** — ; BO-01 à BO-17 ; URL —
- **Pour le reproduire :** —
- **Attendu :** Chaque écran codé a une maquette.
- **Constat :** BO-01 à BO-17 absents de screens.json.
- **Preuve :** audit-ui-ux/AUDIT_UI_UX_BACK-OFFICE.md §4
- **Correction proposée :** Voir décision par écran (§4).

#### UX-043 — Carte PDF non régénérée, numéros d'ADR anciens
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : carte PDF régénérée et numéros d’ADR à jour (WP01, `Carte_ecrans_back-office_v2.pdf`).
- **Rôle et écran :** — ; documentation ; URL —
- **Pour le reproduire :** —
- **Attendu :** Carte à jour des décisions Q1-Q12.
- **Constat :** CORRECTIONS_UX_v2.1.md §5 : le PDF cite encore l'ancienne numérotation.
- **Preuve :** docs/maquettes-backoffice-v2/CORRECTIONS_UX_v2.1.md
- **Correction proposée :** Régénérer à la prochaine édition (Q8).

#### UX-044 — Résidu de l'ancien modèle : cash_refund_single_max
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : ADR-376 : `deposit_cash_return_single_max`.
- **Rôle et écran :** — ; contrat ; URL —
- **Pour le reproduire :** —
- **Attendu :** Décision Q11 : renommer en deposit_cash_return_single_max.
- **Constat :** La clé est encore dans le contrat et les libellés.
- **Preuve :** packages/contracts/openapi.yaml:50,1642 ; features/events/messages.fr.json:36
- **Correction proposée :** Mission de code Q11.

#### UX-045 — Désactiver une personne : aucun écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : bouton « Désactiver » des fiches (CU-22, mission E).
- **Rôle et écran :** OPERATOR_ADMIN, PLATFORM_ADMIN ; — ; URL —
- **Pour le reproduire :** —
- **Attendu :** Désactiver (≠ retirer un rôle).
- **Constat :** disableUser sans écran ; getUser sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Question Q-B.

#### UX-046 — Lectures de détail sans écran
- **Statut après AU (WP15, 16/12/2026) : levé.** Preuve : cinq lectures de détail ouvertes depuis les listes (`payment-card`, `vendor-detail`, `psp-topup-detail`, `participation-detail`, `pos-detail`).
- **Rôle et écran :** divers ; fiches ; URL —
- **Pour le reproduire :** —
- **Attendu :** Consulter vendeur, participation, point de vente, version de catalogue, paiement, recharge PSP.
- **Constat :** getVendor, getParticipation, getPointOfSale, getCatalogVersion, getPayment, getPspTopup sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Probablement fusionner dans les listes.

#### UX-047 — Autorité de débit (CENTRAL/EDGE) sans écran
- **Statut après AU (WP19, 16/12/2026) : rattaché à la mission « passerelle locale (V2) ».** Décision Q-E : l'autorité de débit est hors V1 et hors back-office ; l'autorité de débit reste toujours au serveur central tant que la passerelle locale est reportée (SPEC 2.0 §9, ADR-304 P10, ADR-307 ; `PROMPTS-A-ENVOYER.md`, mission « Passerelle locale reportée en V2 ») : l'écran (`getDebitAuthority`, `requestDebitAuthorityChange`) naît avec cette mission, pas avant.
- **Rôle et écran :** OPERATOR_ADMIN ; — ; URL —
- **Pour le reproduire :** —
- **Attendu :** Passerelle locale : V2 (décision Q11, ADR-294).
- **Constat :** getDebitAuthority et requestDebitAuthorityChange sans écran.
- **Preuve :** rapport §4
- **Correction proposée :** Question Q-E : hors V1 ?

## 4. Ce que l'interface ne permet pas de gérer (étape 3)

### 4.1 Opérations du contrat sans écran (52 sur 228)

Méthode : pour chaque opération ouverte à un rôle du back-office, recherche de son nom dans le code de l'application (hors tests et fichiers générés). « Terminal » = sert l'app terminal, pas de rôle back-office attendu (hypothèse, à confirmer).

| Opération | Méthode et chemin | Rôles back-office | Verdict | Défaut |
|---|---|---|---|---|
| getEventDeviceSyncStatus | GET /events/{event_id}/device-sync-status | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-019 |
| activateMedia | POST /media/activations | SUPERVISOR | Terminal | — |
| getMedia | GET /media/{media_id} | SUPERVISOR | Terminal | — |
| takeDeposit | POST /media/{media_id}/deposit | SUPERVISOR | Terminal | — |
| refundDeposit | POST /media/{media_id}/deposit/refund | SUPERVISOR | Terminal | — |
| releaseMedia | POST /media/{media_id}/release | SUPERVISOR | Terminal | — |
| reassignPoolMedia | POST /media/{media_id}/reassignment | SUPERVISOR | Terminal | — |
| replaceMedia | POST /media/{media_id}/replace | SUPERVISOR | Terminal | — |
| getPayment | GET /payments/{transaction_id} | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN, SUPERVISOR | Écran à créer ou compléter | UX-046 |
| reversePayment | POST /payments/{transaction_id}/reversal | ORGANIZER_ADMIN, SUPERVISOR | Terminal | — |
| getVendor | GET /vendors/{vendor_id} | OPERATOR_ADMIN, MERCHANT_ADMIN | Écran à créer ou compléter | UX-046 |
| createCashTopup | POST /topups/cash | SUPERVISOR | Terminal | — |
| initiatePspTopup | POST /topups/psp | SUPERVISOR | Terminal | — |
| getPspTopup | GET /topups/psp/{topup_id} | ORGANIZER_ADMIN, SUPERVISOR | Écran à créer ou compléter | UX-046 |
| cancelPspTopup | POST /topups/psp/{topup_id}/cancel | SUPERVISOR | Terminal | — |
| openCashSession | POST /cash-sessions | SUPERVISOR | Terminal | — |
| countCashSession | POST /cash-sessions/{cash_session_id}/counts | SUPERVISOR | Terminal | — |
| getOperatorPayoutJustification | GET /ledgers/{ledger_id}/operator-payout-justification | PLATFORM_ADMIN, OPERATOR_ADMIN | Écran à créer ou compléter | UX-023 |
| getRoyaltyLine | GET /royalty-lines/{line_id} | PLATFORM_ADMIN, OPERATOR_ADMIN | Écran à créer ou compléter | UX-016 |
| getDeviceJournalImport | GET /devices/{device_id}/journal-imports/{import_id} | ORGANIZER_ADMIN, SUPERVISOR | Écran à créer ou compléter | UX-022 |
| getOfflineCeiling | GET /operators/{operator_id}/offline-ceiling | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-015 |
| setOfflineCeiling | PUT /operators/{operator_id}/offline-ceiling | OPERATOR_ADMIN | Écran à créer ou compléter | UX-015 |
| getOrganizerOfflinePolicy | GET /organizers/{organizer_id}/offline-policy | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-015 |
| setOrganizerOfflinePolicy | PUT /organizers/{organizer_id}/offline-policy | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-015 |
| confirmMediaClaim | POST /media/claims/confirmations | SUPERVISOR | Terminal | — |
| getDebitAuthority | GET /ledgers/{ledger_id}/debit-authority | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-047 |
| requestDebitAuthorityChange | POST /ledgers/{ledger_id}/debit-authority | OPERATOR_ADMIN | Écran à créer ou compléter | UX-047 |
| getUser | GET /operators/{operator_id}/users/{user_id} | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-045 |
| disableUser | POST /operators/{operator_id}/users/{user_id}/disable | PLATFORM_ADMIN, OPERATOR_ADMIN | Écran à créer ou compléter | UX-045 |
| updateOperator | PATCH /operators/{operator_id} | PLATFORM_ADMIN | Écran à créer ou compléter | UX-014 |
| listPlatformFeeRules | GET /operators/{operator_id}/platform-fee-rules | PLATFORM_ADMIN, OPERATOR_ADMIN | Écran à créer ou compléter | UX-016 |
| createPlatformFeeRule | POST /operators/{operator_id}/platform-fee-rules | PLATFORM_ADMIN | Écran à créer ou compléter | UX-016 |
| updateOrganizer | PATCH /operators/{operator_id}/organizers/{organizer_id} | OPERATOR_ADMIN | Écran à créer ou compléter | UX-014 |
| updateMerchant | PATCH /operators/{operator_id}/merchants/{merchant_id} | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-014 |
| getParticipation | GET /operators/{operator_id}/participations/{participation_id} | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN, SUPERVISOR | Écran à créer ou compléter | UX-046 |
| updateParticipation | PATCH /operators/{operator_id}/participations/{participation_id} | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-014 |
| getPointOfSale | GET /operators/{operator_id}/points-of-sale/{pos_id} | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN, SUPERVISOR | Écran à créer ou compléter | UX-046 |
| renamePointOfSale | PATCH /operators/{operator_id}/points-of-sale/{pos_id} | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-014 |
| updateCatalogCategory | PATCH /catalog-categories/{category_id} | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN | Écran à créer ou compléter | UX-013 |
| updateCatalogItem | PATCH /catalog-items/{item_id} | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN | Écran à créer ou compléter | UX-013 |
| getCatalogVersion | GET /points-of-sale/{pos_id}/catalog/versions/{version} | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN | Écran à créer ou compléter | UX-013 |
| setCatalogPolicy | PUT /points-of-sale/{pos_id}/catalog-policy | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-013 |
| retryTagKeyJob | POST /operators/{operator_id}/tag-key-jobs/{job_id}/retry | OPERATOR_ADMIN | Écran à créer ou compléter | UX-021 |
| listTagKeyCheckRuns | GET /operators/{operator_id}/tag-key-check-runs | OPERATOR_ADMIN | Écran à créer ou compléter | UX-021 |
| updateMediaBatch | PATCH /operators/{operator_id}/media-batches/{batch_id} | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-018 |
| issueClaimCodeOrder | POST /operators/{operator_id}/media-batches/{batch_id}/claim-code-order | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-018 |
| importClaimCodeAssociations | POST /operators/{operator_id}/media-batches/{batch_id}/claim-code-associations | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-018 |
| catchUpBatchPreload | POST /operators/{operator_id}/media-batches/{batch_id}/preload-catchup | ORGANIZER_ADMIN | Écran à créer ou compléter | UX-018 |
| listAccountMappings | GET /operators/{operator_id}/account-mappings | OPERATOR_ADMIN, ORGANIZER_ADMIN | Écran à créer ou compléter | UX-017 |
| createAccountMappingVersion | POST /operators/{operator_id}/account-mappings | OPERATOR_ADMIN | Écran à créer ou compléter | UX-017 |
| upsertPhoneModel | PUT /phone-models/{manufacturer}/{model} | PLATFORM_ADMIN | Écran à créer ou compléter | UX-020 |
| deletePhoneModel | DELETE /phone-models/{manufacturer}/{model} | PLATFORM_ADMIN | Écran à créer ou compléter | UX-020 |

### 4.2 Réglages (SPEC, contrat)

| Réglage | Où on le voit | Où on le modifie | Écart |
|---|---|---|---|
| Réglages de l'événement | ORG-03, ORG-04 | ORG-04 (`updateEvent`, à deux en cours) | — |
| Application festivalier (mode, moyens, frais) | OPE-06, BO-16, OPE-17 | OPE-06, BO-16 (`setEventPspSelection`), OPE-17 (`createFeeRule`) | à rejouer |
| Politique hors ligne : événement, terminal | ORG-05 | ORG-05 | — |
| Politique hors ligne : organisateur | aucun | aucun | UX-015 |
| Plafond hors ligne : prestataire | aucun | aucun | UX-015 |
| Contrats plateforme et organisateur | PLT-03, OPE-04 | PLT-04, OPE-05 (nouvelle version) | corriger la fiche : UX-014 |
| Profil de législation | PLT-05 | PLT-06 | — |
| Redevance de la plateforme | PLT-07 (versements) | aucun | UX-016 |
| Correspondances comptables | aucun | aucun | UX-017 |
| Modèles de téléphone | BO-05 | aucun | UX-020 |
| Catalogue : prix, activation, délégation | MCH-06, ORG-08 | création seule | UX-013 |
| Calendrier des jours fermés | PLT-08 | PLT-08 | — |
| Délais de versement (3 jours ouvrés) | à vérifier | à vérifier | SPEC muette sur l'écran |

### 4.3 États métier

| Objet | États | Où ils apparaissent | Comment ils changent | Écart |
|---|---|---|---|---|
| Événement | DRAFT, LIVE, CLOSING, RECONCILING, SETTLING, CLOSED | ORG-03 (piste), ORG-17 | ORG-17 (`transitionEventStatus`, `executeEventClosingStep`) | remontée des terminaux : UX-019 |
| Demande à deux | PENDING, EXECUTED, FAILED, REJECTED, EXPIRED | COM-04 (onglets), COM-05 | COM-05 | — |
| Versement | à valider, payé, confirmé, échec | ORG-18, OPE-09, MCH-07 | `requestPayoutBatch`, `confirmPayout` | justificatif : UX-023 |
| Terminal | enrôlé, suspendu, révoqué | ORG-09, SUP-04 | suspendre, réactiver, révoquer | résultat d'import : UX-022 |
| Bracelet | actif, liste noire, perdu, retiré | BO-03, BO-04 | BO-04 | écran dédié : UX-028 |
| Invitation | envoyée, expirée, activée | COM-02 (serveur d'identité) | aucun renvoi hors caissiers | UX-012 |
| Session de caisse | ouverte, comptée, fermée | SUP-09, BO-13 | fermeture (`closeCashSession`) ; ouverture et comptage côté terminal | à confirmer |
| Anomalie | ouverte, classée, résolue | ORG-15, ORG-16 | `classifyAnomaly` | — |

### 4.4 Écrans codés hors maquette (BO-01 à BO-17)

| Écran | Verdict proposé | Raison |
|---|---|---|
| BO-01 Accueil | **Fusionner** dans les accueils OPE-01, PLT-01, ORG-03, SUP-01, MCH-01 | doublon d'accueil (UX-026) |
| BO-02 Recherche | **Garder** (barre du haut, carte p.1) | tâche fréquente au guichet |
| BO-03 Bracelets, BO-04 fiche | **Garder** ; BO-04 sert aussi SUP-06 | décision Q-C |
| BO-05 Modèles de téléphone | **Garder**, ajouter l'édition PLT | UX-020 |
| BO-06, BO-07, BO-08 Configuration à trois niveaux | **Fusionner** avec OPE-07, ORG-04 et PLT-05 ; clarifier | trois endroits pour les réglages (UX-026) |
| BO-09, BO-10, BO-11 Paiements en ligne | **Garder**, renommer « Prestataires de paiement » | libellé technique |
| BO-12, BO-13 Finances et caisse | **Garder** : servent ORG-18, ORG-19, SUP-09 par onglet | éviter 3 entrées vers une page |
| BO-14 Mes événements (commerçant) | **Garder** : c'est l'accueil du commerçant (remplace MCH-01) | à maquetter |
| BO-15 Redevance (vue prestataire) | **Garder** et regrouper avec PLT-07 | même thème |
| BO-16 Choix des moyens par événement | **Fusionner** dans ORG-20 | même thème |
| BO-17 Relevé du commerçant | **Garder** (MCH-07) | — |

### 4.5 Écrans à compléter
La liste détaillée est dans `ecrans_manquants.json`.

## 5. Les menus (étape 4)

### 5.1 État actuel (reconstitué depuis `screen-map.json` et `nav-model.ts`, sans capture)

| Profil | Entrées | Dont groupe « main » (sans titre) | Dont groupe Événement | Dont Contrôle |
|---|---|---|---|---|
| PLT | 14 | 11 | 0 | 3 |
| OPE | 26 | 19 | 2 | 5 |
| ORG | 24 | 7 | 15 | 2 |
| SUP | 13 | 10 | 1 | 2 |
| MCH | 9 | 7 | 1 | 1 |
| STAFF (caissier, personnalisateur) | 4 | 3 | 0 | 1 |

La barre est calculée par `buildNav` : une entrée sans page est masquée, une entrée sans droit est grisée (`forbidden`).

### 5.2 Diagnostic

| Critère | Constat | Défaut |
|---|---|---|
| Regroupement par thème | « main » mélange accueil, recherche, bracelets, configuration, argent et personnes | UX-025 |
| Libellés | « Configuration à trois niveaux », « Moyens de paiement (PSP) », « Accueil (tableau de bord actuel) » (titres de la carte) ; les libellés fixés pour les tests e2e (« Configuration », « Paiements en ligne ») diffèrent | UX-026 |
| Profondeur | Argent de l'organisateur : 3 entrées vers la même page à onglets | UX-026 |
| Cohérence entre rôles | « Demandes » et « Notifications » partout (bien) ; mais Argent, Configuration, Personnes à des places différentes selon le rôle | UX-025 |
| Choix de l'événement | sélecteur dans la barre du haut ; le groupe Événement n'apparaît qu'avec un événement choisi | à vérifier au navigateur |
| Entrées mortes | PLT-09 sans entrée (caché) ; les entrées « soon » sont masquées dans la barre | UX-010 |
| Tâches introuvables | Identité et SMS ; inviter des administrateurs (n'existe pas) | UX-001 à 004, UX-010 |

### 5.3 Proposition : mêmes thèmes, même ordre, pour tous les rôles

Thèmes : **1 Accueil · 2 Événement (choisi en haut) · 3 Personnes · 4 Terrain · 5 Argent · 6 Contrôle · 7 Réglages · 8 Mon compte**. Un thème absent d'un rôle disparaît ; les autres gardent leur ordre. Aucune fonction n'est retirée.

#### PLATFORM_ADMIN
| Thème | Entrée | Écrans | Cas |
|---|---|---|---|
| Accueil | Vue d'ensemble | PLT-01 | tous |
| Personnes | Prestataires | PLT-02, PLT-03 | CU-01, CU-02 |
| Personnes | Administrateurs de la plateforme | PLT-10 | CU-22 |
| Argent | Redevance | PLT-07, règles (nouveau) | CU-16 |
| Argent | Dette du guichet | PLT-11 | CU-16 |
| Contrôle | Demandes d'approbation | COM-04, COM-05 | CU-15 |
| Contrôle | Journal d'audit | COM-06 | — |
| Contrôle | Notifications | COM-08 | CU-24 |
| Réglages | Législation et jours fermés | PLT-05, PLT-06, PLT-08 | CU-29 |
| Réglages | Contrats | PLT-04 | CU-29 |
| Réglages | Identité et SMS | PLT-09 | UX-010 |
| Réglages | Modèles de téléphone | BO-05 | UX-020 |

#### OPERATOR_ADMIN
| Thème | Entrée | Écrans | Cas |
|---|---|---|---|
| Accueil | Tableau de bord | OPE-01 (remplace BO-01) | CU-24 |
| Personnes | Organisateurs | OPE-02, OPE-03, OPE-04 | CU-04 |
| Personnes | Administrateurs du prestataire | OPE-13 | CU-22 |
| Événement | Terminaux, Anomalies, Réglages de l'événement | ORG-09, ORG-15, OPE-07 | CU-10, CU-28 |
| Terrain | Recherche et bracelets | BO-02, BO-03, BO-04 | CU-19 |
| Terrain | Portefeuilles bloqués | OPE-14 | CU-27 |
| Argent | Versements | OPE-09 | CU-16 |
| Argent | Redevance à payer | BO-15 | CU-16 |
| Argent | Grand livre de l'app et rapprochement | OPE-12, OPE-16 | CU-21 |
| Contrôle | Identifications | OPE-15 | CU-26 |
| Contrôle | Demandes, Journal, Notifications | COM-04, COM-06, COM-08 | CU-15 |
| Réglages | App festivalier | OPE-06, OPE-17 | CU-21 |
| Réglages | Paiements en ligne | BO-09 | CU-21 |
| Réglages | Clés des bracelets | OPE-08 | CU-30 |
| Réglages | Contrats, limites hors ligne | OPE-05, OPE-07 | CU-29 |
| Réglages | E-mails et préférences | OPE-11 | — |

#### ORGANIZER_ADMIN
| Thème | Entrée | Écrans | Cas |
|---|---|---|---|
| Accueil | Mes événements | ORG-01 | CU-05 |
| Événement | Vue d'ensemble et clôture | ORG-03, ORG-17 | CU-11 à CU-14 |
| Personnes | Commerçants | ORG-06, ORG-07, ORG-08 | CU-07 |
| Personnes | Personnel | ORG-11, ORG-12 | CU-08 |
| Terrain | Terminaux | ORG-09, ORG-10 | CU-10 |
| Terrain | Bracelets | ORG-13 | CU-31 |
| Terrain | Anomalies | ORG-15, ORG-16 | CU-28 |
| Terrain | Identifications | ORG-21 | CU-26 |
| Argent | Versements | ORG-18 | CU-16 |
| Argent | Relevés, rapprochement | ORG-19, ORG-22 | CU-16 |
| Argent | Dépôts en banque | ORG-23 | CU-16 |
| Contrôle | Demandes, Notifications | COM-04, COM-08 | CU-15, CU-24 |
| Réglages | Réglages de l'événement | ORG-04, ORG-20, ORG-05, BO-16 | CU-06 |

#### SUPERVISOR
| Thème | Entrée | Écrans | Cas |
|---|---|---|---|
| Accueil | Poste de supervision | SUP-01, SUP-02 | CU-17 |
| Terrain | Terminaux | SUP-03, SUP-04 | CU-17 |
| Terrain | Personnel bloqué | SUP-07 | CU-17 |
| Terrain | Bracelets et liste noire | BO-02, BO-03, SUP-06 | CU-19 |
| Terrain | Festivaliers | SUP-10 | CU-19 |
| Argent | Ventes et annulations | SUP-08 | CU-18 |
| Argent | Caisses | SUP-09 | CU-19 |
| Contrôle | Demandes, Notifications | COM-04, COM-08 | CU-15, CU-24 |

#### MERCHANT_ADMIN
| Thème | Entrée | Écrans | Cas |
|---|---|---|---|
| Accueil | Mes événements | BO-14, MCH-01 | CU-20 |
| Personnes | Vendeurs et administrateurs | MCH-04, MCH-05, MCH-08 | CU-09 |
| Terrain | Ventes | MCH-02, MCH-03 | CU-20 |
| Terrain | Catalogue | MCH-06 | CU-20 |
| Argent | Relevés et versements | MCH-07, BO-17 | CU-16 |
| Contrôle | Notifications | COM-08 | CU-24 |

**Écarts avec les maquettes v2 et raisons :** (1) groupes par thème et non par ancienneté de l'écran ; (2) l'accueil unique remplace BO-01 ; (3) la recherche reste en barre du haut ; (4) « Mon compte » reste en bas de barre (COM-07).

## 6. Contradictions entre sources et hypothèses

| # | Contradiction ou hypothèse |
|---|---|
| 1 | La carte `screen-map.json` de la branche annonce 40 écrans manquants ; celle de `main` en annonce 0 (7 partiels). Le précédent audit décrit la branche. |
| 2 | Q7 (fusionner la branche dans `main`) : `main` ne contient pas la branche mais la dépasse. La fusion n'a plus de sens ; la branche est à fermer. À confirmer (Q-F). |
| 3 | Q4 est appliquée au contrat pour SUPERVISOR (listDevices, getDevice), pas pour MERCHANT_ADMIN (grantRole, revokeRole, setCatalogPolicy). |
| 4 | `screens.json` a 74 fiches ; la carte du code en a 91 : 17 écrans codés sans fiche (BO-01 à BO-17). |
| 5 | Le prompt cite les ADR 233 à 296 ; le dépôt les numérote 243 à 306 (Q8). Non résolu dans les PDF. |
| 6 | Hypothèse : une opération « sans écran » dont le rôle est SUPERVISOR et dont le nom évoque le guichet (caution, recharge, activation) sert l'app terminal. |
| 7 | Hypothèse : un nom d'opération trouvé dans le code = une interface existe ; pas vérifié que le bouton est atteignable. |
| 8 | La SPEC n'a pas été relue en entier (1 944 lignes) : « contestation » d'un versement et « délais » à vérifier. |

## 7. Questions à trancher

Après le rapport, je les poserai une par une, avec un exemple.

| # | Question | A | B | C | Recommandation |
|---|---|---|---|---|---|
| Q-A | Renvoi d'une invitation expirée (admins) | Nouvelle opération « renvoyer » | Recréer l'invitation | Rien en V1 | A |
| Q-B | Désactiver une personne (`disableUser`) | Écran dans OPE-13 et staff | Retirer ses rôles suffit | Hors V1 | B |
| Q-C | Sortie de liste noire (SUP-06) | Garder la fusion avec BO-02 et BO-04 | Écran dédié | Dédié, sans la recherche | A |
| Q-D | Langues du back-office | fr et en seulement | fr, en, es, it, pt | fr, en, pt | A |
| Q-E | Autorité de débit (`debit-authority`) | Hors V1 | Écran OPE | Lecture seule | A |
| Q-F | Branche `feat/back-office-maquettes-v2` | La fermer | La fusionner pour les maquettes | La garder en archive | A |
| Q-G | Opérations du guichet (caution, recharge, activation) | Terminal seulement | Aussi au back-office | Au back-office pour le superviseur | A |

## 8. Ergonomie : ce que la lecture du code permet de dire (étape 5, partiel)

Rien n'a été vu à l'écran ; ces points viennent du code et des tests existants.

| Critère | Constat par le code | Défaut |
|---|---|---|
| Actions irréversibles | Le passage d'étape et les étapes de clôture demandent une confirmation explicite après un aperçu (`features/closing/status-transition.tsx:70-108`, `step-panel.tsx:2`) ; 24 fichiers utilisent une confirmation. Texte des conséquences non relu. | — |
| Focus des fenêtres | Hook dédié `components/ui/use-modal-focus.ts` ; navigation clavier à rejouer. | — |
| Accessibilité | Tests axe-core automatiques sur les écrans de la 14k et de la 14m (`e2e/a11y`) ; les autres écrans ne sont pas couverts. Contraste AA non vérifié. | à rejouer |
| Format des montants | Le code écrit « 1 184 500 FCFA » (`lib/format.ts:43-46`), les maquettes écrivent « 1 184 500 F ». | UX-048 (mineur) |
| Libellés des filtres | Identifiants tronqués à 8 caractères | UX-027 |
| Langues | fr, en, es, it, pt, avec test de complétude | UX-041 |
| Écrans vides, erreurs, états | Non vérifiable sans exécution | — |

## Ce qui a changé depuis le 7 décembre

| Constat du 7/12 | État sur `main` |
|---|---|
| B1 : 40 écrans sans page | **Levé** : 0 route sans page ; 84 écrans servis |
| B2 : second ORGANIZER_ADMIN | **Non levé** : OPE-04 sans onglet (UX-002) |
| B3 : EVENT_SETTLE, OFFLINE_LIMITS_CHANGE, APP_PSP_SELECTION absentes | **Levé** : présentes au contrat et dans le code |
| B4 : accès des rôles (Q4) | **En partie** : SUPERVISOR corrigé, MERCHANT_ADMIN non (UX-004) |
| B5 : opérations absentes du contrat | **Levé** pour les écrans listés |
| M1, M2 : PLT-10, OPE-13 | **Levés** (écrans servis) |
| M3 : notifications COM-08 | **Levé** |
| M4 : messages d'erreur | **Presque levé** : 35 codes sur 36 (UX-040) |
| M6 : résidus de l'ancien modèle | **Ouvert** (UX-044) |
| Accessibilité, menu : non vérifiable | **Toujours non vérifiable** sans navigateur |
