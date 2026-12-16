# WP16 : questions au porteur (décisions à prendre avant ou pendant le lot)

Format : question, risque, options, **recommandation en premier**. Les questions marquées SÉCURITÉ relèvent de la règle du
porteur du 13/10/2026 (rien de plus large ne se code en silence). Les Q1, Q2, Q5 et Q6 doivent être tranchées **avant** le code.

## Q1. Qui, en dehors du `MERCHANT_ADMIN` du commerçant, peut appeler les trois opérations ? (SÉCURITÉ)

ADR-380 dit « réservées au `MERCHANT_ADMIN` du commerçant et aux rôles qui le gèrent déjà ».
- **A (recommandée) : `MERCHANT_ADMIN` seul** (`x-roles: [MERCHANT_ADMIN]`, comme `listMerchantAdmins`). L'`ORGANIZER_ADMIN` (ORG-07),
  l'`OPERATOR_ADMIN` (OPE-04) et le `PLATFORM_ADMIN` (PLT-03) ont déjà `createStaffInvitation` + `grantRole` + `sendUserInvitation` + `revokeRole`
  (écran `EntityAdmins`, livré par la PR #68) ; ces opérations dédiées n'auraient rien à leur apporter. Surface minimale, balayages simples.
- B : ajouter `ORGANIZER_ADMIN` (parent du commerçant, `party.parent_id`) et `OPERATOR_ADMIN`. Demande un contrôle de portée par la chaîne
  (organisateur parent, prestataire) en plus de `assertInScope`, un second chemin de `404`, des cas de balayage de plus, et double la
  couverture des droits avec des opérations qui font déjà l'objet de règles propres (mission E). Aucun gain fonctionnel.
- C : A, et revoir plus tard si ORG-07 doit passer par ces opérations (une seule porte pour les administrateurs de commerçant).

## Q2. ADR-380 écrit que `grantRole` et `revokeRole` excluent le `MERCHANT_ADMIN`, or le contrat les lui ouvre déjà (SÉCURITÉ)

Constat : `x-roles` de `grantRole` et `revokeRole` contient `MERCHANT_ADMIN` (openapi.yaml l.8767, l.8822 ; `roles.json` l.206-215 ; matrice
`people.cases.ts`). Il peut donc déjà **retirer** un administrateur de son commerçant par `revokeRole` (sans garde du dernier
administrateur) et **attribuer** le rôle à une personne déjà visible. Seule la création de la personne lui manque. La phrase
« aucune opération générique ne lui est ouverte » n'est vraie que pour `createStaffInvitation`, `sendUserInvitation`, `disableUser`.
- **A (recommandée) : laisser en l'état, corriger le texte d'ADR-380 et d'OP-N351** (WP15 possède ces fichiers) pour dire ce qui est vrai.
  Raison : retirer `MERCHANT_ADMIN` de `grantRole`/`revokeRole` est un **retrait au contrat** (empreinte épinglée, ADR de retrait,
  consigne du 05/11 « contrat stable »), change la règle « qui gère qui » de la mission E et casse sa matrice. Les trois opérations
  dédiées ajoutent la garde du dernier administrateur et l'audit propre ; elles n'élargissent pas ce qui existe.
- B : retirer `MERCHANT_ADMIN` de `grantRole` et `revokeRole` (retrait épinglé, ADR dédié). Renforce la sécurité et rend vraie la phrase
  d'ADR-380 ; mais c'est un second changement de contrat (retrait) et de règle (`GRANTERS`, `role-rules.ts`, `managingRole`), à traiter dans
  une mission à part et non dans WP16.
- C : A, plus la garde du dernier administrateur aussi dans `UsersService.revoke` pour le rôle `MERCHANT_ADMIN`. Renforce, mais change le
  comportement de `revokeRole` pour l'`OPERATOR_ADMIN` et l'`ORGANIZER_ADMIN` (qui peuvent aujourd'hui vider un commerçant qui ferme) : non.

## Q3. « Retirer » veut dire quoi : révoquer le rôle ou désactiver la personne ? (SÉCURITÉ)

- **A (recommandée) : révoquer l'attribution `MERCHANT_ADMIN` de ce commerçant seulement** (`removeMerchantAdmin`). Le compte et les autres
  rôles restent. Raison : la personne peut tenir d'autres rôles que le `MERCHANT_ADMIN` ne gère pas ; désactiver un compte entier est
  `canDisable` (tous les rôles gérés), plus large ; l'accès au commerçant tombe dès la requête suivante (le principal est relu en base).
- B : désactiver aussi le compte quand c'était son seul rôle. Plus définitif, mais ajoute `disableUser` à la surface du `MERCHANT_ADMIN`
  (ce que la décision exclut) et un cas de plus (suivi du serveur d'identité après COMMIT).
- C : A, avec un second bouton « Désactiver le compte » plus tard si le porteur le demande.

## Q4. Relance d'invitation : limite de fréquence ? (SÉCURITÉ, faible)

Risque : un `MERCHANT_ADMIN` compromis peut envoyer des e-mails répétés à l'adresse d'un collègue (la seule destinataire possible : l'adresse
du compte, jamais une adresse saisie). Le serveur d'identité ne dit pas si l'invitation a déjà été utilisée : la relance part aussi pour
quelqu'un qui est déjà actif.
- **A (recommandée) : sans limite, comme `sendUserInvitation` (décision du porteur, ADR-375)** ; la clé d'idempotence évite le double clic, la
  réauth récente (300 s) limite le rythme réel, chaque envoi est audité (`USER_INVITATION_SENT`).
- B : délai de 60 s entre deux relances d'une même attribution (lecture de la dernière ligne d'audit). Un peu de code et un cas de `429`/`409` de plus.
- C : plafond par jour et par commerçant. Demande un compteur à conserver ; disproportionné ici.

## Q5. Invitation : oracle d'existence d'un compte (SÉCURITÉ)

Risque : `inviteMerchantAdmin` rend `409` si un compte existe déjà pour l'adresse (le serveur d'identité refuse le doublon, tous
prestataires confondus) et `201` sinon. Un `MERCHANT_ADMIN` compromis (ou malveillant) peut donc tester si une adresse a un compte
sur la plateforme. `createStaffInvitation` a le même comportement, mais pour des administrateurs de prestataire ou d'organisateur ; l'étendre
à un administrateur de commerçant élargit le cercle.
- **A (recommandée) : accepter avec un message neutre et identique** (« Un compte existe déjà avec cette adresse, ou l'invitation n'a pas pu être créée »),
  réauth récente, clé d'idempotence, audit de chaque tentative (code `USER_CREATED` seulement en cas de succès ; le refus est dans le journal de
  l'API sans l'adresse). Risque consigné (OP-N351) comme écart connu de l'ADR-346/375.
