# Carte des écrans des maquettes face au contrat

> Source : `apps/back-office/src/lib/nav/screen-map.json` (mission 14c, lot WP03), généré par
> `npm run gen:screen-map` : ne pas modifier à la main. Document **non normatif** : la source de
> vérité est le contrat (`openapi.yaml`) ; les routes sont celles du back-office actuel, pas les URL
> proposées par les maquettes. Classement établi le 2026-12-06 ; la date n'est modifiée qu'à la main
> avec la carte (le fichier doit rester reproductible).

## Synthèse

| Profil | Servis | Partiels | Manquants | Total |
| --- | ---: | ---: | ---: | ---: |
| COM Communs | 2 | 3 | 3 | 8 |
| PLT Plateforme | 5 | 1 | 5 | 11 |
| OPE Prestataire | 10 | 1 | 5 | 16 |
| ORG Organisateur | 15 | 4 | 3 | 22 |
| SUP Superviseur | 1 | 2 | 6 | 9 |
| MCH Commerçant | 2 | 3 | 3 | 8 |
| **Total maquettes** | 35 | 14 | 25 | 74 |

Entrées hors maquette (pages servies sans écran équivalent) : 13.

## COM Communs

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| COM-01 | Connexion | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-02 | Activer mon compte (invitation) | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-03 | Choisir un espace | partiel | — | — | rendu par le sélecteur d'espace de la coque, pas par une page dédiée |
| COM-04 | Demandes d’approbation | servi | `/[locale]/approvals` | `listApprovalRequests` | — |
| COM-05 | Détail d’une demande et décision | servi | `/[locale]/approvals/[approvalRequestId]` | `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` | blocs « conditions au moment de la demande » et « ce qui se passera » absents |
| COM-06 | Journal d’audit | manquant | — | — | opération absente du contrat : journal d'audit (lecture, filtres, export CSV) |
| COM-07 | Mon compte | manquant | — | — | aucune page Mon compte ; opération absente du contrat : sessions de la personne connectée |
| COM-08 | Notifications | manquant | — | — | aucune page ; opération absente du contrat : notifications (rappels de clôture, escalades) ; écran ajouté en v2.1, maquette à dessiner |

