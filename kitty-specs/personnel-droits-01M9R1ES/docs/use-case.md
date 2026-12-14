# Cas d'usage : mission personnel-droits-01M9R1ES

> État : **plan finalisé le 13/12/2026, non implémenté** (plan `1d383a55b`, artefacts `9bacb2e8f`, branche `feat/personnel-droits`). Mission E : gestion des utilisateurs selon « qui gère qui » et connexion du personnel. Décisions du porteur du 13/12/2026 (4 au specify, 11 au plan), ADR-358 à ADR-362 et OP-N331 à OP-N336 déjà écrits. Diagramme `/illustre` (police sans empattement), relu en image. Rien n'est codé : tout ce qui suit est prévu.

## Cas d'usage propres à cette mission (prévus)

![Qui gère qui, et connexion du personnel](diagrams/usecase-qui-gere-qui.png)

Sources : [`usecase-qui-gere-qui.excalidraw`](diagrams/usecase-qui-gere-qui.excalidraw), [`usecase-qui-gere-qui.svg`](diagrams/usecase-qui-gere-qui.svg), généré par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteur | Règle prévue | Opération ou fonction concernée |
|---|---|---|---|
| Gérer son niveau direct | `PLATFORM_ADMIN` (admins du prestataire) ; `OPERATOR_ADMIN` (autres `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PERSONALIZER`) ; `ORGANIZER_ADMIN` (`SUPERVISOR` et `CASHIER` en portée `EVENT`, `MERCHANT_ADMIN`, vendeurs d'un commerçant interne) ; `MERCHANT_ADMIN` (autres administrateurs de son commerçant, ses vendeurs) | Table unique `role-rules.ts` ; hors niveau direct `403` identique que la personne existe ou non ; `SUPERVISOR` et `CASHIER` en portée `ORGANIZER` refusés (`422`) ; `OPERATOR_ADMIN` ne crée plus ni commerçant ni vendeur (FR-001 à FR-003, FR-006) | `grantRole`, `revokeRole`, `createUser`, `createMerchant`, `createVendor`, `setVendorStatus` |
| Voir sa descendance en lecture | Chaque administrateur | Liste et fiche de toutes les personnes de la descendance, mention `managed` (« géré par moi » ou « lecture seule ») ; hors descendance `404` identique à un inconnu ; première page sous 1 s pour 2 000 personnes (FR-004, FR-005, NFR-001, NFR-004) | `listUsers`, `getUser` (champs `managed`, `can_disable`, `recent_audit`) |
| Désactiver ou réactiver un compte | Gestionnaire de tous les rôles de la personne, ou `OPERATOR_ADMIN` du prestataire | Réversible, sessions refusées à la requête suivante ; gestionnaire partiel : `403 USER_HAS_OTHER_MANAGERS` sans liste des autres rôles ; jamais soi-même ni le dernier `OPERATOR_ADMIN` ou `PLATFORM_ADMIN` (FR-007, NFR-003) | `disableUser` (modifiée), `enableUser` (ajoutée) |
| Renvoyer l'accès | Gestionnaire | Nouveau code d'activation ou invitation, l'ancien est annulé, le PIN retiré ; envoi selon `cashier_access_method` (`IN_PERSON`, `SMS`, `EMAIL`) (FR-009) | `resendCashierAccess` |
| Gérer les PIN et débloquer | `ORGANIZER_ADMIN`, `MERCHANT_ADMIN` (vendeurs) ; `SUPERVISOR` | PIN tiré par le serveur ou choisi par le vendeur selon `vendor_pin_mode`, jamais tapé par l'administrateur ; déblocage sans toucher au PIN, jamais par la personne bloquée, audité (FR-011, FR-014) | `setVendorPin`, `unlockVendor`, `unlockCashier` (ajoutées), `changeVendorPin` |
| Activer son compte et ouvrir une session au guichet | Caissier (terminal) | Code de 8 chiffres, 72 h, usage unique, 5 essais comptés en base ; PIN de 6 chiffres non trivial (`PIN_TOO_WEAK`) ; session de 12 h au plus liée au terminal ; 5 PIN faux : blocage de 15 min sur tous les terminaux (FR-010, FR-012 à FR-014) | `activateCashier`, `createStaffSession`, `activateVendor` ; écran ORG-12 complet (FR-016) |
| Valider une action sur place | Superviseur (terminal) | Jeton de 5 min, usage unique, lié à l'opération et au contenu de la requête, jamais celui de la personne connectée ; valideur `SUPERVISOR` seul (OP-N336) (FR-015) | `createApprovalToken` |
| Retirer les rôles hors règle | Migration (aucun acteur humain) | À l'installation, rôles `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` attribués par un `OPERATOR_ADMIN` et rôles `SUPERVISOR`/`CASHIER` de portée `ORGANIZER` retirés, chacun avec une ligne d'audit `ROLE_REVOKED_BY_RULE` ; attributions conformes intactes (FR-008, SC-002) | migration `0128` |

Hors périmètre : création d'un `PLATFORM_ADMIN` autrement que par la commande d'exploitation, comptes et profils des festivaliers (mission K), thème de connexion Keycloak (14c), double validation au back-office des actions sur le personnel, `OFFLINE_LIMITS_CHANGE` et réglages `enrollment_*` (mission G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » (gestion des personnes, réactivation, renvoi d'accès, déblocages) et « Terminaux » (activation, PIN, session du caissier, jeton d'approbation) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : la règle « qui gère qui » change qui peut agir sur qui, et la connexion du personnel ajoute des cas d'usage de terminal (proposition de l'Agent le 13/12/2026, en attente de confirmation du porteur).
## Complet ? Oui sur le plan du 13/12/2026 ; à recaler après implémentation (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 13/12/2026, en attente de confirmation du porteur.
