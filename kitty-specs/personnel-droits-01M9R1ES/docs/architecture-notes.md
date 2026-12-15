# Notes d'architecture : mission personnel-droits-01M9R1ES

> État : **livrée, 14 lots approuvés le 15/12/2026** (acceptée le 15/12/2026 (`b7882bffb`) et consolidée sur `feat/personnel-droits` (squash `67e7c81b1`), dans `main` par la PR #70 le 15/12/2026 (`8a858bedd`)) ; recalé sur le code le 15/12/2026. Aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (livrés)

- **Base** (PostgreSQL) : quatre migrations : `0128_staff_rights` (gardes, retrait des rôles hors règle), `0129_staff_login` (974 lignes), `0130_edge_staff_session` (réplication vers la passerelle) et `0131_reactivate_platform_merchant_parent` (réactivation par `PLATFORM_ADMIN` bornée, CHECK `party_merchant_has_parent`) ; tables (dans `0129`) `vendor_activation_code`, `staff_mirror_account`, `staff_pin_lock`, `staff_session`, `approval_token_grant` ; fonctions `SECURITY DEFINER` étroites (`begin_staff_pin_check`, `staff_session_open`, `approval_token_grant_create` et `_check`, `user_reactivate`…) et, ajoutées en cours de mission, `staff_mirror_mark_synced`, `staff_mirror_subject`, `staff_login_state` ; `vendor.pin_hash` nullable ; `party.parent_id` rempli (`0128`) et obligatoire pour les commerçants (`0131`) ; garde du dernier `OPERATOR_ADMIN` ; exclusion `CASHIER`/`SUPERVISOR` d'un même événement ; fin des rôles d'événement au passage en `CLOSED` ; retrait des attributions hors règle, audité. SQLSTATE `CL086` à `CL092`. Droits dans `post-roles.sql` par `GRANT EXECUTE` nommés.
- **API centrale** (NestJS) : `identity/users/role-rules.ts` (table unique « qui gère qui », champ `managed`), `identity/staff-session/` et `approval/issue/` (modules nouveaux, avec `identity/cashier-access/` pour l'activation et `identity/staff-mirror/` pour le rapprochement des miroirs Keycloak), `identity/staff-accounts/` (`TerminalIdentity`, `identity-accounts.ts` : désactiver, réactiver, poser le PIN), `common/pin-rules.ts`, `vendors/`, `organization/tenant/`, réglages `vendor_pin_mode`, `cashier_access_method`, `staff_session_max_minutes`.
- **Keycloak** : second royaume `cashless-terminal` (`tools/keycloak/realm-cashless-terminal.json`), PIN des caissiers et superviseurs comme mots de passe, clients `cashless-terminal-session` et `cashless-terminal-approval` seuls à avoir le *direct grant*, compte de service distinct `cashless-terminal-admin`.
- **Passerelle** : vérification de la liaison terminal par `edge_staff_session` (réplication ; migration passerelle `edge-0011`, `staff-token.guard.ts`, clés du royaume des terminaux).
- **Processus `vendor-pin`** : reste le seul lecteur du secret des PIN de vendeur.
- **Contrat** : 8 opérations ajoutées, des opérations existantes modifiées (11 lignes, `contracts/operations.md` §3), retraits cités par ADR-307 (voir `contracts/operations.md`).
- **Back-office** : écran « Utilisateurs » (liste, fiche, actions selon `manageable`), `role-scope.ts` conservé comme table d'affichage non décisionnelle (écart), ORG-12 « servi » (85 écrans servis, 6 partiels sur 91), cinq langues.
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

Les réductions de droits (FR-001 à FR-003) sont des renforcements, faits puis consignés (ADR-370, citant ADR-280, ADR-284, ADR-291 ; le numéro 363 a été pris par le déblocage du vendeur). Aucun faux en production : royaume de test, faux SMS ou e-mail, faux Keycloak terminal refusent le démarrage, un test par service (C-004). Fichiers à faire relire par une personne : `post-roles.sql`, migrations `0128`, `0129` et `0131`, `realm-cashless-terminal.json`, `role-rules.ts`, `identity/staff-session/`, `approval/issue/`, `identity-accounts.ts`.

## Écarts ajoutés en cours de mission (livrés, tous consignés)

| ADR | OP | Écart | Test de borne |
|---|---|---|---|
| ADR-363 | OP-N337 | `unlockVendor` : tout `SUPERVISOR` d'un événement non clos de l'organisateur du commerçant (pas de lien vendeur → événement en base) | pgTAP : autre organisateur, autre prestataire, événement clos, personne bloquée : refus |
| ADR-364 | OP-N338 | `staff_mirror_mark_synced` hors de la liste fermée, EXECUTE à `cashless_maint` seul | `tests_execute_grants.sql` |
| ADR-365 | OP-N339 | `staff_mirror_subject` : sujet Keycloak du miroir lisible par l'API | `tests_staff_login.sql`, `tests_execute_grants.sql` |
| ADR-366 | OP-N340 | Code du caissier en personne seulement ; `SMS`/`EMAIL` : `409` (fonction en moins) | Jest : aucun code émis, PIN intact |
| ADR-367 | OP-N341 | Déblocage depuis un terminal sans session : **contrôle retiré** pour `unlockVendor` et `unlockCashier` | pgTAP : `reversePayment`, `releaseMedia` sans session refusés ; Jest |
| ADR-368 | OP-N342 | Mode du PIN d'un vendeur à plusieurs participations : le plus contrôlé | Jest : `SELF_CHOSEN` + `GENERATED` donne `GENERATED` |
| ADR-369 | OP-N343 | `staff_login_state` : état de connexion lisible par l'API | pgTAP, `tests_execute_grants.sql` |
| ADR-371 | OP-N344 | Réactivation par `PLATFORM_ADMIN`, bornée aux `OPERATOR_ADMIN` : **droit ajouté** (`0131`) | pgTAP `tests_platform_reactivate.sql` ; matrice SC-001 |

Renforcements, aucun OP : ADR-370 (réductions de droits de l'`OPERATOR_ADMIN`) et ADR-372 (CHECK `MERCHANT ⇒ parent_id`, `0131`).

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Détail par mission » et décisions notables (royaume Keycloak dédié aux terminaux).

## Nécessaire pour cette mission ? Oui : un second royaume d'identité, des liaisons en base, un élargissement de compte de service et quatorze écarts consignés (proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé sur le code livré (15/12/2026 ; quatre migrations, huit écarts ajoutés en cours de mission listés ; proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 15/12/2026, en attente de confirmation du porteur.