## PLT Plateforme

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| PLT-01 | Vue d’ensemble de la plateforme | partiel | `/[locale]/platform` | `getPlatformCashPosition` | agrégats de contrôles et de redevance absents du contrat (seule la position de trésorerie existe) |
| PLT-02 | Prestataires | servi | `/[locale]/operators` | `listOperators`, `createOperator` | — |
| PLT-03 | Fiche d’un prestataire | servi | `/[locale]/operators/[operatorId]` | `getOperator`, `listOrganizers`, `listPlatformContracts` | — |
| PLT-04 | Nouvelle version du contrat plateforme–prestataire | servi | — | `createPlatformContractVersion` | — |
| PLT-05 | Profils de législation | servi | `/[locale]/jurisdictions` | `listJurisdictionProfiles`, `getJurisdictionProfile`, `createJurisdictionProfile` | — |
| PLT-06 | Nouvelle version d’un profil de législation | servi | — | `createJurisdictionProfileVersion` | — |
| PLT-07 | Redevance : versements à valider | manquant | — | — | opération absente du contrat : versements de redevance à valider ou bloquer |
| PLT-08 | Calendriers des jours ouvrés | manquant | — | — | opération absente du contrat : calendriers de jours ouvrés |
| PLT-09 | Identité et SMS | manquant | — | — | opération absente du contrat : fournisseur d'identité et compte SMS |
| PLT-10 | Administrateurs de la plateforme | manquant | — | `grantRole`, `revokeRole` | aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner |
| PLT-11 | Dette du guichet | manquant | — | `getDeskDebt`, `requestDeskDebtWriteoff` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## OPE Prestataire

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| OPE-01 | Tableau de bord du prestataire | servi | `/[locale]/dashboard` | `getOperatorDashboard` | — |
| OPE-02 | Organisateurs | servi | `/[locale]/organizers` | `listOrganizers`, `createOrganizer` | — |
| OPE-03 | Nouvel organisateur | servi | — | `createOrganizer` | — |
| OPE-04 | Fiche d’un organisateur | servi | `/[locale]/organizers/[organizerId]` | `getOrganizer`, `listOrganizerContracts` | — |
| OPE-05 | Nouvelle version du contrat prestataire–organisateur | servi | — | `createOrganizerContractVersion` | — |
| OPE-06 | App festivalier : mode et moyens de paiement | servi | `/[locale]/app-mode` | `listOperatorConfigVersions`, `createOperatorConfigVersion` | — |
| OPE-07 | Réglages des événements (prestataire) | servi | — | `getResolvedEventConfig`, `updateEvent` | — |
| OPE-08 | Clés des bracelets | servi | `/[locale]/tag-keys` | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` | — |
| OPE-09 | Versements du prestataire | servi | `/[locale]/payouts` | `listPayouts`, `listPayoutEntitlements`, `confirmPayout`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| OPE-12 | Grand livre de l’app | partiel | `/[locale]/app-ledger` | `getOperatorAppLedger` | liaisons et remboursements de l'app absents (mission H) ; aucune action sur cet écran |
| OPE-11 | Préférences du prestataire | servi | `/[locale]/preferences` | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail` | — |
| OPE-13 | Administrateurs et postes de personnalisation | manquant | — | `grantRole`, `revokeRole` | aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner |
| OPE-14 | Portefeuilles de l'app bloqués | manquant | — | `requestWalletUnblock` | aucune page ; requestWalletUnblock est réservée à ORGANIZER_ADMIN au contrat, alors que la SPEC 2.0 §3.4 la donne à OPERATOR_ADMIN ; écran ajouté en v2.1, maquette à dessiner |
| OPE-15 | Identifications des clients | manquant | — | `revokeKycVerification` | aucune page, alors que l'opération existe ; écran ajouté en v2.1, maquette à dessiner |
| OPE-16 | Rapprochement du grand livre de l'app | manquant | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |
| OPE-17 | Règles de frais | manquant | — | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## ORG Organisateur

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| ORG-01 | Mes événements | partiel | `/[locale]/events` | `listEvents` | rappels d'étape et chiffres clés de l'en-tête absents ; le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur |
| ORG-02 | Nouvel événement (assistant) | servi | `/[locale]/events/new` | `createEvent` | — |
| ORG-03 | Vue d’ensemble de l’événement | partiel | `/[locale]/events/[eventId]` | `getEvent`, `getResolvedEventConfig`, `listEventSales`, `listAnomalies`, `listDevices`, `getEventRemainingBalances`, `getPartyStatement`, `getEventStatusConditions`, `getEventOfflineRisk` | graphique des ventes et carte « À traiter » absents (plus simples que la maquette) |
| ORG-04 | Réglages de l’événement | servi | `/[locale]/events/[eventId]/settings` | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-20 | Réglages : app festivalier | servi | — | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-05 | Politique hors ligne | servi | `/[locale]/events/[eventId]/offline` | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getEventOfflineRisk`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` | — |
| ORG-06 | Commerçants | servi | `/[locale]/events/[eventId]/merchants` | `listMerchants`, `listParticipations` | — |
| ORG-07 | Ajouter un commerçant | servi | — | `createMerchant`, `createParticipation` | — |
| ORG-08 | Points de vente et catalogue | servi | `/[locale]/events/[eventId]/merchants/[participationId]` | `listPointsOfSale`, `getCatalog`, `createCatalogItem`, `createPointOfSale` | — |
| ORG-09 | Terminaux | servi | `/[locale]/devices` | `listDevices`, `listPhoneModels`, `createDeviceEnrollmentCode` | — |
| ORG-10 | Code d’enrôlement | servi | `/[locale]/devices/enrollment-codes` | `createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes` | — |
| ORG-11 | Personnel de l’événement | servi | `/[locale]/staff` | `listUsers`, `createUser`, `grantRole`, `revokeRole` | — |
| ORG-12 | Nouveau caissier : code d’activation | partiel | — | `createUser` | code d'activation absent du contrat (mission E : connexion du personnel) |
| ORG-13 | Bracelets : lots et inventaire | servi | `/[locale]/media/batches` | `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory` | — |
| ORG-15 | Anomalies | partiel | `/[locale]/anomalies` | `listAnomalies`, `classifyAnomaly` | chiffres clés de l'en-tête absents (ouvertes, compte d'attente, résolues) ; colonnes terminal ou bracelet, montant et effet à vérifier |
| ORG-16 | Détail d’une anomalie et résolution | servi | `/[locale]/anomalies/[anomalyId]` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-17 | Clôture de l’événement | servi | `/[locale]/events/[eventId]/closing` | `listEventClosingSteps`, `getEventStatusConditions`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` | — |
| ORG-18 | Versements de l’organisateur | servi | — | `listPayoutEntitlements`, `listPayouts`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| ORG-19 | Relevés et exports | servi | — | `getPartyStatement`, `exportAccounting` | — |
| ORG-21 | Identifications des clients de l'événement | manquant | — | `revokeKycVerification` | aucune page, alors que l'opération existe ; écran ajouté en v2.1, maquette à dessiner |
| ORG-22 | Rapprochement des relevés | manquant | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation`, `getEventRemainingBalances` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |
| ORG-23 | Dépôts d'espèces en banque | manquant | — | `requestCashDeposit` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## SUP Superviseur

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| SUP-01 | Poste de supervision | manquant | — | — | aucune page ; opération absente du contrat : appels des stands |
| SUP-02 | Appel d’un stand | manquant | — | — | opération absente du contrat : appels des stands (prise en charge, clôture) |
| SUP-03 | Terminaux de l’événement | manquant | — | — | listDevices est refusée au rôle SUPERVISOR (x-roles : OPERATOR_ADMIN, ORGANIZER_ADMIN) ; la liste du superviseur n'est pas servable |
| SUP-04 | Détail d’un terminal | partiel | `/[locale]/devices/[deviceId]` | `getDevice`, `suspendDevice`, `revokeDevice`, `reactivateDevice` | getDevice est refusée au rôle SUPERVISOR (x-roles) ; actions non servies : demande de levée du numéro (waiveSeqGap), import du journal (importDeviceJournal) |
| SUP-06 | Bracelet : recherche et sortie de liste noire | partiel | — | `searchMedia`, `requestMediaReinstatement` | servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur |
| SUP-07 | Personnel bloqué | manquant | — | — | opération absente du contrat : personnel bloqué et déblocage |
| SUP-08 | Ventes : demander une annulation | manquant | — | — | aucune opération de demande d'annulation de vente identifiée dans le contrat |
| SUP-09 | Sessions de caisse | servi | — | `listCashSessions`, `getCashSession`, `closeCashSession` | — |
| SUP-10 | Portefeuille d'un festivalier | manquant | — | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## MCH Commerçant

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| MCH-01 | Tableau de bord du commerçant | manquant | — | — | aucune page ; indicateurs du commerçant absents du contrat |
| MCH-02 | Ventes | partiel | `/[locale]/sales` | `listEventSales` | filtres date, point de vente et vendeur absents ; export PDF ou CSV absent ; liste par événement, non par commerçant ; impasse : /sales sans eventId affiche « aucun événement » et MERCHANT_ADMIN n'a pas listEvents ; l'entrée de barre du commerçant mène à une page vide |
| MCH-03 | Détail d’une vente | partiel | `/[locale]/sales/[transactionId]` | `getSale` | à comparer au PNG : lignes de la vente et vendeur non vérifiés |
| MCH-04 | Vendeurs | servi | `/[locale]/vendors` | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` | — |
| MCH-05 | Ajouter un vendeur | servi | — | `createVendor` | — |
| MCH-06 | Catalogue (si autorisé) | manquant | — | `getCatalog`, `createCatalogItem` | aucune page ; setCatalogPolicy (autorisation du catalogue) n'est pas permise au rôle MERCHANT_ADMIN |
| MCH-07 | Relevés et versements | partiel | — | `getPartyStatement` | relevé par événement dans BO-12 ; pas d'écran commerçant ni de versements du commerçant |
| MCH-08 | Administrateurs du commerçant | manquant | — | — | aucune page ; grantRole et revokeRole ne sont pas permises au rôle MERCHANT_ADMIN (x-roles) : inviter ou retirer un administrateur commerçant n'a pas d'opération permise |

## Hors maquette

| Id | Titre | Route actuelle | Opérations | Barre latérale |
| --- | --- | --- | --- | --- |
| BO-01 | Accueil (tableau de bord actuel) | `/[locale]` | — | main 20 (PLT, OPE, ORG, SUP, MCH, STAFF) |
| BO-02 | Recherche par téléphone ou bracelet | `/[locale]/search` | `searchMedia` | main 21 (OPE, ORG, SUP, MCH, STAFF) |
| BO-03 | Bracelets (liste actuelle) | `/[locale]/media` | `listMedia` | main 22 (OPE, ORG, SUP, STAFF) |
| BO-04 | Fiche d'un bracelet | `/[locale]/media/[mediaId]` | `getMediaAdmin`, `getWalletOverview`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` | — |
| BO-05 | Modèles de téléphone | `/[locale]/phone-models` | `listPhoneModels` | main 23 (PLT, OPE, ORG) |
| BO-06 | Configuration à trois niveaux | `/[locale]/config` | `listOrganizerConfigVersions` | main 24 (PLT, OPE, ORG) |
| BO-07 | Configuration d'un niveau | `/[locale]/config/[level]` | `listPlatformConfigVersions`, `listOperatorConfigVersions`, `listOrganizerConfigVersions`, `createPlatformConfigVersion`, `createOperatorConfigVersion`, `createOrganizerConfigVersion` | — |
| BO-08 | Configuration d'un organisateur | `/[locale]/config/[level]/[organizerId]` | `listOrganizerConfigVersions`, `listOrganizers`, `createOrganizerConfigVersion` | — |
| BO-09 | Moyens de paiement (PSP) | `/[locale]/psp` | `listPspConfigurations` | main 25 (OPE, ORG) |
| BO-10 | PSP d'un organisateur | `/[locale]/psp/[organizerId]` | `listPspConfigurations`, `listOrganizers`, `createPspConfiguration`, `listApprovalRequests` | — |
| BO-11 | Configuration PSP | `/[locale]/psp/config/[pspConfigId]` | `getPspConfiguration`, `requestPspConfigurationChange` | — |
| BO-12 | Finances d'un événement | `/[locale]/finance/[eventId]` | `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting`, `listStatementLines`, `importAccountStatement`, `matchStatementLine` | — |
| BO-13 | Session de caisse | `/[locale]/finance/[eventId]/cash/[cashSessionId]` | `getCashSession` | — |