- B : A plus un plafond de tentatives par commerçant et par heure (compteur à conserver, `429`). Réduit l'énumération, coûte un état et des tests.
- C : ne pas rendre `409` (répondre `201` sans rien faire si le compte existe). Supprime l'oracle, mais ment à l'administrateur
  (invité qui ne reçoit rien) et ne peut pas rattacher une personne existante : non recommandé.

## Q6. Dernier administrateur actif : où se garde-t-on, et que compte-t-on ? (SÉCURITÉ)

Fait : l'appelant est lui-même un administrateur actif et ne peut pas se retirer ; retirer « le dernier » n'est donc possible que par
**deux retraits simultanés** (A retire B pendant que B retire A).
- **A (recommandée) : garde dans l'API** : verrou consultatif de transaction par commerçant (`pg_advisory_xact_lock(hashtextextended('merchant-admins:' || id, 0))`,
  même style que `operator-admins:` de la 0128), puis décompte des attributions `MERCHANT_ADMIN` actives de personnes `ACTIVE` autres que la cible ;
  zéro → `409 CONFLICT_STATE`. Aucune migration, aucun SQLSTATE nouveau (la mission AU n'en admet qu'une, `0134`). Prouvée par un test de
  concurrence réel (deux requêtes en parallèle) et une mutation (garde retirée → test rouge).
- B : déclencheur en base (migration `0135`, `role_assignment_guard`), comme `CL086` pour les `OPERATOR_ADMIN`. Défense en profondeur, mais
  il s'appliquerait **aussi** à `revokeRole` et `disableUser` des autres rôles (ils ne peuvent plus vider un commerçant qui ferme), donc un
  changement de comportement hors du périmètre de WP16 ; une `0135` est un ajout à signaler à la mission.
