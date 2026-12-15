# Carte des écrans des maquettes face au contrat

> Source : `apps/back-office/src/lib/nav/screen-map.json` (mission 14c, lot WP03), généré par
> `npm run gen:screen-map` : ne pas modifier à la main. Document **non normatif** : la source de
> vérité est le contrat (`openapi.yaml`) ; les routes sont celles du back-office actuel, pas les URL
> proposées par les maquettes. Classement établi le 2026-12-06 ; la date n'est modifiée qu'à la main
> avec la carte (le fichier doit rester reproductible).

## Synthèse

| Profil | Servis | Partiels | Manquants | Total |
| --- | ---: | ---: | ---: | ---: |
| COM Communs | 5 | 3 | 0 | 8 |
| PLT Plateforme | 11 | 0 | 0 | 11 |
| OPE Prestataire | 15 | 1 | 0 | 16 |
| ORG Organisateur | 20 | 2 | 0 | 22 |
| SUP Superviseur | 8 | 1 | 0 | 9 |
| MCH Commerçant | 8 | 0 | 0 | 8 |
| **Total maquettes** | 67 | 7 | 0 | 74 |

Entrées hors maquette (pages servies sans écran équivalent) : 17.

## COM Communs

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| COM-01 | Connexion | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-02 | Activer mon compte (invitation) | partiel | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-03 | Choisir un espace | partiel | — | — | rendu par le sélecteur d'espace de la coque, pas par une page dédiée |
| COM-04 | Demandes d’approbation | servi | `/[locale]/approvals` | `listApprovalRequests` | — |
| COM-05 | Détail d’une demande et décision | servi | `/[locale]/approvals/[approvalRequestId]` | `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` | — |
| COM-06 | Journal d’audit | servi | `/[locale]/audit` | `listAuditEvents` | — |
| COM-07 | Mon compte | servi | `/[locale]/account` | — | — |
| COM-08 | Notifications | servi | `/[locale]/notifications` | `listStaffNotifications`, `markStaffNotificationRead`, `getStaffNotificationUnreadCount` | — |

