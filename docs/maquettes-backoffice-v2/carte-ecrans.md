# Carte des écrans des maquettes face au contrat

> Source : `apps/back-office/src/lib/nav/screen-map.json` (mission 14c, lot WP03), généré par
> `npm run gen:screen-map`. **Mise à jour à la main le 15/12/2026 par la mission AU (lot WP01)**, d'après
> `kitty-specs/corrections-audit-01M9XGQ7/interfaces.md` §3 : le lot WP07 inscrit les écrans dans `screen-map.json`, puis
> régénère ce fichier, qui remplacera cette version. Document **non normatif** : la source de
> vérité est le contrat (`openapi.yaml`) ; les routes sont celles du back-office actuel, pas les URL
> proposées par les maquettes. Classement établi le 2026-12-06 ; la date n'est modifiée qu'à la main
> avec la carte (le fichier doit rester reproductible).

## Synthèse

| Profil | Servis | Partiels | Manquants | Total |
| --- | ---: | ---: | ---: | ---: |
| COM Communs | 5 | 3 | 0 | 8 |
| PLT Plateforme | 11 | 0 | 1 | 12 |
| OPE Prestataire | 15 | 1 | 1 | 17 |
| ORG Organisateur | 21 | 1 | 2 | 24 |
| SUP Superviseur | 8 | 1 | 0 | 9 |
| MCH Commerçant | 8 | 0 | 0 | 8 |
| **Total maquettes** | 68 | 6 | 4 | 78 |

Entrées hors maquette (pages servies sans écran équivalent) : 17, toutes décrites par une fiche de `screens.json` depuis la mission AU ; 5 sont fondues dans un autre écran (BO-01, BO-06, BO-07, BO-08, BO-16). Colonne « Manquants » : les 4 écrans à construire par la mission AU (PLT-12, OPE-19, ORG-13b, ORG-24), avec fiche et maquette.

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
| PLT-07 | Redevance : versements à valider | servi | Argent | `/[locale]/platform/royalty` | `listRoyaltyLines`, `validateRoyaltyLine`, `blockRoyaltyLine`, `unblockRoyaltyLine`, `getRoyaltyContestDelay`, `setRoyaltyContestDelay` | — |
| PLT-08 | Calendriers des jours ouvrés | servi | Réglages | `/[locale]/platform/closed-days` | `listClosedDays`, `addClosedDay`, `removeClosedDay` | — |
| PLT-09 | Identité et SMS | servi | Réglages | `/[locale]/platform/identity` | `getPlatformIdentitySettings`, `getOperatorSmsAccount` | — |
| PLT-10 | Administrateurs de la plateforme | servi | Personnes | `/[locale]/platform/admins` | `listPlatformAdmins`, `createPlatformAdmin`, `revokePlatformAdmin` | — |
| PLT-11 | Dette du guichet | servi | Argent | `/[locale]/platform/desk-debt` | `getDeskDebt`, `getOperatorDeskDebt`, `requestDeskDebtWriteoff` | — |
| PLT-12 | Règles de redevance d’un prestataire | à construire (WP11) | Argent | `/[locale]/platform/fee-rules` | `listPlatformFeeRules`, `createPlatformFeeRule`, `getRoyaltyLine` | écran nouveau de la mission AU ; maquette `PLT-12` |