- C : A pour WP16 maintenant, B proposé comme mission séparée si le porteur veut la garantie pour tous les chemins.
Définition retenue de « actif » : attribution non retirée **et** personne `ACTIVE` (même définition que `listMerchantAdmins`).

## Q7. Identifiant exposé par la liste

- **A (recommandée) : `assignment_id` seul** (pas d'identifiant de personne, comme le décidait la 14m). Voir `contrat.md` §1.
- B : `user_id` aussi. Aucun besoin (les actions passent par l'attribution) et donne au `MERCHANT_ADMIN` un identifiant interne de plus.

## Q8. Invitation sans e-mail ou e-mail qui ne part pas

- **A (recommandée) : e-mail obligatoire, `503` et rien de créé si l'envoi échoue ; jamais de mot de passe provisoire** (pas de repli comme
  dans `NewMemberDialog` pour l'`ORGANIZER_ADMIN`). Raison : un mot de passe provisoire rendu à un `MERCHANT_ADMIN` est un secret de plus,
  hors de la décision (« invitation par lien »).
- B : repli par mot de passe provisoire (`createStaffAccount`). Ouvrirait une opération qui rend un secret à un rôle de commerçant. Non.

## Q9. Administrateurs désactivés

`listMerchantAdmins` ne montre que les personnes `ACTIVE` (14m). Une personne désactivée par l'`OPERATOR_ADMIN` garde donc son attribution
`MERCHANT_ADMIN` invisible et non retirable par le commerçant.
- **A (recommandée) : inchangé** (liste et opérations sur les seules personnes actives ; `404` sinon). Pas de statut ajouté au contrat.
- B : lister aussi les désactivées avec un statut et autoriser leur retrait : ajoute un champ au contrat et un cas de plus ; à reprendre
  si le besoin apparaît (réactiver reste le travail de l'`OPERATOR_ADMIN`).

## Q10. Procédure de contrat (information, pas de choix)

- C-002 (« seul ajout prévu : `x-roles` de `listVendors` et `getVendor` ») et `interfaces.md` A2/A5 (relais par WP06 seul, contrat par WP05 seul)
  deviennent faux avec cette décision : l'orchestrateur ajoute les exceptions A15 (WP16 : 3 opérations, 2 chemins, 1 schéma, extension de
  `MerchantAdmin`, relais ajouté après WP06) dans `interfaces.md` et `spec.md`.
- `contract-baseline.json` ne change que sur la ligne `Décision du porteur : 16/12/2026 ADR-380` : à mettre dans le message du commit de WP16
  (le texte actuel d'ADR-380 ne correspond pas à la regex de `check-baseline-decision.mjs`).

## Q11. Code d'erreur dédié pour « dernier administrateur »

- **A (recommandée) : `409 CONFLICT_STATE`** avec `detail`, sans nouveau `ProblemCode` (l'écran évite le cas par `can_remove`, et le `409` de course se
  traite comme les autres : « l'état a changé, relisez »).
- B : `LAST_ADMIN`. Une valeur d'énumération épinglée de plus, deux messages, une bande de contrat : coût sans bénéfice pour l'écran.

## Q12. Fichiers à faire relire par une personne (information)

`openapi.yaml`, `roles.json`, `contract-baseline.json`, le nouveau contrôleur et service des administrateurs du commerçant
(`apps/api/src/merchants/merchant-admins.*`), `apps/api/src/identity/users/users.service.ts` (scission de `createInvitation`, garde du dernier
administrateur, `invitationBlock`), `apps/back-office/src/server/bff/operations.ts`. L'agent qui a écrit le code ne vaut pas relecture indépendante.

## Réponses du porteur (16/12/2026)

Q1 : `MERCHANT_ADMIN` seul. Q3 : révocation du rôle seule. Q5 : accepter, message neutre. Q6 : garde dans l'API.
Q2 : option A (contrat inchangé, texte d'ADR-380 et d'OP-N351 corrigé par l'orchestrateur). Q4, Q7 à Q11 : recommandation.