## PLT Plateforme

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| PLT-01 | Vue d’ensemble de la plateforme | servi | `/[locale]/platform` | `getPlatformCashPosition`, `listIssuanceCoverage` | — |
| PLT-02 | Prestataires | servi | `/[locale]/operators` | `listOperators`, `createOperator` | — |
| PLT-03 | Fiche d’un prestataire | servi | `/[locale]/operators/[operatorId]` | `getOperator`, `listOrganizers`, `listPlatformContracts`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser` | — |
| PLT-04 | Nouvelle version du contrat plateforme–prestataire | servi | — | `createPlatformContractVersion` | — |
| PLT-05 | Profils de législation | servi | `/[locale]/jurisdictions` | `listJurisdictionProfiles`, `getJurisdictionProfile`, `createJurisdictionProfile` | — |
| PLT-06 | Nouvelle version d’un profil de législation | servi | — | `createJurisdictionProfileVersion` | — |
| PLT-07 | Redevance : versements à valider | servi | `/[locale]/platform/royalty` | `listRoyaltyLines`, `validateRoyaltyLine`, `blockRoyaltyLine`, `unblockRoyaltyLine`, `getRoyaltyContestDelay`, `setRoyaltyContestDelay` | — |
| PLT-08 | Calendriers des jours ouvrés | servi | `/[locale]/platform/closed-days` | `listClosedDays`, `addClosedDay`, `removeClosedDay` | — |
| PLT-09 | Identité et SMS | servi | `/[locale]/platform/identity` | `getPlatformIdentitySettings`, `getOperatorSmsAccount` | — |
| PLT-10 | Administrateurs de la plateforme | servi | `/[locale]/platform/admins` | `listPlatformAdmins`, `createPlatformAdmin`, `revokePlatformAdmin` | — |
| PLT-11 | Dette du guichet | servi | `/[locale]/platform/desk-debt` | `getDeskDebt`, `getOperatorDeskDebt`, `requestDeskDebtWriteoff` | — |

## OPE Prestataire

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| OPE-01 | Tableau de bord du prestataire | servi | `/[locale]/dashboard` | `getOperatorDashboard` | — |
| OPE-02 | Organisateurs | servi | `/[locale]/organizers` | `listOrganizers`, `createOrganizer` | — |
| OPE-03 | Nouvel organisateur | servi | — | `createOrganizer` | — |
| OPE-04 | Fiche d’un organisateur | servi | `/[locale]/organizers/[organizerId]` | `getOrganizer`, `listOrganizerContracts`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser` | — |
| OPE-05 | Nouvelle version du contrat prestataire–organisateur | servi | — | `createOrganizerContractVersion` | — |
| OPE-06 | App festivalier : mode et moyens de paiement | servi | `/[locale]/app-mode` | `listOperatorConfigVersions`, `createOperatorConfigVersion` | — |
| OPE-07 | Réglages des événements (prestataire) | servi | — | `getResolvedEventConfig`, `updateEvent` | — |
| OPE-08 | Clés des bracelets | servi | `/[locale]/tag-keys` | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` | — |
| OPE-09 | Versements du prestataire | servi | `/[locale]/payouts` | `listPayouts`, `listPayoutEntitlements`, `confirmPayout`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| OPE-12 | Grand livre de l’app | partiel | `/[locale]/app-ledger` | `getOperatorAppLedger` | attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran |
| OPE-11 | Préférences du prestataire | servi | `/[locale]/preferences` | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail` | — |
| OPE-13 | Administrateurs et postes de personnalisation | servi | `/[locale]/operator/admins` | `listUsers`, `grantRole`, `revokeRole` | — |
| OPE-14 | Portefeuilles de l'app bloqués | servi | `/[locale]/operator/blocked-wallets` | `listBlockedAppWallets`, `requestWalletUnblock` | — |
| OPE-15 | Identifications des clients | servi | `/[locale]/kyc` | `listKycVerifications`, `revokeKycVerification` | — |
| OPE-16 | Rapprochement du grand livre de l'app | servi | `/[locale]/reconciliation` | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation` | — |
| OPE-17 | Règles de frais | servi | `/[locale]/fee-rules` | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | — |

## ORG Organisateur

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| ORG-01 | Mes événements | partiel | `/[locale]/events` | `listEvents`, `getEventStatusConditions` | le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur |
| ORG-02 | Nouvel événement (assistant) | servi | `/[locale]/events/new` | `createEvent` | — |
| ORG-03 | Vue d’ensemble de l’événement | servi | `/[locale]/events/[eventId]` | `getEvent`, `getResolvedEventConfig`, `listEventSales`, `listAnomalies`, `listDevices`, `getEventRemainingBalances`, `getPartyStatement`, `getEventStatusConditions`, `getEventOfflineRisk` | — |
| ORG-04 | Réglages de l’événement | servi | `/[locale]/events/[eventId]/settings` | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-20 | Réglages : app festivalier | servi | — | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-05 | Politique hors ligne | servi | `/[locale]/events/[eventId]/offline` | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getEventOfflineRisk`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` | — |
| ORG-06 | Commerçants | servi | `/[locale]/events/[eventId]/merchants` | `listMerchants`, `listParticipations` | — |
| ORG-07 | Ajouter un commerçant | servi | — | `createMerchant`, `createParticipation` | — |
| ORG-08 | Points de vente et catalogue | servi | `/[locale]/events/[eventId]/merchants/[participationId]` | `listPointsOfSale`, `getCatalog`, `createCatalogItem`, `updateCatalogItem`, `updateCatalogCategory`, `setCatalogPolicy`, `createPointOfSale`, `listParticipations`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser` | — |
| ORG-09 | Terminaux | servi | `/[locale]/devices` | `listDevices`, `listPhoneModels`, `createDeviceEnrollmentCode` | — |
| ORG-10 | Code d’enrôlement | servi | `/[locale]/devices/enrollment-codes` | `createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes` | — |
| ORG-11 | Personnel de l’événement | servi | `/[locale]/staff` | `listUsers`, `createUser`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser` | — |
| ORG-12 | Nouveau caissier : code d’activation | partiel | — | `createStaffAccount`, `createUser` | activation : mission E (connexion du personnel) ; le code est affiché une fois à la création |
| ORG-13 | Bracelets : lots et inventaire | servi | `/[locale]/media/batches` | `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory` | — |
| ORG-15 | Anomalies | servi | `/[locale]/anomalies` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-16 | Détail d’une anomalie et résolution | servi | `/[locale]/anomalies/[anomalyId]` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-17 | Clôture de l’événement | servi | `/[locale]/events/[eventId]/closing` | `listEventClosingSteps`, `getEventStatusConditions`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` | — |
| ORG-18 | Versements de l’organisateur | servi | — | `listPayoutEntitlements`, `listPayouts`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| ORG-19 | Relevés et exports | servi | — | `getPartyStatement`, `exportAccounting` | — |
| ORG-21 | Identifications des clients de l'événement | servi | — | `listKycVerifications`, `revokeKycVerification` | — |
| ORG-22 | Rapprochement des relevés | servi | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation`, `getEventRemainingBalances` | — |
| ORG-23 | Dépôts d'espèces en banque | servi | `/[locale]/cash-deposits` | `listCashDeposits`, `requestCashDeposit` | — |

