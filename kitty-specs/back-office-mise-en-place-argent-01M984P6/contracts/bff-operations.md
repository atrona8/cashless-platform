# Opérations ajoutées au relais du back-office — 14f (88 → 119)

## Existantes au contrat (26)

| Écran | Opérations |
|---|---|
| ORG-06/07 | `listMerchants`, `listParticipations`, `createMerchant`, `createParticipation` |
| ORG-08 | `listPointsOfSale`, `createPointOfSale`, `getCatalog`, `createCatalogCategory`, `createCatalogItem` |
| ORG-09/10 | `createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes` |
| ORG-11/12 | `createUser`, `grantRole`, `revokeRole` (`listUsers` déjà là) |
| ORG-13 | `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory` |
| ORG-18, OPE-09 | `requestPayoutBatch`, `confirmPayout`, `exportPayoutBatch` (lectures déjà là) |
| SUP-09 | `closeCashSession` |
| MCH-04/05 | `listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin` |

Déjà au relais et réutilisées : `classifyAnomaly`, `listAnomalies`, `listPayoutEntitlements`, `listPayouts`,
`getPartyStatement`, `exportAccounting`, `listCashSessions`, `getCashSession`, `listApprovalRequests`,
`getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest`, `updateEvent`, `getResolvedEventConfig`,
`listOperatorConfigVersions`, `createOperatorConfigVersion`, `listEvents`, `listDevices`.

## Nouvelles (5)

`getOperatorDashboard`, `getOperatorEmailSettings`, `setOperatorEmailSettings` (`POST` du navigateur, `upstream: 'PUT'`),
`sendOperatorTestEmail`, `getOperatorAppLedger`.

## Règles

- Journal du relais sans corps pour `createDeviceEnrollmentCode`, `setVendorPin`, `setOperatorEmailSettings` (testé).
- `route.ts` n'exporte ni `PUT` ni `PATCH` (inchangé, testé).
- Rôles lus de `src/generated/operation-roles.ts` régénéré (`gen:roles`).