## OPE Prestataire

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| OPE-01 | Tableau de bord du prestataire | servi | Accueil | `/[locale]/dashboard` | `getOperatorDashboard` | — |
| OPE-02 | Organisateurs | servi | Personnes | `/[locale]/organizers` | `listOrganizers`, `createOrganizer` | — |
| OPE-03 | Nouvel organisateur | servi | — | — | `createOrganizer` | — |
| OPE-04 | Fiche d’un organisateur | servi | — | `/[locale]/organizers/[organizerId]` | `getOrganizer`, `listOrganizerContracts`, `listUsers`, `createStaffAccount`, `createStaffInvitation`, `sendUserInvitation`, `grantRole`, `revokeRole`, `disableUser`, `enableUser` | — |
| OPE-05 | Nouvelle version du contrat prestataire–organisateur | servi | — | — | `createOrganizerContractVersion` | — |
| OPE-06 | App festivalier : mode et moyens de paiement | servi | Réglages | `/[locale]/app-mode` | `listOperatorConfigVersions`, `createOperatorConfigVersion` | — |
| OPE-07 | Réglages du prestataire (et des événements) | modifié (WP08, WP09) | Réglages | `/[locale]/operator-settings` | `getResolvedEventConfig`, `updateEvent`, `listOperatorConfigVersions`, `createOperatorConfigVersion`, `setOfflineCeiling` | page nouvelle : niveau OPERATOR de la configuration et plafond hors ligne (202 possible) ; absorbe BO-06 à BO-08 |
| OPE-08 | Clés des bracelets | servi | Réglages | `/[locale]/tag-keys` | `listTagKeys`, `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs` | — |
| OPE-09 | Versements du prestataire | servi | Argent | `/[locale]/payouts` | `listPayouts`, `listPayoutEntitlements`, `confirmPayout`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| OPE-12 | Grand livre de l’app | partiel | Argent | `/[locale]/app-ledger` | `getOperatorAppLedger` | attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran |
| OPE-11 | Préférences du prestataire | servi | Réglages | `/[locale]/preferences` | `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail` | — |
| OPE-13 | Administrateurs et postes de personnalisation | servi | Personnes | `/[locale]/operator/admins` | `listUsers`, `grantRole`, `revokeRole` | — |
| OPE-14 | Portefeuilles de l'app bloqués | servi | Terrain | `/[locale]/operator/blocked-wallets` | `listBlockedAppWallets`, `requestWalletUnblock` | — |
| OPE-15 | Identifications des clients | servi | Contrôle | `/[locale]/kyc` | `listKycVerifications`, `revokeKycVerification` | — |
| OPE-16 | Rapprochement du grand livre de l'app | servi | Argent | `/[locale]/reconciliation` | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation` | — |
| OPE-17 | Règles de frais | servi | Réglages | `/[locale]/fee-rules` | `listFeeRules`, `createFeeRule`, `replaceFeeRule` | — |
| OPE-19 | Correspondances comptables | à construire (WP12) | Argent | `/[locale]/account-mappings` | `listAccountMappings`, `createAccountMappingVersion` | écran nouveau de la mission AU ; maquette `OPE-19` ; lecture pour ORGANIZER_ADMIN |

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
| ORG-15 | Anomalies | servi | Terrain | `/[locale]/anomalies` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-16 | Détail d’une anomalie et résolution | servi | — | `/[locale]/anomalies/[anomalyId]` | `listAnomalies`, `classifyAnomaly` | — |
| ORG-17 | Clôture de l’événement | servi | Événement | `/[locale]/events/[eventId]/closing` | `listEventClosingSteps`, `getEventStatusConditions`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` | — |
| ORG-18 | Versements de l’organisateur | servi | Argent | — | `listPayoutEntitlements`, `listPayouts`, `requestPayoutBatch`, `exportPayoutBatch` | — |
| ORG-19 | Relevés et exports | servi | Argent | — | `getPartyStatement`, `exportAccounting` | — |
| ORG-21 | Identifications des clients de l'événement | servi | Terrain | — | `listKycVerifications`, `revokeKycVerification` | — |
| ORG-22 | Rapprochement des relevés | servi | Argent | — | `importAccountStatement`, `listStatementLines`, `matchStatementLine`, `getLedgerReconciliation`, `getEventRemainingBalances` | — |
| ORG-23 | Dépôts d'espèces en banque | servi | Argent | `/[locale]/cash-deposits` | `listCashDeposits`, `requestCashDeposit` | — |
| ORG-13b | Lot de bracelets : codes de rattachement et rattrapage | à construire (WP13) | Terrain | `/[locale]/media/batches/[batchId]` | `getMediaBatch`, `updateMediaBatch`, `issueClaimCodeOrder`, `importClaimCodeAssociations`, `catchUpBatchPreload` | écran nouveau de la mission AU ; maquette `ORG-13b` ; le fichier des codes n’est jamais gardé |
| ORG-24 | Vendeurs de l’organisateur | à construire (WP05) | Personnes | `/[locale]/vendors` | `listVendors`, `getVendor` | écran nouveau de la mission AU ; lecture seule ; maquette `ORG-24` |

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
| SUP-09 | Sessions de caisse | servi | Argent | — | `listCashSessions`, `getCashSession`, `closeCashSession` | — |
| SUP-10 | Portefeuille d'un festivalier | servi | Terrain | `/[locale]/customers` | `searchCustomerByPhone`, `getWalletOverview`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia` | — |

## MCH Commerçant