## SUP Superviseur

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| SUP-01 | Poste de supervision | servi | `/[locale]/supervision` | `listDevices`, `listEventBlockedVendors`, `listEventStandCalls` | — |
| SUP-02 | Appel d’un stand | servi | `/[locale]/supervision/calls/[callId]` | `getStandCall`, `takeStandCall`, `closeStandCall` | — |
| SUP-03 | Terminaux de l’événement | servi | — | `listDevices` | — |
| SUP-04 | Détail d’un terminal | servi | `/[locale]/devices/[deviceId]` | `getDevice`, `suspendDevice`, `revokeDevice`, `reactivateDevice` | — |
| SUP-06 | Bracelet : recherche et sortie de liste noire | partiel | — | `searchMedia`, `requestMediaReinstatement` | servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur |
| SUP-07 | Personnel bloqué | servi | `/[locale]/supervision/blocked-vendors` | `listEventBlockedVendors` | — |
| SUP-08 | Ventes : demander une annulation | servi | `/[locale]/events/[eventId]/sale-reversal-requests` | `listEventSaleReversalRequests`, `validateSaleReversalRequest`, `refuseSaleReversalRequest` | — |
| SUP-09 | Sessions de caisse | servi | — | `listCashSessions`, `getCashSession`, `closeCashSession` | — |
| SUP-10 | Portefeuille d'un festivalier | servi | `/[locale]/customers` | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | — |

## MCH Commerçant

