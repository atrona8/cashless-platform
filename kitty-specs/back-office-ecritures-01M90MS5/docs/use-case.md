# Cas d'usage : mission back-office-ecritures-01M90MS5

> État : **plan finalisé le 04/12/2026 (`0eda0082`, `3aece676`), non implémenté** (mission 14b, second lot du back-office web). Rien n'est codé.
> Diagramme `/illustre` généré le 04/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (aucun débordement après correction des libellés).

## Cas d'usage propres à cette mission

![Cas d'usage des écritures du back-office](diagrams/usecase-back-office-ecritures.png)

Sources : [`usecase-back-office-ecritures.excalidraw`](diagrams/usecase-back-office-ecritures.excalidraw), [`usecase-back-office-ecritures.svg`](diagrams/usecase-back-office-ecritures.svg).

| Cas d'usage | Acteurs | Règle | Opérations relayées en plus (contrat inchangé) |
|---|---|---|---|
| Décider une demande à deux personnes (US1) | rôles de l'action (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR) | jamais sa propre demande (l'API juge) ; note obligatoire au refus ; demande décidée ou expirée entre-temps : état affiché | `approveApprovalRequest`, `rejectApprovalRequest` |
| Suspendre, réactiver, révoquer un terminal (US2) | prestataire, organisateur | motif obligatoire ; révocation définitive après avertissement | `suspendDevice`, `reactivateDevice`, `revokeDevice` |
| Agir sur un bracelet (US2) | superviseur, caissier selon l'action | liste noire, perte, récupération ; réintégration = demande à deux personnes | `listMedia`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` |
| Identifier un festivalier, révoquer (US3) | caissier, organisateur (identifier) ; organisateur, prestataire (révoquer) | motif à la révocation ; corps jamais journalisé | `createKycVerification`, `revokeKycVerification` |
| Publier une version de configuration (US4) | personne habilitée du niveau | table préremplie, aperçu des différences, refus par clé, `409` : recharger | 3 lectures de versions, 3 créations, `listOrganizers` |
| Configuration PSP : brouillon, demande (US4) | prestataire | activation ou suspension = demande à deux personnes | `listPspConfigurations`, `getPspConfiguration`, `createPspConfiguration`, `requestPspConfigurationChange` |
| Importer un relevé, rapprocher (US5) | prestataire, organisateur | CSV de 1 Mio au plus ; une ligne rattachée à une transaction ou une anomalie | `importAccountStatement`, `listStatementLines`, `matchStatementLine` |
| Se reconnecter avant d'écrire (US6) | toute personne qui écrit | authentification de moins de 5 min, sinon fenêtre Keycloak puis reprise avec la même clé d'idempotence | aucune (relais : `REAUTH_REQUIRED`) |

Sécurité des sessions (US6, sans cas d'usage visible) : durée absolue de 12 h, plafond de 20 connexions en cours par adresse, sessions partagées et durables, script injecté sans effet (CSP à nonce). Voir `architecture-notes.md`.

Hors périmètre : gestion du personnel (mission E), guichet (C), versements (F), clôture (G), remboursements (retirés par la mission B), écrans de la plateforme (J), accès de la plateforme aux prestataires (P).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » (décider, terminaux, bracelets, configuration, PSP) et « Argent réel : PSP, caisses, rapprochements, versements » (import et rapprochement du relevé) ; identification du festivalier sous « Administration et exploitation ». Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : sept cas d'usage d'écriture nouveaux au back-office et une reconnexion récente, qui change ce que voit la personne du personnel ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan : 8 cas d'usage dessinés, rôles renvoyés au contrat des opérations ; à recaler sur le code à la review ; proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 04/12/2026).
