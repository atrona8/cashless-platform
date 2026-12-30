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
| PLT Plateforme | 13 | 0 | 0 | 13 |
| OPE Prestataire | 16 | 1 | 0 | 17 |
| ORG Organisateur | 22 | 1 | 1 | 24 |
| SUP Superviseur | 8 | 1 | 0 | 9 |
| MCH Commerçant | 8 | 0 | 0 | 8 |
| **Total maquettes** | 72 | 6 | 1 | 79 |

Entrées hors maquette (pages servies sans écran équivalent) : 19.

## COM Communs

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| COM-01 | Connexion | partiel | — | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-02 | Activer mon compte (invitation) | partiel | — | — | — | servi par le serveur d'identité (thème Keycloak, lot 10) |
| COM-03 | Choisir un espace | partiel | — | — | — | rendu par le sélecteur d'espace de la coque, pas par une page dédiée |
| COM-04 | Demandes d’approbation | servi | Contrôle | `/[locale]/approvals` | `listApprovalRequests` | — |
| COM-05 | Détail d’une demande et décision | servi | — | `/[locale]/approvals/[approvalRequestId]` | `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` | — |
| COM-06 | Journal d’audit | servi | Contrôle | `/[locale]/audit` | `listAuditEvents` | — |
| COM-07 | Mon compte | servi | — | `/[locale]/account` | — | — |
| COM-08 | Notifications | servi | Contrôle | `/[locale]/notifications` | `listStaffNotifications`, `markStaffNotificationRead`, `getStaffNotificationUnreadCount` | — |

## PLT Plateforme

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| PLT-01 | Vue d’ensemble de la plateforme | servi | Accueil | `/[locale]/platform` | `getPlatformCashPosition`, `listIssuanceCoverage` | — |
| PLT-02 | Prestataires | servi | Personnes | `/[locale]/operators` | `listOperators`, `createOperator` | — |
| PLT-03 | Fiche d’un prestataire | servi | — | `/[locale]/operators/[operatorId]` | `getOperator`, `listOrganizers`, `listPlatformContracts`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser`, `enableUser` | — |
| PLT-04 | Nouvelle version du contrat plateforme–prestataire | servi | — | — | `createPlatformContractVersion` | — |
| PLT-05 | Profils de législation | servi | Réglages | `/[locale]/jurisdictions` | `listJurisdictionProfiles`, `getJurisdictionProfile`, `createJurisdictionProfile` | — |
| PLT-06 | Nouvelle version d’un profil de législation | servi | — | — | `createJurisdictionProfileVersion` | — |
| PLT-07 | Redevance : versements à valider | servi | Argent | `/[locale]/platform/royalty` | `listRoyaltyLines`, `validateRoyaltyLine`, `blockRoyaltyLine`, `unblockRoyaltyLine`, `getRoyaltyContestDelay`, `setRoyaltyContestDelay`, `getRoyaltyLine` | — |
| PLT-08 | Calendriers des jours ouvrés | servi | Réglages | `/[locale]/platform/closed-days` | `listClosedDays`, `addClosedDay`, `removeClosedDay` | — |
| PLT-09 | Identité et SMS | servi | Réglages | `/[locale]/platform/identity` | `getPlatformIdentitySettings`, `getPlatformSmsPolicy`, `setPlatformSmsPolicy`, `getOperatorSmsAccount` | — |
| PLT-10 | Administrateurs de la plateforme | servi | Personnes | `/[locale]/platform/admins` | `listPlatformAdmins`, `createPlatformAdmin`, `revokePlatformAdmin` | — |
| PLT-11 | Dette du guichet | servi | Argent | `/[locale]/platform/desk-debt` | `getDeskDebt`, `getOperatorDeskDebt`, `requestDeskDebtWriteoff` | — |
| PLT-12 | Règles de redevance d’un prestataire | servi | Argent | `/[locale]/platform/fee-rules` | `listPlatformFeeRules`, `createPlatformFeeRule`, `replaceFeeRule` | — |
| PLT-13 | Virements des PSP vers la banque | servi | Argent | `/[locale]/platform/psp-settlements` | `listPspSettlements`, `requestPspSettlement`, `getPlatformCashPosition`, `listOperators`, `listEvents`, `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest` | — |

## OPE Prestataire

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| OPE-01 | Tableau de bord du prestataire | servi | Accueil | `/[locale]/dashboard` | `getOperatorDashboard`, `getEvent`, `listPayouts` | — |
| OPE-02 | Organisateurs | servi | Personnes | `/[locale]/organizers` | `listOrganizers`, `createOrganizer` | — |
| OPE-03 | Nouvel organisateur | servi | — | — | `createOrganizer` | — |
| OPE-04 | Fiche d’un organisateur | servi | — | `/[locale]/organizers/[organizerId]` | `getOrganizer`, `listOrganizerContracts`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser`, `enableUser` | — |
| OPE-05 | Nouvelle version du contrat prestataire–organisateur | servi | — | — | `createOrganizerContractVersion` | — |
| OPE-06 | App festivalier : mode et moyens de paiement | servi | Réglages | `/[locale]/app-mode` | `listOperatorConfigVersions`, `createOperatorConfigVersion` | — |
| OPE-07 | Réglages du prestataire | servi | Réglages | `/[locale]/operator-settings` | `listOperatorConfigVersions`, `createOperatorConfigVersion`, `setOfflineCeiling` | — |
| OPE-08 | Clés des bracelets | servi | Réglages | `/[locale]/tag-keys` | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs`, `retryTagKeyJob`, `listTagKeyCheckRuns` | — |
| OPE-09 | Versements du prestataire | servi | Argent | `/[locale]/payouts` | `listPayouts`, `listPayoutEntitlements`, `requestPayoutBatch`, `exportPayoutBatch`, `getOperatorPayoutJustification` | — |
| OPE-12 | Grand livre de l’app | partiel | Argent | `/[locale]/app-ledger` | `getOperatorAppLedger` | attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran |
| OPE-11 | Préférences du prestataire | servi | Réglages | `/[locale]/preferences` | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail`, `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`, `testOperatorSmsAccount` | — |
| OPE-13 | Administrateurs et postes de personnalisation | servi | Personnes | `/[locale]/operator/admins` | `listUsers`, `grantRole`, `revokeRole` | — |
| OPE-14 | Portefeuilles de l'app bloqués | servi | Terrain | `/[locale]/operator/blocked-wallets` | `listBlockedAppWallets`, `requestWalletUnblock` | — |
| OPE-15 | Identifications des clients | servi | Contrôle | `/[locale]/kyc` | `listKycVerifications`, `revokeKycVerification` | — |
| OPE-16 | Rapprochement du grand livre de l'app | servi | Argent | `/[locale]/reconciliation` | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation` | — |
| OPE-17 | Règles de frais | servi | Réglages | `/[locale]/fee-rules` | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | — |
| OPE-19 | Correspondances comptables | servi | Argent | `/[locale]/account-mappings` | `listAccountMappings` | — |

