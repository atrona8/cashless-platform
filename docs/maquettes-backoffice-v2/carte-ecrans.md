# Carte des écrans des maquettes face au contrat

> Source : `apps/back-office/src/lib/nav/screen-map.json` (mission 14c, lot WP03), généré par
> `npm run gen:screen-map` : ne pas modifier à la main. Document **non normatif** : la source de
> vérité est le contrat (`openapi.yaml`) ; les routes sont celles du back-office actuel, pas les URL
> proposées par les maquettes. Classement établi le 2026-12-06 ; la date n'est modifiée qu'à la main
> avec la carte (le fichier doit rester reproductible).

## Synthèse

| Profil | Servis | Partiels | Manquants | Total |
| --- | ---: | ---: | ---: | ---: |
| COM Communs | 0 | 5 | 3 | 8 |
| PLT Plateforme | 0 | 0 | 11 | 11 |
| OPE Prestataire | 0 | 3 | 13 | 16 |
| ORG Organisateur | 0 | 8 | 14 | 22 |
| SUP Superviseur | 0 | 3 | 6 | 9 |
| MCH Commerçant | 0 | 3 | 5 | 8 |
| **Total maquettes** | 0 | 22 | 52 | 74 |

Entrées hors maquette (pages servies sans écran équivalent) : 13.

## COM Communs

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| COM-01 | Connexion | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-02 | Activer mon compte (invitation) | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-03 | Choisir un espace | partiel | — | — | rendu par le sélecteur d'espace de la coque, pas par une page dédiée |
| COM-04 | Demandes d’approbation | partiel | `/[locale]/approvals` | `listApprovalRequests` | trois onglets absents (à valider, mes demandes, décidées) : la page n'a qu'un filtre d'état ; recherche, filtres par action et par événement, et colonne Montant absents |
| COM-05 | Détail d’une demande et décision | partiel | `/[locale]/approvals/[approvalRequestId]` | `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` | blocs « conditions au moment de la demande » et « ce qui se passera » absents |
| COM-06 | Journal d’audit | manquant | — | — | opération absente du contrat : journal d'audit (lecture, filtres, export CSV) |
| COM-07 | Mon compte | manquant | — | — | aucune page Mon compte ; opération absente du contrat : sessions de la personne connectée |
| COM-08 | Notifications | manquant | — | — | aucune page ; opération absente du contrat : notifications (rappels de clôture, escalades) ; écran ajouté en v2.1, maquette à dessiner |