| Id | Titre | Classement | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- |
| MCH-01 | Tableau de bord du commerçant | servi | `/[locale]/merchant/events/[eventId]` | `listEventSales`, `listPointsOfSale` | — |
| MCH-02 | Ventes | servi | `/[locale]/sales` | `listEventSales`, `listParticipations`, `listPointsOfSale`, `listVendors` | — |
| MCH-03 | Détail d’une vente | servi | `/[locale]/sales/[transactionId]` | `getSale`, `listVendors`, `reversePayment` | — |
| MCH-04 | Vendeurs | servi | `/[locale]/vendors` | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` | — |
| MCH-05 | Ajouter un vendeur | servi | — | `createVendor` | — |
| MCH-06 | Catalogue (si autorisé) | servi | `/[locale]/merchant/catalog` | `getCatalog`, `createCatalogCategory`, `createCatalogItem`, `updateCatalogCategory`, `updateCatalogItem` | — |
| MCH-07 | Relevés et versements | servi | `/[locale]/merchant/payouts` | `listMerchantPayouts` | — |
| MCH-08 | Administrateurs du commerçant | servi | `/[locale]/merchant/admins` | `listMerchantAdmins` | — |

## Hors maquette

| Id | Titre | Route actuelle | Opérations | Barre latérale |
| --- | --- | --- | --- | --- |
| BO-01 | Accueil (tableau de bord actuel) | `/[locale]` | — | main 20 (PLT, OPE, ORG, SUP, MCH, STAFF) |
| BO-02 | Recherche par téléphone ou bracelet | `/[locale]/search` | `searchMedia` | field 0 (OPE, ORG, SUP, MCH, STAFF) |
| BO-03 | Bracelets (liste actuelle) | `/[locale]/media` | `listMedia` | field 1 (OPE, ORG, SUP, STAFF) |
| BO-04 | Fiche d'un bracelet | `/[locale]/media/[mediaId]` | `getMediaAdmin`, `getWalletOverview`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` | — |
| BO-05 | Modèles de téléphone | `/[locale]/phone-models` | `listPhoneModels` | settings 9 (PLT, OPE, ORG) |
| BO-06 | Configuration à trois niveaux | `/[locale]/config` | `listOrganizerConfigVersions` | settings 6 (PLT, OPE, ORG) |
| BO-07 | Configuration d'un niveau | `/[locale]/config/[level]` | `listPlatformConfigVersions`, `listOperatorConfigVersions`, `listOrganizerConfigVersions`, `createPlatformConfigVersion`, `createOperatorConfigVersion`, `createOrganizerConfigVersion` | — |
| BO-08 | Configuration d'un organisateur | `/[locale]/config/[level]/[organizerId]` | `listOrganizerConfigVersions`, `listOrganizers`, `createOrganizerConfigVersion` | — |
| BO-09 | Moyens de paiement (PSP) | `/[locale]/psp` | `listPspConfigurations` | settings 2 (OPE, ORG) |
| BO-10 | PSP d'un organisateur | `/[locale]/psp/[organizerId]` | `listPspConfigurations`, `listOrganizers`, `createPspConfiguration`, `storePspSecret`, `listApprovalRequests` | — |
| BO-11 | Configuration PSP | `/[locale]/psp/config/[pspConfigId]` | `getPspConfiguration`, `requestPspConfigurationChange` | — |
| BO-12 | Finances d'un événement | `/[locale]/finance/[eventId]` | `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting`, `listStatementLines`, `importAccountStatement`, `matchStatementLine` | — |
| BO-13 | Session de caisse | `/[locale]/finance/[eventId]/cash/[cashSessionId]` | `getCashSession` | — |
| BO-14 | Mes événements | `/[locale]/merchant` | `listMerchantEvents` | main 0 (MCH) |
| BO-15 | Redevance de la plateforme (vue du prestataire) | `/[locale]/royalty` | `listRoyaltyLines`, `getRoyaltyContestDelay`, `confirmRoyaltyPayment`, `contestRoyaltyLine` | money 1 (OPE) |
| BO-16 | Choix des moyens de paiement de l’événement | `/[locale]/events/[eventId]/psp` | `getEventPspSelections`, `setEventPspSelection` | settings 2 (ORG) |
| BO-17 | Relevé du commerçant pour un événement | `/[locale]/merchant/events/[eventId]/statement` | `getPartyStatement` | money 1 (MCH) |

## Opérations ou données absentes du contrat, ou écarts à signaler

Liste dédoublonnée des manques, avec les écrans concernés.

- activation : mission E (connexion du personnel) ; le code est affiché une fois à la création (ORG-12)
- attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran (OPE-12)
- le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur (ORG-01)
- rendu par le sélecteur d'espace de la coque, pas par une page dédiée (COM-03)
- servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur (SUP-06)
- servi par le serveur d'identité (thème Keycloak, lot 10) (COM-01, COM-02)
