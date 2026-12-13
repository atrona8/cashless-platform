# Recherche — mission E (personnel et droits)

État du dépôt relevé le 13/12/2026 sur `feat/personnel-droits` (base `1ec50e870`), puis décisions.

## Constats sur le dépôt

| # | Constat | Où |
|---|---|---|
| C1 | `GRANTERS` donne à `OPERATOR_ADMIN` tous les rôles attribuables ; `ROLE_SCOPES` accepte `ORGANIZER` pour `SUPERVISOR` et `CASHIER` | `apps/api/src/identity/users/role-rules.ts` |
| C2 | La base reflète `ROLE_SCOPES` (`role_assignment_role_scope`) ; `role_assignment_guard` ne juge pas le rang de l'auteur | `0003_identity.sql` |
| C3 | `app_user_guard` **interdit la réactivation** ; `disableUser` réservé à `PLATFORM_ADMIN`/`OPERATOR_ADMIN`, base seule (Keycloak non touché) | `0003_identity.sql`, `users.controller.ts` L113–121 |
| C4 | `party.parent_id` existe mais n'est écrit nulle part ; le lien organisateur → commerçant passe par `merchant_participation` | `schema_grand_livre_cashless.sql` L10, L129 |
| C5 | Aucune exclusion `CASHIER`/`SUPERVISOR` sur un même événement ; aucune fin des rôles au passage en `CLOSED` | migrations |
| C6 | `RequireRecentAuth()` absent de `grantRole`, `revokeRole`, `disableUser`, `createUser`, `createStaffAccount`, `createVendor`, `setVendorPin`, `createMerchant` | `apps/api/src/identity/recent-auth.guard.ts` et usages |
| C7 | Code d'activation du caissier : émis, empreinte HMAC, un seul ouvert, colonne `attempts` ; **aucune vérification, aucune limite, aucun envoi** | `0120`, `identity/cashier-access/` |
| C8 | PIN vendeur : processus `vendor-pin` (argon2id), compteur en base (`begin_vendor_pin_check`, 5 essais, `locked_at`), verrou consultatif par terminal (429) ; l'administrateur tape le PIN (`setVendorPin`, `VendorCreate.pin`) | `0031_vendors.sql`, `vendors/` |
| C9 | Jeton d'approbation sur place déjà vérifié (`X-Approval-Token`, `approval_token_use`, `act_hash`) mais il **attend des claims `act`/`act_hash`** que personne n'émet ; pas de `createApprovalToken` | `approval/onsite/`, `oidc-verifier.ts` |
| C10 | Compte de service Keycloak : `manage-users`, l'API n'appelle que `POST users` et `DELETE users/<sub>` (borne testée) | `tools/keycloak/realm-cashless.json`, `identity-accounts.ts`, `staff-accounts.spec.ts` |
| C11 | Aucune liaison au certificat (RFC 8705) n'est vérifiée aujourd'hui, ni par l'API ni par la passerelle | `authentication.guard.ts`, `apps/gateway/src/staff/staff-token.guard.ts` |
| C12 | Le back-office duplique les règles (`role-scope.ts`, « confort d'affichage ») ; aucune capacité servie par l'API | `apps/back-office/src/features/staff/role-scope.ts` |
| C13 | Numéros libres : migrations ≥ `0128` (`0123` pris par la mission C, `0124`–`0125` laissés), SQLSTATE ≥ `CL086` (`CL078`–`CL081` réservés par C, `CL065`–`CL070` pris) | `PROMPTS-A-ENVOYER.md` L1194, `sqlstate-map.ts` |
| C14 | Keycloak 26.8.2 : permissions d'administration fines v2 disponibles (bornage du compte de service à un groupe) ; protection contre la force brute activée sur `cashless` | `tools/keycloak/docker-compose.yml` |

## Décisions

### R-01 — Vérification du PIN des caissiers et superviseurs
- **Décision** : royaume `cashless-terminal`, PIN = mot de passe ; l'API (clients confidentiels `cashless-terminal-session` et `cashless-terminal-approval`, R-13,
  seuls à avoir le *direct grant*) le vérifie (`DM-01M9R2F4QRAX7TF3FYNDQARZW0`, ADR-360).
- **Raison** : Keycloak reste seul émetteur des jetons de personne (SPEC §3.2) ; la politique du PIN ne touche pas la
  connexion du back-office.
