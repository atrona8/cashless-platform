# Recherche : mission AU (corrections issues de l'audit UI/UX)

Toutes les questions ouvertes ont été tranchées par le porteur au specify (6 DM) et au plan (3 DM). Ce document
consigne les choix techniques qui en découlent.

## R-01 Reprise de la PR #68 hors lane

- **Décision** : l'orchestrateur rebase `fix/audit-au7-coque` (20 commits) sur `feat/corrections-audit`, renumérote,
  puis un relecteur distinct relit l'ensemble avant le premier lot (`DM-01M9XJWA2S38V5PNA840X7F95V`).
- **Raison** : 287 fichiers dans une lane rendraient la consolidation fragile (contenu « non attribuable », lanes
  périmées, voir les pièges des missions 7 à K). L'historique du collaborateur est gardé.
- **Alternative écartée** : un lot WP01 dans une lane, dont tous les autres dépendraient.
- **Table de renumérotation** : ADR-358 à 361 deviennent ADR-373 à 376 ; OP-N331 à 333 deviennent OP-N345 à 347 ;
  `0128_settle_close_offline_approvals.sql` devient `0132_…` ; `0129_rename_deposit_cash_return_single_max.sql`
  devient `0133_…`. Les références sont mises à jour par un script qui applique la table. `consignation.spec.ts`
  échoue sur tout numéro oublié.
- **Recouvrement avec E** : la désactivation de la PR (AU-3) est remplacée par `disableUser` et `enableUser` de E, et
  la réactivation est ajoutée à l'écran. L'invitation par lien (ADR-360 de la PR, ADR-375 après renumérotation) est
  gardée et soumise à la règle « qui gère qui » de E.

## R-02 Playwright en local

- **Décision** : `tools/audit-ui/run-scenarios.sh` lance la pile locale (base recréée, Keycloak, API, back-office),
  sème deux comptes par rôle et joue `e2e/audit` puis `e2e/a11y`. Les résultats et les captures sont commités dans
  `docs/audit-ui-ux/` (`DM-01M9XJWHGRDQXH1Z08E03Y2MN1`).
- **Raison** : le dépôt est privé (minutes de CI limitées, 2 cœurs) ; la pile complète prendrait 20 à 30 min par PR.
- **Alternative écartée** : un job de CI GitHub.

## R-03 Miroir orphelin (RISK-1)

- **Décision** : la liste fermée du compte de service du royaume `cashless-terminal` gagne une recherche en lecture
  seule par identifiant (`username` = `app_user.id`). `bruteForceStatus`, qui n'a aucun appelant, en sort : la liste
  garde six actions (`DM-01M9XJYXK5V6FNVWPWXVESP5EW`). Écart consigné : ADR-378, OP-N349.
- **Usage** :
  - sur un 409 de Keycloak à `createMirror`, l'API cherche le compte, puis l'enregistre ;
  - le travailleur de rapprochement fait de même pour une personne qui a un accès de caissier sans miroir ;
  - l'erreur SQL n'est plus avalée.
- **Alternatives écartées** : supprimer le compte créé (droit plus fort, et un nouvel échec laisserait l'orphelin) ;
  consigner sans corriger.

## R-04 Réactivation non propagée (RISK-2)

- **Décision** : une fonction de `0134` marque `app_user` « à synchroniser dans le royaume `cashless` » quand l'appel
  Keycloak échoue. Le travailleur de rapprochement existant relance l'activation, puis efface la marque. La marque est
  visible dans la fiche de la personne.
- **Raison** : le principal est déjà relu en base, donc la sécurité ne dépend pas de Keycloak ; il s'agit seulement de
  rétablir l'accès.

## R-05 Coupure du processus des PIN (RISK-4)

- **Décision** : l'API envoie une clé d'idempotence avec chaque `activate` et `change`. Le processus `vendor-pin`
  garde le **résultat** (OK ou refus, avec son code) sous cette clé, pendant 10 minutes, sans PIN, sans empreinte ni
  code. À la coupure de 2 s, l'API refait un seul appel avec la même clé.
- **Raison** : un PIN choisi par le vendeur n'a pas à être rendu ; seul le résultat compte. Le rejeu ne compte aucun
  essai.

## R-06 Borne d'ADR-371 en base (DRIFT-1)

- **Décision** : dans `user_reactivate`, le terme `user_scope_check(...) = 'MANAGES'` ne vaut que pour un acteur de
  prestataire. Un acteur de la plateforme passe seulement par le terme borné (tous les rôles actifs de la cible sont
  `OPERATOR_ADMIN`). Un test pgTAP sans `app.operator_id` couvre ce cas.

## R-07 Lecture des vendeurs par l'organisateur (DRIFT-2)

- **Décision** : `x-roles` de `listVendors` et `getVendor` : `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` ;
  borne côté API identique à celle de `createVendor` pour un `ORGANIZER_ADMIN` (commerçant dont l'organisateur parent
  est le sien). Ajout inscrit dans `contract-baseline.json` ; types TypeScript et Dart et `operation-roles.ts`
  régénérés. Écart consigné : ADR-377, OP-N348.

## R-08 Écrans dépendant d'autres missions

- OPE-12 (FR-010) : actions à deux seulement si les opérations de H existent au contrat au moment du lot ; sinon,
  lecture seule avec le message « Les actions arrivent avec la mission H ».
- Justificatif (FR-009) : lien masqué au `PLATFORM_ADMIN` tant qu'OP-N237 n'est pas levé (F ou P).
