# Cas d'usage : mission back-office-web-01M8W82D

> État : **acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves** (9 lots approuvés le 03/12/2026) (code dans la lane `i`, qui réunit les lanes `a` à `i`). Plan finalisé le 02/12/2026 (`34b3c0a7`, `e504ca9b`). Premier lot du back-office web,
> construit dans ce dépôt (décision du porteur du 02/12/2026), démontrable le vendredi 04/12/2026 sur l'API partagée.
> Diagramme `/illustre` régénéré le 03/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) (badge et note recalés) et relu en image. Parcours Playwright `apps/back-office/e2e/demo` vert 3 fois contre l'API partagée et Keycloak réels (NFR-003 : listes en 157 à 303 ms).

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

Écarts plan/implémentation : le relevé n'affiche pas de solde de clôture (l'API ne sert pas `closing_balance`, OP-N234, laissé tel quel par décision du porteur du 03/12/2026) ; un `403` au classement d'une anomalie relit le profil (menus recalés, `72cff828`) ; la recherche par numéro garde le champ si le format E.164 est invalide (OP-N235). Données de démo incomplètes sur l'API partagée (OP-N233).

Hors périmètre : écritures à deux personnes, versements, clôture, rapprochement manuel, gestion du personnel (second
lot, missions E, F, G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (vue administration, désormais
avec écrans) et « Argent réel : PSP, caisses, rapprochements, versements » (lecture seule). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui, recalé à la review (03/12/2026) : premier écran du personnel, huit cas d'usage visibles à la démonstration (confirmé par le porteur le 02/12/2026 ; proposition de l'Agent à la review, à confirmer par le porteur).
## Complet ? Oui, recalé à la review (03/12/2026) : 8 histoires implémentées, une réserve (solde de clôture absent, OP-N234) ; proposition de l'Agent, à confirmer par le porteur.
## Validé par : le porteur, le 02/12/2026 pour le plan ; review du 03/12/2026 en attente de confirmation du porteur.
