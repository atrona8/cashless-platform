# Cas d'usage : mission back-office-web-01M8W82D

> État : **plan finalisé le 02/12/2026** (commits `34b3c0a7`, `e504ca9b`), non implémenté. Premier lot du back-office web,
> construit dans ce dépôt (décision du porteur du 02/12/2026), démontrable le vendredi 04/12/2026 sur l'API partagée.
> Diagramme `/illustre` généré par [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage du back-office](diagrams/usecase-back-office.png)

Sources : [`usecase-back-office.excalidraw`](diagrams/usecase-back-office.excalidraw), [`usecase-back-office.svg`](diagrams/usecase-back-office.svg).

| Cas d'usage | Acteurs | Règle | Opérations (servies, contrat inchangé) |
|---|---|---|---|
| Se connecter, voir ses menus | tout le personnel | Keycloak ; menus selon `getStaffProfile` et `x-roles` ; sans rôle : « aucun accès » ; session expirée : retour à l'écran visé (US1) | `getStaffProfile` |
| Suivre événements et ventes | organisateur, prestataire, superviseur, commerçant (ventes) | dates dans le fuseau de l'événement ; ventes par pages successives (US2, US3) | `listEvents`, `getEvent`, `getResolvedEventConfig`, `listEventSales`, `getSale` |
| Classer une anomalie | organisateur, prestataire | seule écriture du lot ; bouton seulement si `classifiable` ; `409` « déjà traitée » (US4) | `listAnomalies`, `classifyAnomaly` |
| Rechercher bracelet, portefeuille, client | selon `x-roles` | numéro dans le corps, affiché masqué ; `429` avec délai (US5) | `searchMedia`, `getWalletOverview`, `searchCustomerByPhone` |
| Suivre terminaux et modèles | prestataire, organisateur | niveau NFC signalé, jamais bloquant (US6) | `listDevices`, `getDevice`, `listPhoneModels` |
| Voir les demandes à deux personnes | selon `x-roles` | lecture seule ; approbation au second lot (US7) | `listApprovalRequests`, `getApprovalRequest` |
| Finances de l'événement (lecture) et export | organisateur, prestataire (commerçant : son relevé) | relevé par partie, soldes restants, caisses, droits à versement, versements, rapprochement, export CSV ; aucune écriture (US8, besoin du directeur) | `getPartyStatement`, `getEventRemainingBalances`, `listCashSessions`, `getCashSession`, `listPayoutEntitlements`, `listPayouts`, `getLedgerReconciliation`, `exportAccounting` |

Hors périmètre : écritures à deux personnes, versements, clôture, rapprochement manuel, gestion du personnel (second
lot, missions E, F, G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (vue administration, désormais
avec écrans) et « Argent réel : PSP, caisses, rapprochements, versements » (lecture seule). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : premier écran du personnel, huit cas d'usage visibles à la démonstration (confirmé par le porteur le 02/12/2026).
## Complet ? Oui pour le plan : 8 histoires couvertes, rôles détaillés dans `contracts/bff-operations.md` (confirmé par le porteur le 02/12/2026).
## Validé par : le porteur, le 02/12/2026 (nécessaires et complets pour le plan).