| Id | Titre | Classement | Thème du menu | Route actuelle | Opérations | Manques |
| --- | --- | --- | --- | --- | --- | --- |
| MCH-01 | Tableau de bord du commerçant | servi | — | `/[locale]/merchant/events/[eventId]` | `listEventSales`, `listPointsOfSale` | — |
| MCH-02 | Ventes | servi | — | `/[locale]/sales` | `listEventSales`, `listParticipations`, `listPointsOfSale`, `listVendors` | — |
| MCH-03 | Détail d’une vente | servi | — | `/[locale]/sales/[transactionId]` | `getSale`, `listVendors`, `reversePayment` | — |
| MCH-04 | Vendeurs | servi | Personnes | `/[locale]/vendors` | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` | — |
| MCH-05 | Ajouter un vendeur | servi | — | — | `createVendor` | — |
| MCH-06 | Catalogue (si autorisé) | servi | Terrain | `/[locale]/merchant/catalog` | `getCatalog`, `createCatalogCategory`, `createCatalogItem`, `updateCatalogCategory`, `updateCatalogItem` | — |
| MCH-07 | Relevés et versements | servi | Argent | `/[locale]/merchant/payouts` | `listMerchantPayouts` | — |
| MCH-08 | Administrateurs du commerçant | servi | Personnes | `/[locale]/merchant/admins` | `listMerchantAdmins` | — |

## Hors maquette

| Id | Titre | Thème du menu | Route actuelle | Opérations | Barre latérale |
| --- | --- | --- | --- | --- | --- |
| BO-01 | Accueil : fondu dans les accueils (PLT-01, OPE-01, ORG-01, SUP-01, MCH-01) | Accueil | `/[locale]` | — | main 20 (PLT, OPE, ORG, SUP, MCH, STAFF) |
| BO-02 | Recherche par téléphone ou bracelet | Terrain | `/[locale]/search` | `searchMedia` | field 0 (OPE, ORG, SUP, MCH, STAFF) |
| BO-03 | Bracelets (liste actuelle) | Terrain | `/[locale]/media` | `listMedia` | field 1 (OPE, ORG, SUP, STAFF) |
| BO-04 | Fiche d'un bracelet | — | `/[locale]/media/[mediaId]` | `getMediaAdmin`, `getWalletOverview`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` | — |
| BO-05 | Modèles de téléphone | Réglages | `/[locale]/phone-models` | `listPhoneModels` | settings 9 (PLT, OPE, ORG) |
| BO-06 | Configuration à trois niveaux : fondu dans PLT-05, OPE-07, ORG-04 | Réglages | `/[locale]/config` | `listOrganizerConfigVersions` | settings 6 (PLT, OPE, ORG) |
| BO-07 | Configuration d'un niveau : fondu dans PLT-05, OPE-07, ORG-04 | — | `/[locale]/config/[level]` | `listPlatformConfigVersions`, `listOperatorConfigVersions`, `listOrganizerConfigVersions`, `createPlatformConfigVersion`, `createOperatorConfigVersion`, `createOrganizerConfigVersion` | — |
| BO-08 | Configuration d'un organisateur : fondu dans ORG-04 | — | `/[locale]/config/[level]/[organizerId]` | `listOrganizerConfigVersions`, `listOrganizers`, `createOrganizerConfigVersion` | — |
| BO-09 | Prestataires de paiement | Réglages | `/[locale]/psp` | `listPspConfigurations` | settings 2 (OPE, ORG) |
| BO-10 | Prestataires de paiement d'un organisateur | — | `/[locale]/psp/[organizerId]` | `listPspConfigurations`, `listOrganizers`, `createPspConfiguration`, `storePspSecret`, `listApprovalRequests` | — |
| BO-11 | Prestataire de paiement : configuration | — | `/[locale]/psp/config/[pspConfigId]` | `getPspConfiguration`, `requestPspConfigurationChange` | — |
| BO-12 | Finances d'un événement | — | `/[locale]/finance/[eventId]` | `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting`, `listStatementLines`, `importAccountStatement`, `matchStatementLine` | — |
| BO-13 | Session de caisse | — | `/[locale]/finance/[eventId]/cash/[cashSessionId]` | `getCashSession` | — |
| BO-14 | Mes événements | Accueil | `/[locale]/merchant` | `listMerchantEvents` | main 0 (MCH) |
| BO-15 | Redevance de la plateforme (vue du prestataire) | Argent | `/[locale]/royalty` | `listRoyaltyLines`, `getRoyaltyContestDelay`, `confirmRoyaltyPayment`, `contestRoyaltyLine` | money 1 (OPE) |
| BO-16 | Choix des moyens de paiement de l’événement : fondu dans ORG-20 | Réglages | `/[locale]/events/[eventId]/psp` | `getEventPspSelections`, `setEventPspSelection` | settings 2 (ORG) |
| BO-17 | Relevé du commerçant pour un événement | Argent | `/[locale]/merchant/events/[eventId]/statement` | `getPartyStatement` | money 1 (MCH) |

## Opérations ou données absentes du contrat, ou écarts à signaler

Liste dédoublonnée des manques, avec les écrans concernés.

- attend la mission H : liaisons et remboursements de l’app ; aucune action sur cet écran (OPE-12)
- le bouton « Nouvel événement » (ORG-02) n'est visible que de l'organisateur (ORG-01)
- rendu par le sélecteur d'espace de la coque, pas par une page dédiée (COM-03)
- servi par la recherche (BO-02) et la fiche bracelet (BO-04) ; pas d'écran dédié du superviseur (SUP-06)
- servi par le serveur d'identité (thème Keycloak, lot 10) (COM-01, COM-02)

## Menu en sept thèmes

Le menu de gauche est groupé en sept thèmes, les mêmes pour tous les rôles (UX-025, UX-026) :
Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages. La colonne « Thème du menu » donne le thème de chaque
écran ; « — » : sous-page ou fenêtre, sans entrée de menu propre. Aucun écran ne se range hors de ces sept thèmes.

## Numérotation des ADR

Les renvois d'ADR de `screens.json` suivent la numérotation du dépôt : les anciens ADR-233 à ADR-296 de la SPEC 2.0
deviennent ADR-243 à ADR-306 ; les ADR 1 à 232 ne changent pas. Décisions de la mission AU : ADR-377 (lecture des vendeurs
par l'organisateur) et ADR-378 (recherche exacte dans le royaume des terminaux) ; prochains numéros libres : ADR-379.
Défauts de l'audit traités ici : UX-042 (écrans hors maquette), UX-043 (carte non régénérée).

