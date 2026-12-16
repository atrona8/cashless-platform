# Contrat : seul changement de la mission AU

Décision du porteur du 15/12/2026 (DRIFT-2). Ajout rétrocompatible ; aucune opération, aucun schéma ni aucun code
d'erreur ajouté.

| Opération | `x-roles` avant | `x-roles` après | Borne côté API |
|---|---|---|---|
| `listVendors` (`GET /merchants/{merchant_id}/vendors`) | `[OPERATOR_ADMIN, MERCHANT_ADMIN]` | `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` | `ORGANIZER_ADMIN` : commerçant dont `party.parent_id` est son organisateur ; sinon 404 |
| `getVendor` (`GET /vendors/{vendor_id}`) | `[OPERATOR_ADMIN, MERCHANT_ADMIN]` | `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` | même borne, par le commerçant du vendeur ; sinon 404 |

À faire avec ce changement :
- `contract-baseline.json` ;
- `x-roles/roles.json` (ordre canonique) ;
- types TypeScript et Dart (`npm run check -w @cashless/contracts`) ;
- `operation-roles.ts` (`npm run gen:roles -w @cashless/back-office`) ;
- `check.test.mjs` (nombre de différences admises) ;
- balayages `x-roles-cases` et `backoffice-isolation-cases`.

Toutes les autres opérations servies par AU existent déjà au contrat avec leurs `x-roles` : AU ne les change pas.
