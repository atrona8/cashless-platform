# Cas d'usage : mission back-office-ecritures-01M90MS5

> État : **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion : pas encore dans `main`** (code testé dans la lane l ; revue du 04/12/2026) (mission 14b, second lot du back-office web). Addendum post-review du 04/12/2026 : documentation recalée sur le code de la lane l. **Le parcours Playwright `e2e/demo/ecritures.spec.ts` est écrit et listé, non exécuté** (API partagée et Keycloak permanents) : SC-001 à SC-004 ne sont donc pas mesurés.
> Diagramme `/illustre` généré le 04/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (aucun débordement après correction des libellés).

## Cas d'usage propres à cette mission

![Cas d'usage des écritures du back-office](diagrams/usecase-back-office-ecritures.png)

Sources : [`usecase-back-office-ecritures.excalidraw`](diagrams/usecase-back-office-ecritures.excalidraw), [`usecase-back-office-ecritures.svg`](diagrams/usecase-back-office-ecritures.svg).

| Cas d'usage | Acteurs | Règle | Opérations relayées en plus (contrat inchangé) |
|---|---|---|---|
| Décider une demande à deux personnes (US1) | rôles de l'action (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR) | jamais sa propre demande (l'API juge) ; note obligatoire au refus ; demande décidée ou expirée entre-temps : état affiché | `approveApprovalRequest`, `rejectApprovalRequest` |
| Suspendre, réactiver, révoquer un terminal (US2) | prestataire, organisateur | motif obligatoire ; révocation définitive après avertissement | `suspendDevice`, `reactivateDevice`, `revokeDevice` |
| Agir sur un bracelet (US2) | superviseur, caissier selon l'action | liste noire, perte, récupération ; réintégration = demande à deux personnes | `listMedia`, `getMediaAdmin`, `blacklistMedia`, `reportMediaLost`, `recoverMedia`, `requestMediaReinstatement` |
| Identifier un festivalier, révoquer (US3) | caissier, organisateur (identifier) ; organisateur, prestataire (révoquer) | motif à la révocation ; **la révocation crée une demande à deux (`202`)** ; aucune route ne liste les identifications : révocation depuis l'identification créée dans la session ou un identifiant saisi (OP-N246 point 6) ; corps jamais journalisé | `createKycVerification`, `revokeKycVerification` |
| Publier une version de configuration (US4) | personne habilitée du niveau | table préremplie, aperçu des différences, refus par clé, `409` : recharger | 3 lectures de versions, 3 créations, `listOrganizers` |
| Configuration PSP : brouillon, demande (US4) | prestataire | activation ou suspension = demande à deux personnes | `listPspConfigurations`, `getPspConfiguration`, `createPspConfiguration`, `requestPspConfigurationChange` |
| Importer un relevé, rapprocher (US5) | prestataire, organisateur | CSV de 1 Mio au plus ; une ligne rattachée à une transaction ou une anomalie | `importAccountStatement`, `listStatementLines`, `matchStatementLine` |
| Se reconnecter avant d'écrire (US6) | toute personne qui écrit | authentification de moins de 5 min, sinon fenêtre Keycloak puis reprise avec la même clé d'idempotence | aucune (relais : `REAUTH_REQUIRED`) |

Sécurité des sessions (US6, sans cas d'usage visible) : durée absolue de 12 h, plafond de 20 connexions en cours par adresse, sessions partagées et durables, script injecté sans effet (CSP à nonce). Voir `architecture-notes.md`.

Hors périmètre : gestion du personnel (mission E), guichet (C), versements (F), clôture (G), remboursements (retirés par la mission B), écrans de la plateforme (J), accès de la plateforme aux prestataires (P).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » (décider, terminaux, bracelets, configuration, PSP) et « Argent réel : PSP, caisses, rapprochements, versements » (import et rapprochement du relevé) ; identification du festivalier sous « Administration et exploitation ». Aucun domaine nouveau.

## Écarts plan / implémentation (post-review du 04/12/2026)

- **Menus** : trois entrées ajoutées au menu (WP12) : Bracelets (`listMedia`), Configuration (une seule opération,
  `listOrganizerConfigVersions`, dont les rôles couvrent l'union des trois niveaux) et Paiements en ligne
  (`listPspConfigurations`). Prouvé par `test/ui/shell/nav-ecritures.test.tsx`.
- **Révocation d'une identification** : `revoke-kyc.tsx`, prévu au plan, n'existe pas ; la révocation est fondue dans
  `features/kyc/kyc-panel.tsx`. Effet visible : demande à deux (`202`), et non révocation immédiate.
- **Formulaires à plusieurs champs** (identification, brouillon PSP) : `useWrite` et `ReauthPrompt` directs, hors
  `WriteDialog` ; les écritures à un champ (motif, note) passent par `WriteDialog`.
- Le diagramme des cas d'usage n'est pas redessiné : il montre des acteurs et des cas d'usage, aucun de ces écarts n'en
  change un.

## Nécessaire pour cette mission ? Oui : sept cas d'usage d'écriture nouveaux au back-office et une reconnexion récente, qui change ce que voit la personne du personnel ; confirmé par le code (écrans `approvals`, `devices`, `media`, `kyc`, `config`, `psp`, `finance`) ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui, avec une réserve : les 8 cas d'usage dessinés correspondent aux écrans livrés ; leur déroulé de bout en bout n'est pas prouvé (parcours Playwright non exécuté) ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 04/12/2026).
