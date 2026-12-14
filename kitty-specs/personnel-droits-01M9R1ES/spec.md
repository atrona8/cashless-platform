# Spécification de mission : Personnel et droits — gestion des utilisateurs selon « qui gère qui », connexion du personnel (mission E)

**Mission** : `personnel-droits-01M9R1ES` · **Branche** : `feat/personnel-droits` · **Créée** : 13/12/2026
**Sources** : SPEC 2.0 cible §3.2 (« Qui attribue quoi »), §3.3 (connexion du personnel), §3.4 (double validation),
§4.2 (réglages `vendor_pin_mode`, `cashier_access_method`) ; ADR-277 à ADR-291 ; `PRD.md` §2.10 ; section « Mission E »
de `PROMPTS-A-ENVOYER.md` (dettes héritées de la mission A, de la 14f et de la 14m).
**Décisions du porteur (13/12/2026)** : `DM-01M9R1FV7P1AJ68V33MFVE2BXG` (visibilité), `DM-01M9R1G2HEZW75BQ4ES56TV38H`
(rôles acquis), `DM-01M9R1GA2RDDPWNF9KPE4YJRMB` (désactivation), `DM-01M9R1GHC8GX4KHAY408ARQ8HD` (une seule mission).

## Contexte et objectif

Le back-office sert déjà 84 écrans sur 91. La gestion des personnes y existe (créer un compte, attribuer ou retirer un
rôle, désactiver), mais elle suit encore la règle provisoire du dépôt : le prestataire peut tout attribuer dans son
périmètre, superviseurs et caissiers acceptent une portée « organisateur », et un administrateur ne voit pas clairement
qui il gère. La SPEC 2.0 fixe une règle plus stricte, « qui attribue quoi », que le porteur veut voir appliquée de bout en
bout : **chaque administrateur gère les seules personnes que sa place dans la hiérarchie lui donne, et voit en lecture
celles qui sont sous lui**.