## Opérations ou données absentes du contrat, ou écarts à signaler

Liste dédoublonnée des manques, avec les écrans concernés.

- à comparer au PNG : lignes de la vente et vendeur non vérifiés (MCH-03)
- agrégats de contrôles et de redevance absents du contrat (seule la position de trésorerie existe) (PLT-01)
- aucune opération de demande d'annulation de vente identifiée dans le contrat (SUP-08)
- aucune page ; grantRole et revokeRole ne sont pas permises au rôle MERCHANT_ADMIN (x-roles) : inviter ou retirer un administrateur commerçant n'a pas d'opération permise (MCH-08)
- aucune page ; indicateurs du commerçant absents du contrat (MCH-01)
- aucune page ; opération absente du contrat : appels des stands (SUP-01)
- aucune page ; opération absente du contrat : notifications (rappels de clôture, escalades) ; écran ajouté en v2.1, maquette à dessiner (COM-08)
- aucune page ; requestWalletUnblock est réservée à ORGANIZER_ADMIN au contrat, alors que la SPEC 2.0 §3.4 la donne à OPERATOR_ADMIN ; écran ajouté en v2.1, maquette à dessiner (OPE-14)
- aucune page ; setCatalogPolicy (autorisation du catalogue) n'est pas permise au rôle MERCHANT_ADMIN (MCH-06)
- aucune page Mon compte ; opération absente du contrat : sessions de la personne connectée (COM-07)
- aucune page, alors que l'opération existe ; écran ajouté en v2.1, maquette à dessiner (OPE-15, ORG-21)
- aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner (PLT-10, OPE-13)
- aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée (PLT-11, OPE-16, OPE-17, ORG-22, ORG-23, SUP-10)
- chiffres clés de l'en-tête absents (ouvertes, compte d'attente, résolues) ; colonnes terminal ou bracelet, montant et effet à vérifier (ORG-15)
- code d'activation absent du contrat (mission E : connexion du personnel) (ORG-12)
- filtres date, point de vente et vendeur absents ; export PDF ou CSV absent ; liste par événement, non par commerçant (MCH-02)
- getDevice est refusée au rôle SUPERVISOR (x-roles) ; actions non servies : demande de levée du numéro (waiveSeqGap), import du journal (importDeviceJournal) (SUP-04)
- graphique des ventes et carte « À traiter » absents (plus simples que la maquette) (ORG-03)
- impasse : /sales sans eventId affiche « aucun événement » et MERCHANT_ADMIN n'a pas listEvents ; l'entrée de barre du commerçant mène à une page vide (MCH-02)
- liaisons et remboursements de l'app absents (mission H) ; aucune action sur cet écran (OPE-12)
- listDevices est refusée au rôle SUPERVISOR (x-roles : OPERATOR_ADMIN, ORGANIZER_ADMIN) ; la liste du superviseur n'est pas servable (SUP-03)
- opération absente du contrat : appels des stands (prise en charge, clôture) (SUP-02)
- opération absente du contrat : calendriers de jours ouvrés (PLT-08)
- opération absente du contrat : fournisseur d'identité et compte SMS (PLT-09)
- opération absente du contrat : journal d'audit (lecture, filtres, export CSV) (COM-06)
- opération absente du contrat : personnel bloqué et déblocage (SUP-07)
- opération absente du contrat : versements de redevance à valider ou bloquer (PLT-07)
- rappels d'étape et chiffres clés de l'en-tête absents ; le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur (ORG-01)
- relevé par événement dans BO-12 ; pas d'écran commerçant ni de versements du commerçant (MCH-07)
- rendu par le sélecteur d'espace de la coque, pas par une page dédiée (COM-03)
- servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur (SUP-06)
- servi par le serveur d'identité (thème Keycloak, lot 10) (COM-01, COM-02)