## PLT Plateforme

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| PLT-01 | Vue d’ensemble de la plateforme | manquant | — | `getPlatformCashPosition` | aucune page ; agrégats de contrôles et de redevance absents du contrat (seule la position de trésorerie existe) |
| PLT-02 | Prestataires | manquant | — | `listOperators`, `createOperator` | aucune page, alors que les opérations existent |
| PLT-03 | Fiche d’un prestataire | manquant | — | `getOperator`, `listPlatformContracts` | aucune page |
| PLT-04 | Nouvelle version du contrat plateforme–prestataire | manquant | — | `createPlatformContractVersion` | aucune page |
| PLT-05 | Profils de législation | manquant | — | `listJurisdictionProfiles`, `getJurisdictionProfile` | aucune page |
| PLT-06 | Nouvelle version d’un profil de législation | manquant | — | `createJurisdictionProfileVersion` | aucune page ; opération absente du contrat : avis du juriste joint à la version |
| PLT-07 | Redevance : versements à valider | manquant | — | — | opération absente du contrat : versements de redevance à valider ou bloquer |
| PLT-08 | Calendriers des jours ouvrés | manquant | — | — | opération absente du contrat : calendriers de jours ouvrés |
| PLT-09 | Identité et SMS | manquant | — | — | opération absente du contrat : fournisseur d'identité et compte SMS |
| PLT-10 | Administrateurs de la plateforme | manquant | — | `grantRole`, `revokeRole` | aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner |
| PLT-11 | Dette du guichet | manquant | — | `getDeskDebt`, `requestDeskDebtWriteoff` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## OPE Prestataire

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| OPE-01 | Tableau de bord du prestataire | manquant | — | — | aucune page ; indicateurs du prestataire absents du contrat |
| OPE-02 | Organisateurs | manquant | — | `listOrganizers`, `createOrganizer` | aucune page, alors que les opérations existent |
| OPE-03 | Nouvel organisateur | manquant | — | `createOrganizer` | aucune page |
| OPE-04 | Fiche d’un organisateur | manquant | — | `getOrganizer`, `listOrganizerContracts` | aucune page |
| OPE-05 | Nouvelle version du contrat prestataire–organisateur | manquant | — | `createOrganizerContractVersion` | aucune page |
| OPE-06 | App festivalier : mode et moyens de paiement | partiel | — | `listPspConfigurations`, `createPspConfiguration`, `requestPspConfigurationChange` | moyens de paiement servis par BO-09 ; choix du mode de l'app non servi par une page |
| OPE-07 | Réglages des événements (prestataire) | partiel | — | `listOperatorConfigVersions`, `createOperatorConfigVersion` | versions de configuration servies par BO-06 ; réglages par événement du prestataire non servis |
| OPE-08 | Clés des bracelets | manquant | — | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` | aucune page, alors que les opérations existent |
| OPE-09 | Versements du prestataire | partiel | — | `listPayouts`, `listPayoutEntitlements`, `confirmPayout`, `requestPayoutBatch`, `exportPayoutBatch` | lecture seule dans l'onglet Versements de BO-12 (par événement) ; pas d'écran du prestataire ; actions non servies : valider, confirmer le virement, noter un échec, exporter |
| OPE-12 | Grand livre de l’app | manquant | — | — | opération absente du contrat : grand livre de l'app (seule la réconciliation par événement existe) |
| OPE-11 | Préférences du prestataire | manquant | — | — | opération absente du contrat : préférences du prestataire (compte d'envoi des e-mails) |
| OPE-13 | Administrateurs et postes de personnalisation | manquant | — | `grantRole`, `revokeRole` | aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner |
| OPE-14 | Portefeuilles de l'app bloqués | manquant | — | `requestWalletUnblock` | aucune page ; requestWalletUnblock est réservée à ORGANIZER_ADMIN au contrat, alors que la SPEC 2.0 §3.4 la donne à OPERATOR_ADMIN ; écran ajouté en v2.1, maquette à dessiner |
| OPE-15 | Identifications des clients | manquant | — | `revokeKycVerification` | aucune page, alors que l'opération existe ; écran ajouté en v2.1, maquette à dessiner |
| OPE-16 | Rapprochement du grand livre de l'app | manquant | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |
| OPE-17 | Règles de frais | manquant | — | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## ORG Organisateur

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| ORG-01 | Mes événements | partiel | `/[locale]/events` | `listEvents` | action non servie : nouvel événement (createEvent existe, aucune page) ; rappels d'étape et chiffres clés absents |
| ORG-02 | Nouvel événement (assistant) | manquant | — | `createEvent` | aucune page, alors que l'opération existe |
| ORG-03 | Vue d’ensemble de l’événement | partiel | `/[locale]/events/[eventId]` | `getEvent`, `getResolvedEventConfig`, `listEventSales`, `listAnomalies`, `listDevices`, `getEventRemainingBalances`, `getPartyStatement` | conditions de clôture non affichées (getEventStatusConditions non appelée) ; risque hors ligne absent |
| ORG-04 | Réglages de l’événement | partiel | — | `getResolvedEventConfig`, `updateEvent` | lecture seule de la configuration résolue dans la fiche événement ; pas de réglages par onglets ; configuration à trois niveaux servie par BO-06 |
| ORG-20 | Réglages : app festivalier | manquant | — | `getResolvedEventConfig`, `updateEvent` | aucune page |
| ORG-05 | Politique hors ligne | manquant | — | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getEventOfflineRisk`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` | aucune page, alors que les opérations existent |
| ORG-06 | Commerçants | manquant | — | `listMerchants`, `listParticipations` | aucune page, alors que les opérations existent |
| ORG-07 | Ajouter un commerçant | manquant | — | `createMerchant`, `createParticipation` | aucune page |
| ORG-08 | Points de vente et catalogue | manquant | — | `listPointsOfSale`, `getCatalog`, `createCatalogItem`, `createPointOfSale` | aucune page |
| ORG-09 | Terminaux | partiel | `/[locale]/devices` | `listDevices`, `listPhoneModels` | action non servie : code d'enrôlement (createDeviceEnrollmentCode non appelée) ; révocation seulement dans la fiche |
| ORG-10 | Code d’enrôlement | manquant | — | `createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes` | aucune page, alors que les opérations existent |
| ORG-11 | Personnel de l’événement | manquant | — | `listUsers`, `createUser`, `grantRole`, `revokeRole` | aucune page |
| ORG-12 | Nouveau caissier : code d’activation | manquant | — | `createUser` | aucune page |
| ORG-13 | Bracelets : lots et inventaire | manquant | — | `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory` | aucune page de lots ; la liste des bracelets (BO-03) ne montre ni lots ni inventaire |
| ORG-15 | Anomalies | partiel | `/[locale]/anomalies` | `listAnomalies`, `classifyAnomaly` | chiffres clés de l'en-tête absents (ouvertes, compte d'attente, résolues) ; colonnes terminal ou bracelet, montant et effet à vérifier |
| ORG-16 | Détail d’une anomalie et résolution | partiel | — | `classifyAnomaly` | résolution par une boîte de dialogue de la liste (ORG-15), sans écran de détail ni talon à deux signatures |
| ORG-17 | Clôture de l’événement | manquant | — | `listEventClosingSteps`, `getEventStatusConditions`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` | aucune page, alors que les opérations existent |
| ORG-18 | Versements de l’organisateur | partiel | — | `listPayoutEntitlements`, `listPayouts` | lecture seule dans l'onglet Versements de BO-12 ; actions non servies : valider, bloquer, débloquer, délais et confirmation |
| ORG-19 | Relevés et exports | partiel | — | `getPartyStatement`, `exportAccounting` | onglets Relevé et Export de BO-12 ; pas de liste des relevés ni de génération PDF |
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
| SUP-09 | Sessions de caisse | partiel | — | `listCashSessions`, `getCashSession`, `closeCashSession` | lecture dans l'onglet Caisse de BO-12 ; action non servie : fermer la session (closeCashSession non appelée) |
| SUP-10 | Portefeuille d'un festivalier | manquant | — | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée |

## MCH Commerçant

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| MCH-01 | Tableau de bord du commerçant | manquant | — | — | aucune page ; indicateurs du commerçant absents du contrat |
| MCH-02 | Ventes | partiel | `/[locale]/sales` | `listEventSales` | filtres date, point de vente et vendeur absents ; export PDF ou CSV absent ; liste par événement, non par commerçant ; impasse : /sales sans eventId affiche « aucun événement » et MERCHANT_ADMIN n'a pas listEvents ; l'entrée de barre du commerçant mène à une page vide |
| MCH-03 | Détail d’une vente | partiel | `/[locale]/sales/[transactionId]` | `getSale` | à comparer au PNG : lignes de la vente et vendeur non vérifiés |
| MCH-04 | Vendeurs | manquant | — | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` | aucune page, alors que les opérations existent |
| MCH-05 | Ajouter un vendeur | manquant | — | `createVendor` | aucune page |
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
- action non servie : code d'enrôlement (createDeviceEnrollmentCode non appelée) ; révocation seulement dans la fiche (ORG-09)
- action non servie : nouvel événement (createEvent existe, aucune page) ; rappels d'étape et chiffres clés absents (ORG-01)
- aucune opération de demande d'annulation de vente identifiée dans le contrat (SUP-08)
- aucune page (PLT-03, PLT-04, PLT-05, OPE-03, OPE-04, OPE-05, ORG-20, ORG-07, ORG-08, ORG-11, ORG-12, MCH-05)
- aucune page ; agrégats de contrôles et de redevance absents du contrat (seule la position de trésorerie existe) (PLT-01)
- aucune page ; grantRole et revokeRole ne sont pas permises au rôle MERCHANT_ADMIN (x-roles) : inviter ou retirer un administrateur commerçant n'a pas d'opération permise (MCH-08)
- aucune page ; indicateurs du commerçant absents du contrat (MCH-01)
- aucune page ; indicateurs du prestataire absents du contrat (OPE-01)
- aucune page ; opération absente du contrat : appels des stands (SUP-01)
- aucune page ; opération absente du contrat : avis du juriste joint à la version (PLT-06)
- aucune page ; opération absente du contrat : notifications (rappels de clôture, escalades) ; écran ajouté en v2.1, maquette à dessiner (COM-08)
- aucune page ; requestWalletUnblock est réservée à ORGANIZER_ADMIN au contrat, alors que la SPEC 2.0 §3.4 la donne à OPERATOR_ADMIN ; écran ajouté en v2.1, maquette à dessiner (OPE-14)
- aucune page ; setCatalogPolicy (autorisation du catalogue) n'est pas permise au rôle MERCHANT_ADMIN (MCH-06)
- aucune page de lots ; la liste des bracelets (BO-03) ne montre ni lots ni inventaire (ORG-13)
- aucune page Mon compte ; opération absente du contrat : sessions de la personne connectée (COM-07)
- aucune page, alors que l'opération existe (ORG-02)
- aucune page, alors que l'opération existe ; écran ajouté en v2.1, maquette à dessiner (OPE-15, ORG-21)
- aucune page, alors que les opérations existent (PLT-02, OPE-02, OPE-08, ORG-05, ORG-06, ORG-10, ORG-17, MCH-04)
- aucune page, alors que les opérations existent ; écran ajouté en v2.1, maquette à dessiner (PLT-10, OPE-13)
- aucune page, alors que les opérations existent ; écran ajouté par l'audit de complétude du 7 décembre 2026, maquette dessinée (PLT-11, OPE-16, OPE-17, ORG-22, ORG-23, SUP-10)
- blocs « conditions au moment de la demande » et « ce qui se passera » absents (COM-05)
- chiffres clés de l'en-tête absents (ouvertes, compte d'attente, résolues) ; colonnes terminal ou bracelet, montant et effet à vérifier (ORG-15)
- conditions de clôture non affichées (getEventStatusConditions non appelée) ; risque hors ligne absent (ORG-03)
- filtres date, point de vente et vendeur absents ; export PDF ou CSV absent ; liste par événement, non par commerçant (MCH-02)
- getDevice est refusée au rôle SUPERVISOR (x-roles) ; actions non servies : demande de levée du numéro (waiveSeqGap), import du journal (importDeviceJournal) (SUP-04)
- impasse : /sales sans eventId affiche « aucun événement » et MERCHANT_ADMIN n'a pas listEvents ; l'entrée de barre du commerçant mène à une page vide (MCH-02)
- lecture dans l'onglet Caisse de BO-12 ; action non servie : fermer la session (closeCashSession non appelée) (SUP-09)
- lecture seule dans l'onglet Versements de BO-12 ; actions non servies : valider, bloquer, débloquer, délais et confirmation (ORG-18)
- lecture seule dans l'onglet Versements de BO-12 (par événement) ; pas d'écran du prestataire ; actions non servies : valider, confirmer le virement, noter un échec, exporter (OPE-09)
- lecture seule de la configuration résolue dans la fiche événement ; pas de réglages par onglets ; configuration à trois niveaux servie par BO-06 (ORG-04)
- listDevices est refusée au rôle SUPERVISOR (x-roles : OPERATOR_ADMIN, ORGANIZER_ADMIN) ; la liste du superviseur n'est pas servable (SUP-03)
- moyens de paiement servis par BO-09 ; choix du mode de l'app non servi par une page (OPE-06)
- onglets Relevé et Export de BO-12 ; pas de liste des relevés ni de génération PDF (ORG-19)
- opération absente du contrat : appels des stands (prise en charge, clôture) (SUP-02)
- opération absente du contrat : calendriers de jours ouvrés (PLT-08)
- opération absente du contrat : fournisseur d'identité et compte SMS (PLT-09)
- opération absente du contrat : grand livre de l'app (seule la réconciliation par événement existe) (OPE-12)
- opération absente du contrat : journal d'audit (lecture, filtres, export CSV) (COM-06)
- opération absente du contrat : personnel bloqué et déblocage (SUP-07)
- opération absente du contrat : préférences du prestataire (compte d'envoi des e-mails) (OPE-11)
- opération absente du contrat : versements de redevance à valider ou bloquer (PLT-07)
- recherche, filtres par action et par événement, et colonne Montant absents (COM-04)
- relevé par événement dans BO-12 ; pas d'écran commerçant ni de versements du commerçant (MCH-07)
- rendu par le sélecteur d'espace de la coque, pas par une page dédiée (COM-03)
- résolution par une boîte de dialogue de la liste (ORG-15), sans écran de détail ni talon à deux signatures (ORG-16)
- servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur (SUP-06)
- servi par le serveur d'identité (thème Keycloak, lot 10) (COM-01, COM-02)
- trois onglets absents (à valider, mes demandes, décidées) : la page n'a qu'un filtre d'état (COM-04)
- versions de configuration servies par BO-06 ; réglages par événement du prestataire non servis (OPE-07)