La mission livre aussi la connexion du personnel sur les terminaux, déjà décrite par la SPEC : activation du caissier par
son code (émis depuis la 14m, mais jamais vérifié), PIN des vendeurs (généré ou choisi), session du caissier, jeton
d'approbation du superviseur, déblocages. L'écran ORG-12 (« Nouveau caissier : code d'activation ») devient complet.

## Langage du domaine

| Terme canonique | Sens | À éviter |
|---|---|---|
| Gestionnaire (d'une personne) | Administrateur qui a le droit d'agir sur un rôle de cette personne, selon « qui gère qui » | « supérieur », « manager » |
| Gérer | Lister, créer ou inviter, attribuer et retirer un rôle, désactiver et réactiver, renvoyer l'accès, débloquer | « administrer » (trop large) |
| Descendance | Personnes dont les rôles sont portés par un objet englobé par la portée de l'administrateur (prestataire → organisateurs → événements, commerçants) | « équipe » |
| Niveau direct | Rôles que l'administrateur peut lui-même attribuer (tableau de FR-001) | — |
| Désactiver un compte | Fermer l'accès de la personne entière (tous rôles), sessions comprises ; réversible par la réactivation | « supprimer » |
| Retirer un rôle | Fin d'une attribution précise ; le compte et les autres rôles restent | « désactiver » |
| Code d'activation | Code de 8 chiffres, usage unique, 72 h, 5 essais, remis une seule fois (caissier, vendeur en `SELF_CHOSEN`) | « mot de passe provisoire » |
| PIN | Code personnel de 6 chiffres du vendeur ou du caissier | « mot de passe » |
| Jeton d'approbation | Preuve, de 5 min et à usage unique, qu'une seconde personne valide une action précise sur un terminal | « signature » |

### Qui gère qui

```mermaid
flowchart TD
  PA[PLATFORM_ADMIN] -->|gère| OA[OPERATOR_ADMIN]
  OA -->|gère| OA
  OA -->|gère| GA[ORGANIZER_ADMIN]
  OA -->|gère| PZ[PERSONALIZER]
  GA -->|gère, portée EVENT| SV[SUPERVISOR]
  GA -->|gère, portée EVENT| CA[CASHIER]
  GA -->|gère| MA[MERCHANT_ADMIN]
  GA -->|gère, commerçant interne| VD[Vendeur]
  MA -->|gère| MA
  MA -->|gère| VD
```

Une flèche « gère » donne toutes les actions de « Gérer ». Tout ce qui est plus bas qu'un administrateur, sans flèche
directe, est **en lecture seule** pour lui (décision du porteur, `DM-01M9R1FV7P1AJ68V33MFVE2BXG`).

## Scénarios utilisateur et tests *(obligatoire)*

### Récit 1 — L'organisateur gère son personnel d'événement (Priorité : P1)

L'`ORGANIZER_ADMIN` ouvre « Utilisateurs » : il voit ses superviseurs, caissiers et administrateurs de commerçants,
crée un caissier pour un de ses événements, lui donne le rôle, retire un superviseur, désactive puis réactive un caissier.

**Pourquoi cette priorité** : c'est le niveau qui recrute le personnel d'un événement ; sans lui, rien ne tourne.

**Test indépendant** : avec un organisateur et deux événements, chaque action réussit sur ses événements et échoue
(`403`, sans dire si la personne existe) sur l'événement d'un autre organisateur.

**Scénarios d'acceptation** :
1. **Étant donné** un organisateur et son événement, **quand** il crée un caissier pour cet événement, **alors** le compte
   est créé avec le rôle `CASHIER` de portée `EVENT`, et le code d'activation est affiché une seule fois.
2. **Étant donné** un superviseur de son événement, **quand** il lui retire le rôle, **alors** le rôle prend fin, une
   ligne d'audit est écrite, et le superviseur n'agit plus à la requête suivante.
3. **Étant donné** la demande d'un rôle `CASHIER` de portée `ORGANIZER`, **alors** elle est refusée (`422`).
4. **Étant donné** un caissier d'un autre organisateur, **quand** il tente de le désactiver, **alors** `403` sans oracle.

### Récit 2 — Le prestataire gère ses organisateurs et voit tout en lecture (Priorité : P1)

L'`OPERATOR_ADMIN` crée un organisateur et son premier `ORGANIZER_ADMIN`, gère les autres `OPERATOR_ADMIN` et les
`PERSONALIZER` ; il voit, en lecture, les superviseurs, caissiers, administrateurs de commerçants et vendeurs de ses
organisateurs, sans bouton d'action sur eux.

**Pourquoi cette priorité** : c'est la réduction de droits voulue par la SPEC (Q1) et le besoin de support du prestataire.

**Test indépendant** : un `OPERATOR_ADMIN` attribue `ORGANIZER_ADMIN` (succès) puis tente `CASHIER`, `SUPERVISOR`,
`MERCHANT_ADMIN`, la création d'un commerçant et d'un vendeur (`403`) ; il lit pourtant la liste de ces personnes.

**Scénarios d'acceptation** :
1. **Étant donné** un `OPERATOR_ADMIN`, **quand** il attribue `CASHIER` sur un événement de son prestataire, **alors** `403`.
2. **Étant donné** la liste des utilisateurs, **alors** chaque personne porte une mention « géré par moi » ou « lecture
   seule », et les actions ne sont proposées que sur la première.

### Récit 3 — Le commerçant gère ses administrateurs et ses vendeurs (Priorité : P2)

Le `MERCHANT_ADMIN` d'un commerçant externe invite un autre administrateur de son commerçant, crée un vendeur, réinitialise
son PIN, le désactive, le débloque. L'`ORGANIZER_ADMIN` fait de même pour les vendeurs d'un commerçant interne.

**Test indépendant** : un `MERCHANT_ADMIN` agit sur son commerçant (succès) et sur un autre commerçant (`403`).

### Récit 4 — Désactiver une personne qui a plusieurs gestionnaires (Priorité : P2)

Une personne est caissière chez un organisateur et `MERCHANT_ADMIN` d'un commerçant externe. L'organisateur ne peut que
retirer son rôle de caissière ; il ne peut pas désactiver le compte. L'`OPERATOR_ADMIN`, ou un gestionnaire qui gère tous
ses rôles, peut le désactiver (décision `DM-01M9R1GA2RDDPWNF9KPE4YJRMB`).

**Scénarios d'acceptation** :
1. **Étant donné** cette personne, **quand** l'organisateur demande la désactivation du compte, **alors** refus nommé
   (la personne a des rôles qu'il ne gère pas), et la réponse ne liste pas ces rôles.
2. **Quand** l'`OPERATOR_ADMIN` désactive le compte, **alors** toutes les sessions de la personne sont refusées à la
   requête suivante (`401`), et la réactivation lui rend ses rôles encore valides.

### Récit 5 — Le caissier active son compte et ouvre sa session au guichet (Priorité : P1)

Le caissier reçoit son code (en personne, par SMS ou par e-mail selon `cashier_access_method`), l'utilise une fois au
guichet, choisit son PIN, puis ouvre une session de caissier liée au terminal.

**Test indépendant** : code bon → PIN choisi, session ouverte ; 5 codes faux → code épuisé ; code expiré (72 h) refusé ;
PIN trop simple refusé (`PIN_TOO_WEAK`) ; 5 PIN faux → caissier bloqué 15 min sur tous les terminaux.

### Récit 6 — Le vendeur reçoit ou choisit son PIN (Priorité : P2)

En `GENERATED`, le PIN est tiré par le serveur et affiché une seule fois à l'administrateur. En `SELF_CHOSEN`, le vendeur
reçoit un code d'activation, choisit son PIN à sa première connexion en ligne, et peut le changer ensuite.

### Récit 7 — Le superviseur valide sur place et débloque (Priorité : P2)

Sur le terminal d'un caissier, le superviseur saisit son identifiant et son code personnel ; le terminal obtient un jeton
d'approbation lié à l'action, qui sert une fois dans les 5 minutes. Le superviseur débloque ainsi un vendeur ou un
caissier bloqué ; au back-office, l'organisateur ou le superviseur débloque sans toucher au PIN.

### Récit 8 — Le nettoyage des rôles hors règle (Priorité : P1)

À l'installation de la mission, les rôles `SUPERVISOR`, `CASHIER` et `MERCHANT_ADMIN` attribués par un `OPERATOR_ADMIN`,
et ceux de `SUPERVISOR` ou `CASHIER` de portée `ORGANIZER`, sont retirés, chacun avec une ligne d'audit (décision
`DM-01M9R1G2HEZW75BQ4ES56TV38H`). L'organisateur les réattribue selon la nouvelle règle s'il le veut.

### Cas limites

- Personne ne gère ni ne désactive son propre compte, ni ne s'attribue un rôle.
- Le dernier `PLATFORM_ADMIN` ne peut pas être retiré ni désactivé ; le dernier `OPERATOR_ADMIN` actif d'un prestataire
  non plus (sinon le prestataire n'a plus personne pour le gérer).
- Une personne ne peut pas être `CASHIER` et `SUPERVISOR` du même événement (`409 CONFLICT_STATE`).
- Un rôle sur un événement `CLOSED` ne s'attribue plus ; il prend fin au passage en `CLOSED`.
- Renvoyer l'accès d'un caissier annule le code précédent et retire son PIN ; un code ouvert à la fois.
- Une réponse hors périmètre (`403`) est identique que la personne existe ou non.
- Hors ligne : une opération faite dans une session ouverte avant un retrait reste acceptée (SPEC §3.3).
- Rôles retirés par la migration pendant un événement `LIVE` : la personne perd l'accès à la requête suivante.

## Exigences *(obligatoire)*

### Exigences fonctionnelles

| ID | Titre | Récit utilisateur | Priorité | Statut | Livraison | Passable sans rien faire ? |
|----|-------|-------------------|----------|--------|-----------|----------------------------|
| FR-001 | Règle « qui gère qui » | En tant qu'administrateur, je ne peux attribuer, retirer, désactiver, réactiver, renvoyer l'accès ou débloquer que pour les rôles de mon niveau direct (diagramme « Qui gère qui ») ; toute autre tentative rend `403`. | Haute | Ouvert | [build] | no — un `OPERATOR_ADMIN` qui attribue `CASHIER` réussit avant la mission et doit échouer après, sur le même jeu de données |
| FR-002 | Portée des rôles d'événement | En tant qu'organisateur, je n'attribue `SUPERVISOR` et `CASHIER` qu'avec la portée `EVENT`, un événement à la fois ; la portée `ORGANIZER` est refusée (`422`). | Haute | Ouvert | [build] | no — la portée `ORGANIZER` est acceptée aujourd'hui |
| FR-003 | Commerçants et vendeurs | En tant qu'`OPERATOR_ADMIN`, je ne crée plus de commerçant ni de vendeur ; l'organisateur crée ses commerçants et les vendeurs de ses commerçants internes, le `MERCHANT_ADMIN` ceux de son commerçant. | Haute | Ouvert | [build] | no — `createMerchant` et `createVendor` acceptent l'`OPERATOR_ADMIN` aujourd'hui |
| FR-004 | Liste des utilisateurs par périmètre | En tant qu'administrateur, je liste les personnes de ma descendance, chacune marquée « géré par moi » ou « lecture seule », avec ses rôles et leur portée ; je ne vois rien hors de ma descendance. | Haute | Ouvert | [build] | no — la mention et le filtrage sont absents ; un témoin hors descendance doit rester invisible |
| FR-005 | Fiche d'une personne | En tant qu'administrateur, j'ouvre la fiche d'une personne de ma descendance (rôles, état, dernières actions d'audit la concernant) ; hors descendance, `404` identique à une personne inexistante. | Moyenne | Ouvert | [build] | no — même requête sur une personne d'un autre organisateur et sur un identifiant inventé : même réponse |
| FR-006 | Créer ou inviter | En tant que gestionnaire, je crée ou j'invite une personne directement avec un rôle de mon niveau direct (caissier, superviseur, organisateur, administrateur de commerçant…). | Haute | Ouvert | [ratchet] | no — chaque rôle hors niveau direct échoue, chaque rôle du niveau direct réussit |
| FR-007 | Désactiver et réactiver un compte | En tant que gestionnaire de **tous** les rôles d'une personne, ou `OPERATOR_ADMIN` de son prestataire, je désactive son compte (sessions refusées à la requête suivante) et je le réactive. Un gestionnaire partiel reçoit un refus nommé, sans la liste des autres rôles. | Haute | Ouvert | [build] | no — la réactivation n'existe pas ; le refus du gestionnaire partiel se prouve sur la même personne que le succès de l'`OPERATOR_ADMIN` |
| FR-008 | Retrait des rôles hors règle | À l'installation, les attributions `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` faites par un `OPERATOR_ADMIN` et les `SUPERVISOR`/`CASHIER` de portée `ORGANIZER` sont retirées, chacune auditée ; les autres attributions sont intactes. | Haute | Ouvert | [build] | no — des attributions hors règle semées avant la migration doivent disparaître, un témoin conforme doit rester |
| FR-009 | Renvoyer l'accès | En tant que gestionnaire, je renvoie l'accès d'une personne : nouveau code d'activation (caissier, vendeur `SELF_CHOSEN`) ou nouvelle invitation (administrateurs) ; l'ancien code est annulé. | Moyenne | Ouvert | [build] | no — l'ancien code doit être refusé après le renvoi |
| FR-010 | Activation du caissier | En tant que caissier, j'utilise mon code une fois, en ligne, puis je choisis mon PIN ; le code est cherché par la personne, comparé à temps constant, et 5 essais faux l'épuisent (compté en base). | Haute | Ouvert | [build] | no — la vérification du code n'existe pas ; le 6e essai doit échouer même avec le bon code |
| FR-011 | PIN des vendeurs | En tant qu'administrateur d'un vendeur, selon `vendor_pin_mode` : en `GENERATED`, le PIN est tiré et affiché une seule fois ; en `SELF_CHOSEN`, le vendeur reçoit un code, choisit son PIN (`activateVendor`) et peut le changer (`changeVendorPin`, ancien PIN faux = essai faux). L'administrateur ne tape jamais le PIN. | Haute | Ouvert | [build] | no — un PIN fourni par l'administrateur doit être refusé |
| FR-012 | Règles du PIN | Le PIN a 6 chiffres ; six chiffres identiques, suites croissantes ou décroissantes et une liste d'au moins 20 codes courants sont refusés (`PIN_TOO_WEAK`). | Haute | Ouvert | [build] | no — `123456` refusé, un PIN valide accepté au même endroit |
| FR-013 | Session du caissier | En tant que caissier, j'ouvre une session en ligne au guichet (`createStaffSession`) : le PIN est vérifié par le serveur d'identité, la session est liée au terminal et dure 12 h au plus. | Haute | Ouvert | [build] | no — l'opération n'existe pas |
| FR-014 | Blocage et déblocage | 5 PIN faux bloquent la personne sur tous les terminaux (vendeur : jusqu'au déblocage ; caissier : 15 min) ; `unlockVendor` et `unlockCashier` lèvent le blocage sans toucher au PIN, au back-office ou sur le terminal par jeton d'approbation ; celui qui débloque n'est jamais la personne bloquée ; chaque déblocage est audité. | Haute | Ouvert | [build] | no — le 6e PIN, même bon, échoue avant le déblocage et réussit après |
| FR-015 | Jeton d'approbation | En tant que superviseur ou organisateur présent, je valide une action sur le terminal d'un autre : le jeton dure 5 min, sert une fois, est lié à l'opération et au contenu exact de la requête, et n'est jamais celui de la personne connectée. | Haute | Ouvert | [build] | no — un jeton rejoué, d'une autre action ou de la même personne doit être refusé (`APPROVAL_INVALID`) |
| FR-016 | Écran ORG-12 complet | En tant qu'organisateur, après la création d'un caissier je vois son code d'activation une seule fois (jamais journalisé, ni dans l'adresse, ni dans le stockage du navigateur) ; l'écran passe de « partiel » à « servi ». | Moyenne | Ouvert | [build] | no — `screen-map.json` marque ORG-12 « partiel » aujourd'hui |
| FR-017 | Réauthentification récente | Toute écriture sur le personnel (créer, attribuer, retirer, désactiver, réactiver, renvoyer l'accès, débloquer, PIN de vendeur, code d'enrôlement) exige une authentification récente. | Haute | Ouvert | [build] | no — un jeton ancien doit être refusé sur chaque opération, un jeton récent accepté |
| FR-018 | Écrans du back-office | En tant qu'administrateur de chaque niveau, j'ai l'écran « Utilisateurs » (liste, fiche, actions du FR-001 au FR-009) dans les cinq langues, et les actions n'apparaissent que là où l'API les autorise. | Haute | Ouvert | [build] | no — un bouton présent pour une action refusée par l'API fait échouer le test de cohérence des écrans |

### Exigences non fonctionnelles

| ID | Titre | Exigence | Catégorie | Priorité | Statut |
|----|-------|----------|-----------|----------|--------|
| NFR-001 | Pas d'oracle | Une action hors périmètre rend la même réponse (code, corps, ordre de grandeur du temps : écart médian < 20 ms sur 50 essais) que la personne existe ou non. | Sécurité | Haute | Ouvert |
| NFR-002 | Secrets jamais exposés | Aucun code d'activation, PIN ou jeton d'approbation n'apparaît dans un journal, une ligne d'audit, une réponse rejouée par l'idempotence ou l'adresse : 0 occurrence dans un parcours complet journalisé. | Sécurité | Haute | Ouvert |
| NFR-003 | Effet immédiat d'un retrait | Un rôle retiré ou un compte désactivé est refusé dès la requête suivante (0 requête acceptée après la réponse du retrait). | Sécurité | Haute | Ouvert |
| NFR-004 | Liste rapide | La liste des utilisateurs d'un prestataire de 2 000 personnes s'affiche, première page, en moins de 1 s au 95e centile sur la base de démonstration. | Performance | Moyenne | Ouvert |
| NFR-005 | Limites d'essais | Codes : 5 essais faux par code ; PIN : 5 faux avant blocage ; tout essai compte en base, même en parallèle (0 dépassement sur 20 essais simultanés). | Sécurité | Haute | Ouvert |
| NFR-006 | Cinq langues | Tout texte nouveau du back-office existe en fr, en, es, it et pt (0 clé manquante). | Qualité | Haute | Ouvert |

### Contraintes

| ID | Titre | Contrainte | Catégorie | Priorité | Statut |
|----|-------|------------|-----------|----------|--------|
| C-001 | Sources normatives | SPEC 2.0 §3.2 à §3.4 et §4.2 priment ; toute contradiction avec `openapi.yaml`, le schéma ou les tests est signalée au porteur, jamais tranchée en silence (SPECIFICATION §0.3). | Méthode | Haute | Ouvert |
| C-002 | Contrat | Les opérations ajoutées (`activateVendor`, `changeVendorPin`, `unlockVendor`, `unlockCashier`, `createStaffSession`, `createApprovalToken`, réactivation…) et les retraits de droits sont listés au porteur avant d'être codés ; ajouts rétrocompatibles, retraits cités par ADR-307. | Contrat | Haute | Ouvert |
| C-003 | Écarts de sécurité | Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé (règle du 13/10/2026) ; toute réduction de droits se fait puis se consigne. | Sécurité | Haute | Ouvert |
| C-004 | Aucun faux en production | Le serveur d'identité de test, le faux SMS ou e-mail et tout bouchon refusent le démarrage en configuration de production, prouvé par un test. | Sécurité | Haute | Ouvert |
| C-005 | Méthode commune | Migrations au premier numéro libre, sans modifier les `.sql` générés ; SQLSTATE nouveaux pris dans `sqlstate-map.ts`, jamais `CL065` à `CL070` (OP-N219) ; droits dans `post-roles.sql` par fonctions étroites, jamais de GRANT large. | Méthode | Haute | Ouvert |
| C-006 | Hors du « qui gère qui » | `VENDOR` et `CUSTOMER` restent non attribuables par `grantRole` ; `PLATFORM_ADMIN` ne s'attribue que par la commande d'exploitation existante. | Droits | Haute | Ouvert |

### Entités clés

- **Personne du personnel** (`app_user`) : identité, prestataire, état (active, désactivée).
- **Attribution de rôle** (`role_assignment`) : rôle, type et objet de la portée, auteur, dates de début et de fin.
- **Code d'activation** : personne, empreinte, création, expiration, essais, consommé ou annulé.
- **Vendeur** (`vendor`) : commerçant, points de vente habilités, état, PIN (géré hors base par le processus dédié), blocage.
- **Blocage** : personne, nombre de PIN faux, fin du blocage.
- **Jeton d'approbation** : valideur, opération, empreinte de la requête, expiration, usage.
- **Ligne d'audit** : auteur, action, personne visée, avant, après — jamais de secret.

## Critères de succès *(obligatoire)*

### Résultats mesurables

- **SC-001** : sur la matrice complète « rôle administrateur × rôle visé × action », 100 % des cas interdits par la
  règle sont refusés et 100 % des cas autorisés réussissent. — [build] · no-op passable: no
- **SC-002** : après installation, 0 attribution hors règle subsiste dans la base de démonstration, et chaque retrait a
  sa ligne d'audit (compte égal). — [build] · no-op passable: no
- **SC-003** : un caissier neuf passe de la création à une session ouverte au guichet en moins de 2 minutes, sans aide.
  — [build] · no-op passable: no
- **SC-004** : l'écran ORG-12 est « servi » ; le back-office ne compte plus que 6 écrans partiels sur 91.
  — [build] · no-op passable: no
- **SC-005** : 0 secret (code, PIN, jeton) dans les journaux d'un parcours complet. — [ratchet] · no-op passable: no

## Hypothèses et dépendances

- Le serveur d'identité (Keycloak) sait vérifier un PIN pour une session de caissier et signer un jeton d'approbation ;
  sinon le plan propose l'option la plus étroite et la soumet au porteur (C-003).
- Le code d'activation du caissier est déjà émis par la 14m (`resendCashierAccess`, `cashier_activation_code`).
- Le processus `vendor-pin` (ADR-217) reste le seul lecteur du secret des PIN de vendeur.
- Les envois par SMS et e-mail réutilisent les comptes d'envoi existants (ADR-287, ADR-288, mission W).
- La base de démonstration est rejouable : la migration de retrait y est vérifiée avant la fusion.

## Hors du périmètre

- Création d'un `PLATFORM_ADMIN` autrement que par la commande d'exploitation existante.
- Gestion des festivaliers (comptes de l'app) et de leur profil (mission K).
- Personnalisation des écrans de connexion Keycloak (thème livré par la 14c).
- Double validation au back-office des actions sur le personnel (non listées au §3.4).