- **Écartées** : PIN vérifié par un processus de l'API puis échange de jeton (deux secrets à tenir) ; API signataire
  (contraire à ADR-289).

### R-02 — Comptage des essais
- **Décision** : en base, avant l'appel à Keycloak (`begin_staff_pin_check`, verrou de ligne), comme les vendeurs ;
  Keycloak garde sa protection, à un seuil plus haut (10), seconde couche seulement.
- **Raison** : NFR-005 (« compté en base, même en parallèle ») ; le blocage de 15 min du caissier doit valoir sur tous
  les terminaux et se lever par `unlockCashier` sans toucher au PIN.

### R-03 — Session du caissier liée au terminal
- **Décision** : `staff_session(jti, user, device, expires_at ≤ 12 h, revoked_at)` ; `X-Staff-Authorization` n'est
  accepté que du terminal de la session, à l'API et à la passerelle (`edge_staff_session` répliquée)
  (`DM-01M9R3AMPG3NAB82S41Q6VV0QX`, ADR-361).
- **Écartée** : terminal en mTLS chez Keycloak (exposition de Keycloak aux terminaux, travail sur l'app).

### R-04 — Jeton d'approbation
- **Décision** : `createApprovalToken(identifiant, PIN, operationId, act_hash)` : l'API compte l'essai, obtient un jeton
  Keycloak (audience d'approbation, 5 min), enregistre `approval_token_grant(jti, approver, operation_id, act_hash,
  device, expires_at)` ; `verifyApproval` ne lit plus `act`/`act_hash` dans le jeton mais dans cette ligne
  (`DM-01M9R2FC1KK089E2XFWMMHR2PT`, ADR-362). `approval_token_use` reste l'usage unique.
- **Écartées** : SPI Java dans Keycloak ; processus signeur séparé.

### R-05 — Portée `EVENT`
- **Décision** : imposée par l'API (`ROLE_SCOPES`), la contrainte en base reste large (`DM-01M9R2FKBPZP6M5RMQT62VPVVN`,
  ADR-358) ; la migration retire les lignes actives hors règle.
- **Raison** : resserrer la contrainte casse fixtures et générateurs ; le test pgTAP de borne empêche une ligne de revenir.

### R-06 — Descendance
- **Décision** : `party.parent_id` des commerçants écrit à la création et rempli depuis `merchant_participation`
  (`DM-01M9R2FTMTZFHGX5ZS4VE5814G`) ; un commerçant lié à deux organisateurs est signalé par la migration (échec
  nommé, à trancher par le porteur) plutôt que rattaché au hasard.
- **Descendance** : prestataire → organisateurs (`party.parent_id`) → événements (`event.organizer_id`) et commerçants
  (`party.parent_id`). Une seule requête récursive bornée par `operator_id`, indexée.

### R-07 — Compte de service élargi
- **Décision** : désactiver et réactiver (`PUT users/<sub>` `enabled`), poser le PIN dans le royaume terminal
  (`PUT users/<sub>/reset-password`), bornés par permissions fines au groupe `staff` (`DM-01M9R2G1YS9ED6EVPQFCTD9DG2`,
  ADR-359) ; la base fait foi, Keycloak est rattrapé par réessai.

### R-08 — Désactivation multi-gestionnaires
- **Décision** : autorisée si l'appelant gère **chaque** rôle actif de la personne, ou est `OPERATOR_ADMIN` de son
  prestataire ; sinon `403 USER_HAS_OTHER_MANAGERS` (nouveau `ProblemCode`, fr et en), sans liste
  (`DM-01M9R1GA2RDDPWNF9KPE4YJRMB`). La réactivation rend les rôles encore valides (non retirés, événement non `CLOSED`).

### R-09 — Codes d'activation des vendeurs
- **Décision** : table `vendor_activation_code` calquée sur `cashier_activation_code` (HMAC sur `<vendor_id>:<code>`,
  clé dédiée `VENDOR_CODE_HMAC_KEY`, gardée au démarrage comme `CASHIER_CODE_HMAC_KEY`).

### R-10 — Envoi du code au caissier
- **Décision** : `IN_PERSON` (affichage unique, ORG-12), `SMS` (compte SMS existant, ADR-288), `EMAIL` (compte d'envoi
  du prestataire, ADR-287) ; un échec d'envoi n'affiche pas le code et laisse « renvoyer l'accès ».

## Dépendances

Aucune ajoutée (DIRECTIVE_051 sans objet). Pas de passe d'escouade adverse requise par la directive ; une relecture
humaine est demandée au porteur pour les fichiers de droits, de clés et de Keycloak (règle du 13/10/2026, point 4) :
`0128` (et `0129` s'il existe), `post-roles.sql`, `realm-cashless-terminal.json`, `identity-accounts.ts`, `onsite-approval.ts`.

## Compléments du planificateur

Numérotation à partir de R-11, sans doublon avec R-01 à R-10. Les points marqués **« À SOUMETTRE AU PORTEUR »** ne sont
tranchés par personne ; aucun code ne les réalise avant sa réponse. Les points marqués **« tranché au plan »** sont des
choix de forme sans affaiblissement, signalés au porteur dans le compte rendu du plan. Écarts consignés dans `docs/` :
ADR-358 / OP-N331 (portée `EVENT` par l'API seule), ADR-359 / OP-N332 (compte de service élargi), ADR-360 / OP-N333 (PIN
dans le royaume `cashless-terminal` par *direct grant*), ADR-361 / OP-N334 (session liée au terminal en base),
ADR-362 / OP-N335 (jeton d'approbation lié à l'action en base, `approval_token_grant`).

### R-11 Liaison de la session au terminal : option B décidée

- **Décision** (`DM-01M9R3AMPG3NAB82S41Q6VV0QX`, ADR-361) : liaison en base, table `staff_session`, vérifiée par l'API
  et par la passerelle (`edge_staff_session`). DPoP et liaison RFC 8705 écartés ; plus rien à soumettre.
- **Reste à fixer au lot IC-08** : comment `edge_staff_session` est répliquée vers la passerelle (mécanisme de
  réplication existant, migrations `edge-00NN` de `apps/gateway`, à lire avant d'écrire) ; durée de rétention des lignes
  (12 h + 24 h).

### R-12 Création du royaume `cashless-terminal` en développement et en test

- **Décision** : `tools/keycloak/realm-cashless-terminal.json`, importé à côté de `realm-cashless.json`
  (`docker-compose.yml`, `--import-realm`). Contenu : `passwordPolicy` `length(6) and maxLength(6) and digits(6) and
  regexPattern(^[0-9]{6}$) and notUsername` (la liste de PIN faibles est **dans l'API**, R-19) ;
  force brute activée, `permanentLockout: false`, `failureFactor: 10` (seconde couche, R-02), `waitIncrementSeconds:
  900`, `maxFailureWaitSeconds: 900`, `maxDeltaTimeSeconds: 43200` (valeurs à valider par essai) ;
  `registrationAllowed: false`, `standardFlowEnabled: false` sur tous les clients, `directAccessGrantsEnabled` sur les
  seuls clients de l'API ; pas d'e-mail ni de nom dans les jetons (le sujet suffit) ; mappeurs d'audience par client.
- **Vérification** : `tools/keycloak/verifier-pin.sh` (modèle de `verifier-auth-time.sh`) : PIN juste, PIN de 5
  chiffres refusé à la pose, client du royaume `cashless` incapable d'y obtenir un jeton ; en intégration Jest, le faux
  `FakeTerminalIdentity` imite le comportement et refuse de démarrer en production.
- **Écartées** : création du royaume par l'API (droit de création de royaume : jamais) ; second serveur Keycloak.

### R-13 Deux clients confidentiels, pas un — tranché au plan (renforcement, rien à soumettre)

- **Constat** : la durée de vie du jeton d'accès se règle **par client** dans Keycloak. `verifyApproval` rejette tout
  jeton dont `exp - iat` dépasse 300 s (`APPROVAL_TOKEN_MAX_SECONDS`). Un client unique à 12 h ferait rejeter **tous**
  les jetons d'approbation ; un client unique à 5 min couperait les sessions des caissiers.
- **Décision** : `cashless-terminal-session` (12 h, audience `cashless-api`) et `cashless-terminal-approval` (5 min,
  audience `cashless-approval`), tous deux confidentiels, *direct grant* seul, réservés à l'API. Le « client
  confidentiel réservé à l'API » de la décision `DM-01M9R2F4…` est donc tenu par deux clients du même royaume.

### R-14 Second compte de service, celui du royaume `cashless-terminal` — DÉCIDÉ : compte distinct borné (`DM-01M9R3Y835642XRJSP512S325Q`, extension d'ADR-359)

- **Constat** : créer le compte miroir, poser ou retirer le PIN, désactiver, lever le blocage de force brute exige un
  compte de service sur le royaume `cashless-terminal`. ADR-359 couvre le compte de service du royaume `cashless` (et la
  pose du PIN, R-07) ; elle ne dit pas que ce compte vit dans un **second royaume** avec un **second secret**. Le pouvoir
  est réel : poser un PIN connu de l'API sur un caissier ou un superviseur, puis ouvrir une session ou obtenir un jeton
  d'approbation à son nom.
- **Proposition** (non appliquée) : compte `cashless-terminal-admin`, borné aux actions `createUser`, `setEnabled`,
  `setPassword` (PIN non temporaire, seulement à l'activation), `deleteCredential` (au renvoi d'accès),
  `getBruteForceStatus`, `clearBruteForce` (au déblocage) ; liste fermée testée ; secret distinct de tout autre ;
  faux refusé en production ; permissions fines au groupe `staff` du royaume si Keycloak 26.8.2 le permet.
- **Alternatives** : (a) l'accepter comme extension d'ADR-359 ; (b) fusionner les deux comptes de service en un seul
  (un secret, mais un pouvoir sur les deux royaumes).

### R-15 Comptes miroirs : création, synchronisation, suppression

- **Création** : `ensureMirror(user)`, idempotent, à la première attribution de `CASHIER` ou `SUPERVISOR`. Compte du
  royaume `cashless-terminal` sans mot de passe (identifiant = `app_user.id`, aucun e-mail) ; `staff_mirror_account`
  garde le sujet Keycloak (une personne a un sujet par royaume ; un superviseur a donc deux identités).
- **Synchronisation** : la base fait foi, Keycloak suit. L'écriture en base d'abord (`desired_enabled`, `pin_set`),
  l'appel Keycloak après la validation, le rejeu par une tâche du processus `maintenance` si `synced_at` reste vide. Un
  retard de Keycloak n'ouvre aucun accès : l'API relit le principal en base à chaque requête, `begin_staff_pin_check`
  refuse un compte désactivé ou sans rôle, et `staff_session` est révoquée par la base (R-11).
- **Suppression** : jamais (le sujet reste stable pour l'audit) ; le miroir est désactivé quand la personne n'a plus de
  rôle `CASHIER` ni `SUPERVISOR`, ou quand son compte est désactivé, et réactivé avec lui. Retrait du PIN
  (`resendCashierAccess`) : `deleteCredential`.
- **Écartées** : suppression du miroir à chaque retrait ; synchronisation avant la base.

### R-16 Compte miroir de l'`ORGANIZER_ADMIN` valideur — DÉCIDÉ : option (a), `SUPERVISOR` seul sur terminal (`DM-01M9R3YFDDBRMMWMZQAGHPH3SD`, OP-N336)

- **Constat** : FR-015 et SPEC §3.4 : le valideur sur place est un `SUPERVISOR` de l'événement **ou un
  `ORGANIZER_ADMIN`**, qui saisit son identifiant et son code personnel sur le terminal. La décision du porteur ne nomme
  que les caissiers et les superviseurs comme miroirs ; un `ORGANIZER_ADMIN` n'a aucun PIN.
- **Proposition** (non appliquée) : l'`ORGANIZER_ADMIN` qui veut valider sur un terminal choisit son PIN au back-office
  (opération à ajouter, hors liste du 13/12) ; son miroir est créé alors.
- **Alternatives** : (a) valideur `SUPERVISOR` seul sur terminal, l'`ORGANIZER_ADMIN` seulement au back-office (écart de
  forme à la SPEC §3.4, sans affaiblissement) ; (b) miroir pour tout `ORGANIZER_ADMIN`. **Par défaut du plan : (a)**.

### R-17 Auteur du retrait par la migration (`revoked_by`) — DÉCIDÉ : option A (`DM-01M9R3YPQPE78QJ1ZCB5V25SXZ`)

- **Constat** : `role_assignment_revocation` exige `revoked_by` non nul, référence `app_user` ; `audit_log.actor_id`
  admet NULL (précédent : `create_platform_admin`).
- **Options** : (A) la personne elle-même (comme `seed-staff.ts:114`), audit `actor_id` NULL, `after` =
  `{source: "MIGRATION_0128", reason: "HORS_REGLE"}` ; (B) `granted_by` (fausse un auteur qui n'a rien fait) ; (C) un
  `PLATFORM_ADMIN` (n'existe pas par prestataire) ; (D) un compte « système » par prestataire (nouvelle identité).
- **Proposition** : A, par la fonction `retire_out_of_rule_roles()` (`SECURITY DEFINER`), jamais par un `UPDATE` du
  propriétaire hors fonction. **À soumettre** : elle écrit un auteur de retrait qui n'est pas l'auteur réel ; l'audit
  porte la vérité.
- **Test** : pgTAP : hors règle semées avant la migration disparaissent, témoins conformes restent (`granted_by NULL`
  `EVENT` conservé), compte égal retraits = lignes d'audit (SC-002). Les seeds du dépôt n'ont aucun rôle hors règle :
  jeu de semis séparé.

### R-18 Inconnue : « commerçant interne » et contrôle préalable de `parent_id`

- **Constat** : la SPEC lie interne/externe à `merchant_participation.link_type`, par participation. Pour que
  l'`ORGANIZER_ADMIN` gère les vendeurs d'un commerçant, on retient : `party.parent_id` = son organisateur **et**
  aucune participation `EXTERNAL`. À confirmer en lisant `0007_configuration.sql:80-95` au lot IC-03 ; sinon retour au
  porteur.
- **Contrôle préalable** : `tools/demo-data/check-merchant-parents.sql` (lecture seule) liste les commerçants sans ou
  avec plusieurs organisateurs ; le porteur le lance sur la base vivante avant la fusion. Sans cela, la migration s'arrête
  (R-06).
- **Contrainte** : `CHECK (party_type <> 'MERCHANT' OR parent_id IS NOT NULL)` posé après le remplissage.

### R-19 Règles du PIN (FR-012)

- **Décision** : `apps/api/src/common/pin-rules.ts` : refus des six chiffres identiques, des suites croissantes et
  décroissantes, et d'une liste fermée d'au moins 20 codes courants (`000000`, `111111`, `121212`, `112233`, `123123`,
  `123321`, `159753`, `666666`, `696969`, `789456`, `007007`, `101010`, `202020`, `131313`, `142536`, `246810`,
  `010203`, `112358`, `192837`, `147258`, `741852`, `852963`, `963852`, `888888` ; liste exacte figée par un test).
  Tirage du PIN (`GENERATED`) par `randomInt`, nouveau tirage tant que le code est faible. Un seul module pour vendeur,
  caissier, superviseur. Le serveur d'identité ne porte que le format (R-12).
- **Écartée** : `passwordBlacklist` de Keycloak (fichier à déployer sur le serveur).

### R-20 Code d'activation : où comparer (FR-010)

- **Décision** : `cashier_code_attempt(user)` compte l'essai d'abord (`FOR UPDATE`, `attempts + 1`, plafond 5 : `CL087`
  au 6e) et rend l'empreinte du code ouvert ; l'API recalcule `cashierCodeHash` et compare par `timingSafeEqual` ;
  `cashier_code_consume` pose `used_at`. Code inconnu, expiré, annulé, épuisé ou d'une autre personne : même réponse
  `401 ACTIVATION_CODE_INVALID`, après un calcul d'empreinte factice. Même schéma pour le vendeur (`CL090`).
- **Écartées** : comparaison en SQL (`=` n'est pas à temps constant) ; compteur en mémoire (perdu au redémarrage).

### R-21 Réactivation et `app_user_guard`

- **Décision** : `user_reactivate(p_user, p_actor)` (`SECURITY DEFINER`, `EXECUTE` à `cashless_app` seul) pose
  `app.reactivating` = identifiant de la personne par `set_config(..., true)` puis fait l'`UPDATE` vers `ACTIVE` ;
  `app_user_guard` n'autorise `DISABLED → ACTIVE` que si la variable égale l'`id` **et** que `current_user` est le
  propriétaire de la fonction (un rôle applicatif qui poserait la variable lui-même est refusé, `CL001`). Pgtap : le
  `SET LOCAL` manuel ne suffit pas ; `tests_identity.sql:76` adapté, pas affaibli. Le dernier `OPERATOR_ADMIN` actif
  d'un prestataire est gardé dans le même garde (`CL086`, verrou sur la ligne du prestataire).

### R-22 Réauthentification récente (FR-017)

- **Décision** : `@RequireRecentAuth()` sur `createUser`, `createStaffAccount`, `grantRole`, `revokeRole`,
  `disableUser`, `enableUser`, `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus`, `unlockVendor` et
  `unlockCashier` (voie personne), `createDeviceEnrollmentCode`, `resendCashierAccess` (déjà), un test par opération
  (modèle `recent-auth.guard.spec.ts`). Les opérations de **terminal** n'ont pas de jeton de back-office : leur garde est
  le terminal enrôlé, le PIN ou le code.

### R-23 Ordre de contrôle sans oracle (NFR-001)

- **Décision** : toute écriture sur une personne commence par une seule requête de portée (`user_scope_check`) qui rend
  « gère / lit / hors périmètre » ; hors périmètre : `403` identique, qu'une personne existe ou non ; lecture : `404`
  identique. Aucune lecture qui diffère avant ce contrôle. Mesure : écart médian < 20 ms sur 50 essais.

### R-24 `vendor_pin_mode` : exception à la double validation en `LIVE`

- **Décision** : conforme à la SPEC (§4.2, exception nommée, l. 335), **pas un écart** : réglé par l'organisateur
  (événement) et le `MERCHANT_ADMIN` (participation), sans seconde personne même en `LIVE`. Le catalogue l'inscrit avec
  cette exception et un test. `cashier_access_method` (`IN_PERSON` par défaut) entre au catalogue de même.

### R-25 Réponses de secret transitoires

- **Décision** : toute opération qui rend ou reçoit un secret (PIN, code, jeton) est `@Idempotent({ transient: true })` :
  réponse jamais conservée ni rejouée ; un renvoi de la même clé reçoit `409 CONFLICT_STATE` (NFR-002).

### R-26 `activateCashier` en un seul appel — tranché au plan, à signaler

- **Constat** : « code puis choix du PIN » en deux appels exigerait un état « code vérifié » à protéger.
- **Décision** : un appel `{ code, pin }` : `PIN_TOO_WEAK` d'abord, essai compté, comparaison à temps constant, pose du
  PIN chez Keycloak, puis consommation du code. Échec de la pose : code toujours ouvert, essai compté.

### R-27 `managed` par attribution et `can_disable` — tranché au plan, à signaler

- **Constat** : la liste du 13/12 ajoute `managed` par personne ; le bouton « désactiver » dépend de « gère **tous** les
  rôles », que `managed` par personne ne dit pas.
- **Décision** : `managed` aussi sur chaque attribution, plus `can_disable` par personne, tous calculés par l'API
  (ajouts rétrocompatibles) ; l'écran ne recalcule rien (FR-018).

### R-28 Retrait de `VendorPinChange.pin` — tranché au plan, à signaler

- **Décision** : `setVendorPin` devient une **réinitialisation** sans PIN dans le corps (`GENERATED` : PIN tiré et rendu
  une fois ; `SELF_CHOSEN` : code d'activation) ; `VendorPinChange.pin` est retiré avec `VendorCreate.pin` (ADR-307,
  `admitted_removals`). Sans lui FR-011 n'est pas tenu.

### R-29 `act_hash` fourni par le terminal

- **Décision** : `createApprovalToken` reçoit `{ approver_id, pin, operation_id, act_hash }` (SPEC §3.4 : le terminal
  calcule SHA-256 de la requête canonique JCS). L'API enregistre `act` et `act_hash` dans `approval_token_grant` ; à
  l'usage, `verifyApproval` compare à la requête réellement reçue, recalculée côté serveur : un terminal qui se trompe
  obtient `APPROVAL_INVALID`, jamais un droit de plus.

### R-30 Hors périmètre de E

- `OFFLINE_LIMITS_CHANGE` et les réglages `enrollment_*` sont **reportés à G** (`DM-01M9R3AW0PA4QB2FAYBDA2VMR8`).
  Aucune opération, aucune migration ni aucun écran de E ne les touche.
