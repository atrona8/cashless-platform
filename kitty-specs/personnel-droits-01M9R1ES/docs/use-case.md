# Cas d'usage : mission personnel-droits-01M9R1ES

> État : **livrée, 14 lots approuvés le 15/12/2026** (acceptée le 15/12/2026 (`b7882bffb`) et consolidée sur `feat/personnel-droits` (squash `67e7c81b1`), dans `main` par la PR #70 le 15/12/2026 (`8a858bedd`)). Mission E : gestion des utilisateurs selon « qui gère qui » et connexion du personnel. Doc écrite au plan le 13/12/2026, **recalée sur le code livré le 15/12/2026** (addendum post-review). Décisions du porteur : 4 au specify, 11 au plan, puis celles des relectures (14 et 15/12/2026) ; ADR-358 à ADR-372, OP-N331 à OP-N344. Diagramme `/illustre` régénéré (bandeau « Livré, relu le 15/12/2026 ») et relu en image.

## Cas d'usage propres à cette mission (livrés)

![Qui gère qui, et connexion du personnel](diagrams/usecase-qui-gere-qui.png)

Sources : [`usecase-qui-gere-qui.excalidraw`](diagrams/usecase-qui-gere-qui.excalidraw), [`usecase-qui-gere-qui.svg`](diagrams/usecase-qui-gere-qui.svg), généré par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteur | Règle réalisée | Opération ou fonction concernée |
|---|---|---|---|
| Gérer son niveau direct | `PLATFORM_ADMIN` (admins du prestataire) ; `OPERATOR_ADMIN` (autres `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PERSONALIZER`) ; `ORGANIZER_ADMIN` (`SUPERVISOR` et `CASHIER` en portée `EVENT`, `MERCHANT_ADMIN`, vendeurs d'un commerçant interne) ; `MERCHANT_ADMIN` (autres administrateurs de son commerçant, ses vendeurs) | Table unique `role-rules.ts` ; hors niveau direct `403` identique que la personne existe ou non ; `SUPERVISOR` et `CASHIER` en portée `ORGANIZER` refusés (`422`) ; `OPERATOR_ADMIN` ne crée plus ni commerçant ni vendeur (réductions de droits ADR-370, renforcement) ; un commerçant a toujours un organisateur parent (CHECK de `0131`, ADR-372) ; réauthentification récente exigée sur ces écritures (FR-001 à FR-003, FR-006, FR-017) | `grantRole`, `revokeRole`, `createUser`, `createMerchant`, `createVendor`, `setVendorStatus` |
| Voir sa descendance en lecture | Chaque administrateur | Liste et fiche de toutes les personnes de la descendance, mention `managed` (« géré par moi » ou « lecture seule ») ; hors descendance `404` identique à un inconnu ; première page sous 1 s pour 2 000 personnes (FR-004, FR-005, NFR-001, NFR-004) | `listUsers`, `getUser` (champs `managed`, `can_disable`, `recent_audit`) |
| Désactiver ou réactiver un compte | Gestionnaire de tous les rôles de la personne, ou `OPERATOR_ADMIN` du prestataire | Réversible, sessions refusées à la requête suivante ; **un `PLATFORM_ADMIN` réactive un `OPERATOR_ADMIN` seulement** (personne dont tous les rôles actifs sont `OPERATOR_ADMIN`, sinon `CL001` sans oracle ; migration `0131`, ADR-371, OP-N344) ; gestionnaire partiel : `403 USER_HAS_OTHER_MANAGERS` sans liste des autres rôles ; jamais soi-même ni le dernier `OPERATOR_ADMIN` ou `PLATFORM_ADMIN` (FR-007, NFR-003) | `disableUser` (modifiée), `enableUser` (ajoutée) |
| Renvoyer l'accès | Gestionnaire | Nouveau code d'activation ou invitation, l'ancien est annulé, le PIN retiré ; **le code ne se remet qu'en personne** : `SMS` ou `EMAIL` rendent `409 CONFLICT_STATE` avant toute émission ou retrait de PIN (ADR-366, OP-N340 ; levée : WP ou mission W) (FR-009) | `resendCashierAccess` |
| Gérer les PIN et débloquer | `ORGANIZER_ADMIN`, `MERCHANT_ADMIN` (vendeurs) ; `SUPERVISOR` | PIN tiré par le serveur ou choisi par le vendeur selon `vendor_pin_mode` ; **pour un commerçant à plusieurs participations, `SELF_CHOSEN` seulement si toutes les participations non closes le demandent, sinon `GENERATED`** (ADR-368, OP-N342) ; jamais tapé par l'administrateur ; déblocage sans toucher au PIN, jamais par la personne bloquée, audité ; `unlockVendor` : tout `SUPERVISOR` d'un événement non clos de l'organisateur du commerçant (ADR-363, OP-N337) (FR-011, FR-014) | `setVendorPin`, `unlockVendor`, `unlockCashier` (ajoutées), `changeVendorPin` |
| Activer son compte et ouvrir une session au guichet | Caissier (terminal) | Code de 8 chiffres, 72 h, usage unique, 5 essais comptés en base ; PIN de 6 chiffres non trivial (`PIN_TOO_WEAK`) ; session de 12 h au plus liée au terminal ; 5 PIN faux : blocage de 15 min sur tous les terminaux (FR-010, FR-012 à FR-014) | `activateCashier`, `createStaffSession`, `activateVendor` ; état de connexion lu par `staff_login_state` (ADR-369, OP-N343) ; écran ORG-12 servi, 85 écrans servis sur 91 (FR-016) |
| Valider une action sur place | Superviseur (terminal) | Jeton de 5 min, usage unique, lié à l'opération, au contenu de la requête **et au terminal appelant** (`approval_token_grant_check` reçoit le terminal), jamais celui de la personne connectée ; valideur `SUPERVISOR` seul (OP-N336) ; **`unlockVendor` et `unlockCashier` acceptés depuis un terminal sans session** (le vendeur bloqué n'en a pas ; toute autre opération sans session reste refusée) (ADR-367, OP-N341) (FR-015) | `createApprovalToken` |
| Retirer les rôles hors règle | Migration (aucun acteur humain) | À l'installation, rôles `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` attribués par un `OPERATOR_ADMIN` et rôles `SUPERVISOR`/`CASHIER` de portée `ORGANIZER` retirés, chacun avec une ligne d'audit `ROLE_REVOKED_BY_RULE` ; attributions conformes intactes (FR-008, SC-002) | migration `0128` (auteur = la personne elle-même, audit `actor_id` NULL, origine `MIGRATION_0128`) |

## Réalisé : écarts plan / implémentation

1. Migrations : le plan annonçait `0128` (et `0129` au besoin). Livrés : `0128_staff_rights` (gardes, retrait des rôles hors règle), `0129_staff_login` (les cinq tables, 974 lignes), `0130_edge_staff_session` (réplication) et `0131` (réactivation par `PLATFORM_ADMIN`, CHECK `MERCHANT ⇒ parent_id`).
2. Réactivation par `PLATFORM_ADMIN` : refusée par `0128`, ajoutée par `0131` sur décision du porteur du 15/12/2026, bornée aux `OPERATOR_ADMIN` (ADR-371, OP-N344) : **droit ajouté**.
3. CHECK `MERCHANT ⇒ parent_id` : reporté par WP02, posé en `0131` (ADR-372, renforcement) ; une soixantaine de créations de commerçant des tests, seeds et générateurs pgTAP corrigées.
4. Déblocage depuis un terminal sans session (ADR-367, OP-N341) : **contrôle retiré** pour deux opérations ; reste le jeton du `SUPERVISOR` lié en base à l'action, au corps et au terminal.
5. Code du caissier en personne seulement (ADR-366, OP-N340) : le plan prévoyait `SMS` et `EMAIL` ; fonction en moins, aucun affaiblissement.
6. Mode du PIN des vendeurs à plusieurs participations (ADR-368, OP-N342) : non prévu au plan, règle du mode le plus contrôlé.
7. Fonctions ajoutées hors de la liste fermée du plan : `staff_mirror_mark_synced` (ADR-364), `staff_mirror_subject` (ADR-365), `staff_login_state` (ADR-369) ; `unlockVendor` ouvert à tout `SUPERVISOR` de l'organisateur (ADR-363).
8. Numérotation : le plan annonçait ADR-363 pour les réductions de droits ; livrées sous ADR-370 (363 pris par le déblocage du vendeur).
9. `role-scope.ts` n'est pas retiré : il reste une table d'affichage des rôles proposés dans le formulaire d'attribution, non décisionnelle (la règle vit dans `role-rules.ts`).
10. Jeton d'approbation : la liaison au terminal appelant (4e argument de `approval_token_grant_check`) s'ajoute à la liaison à l'action et au corps prévue au plan.

Hors périmètre : création d'un `PLATFORM_ADMIN` autrement que par la commande d'exploitation, comptes et profils des festivaliers (mission K), thème de connexion Keycloak (14c), double validation au back-office des actions sur le personnel, `OFFLINE_LIMITS_CHANGE` et réglages `enrollment_*` (mission G).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » (gestion des personnes, réactivation, renvoi d'accès, déblocages) et « Terminaux » (activation, PIN, session du caissier, jeton d'approbation) ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : la règle « qui gère qui » change qui peut agir sur qui, et la connexion du personnel ajoute des cas d'usage de terminal (proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé sur le code livré (15/12/2026 ; 8 cas d'usage réalisés, 10 écarts plan / implémentation listés ; proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur.