## ORG Organisateur

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| ORG-01 | Mes événements | partiel | Accueil | `/[locale]/events` | `listEvents`, `getEventStatusConditions` | le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur |
| ORG-02 | Nouvel événement (assistant) | servi | — | `/[locale]/events/new` | `createEvent` | — |
| ORG-03 | Vue d’ensemble de l’événement | servi | Événement | `/[locale]/events/[eventId]` | `getEvent`, `getResolvedEventConfig`, `listEventSales`, `listAnomalies`, `listDevices`, `getEventRemainingBalances`, `getPartyStatement`, `getEventStatusConditions`, `getEventOfflineRisk` | — |
| ORG-04 | Réglages de l’événement | servi | Réglages | `/[locale]/events/[eventId]/settings` | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-20 | Réglages : app festivalier | servi | — | — | `getResolvedEventConfig`, `updateEvent` | — |
| ORG-05 | Politique hors ligne | servi | Réglages | `/[locale]/events/[eventId]/offline` | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getEventOfflineRisk`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` | — |
| ORG-06 | Commerçants | servi | Personnes | `/[locale]/events/[eventId]/merchants` | `listMerchants`, `listParticipations` | — |
| ORG-07 | Ajouter un commerçant | servi | — | — | `createMerchant`, `createParticipation` | — |
| ORG-08 | Points de vente et catalogue | servi | — | `/[locale]/events/[eventId]/merchants/[participationId]` | `listPointsOfSale`, `getCatalog`, `createCatalogItem`, `updateCatalogItem`, `updateCatalogCategory`, `setCatalogPolicy`, `createPointOfSale`, `listParticipations`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser`, `enableUser` | — |
| ORG-09 | Terminaux | servi | Terrain | `/[locale]/devices` | `listDevices`, `listPhoneModels`, `createDeviceEnrollmentCode` | — |
| ORG-10 | Code d’enrôlement | servi | — | `/[locale]/devices/enrollment-codes` | `createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes` | — |
| ORG-11 | Personnel de l’événement | servi | Personnes | `/[locale]/staff` | `listUsers`, `createUser`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser`, `enableUser` | — |
| ORG-12 | Nouveau caissier : code d’activation | servi | — | `/[locale]/staff` | `createUser`, `grantRole`, `resendCashierAccess` | — |
| ORG-13 | Bracelets : lots et inventaire | servi | Terrain | `/[locale]/media/batches` | `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory` | — |
| ORG-13b | Lot de bracelets : codes de rattachement et rattrapage | servi | — | `/[locale]/media/batches/[batchId]` | `getMediaBatch`, `updateMediaBatch`, `issueClaimCodeOrder`, `importClaimCodeAssociations`, `catchUpBatchPreload` | — |
| ORG-15 | Anomalies | servi | Terrain | `/[locale]/anomalies` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-16 | Détail d’une anomalie et résolution | servi | — | `/[locale]/anomalies/[anomalyId]` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-17 | Clôture de l’événement | servi | Événement | `/[locale]/events/[eventId]/closing` | `listEventClosingSteps`, `getEventStatusConditions`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` | — |
| ORG-18 | Versements de l’organisateur | manquant | — | — | — | retiré par la mission MU : la plateforme et le prestataire suivent les versements (BO-18, OPE-09), l’organisateur n’y a aucun accès |
| ORG-19 | Relevés et exports | servi | Argent | — | `getPartyStatement`, `exportAccounting` | — |
| ORG-21 | Identifications des clients de l'événement | servi | Terrain | — | `listKycVerifications`, `revokeKycVerification` | — |
| ORG-22 | Rapprochement des relevés | servi | Argent | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation`, `getEventRemainingBalances`, `listOtherPaymentGaps`, `getOtherPaymentReceipt`, `requestOtherPaymentLoss` | — |
| ORG-23 | Dépôts d'espèces en banque | servi | Argent | `/[locale]/cash-deposits` | `listCashDeposits`, `requestCashDeposit` | — |
| ORG-24 | Vendeurs de l’organisateur | servi | Personnes | `/[locale]/vendors` | `listVendors`, `getVendor` | — |

