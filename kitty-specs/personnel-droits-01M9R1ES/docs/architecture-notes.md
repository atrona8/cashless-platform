# Notes d'architecture : mission personnel-droits-01M9R1ES

> État : **plan finalisé le 13/12/2026, non implémenté** (plan `1d383a55b`, artefacts `9bacb2e8f`). Tout ce qui suit est prévu, rien n'est codé. Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL) : migration `0128_staff_rights.sql` (`0129_staff_login.sql` si elle dépasse 600 lignes ; `0123` à `0125` pris par la mission C) : tables `vendor_activation_code`, `staff_mirror_account`, `staff_pin_lock`, `staff_session`, `approval_token_grant` ; fonctions `SECURITY DEFINER` étroites (`begin_staff_pin_check`, `staff_session_open`, `approval_token_grant_create` et `_check`, `user_reactivate`…) ; `vendor.pin_hash` nullable ; `party.parent_id` rempli et obligatoire pour les commerçants ; garde du dernier `OPERATOR_ADMIN` ; exclusion `CASHIER`/`SUPERVISOR` d'un même événement ; fin des rôles d'événement au passage en `CLOSED` ; retrait des attributions hors règle, audité. SQLSTATE `CL086` à `CL092`. Droits dans `post-roles.sql` par `GRANT EXECUTE` nommés.
- **API centrale** (NestJS) : `identity/users/role-rules.ts` (table unique « qui gère qui », champ `managed`), `identity/staff-session/` et `approval/issue/` (seuls modules nouveaux), `identity/staff-accounts/identity-accounts.ts` (désactiver, réactiver, poser le PIN), `common/pin-rules.ts`, `vendors/`, `organization/tenant/`, réglages `vendor_pin_mode`, `cashier_access_method`, `staff_session_max_minutes`.
- **Keycloak** : second royaume `cashless-terminal` (`tools/keycloak/realm-cashless-terminal.json`), PIN des caissiers et superviseurs comme mots de passe, clients `cashless-terminal-session` et `cashless-terminal-approval` seuls à avoir le *direct grant*, compte de service distinct `cashless-terminal-admin`.
- **Passerelle** : vérification de la liaison terminal par `edge_staff_session` (réplication).
- **Processus `vendor-pin`** : reste le seul lecteur du secret des PIN de vendeur.
- **Contrat** : 8 opérations ajoutées, des opérations existantes modifiées (le plan en annonce 6, `contracts/operations.md` en liste 11 lignes), retraits cités par ADR-307 (voir `contracts/operations.md`).
- **Back-office** : écran « Utilisateurs » (liste, fiche, actions selon `manageable`), `role-scope.ts` retiré, ORG-12 « servi » (6 écrans partiels sur 91 ensuite), cinq langues.
- **Dépendances** : aucune ajoutée.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Table unique de règles `role-rules.ts`, servie au back-office par `managed` | Fin du double `role-scope.ts` ; aucun bouton pour une action que l'API refuse | Règles dupliquées côté écran |
| Second royaume Keycloak `cashless-terminal` pour les PIN (`DM-01M9R2F4QRAX7TF3FYNDQARZW0`) | Le *direct grant* et un PIN de 6 chiffres n'affaiblissent pas la connexion du back-office | Même royaume |
| Essais comptés en base avant tout appel à Keycloak | 0 dépassement sur 20 essais parallèles (NFR-005) ; Keycloak en seconde couche, seuil plus haut | Compteur Keycloak seul |
| Session et jeton d'approbation liés en base (`staff_session`, `approval_token_grant`) | L'API obtient le jeton : seul moyen de lier terminal et action | SPI Java dans Keycloak ou mTLS terminal → Keycloak (écartés par le porteur) |
| `party.parent_id` écrit et rempli (`DM-01M9R2FTMTZFHGX5ZS4VE5814G`) | Descendance d'un `OPERATOR_ADMIN` en une requête indexée | Jointure par participations |
| Compte de service `cashless-terminal-admin` distinct de `cashless-staff-admin` | Séparer les droits par royaume | Compte unique élargi |
| Retrait par migration au nom de la personne elle-même (`DM-01M9R3YPQPE78QJ1ZCB5V25SXZ`) ; ligne d'audit `ROLE_REVOKED_BY_RULE`, `origin = 'MIGRATION_0128'` | Chaîne d'audit continue | Auteur absent |
| Base de données prime sur Keycloak à la désactivation | La base est relue à chaque requête ; Keycloak rattrapé par réessai idempotent | Keycloak d'abord |

## Écarts à la lettre de la SPEC 2.0 et dettes ouvertes (consignés au plan)

| ADR | OP | Écart | Test de borne |
|---|---|---|---|
| ADR-358 | OP-N331 | Portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API seule ; la contrainte `role_assignment_role_scope` accepte encore `ORGANIZER` | pgTAP `tests_role_scope_bound.sql` ; Jest `grantRole` portée `ORGANIZER` : `422` |
| ADR-359 | OP-N332 | Compte de service `cashless-staff-admin` élargi (désactiver, réactiver, poser le PIN), borné par permissions fines | `staff-accounts.spec.ts` : liste fermée des chemins et méthodes |
| ADR-360 | OP-N333 | PIN = mot de passe du royaume `cashless-terminal`, vérifié par échange direct (ROPC) | `terminal-realm.spec.ts` : seuls deux clients ont le *direct grant* |
| ADR-361 | OP-N334 | Jeton du caissier non lié au certificat (RFC 8705) : liaison `jti` ↔ terminal en base | Jest : autre terminal : `401` ; passerelle idem |
| ADR-362 | OP-N335 | Jeton d'approbation sans claims `act` ni `act_hash` : liaison à l'action en base | Jest : sans liaison, autre action ou autre corps : `403 APPROVAL_INVALID` |
| (écart de forme) | OP-N336 | Valideur sur terminal : `SUPERVISOR` seul (SPEC §3.4 admet aussi l'`ORGANIZER_ADMIN`) | Jest : `ORGANIZER_ADMIN` : `403` |

Les réductions de droits (FR-001 à FR-003) sont des renforcements, faits puis consignés (ADR-363 à la livraison, citant ADR-280, ADR-284, ADR-291). Aucun faux en production : royaume de test, faux SMS ou e-mail, faux Keycloak terminal refusent le démarrage, un test par service (C-004). Fichiers à faire relire par une personne, une fois codés : `post-roles.sql`, migrations `0128` et `0129`, `realm-cashless-terminal.json`, `role-rules.ts`, `identity/staff-session/`, `approval/issue/`, `identity-accounts.ts`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Détail par mission » et décisions notables (royaume Keycloak dédié aux terminaux).

## Nécessaire pour cette mission ? Oui : un second royaume d'identité, des liaisons en base, un élargissement de compte de service et six écarts de sécurité consignés (proposition de l'Agent le 13/12/2026, en attente de confirmation du porteur).
## Complet ? Oui sur le plan du 13/12/2026 ; à recaler après implémentation (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 13/12/2026, en attente de confirmation du porteur.
