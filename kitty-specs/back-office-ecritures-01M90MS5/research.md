# Research: Back-office web, second lot

## R-01 — Stockage des sessions

- **Decision**: PostgreSQL, base `cashless_bo` dédiée sur le serveur existant, rôle `cashless_bo_app` limité à
  SELECT, INSERT, UPDATE, DELETE sur `staff_session` et `pending_login` ; pilote `pg` 8.23.1.
- **Rationale**: aucune infrastructure nouvelle ; la pile a écarté Redis (`docs/08-pile-logicielle.md`) ; sessions
  partagées entre instances et durables au redémarrage (ADR-310) ; base séparée : aucune session ne peut lire le grand
  livre ni l'inverse.
- **Alternatives considered**: Redis (infrastructure à héberger, écarté par la pile) ; mémoire (ADR-310 non levé) ;
  tables dans la base de l'API (droits croisés, couplage des migrations).
- Décision du porteur : `01M90QNNDJ1AVH3Q8KJVSPC990`.

## R-02 — Chiffrement des jetons au repos

- **Decision**: AES-256-GCM par `node:crypto`, IV aléatoire de 12 octets par écriture, identifiant de session en
  données associées (un jeton chiffré ne peut pas être recollé sur une autre session). Clé de 32 octets en base64 dans
  `BO_SESSION_KEYS` (`k1:…,k2:…` ; la première chiffre, toutes déchiffrent : rotation sans déconnexion). Seuls les
  jetons sont chiffrés ; l'identifiant de session est stocké haché (SHA-256), jamais en clair.
- **Rationale**: un vol de la base ne donne ni jetons ni identifiants de cookie utilisables.
- **Alternatives considered**: AWS KMS (dépendance et latence à chaque lecture ; possible plus tard pour la clé
  maîtresse) ; pgcrypto (clé envoyée à la base).
- Refus de démarrage en production sans `BO_SESSION_KEYS` valide ni `BO_SESSION_DATABASE_URL` (règle 2), testé.

## R-03 — Durées de session

- **Decision**: inactivité 30 min (inchangée) ; durée absolue 12 h depuis la connexion (`created_at`), réauthentification
  récente comprise (elle ne prolonge pas la session) ; purge des sessions mortes à la création d'une session et par
  lot borné (au plus 500 lignes par purge).
- **Rationale**: décision `01M90PSFKBSPRA8BS3D7ZCYXT5` ; lève ADR-312 point 1.

## R-04 — Authentification récente

- **Decision**: le relais refuse toute écriture (méthode POST) si `now − auth_time > 300 s` par `401` au code
  `REAUTH_REQUIRED` (problème JSON, sans appel à l'API). Le client ouvre `/auth/reauth?nonce=…` dans une fenêtre ; la
  route lance une demande d'autorisation avec `max_age=300` et `prompt=login` ; au retour, le relais vérifie la
  signature et `auth_time` du jeton d'identité (refus s'il est absent ou trop ancien) et que `sub` est celui de la
  session (sinon la session est fermée). La session reçoit les nouveaux jetons et `auth_time` ; la fenêtre se ferme et
  prévient la page d'origine (`postMessage` vers la même origine seulement, sans donnée sensible) ; la page renvoie
  l'écriture avec la même clé d'idempotence.
- **Rationale**: décision `01M90MWYEHYSG9KRMH9JJEY2AE` ; la saisie reste dans la page (aucune donnée d'identification
  stockée côté serveur ou dans le navigateur) ; le jeton ne quitte jamais le serveur.
- **Alternatives considered**: redirection pleine page avec action en attente stockée côté serveur (stockage de
  données personnelles) ; contrôle de `auth_time` par l'API (changement du contrat, C-001).
- Keycloak 26 renvoie `auth_time` quand `max_age` est demandé (OIDC Core §3.1.2.1) ; à vérifier sur le royaume de
  démonstration au premier lot de travail (test Playwright).

## R-05 — Plafond par adresse

- **Decision**: 20 connexions en cours (table `pending_login`, durée de vie 10 min) par adresse ; au-delà, `429` sans
  éviction. Adresse : celle du socket, ou la `n`-ième en partant de la droite de `X-Forwarded-For` si
  `BO_TRUSTED_PROXY_HOPS = n > 0` ; défaut 0 (aucun en-tête cru). Plafond global de sécurité gardé (10 000).
- **Rationale**: décision `01M90PSFKBSPRA8BS3D7ZCYXT5` ; lève ADR-312 point 2.

## R-06 — CSP à nonce

- **Decision**: `middleware.ts` crée un nonce de 128 bits par requête et pose
  `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'nonce-…'; img-src 'self' data:;
  connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'` ; en
  développement seulement, `'unsafe-eval'` ajouté (Next.js), jamais en production (test sur la configuration).
- **Rationale**: FR-015 ; demande de la revue post-fusion de la mission 14.
- **Alternatives considered**: CSP à empreintes (incompatible avec les scripts générés de Next) ; `unsafe-inline`
  (sans effet contre le XSS).

## R-07 — Relais des écritures

- **Decision**: chaque opération d'écriture de la liste fermée porte `idempotent: true` (clé obligatoire, générée par
  le client à l'ouverture de l'action et réutilisée au nouvel essai) et `write: true` (garde de l'authentification
  récente). `importAccountStatement` : corps `text/csv` transmis tel quel, 1 Mio au plus, paramètres de requête en
  liste blanche. Aucune autre opération n'est ajoutée (`contracts/bff-operations.md`), test d'égalité de la liste.
- **Rationale**: FR-017, C-001 ; le relais ne juge d'aucun droit (NFR-002).

## R-08 — Saisie de la configuration

- **Decision**: l'écran lit la dernière version du niveau (`list*ConfigVersions`, première page), affiche ses réglages
  en table (clé, valeur JSON typée : nombre, texte, booléen, objet), permet ajout, modification, retrait, puis montre
  un aperçu (ajoutés, modifiés, retirés) avant `create*ConfigVersion` avec le contenu complet. `422` : `violations`
  affichées par clé ; `409` : message et rechargement.
- **Rationale**: décision `01M90Q4FF3ENKWZZ2F6RVTRH48` ; le contrat n'expose pas le catalogue des réglages.

## R-09 — Chaîne d'approvisionnement

- `pg` 8.23.1 et `@types/pg` 8.23.1 sont déjà résolus dans `package-lock.json` (intégrité vérifiée par `npm ci`) ; pas
  de nouveau paquet téléchargé, pas de script d'installation nouveau. `npm audit` relancé au lot qui l'ajoute.
- Revue contradictoire (DIRECTIVE_051) : non lancée au plan ; dépendance déjà en usage dans `apps/api` depuis la
  mission 1, même version. Différée à la revue post-fusion, consignée ici.