## SUP Superviseur

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| SUP-01 | Poste de supervision | servi | Accueil | `/[locale]/supervision` | `listDevices`, `listEventBlockedVendors`, `listEventStandCalls` | — |
| SUP-02 | Appel d’un stand | servi | — | `/[locale]/supervision/calls/[callId]` | `getStandCall`, `takeStandCall`, `closeStandCall` | — |
| SUP-03 | Terminaux de l’événement | servi | Terrain | — | `listDevices` | — |
| SUP-04 | Détail d’un terminal | servi | — | `/[locale]/devices/[deviceId]` | `getDevice`, `suspendDevice`, `revokeDevice`, `reactivateDevice` | — |
| SUP-06 | Bracelet : recherche et sortie de liste noire | partiel | Terrain | — | `searchMedia`, `requestMediaReinstatement` | servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur |
| SUP-07 | Personnel bloqué | servi | Terrain | `/[locale]/supervision/blocked-vendors` | `listEventBlockedVendors` | — |
| SUP-08 | Ventes : demander une annulation | servi | Argent | `/[locale]/events/[eventId]/sale-reversal-requests` | `listEventSaleReversalRequests`, `validateSaleReversalRequest`, `refuseSaleReversalRequest` | — |
| SUP-09 | Sessions de caisse | servi | Argent | — | `listCashSessions`, `getCashSession`, `countCashSession`, `closeCashSession` | — |
| SUP-10 | Portefeuille d'un festivalier | servi | Terrain | `/[locale]/customers` | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | — |

## MCH Commerçant

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| MCH-01 | Tableau de bord du commerçant | servi | — | `/[locale]/merchant/events/[eventId]` | `listEventSales`, `listPointsOfSale` | — |
| MCH-02 | Ventes | servi | — | `/[locale]/sales` | `listEventSales`, `listParticipations`, `listPointsOfSale`, `listVendors` | — |
| MCH-03 | Détail d’une vente | servi | — | `/[locale]/sales/[transactionId]` | `getSale`, `listVendors`, `reversePayment` | — |
| MCH-04 | Vendeurs | servi | Personnes | `/[locale]/vendors` | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin`, `setVendorPosAccess` | — |
| MCH-05 | Ajouter un vendeur | servi | — | — | `createVendor` | — |
| MCH-06 | Catalogue (si autorisé) | servi | Terrain | `/[locale]/merchant/catalog` | `getCatalog`, `createCatalogCategory`, `createCatalogItem`, `updateCatalogCategory`, `updateCatalogItem` | — |
| MCH-07 | Relevés et versements | servi | Argent | `/[locale]/merchant/payouts` | `listMerchantPayouts` | — |
| MCH-08 | Administrateurs du commerçant | servi | Personnes | `/[locale]/merchant/admins` | `listMerchantAdmins`, `inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin` | — |

## Hors maquette

| Id | Titre | Thème du menu | Route actuelle | Opérations | Barre latérale |
| --- | --- | --- | --- | --- | --- |
| BO-01 | Accueil (tableau de bord actuel) | Accueil | `/[locale]` | — | main 20 (STAFF) |
| BO-02 | Recherche par téléphone ou bracelet | Terrain | `/[locale]/search` | `searchMedia` | field 0 (OPE, ORG, SUP, MCH, STAFF) |
| BO-03 | Bracelets (liste actuelle) | Terrain | `/[locale]/media` | `listMedia` | field 1 (OPE, ORG, SUP, STAFF) |
| BO-04 | Fiche d'un bracelet | — | `/[locale]/media/[mediaId]` | `getMediaAdmin`, `getWalletOverview`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` | — |
| BO-05 | Modèles de téléphone | Réglages | `/[locale]/phone-models` | `listPhoneModels` | settings 9 (PLT, OPE, ORG) |
| BO-06 | Configuration à trois niveaux | — | `/[locale]/config` | `listOrganizerConfigVersions` | fondu dans PLT-05, OPE-07, ORG-04 |
| BO-07 | Configuration d'un niveau | — | `/[locale]/config/[level]` | `listPlatformConfigVersions`, `listOperatorConfigVersions`, `listOrganizerConfigVersions`, `createPlatformConfigVersion`, `createOperatorConfigVersion`, `createOrganizerConfigVersion` | fondu dans PLT-05, OPE-07, ORG-04 |
| BO-08 | Configuration d'un organisateur | — | `/[locale]/config/[level]/[organizerId]` | `listOrganizerConfigVersions`, `listOrganizers`, `createOrganizerConfigVersion` | fondu dans ORG-04 |
| BO-09 | Moyens de paiement (PSP) | Réglages | `/[locale]/psp` | `listPspConfigurations` | settings 2 (OPE, ORG) |
| BO-10 | PSP d'un organisateur | — | `/[locale]/psp/[organizerId]` | `listPspConfigurations`, `listOrganizers`, `createPspConfiguration`, `storePspSecret`, `listApprovalRequests` | — |
| BO-11 | Configuration PSP | — | `/[locale]/psp/config/[pspConfigId]` | `getPspConfiguration`, `requestPspConfigurationChange` | — |
| BO-12 | Finances d'un événement | — | `/[locale]/finance/[eventId]` | `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting`, `listStatementLines`, `importAccountStatement`, `matchStatementLine`, `listOtherPaymentGaps`, `getOtherPaymentReceipt`, `requestOtherPaymentLoss` | — |
| BO-13 | Session de caisse | — | `/[locale]/finance/[eventId]/cash/[cashSessionId]` | `getCashSession` | — |
| BO-14 | Mes événements | Accueil | `/[locale]/merchant` | `listMerchantEvents` | main 0 (MCH) |
| BO-15 | Redevance de la plateforme (vue du prestataire) | Argent | `/[locale]/royalty` | `listRoyaltyLines`, `getRoyaltyContestDelay`, `confirmRoyaltyPayment`, `contestRoyaltyLine` | money 1 (OPE) |
| BO-16 | Choix des moyens de paiement de l’événement | — | `/[locale]/events/[eventId]/psp` | `getEventPspSelections`, `setEventPspSelection` | fondu dans ORG-20 |
| BO-17 | Relevé du commerçant pour un événement | Argent | `/[locale]/merchant/events/[eventId]/statement` | `getPartyStatement` | money 1 (MCH) |
| BO-18 | Versements des prestataires | Argent | `/[locale]/platform/payouts` | `listPayouts`, `validatePayout`, `blockPayout`, `unblockPayout`, `confirmPayout`, `validatePayoutResult`, `rejectPayoutResult`, `listOperators`, `listEvents`, `getOperatorPayoutJustification` | money 0 (PLT) |
| BO-19 | Corrections de recharges | Argent | `/[locale]/events/[eventId]/cash-topup-corrections` | `listCashTopupCorrections` | money 5 (SUP, ORG) |

## Opérations ou données absentes du contrat, ou écarts à signaler

Liste dédoublonnée des manques, avec les écrans concernés.

- attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran (OPE-12)
- le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur (ORG-01)
- rendu par le sélecteur d'espace de la coque, pas par une page dédiée (COM-03)
- retiré par la mission MU : la plateforme et le prestataire suivent les versements (BO-18, OPE-09), l’organisateur n’y a aucun accès (ORG-18)
- servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur (SUP-06)
- servi par le serveur d'identité (thème Keycloak, lot 10) (COM-01, COM-02)

## Menu en sept thèmes

Le menu de gauche est groupé en sept thèmes, les mêmes et dans le même ordre pour tous les rôles :
Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages. « Mon compte » est le bloc fixe du bas. Un thème sans
entrée pour un rôle est masqué. « — » : sous-page, fenêtre ou écran fondu, sans entrée de menu propre.
