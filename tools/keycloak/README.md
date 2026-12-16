# Keycloak de démonstration (back-office web)

> **Démonstration seulement** : mode développement (`start-dev`, base H2 interne), HTTP local, secrets publics.
> **Refusé en production** : l'API exige une JWKS en `https` (`OIDC_JWKS_URI`) et le back-office refuse un émetteur
> `localhost`. Ne présente pas ce montage comme prêt pour la production (TLS, base persistante, comptes réels : hors lot).

Image `quay.io/keycloak/keycloak:26.8.2`, empreinte `sha256:7e66a96e4739239070aeaf72e4c5decf0f7f682cfc725b9f7ea2b336eaba38b3`
(relevée le 02/12/2026). Port `127.0.0.1:8180` (écoute locale seulement).

## Démarrer et arrêter

```bash
cp tools/keycloak/.env.example tools/keycloak/.env          # une fois ; valeurs de démo publiques
docker compose -f tools/keycloak/docker-compose.yml up -d    # royaume « cashless » importé au premier démarrage
curl -s http://localhost:8180/realms/cashless/.well-known/openid-configuration   # « issuer » attendu ci-dessous
docker compose -f tools/keycloak/docker-compose.yml down     # arrêt (la base H2 est perdue : réimport au prochain démarrage)
```

Émetteur : `http://localhost:8180/realms/cashless`. **Il doit être strictement identique** pour le navigateur, le
back-office (`BO_OIDC_ISSUER`) et l'API (`OIDC_ISSUER`) : le jeton porte l'émetteur vu par Keycloak (`KC_HOSTNAME`).
Console d'administration : `http://localhost:8180` (compte `KC_BOOTSTRAP_ADMIN_*` de `.env`).

## Personnes de démonstration

Mot de passe de démo des cinq personnes : `demo-cashless-2026` (variable `CASHLESS_DEMO_PASSWORD` de `.env`).
Secret du client `cashless-back-office` : `secret-demo-back-office-publique-2026` (`CASHLESS_BO_CLIENT_SECRET`).
Compte administrateur Keycloak : `admin` / `admin-demo-publique-2026`.

| Identifiant        | Mot de passe         | Rôle (en base de l'API)                           | Profil montré                                           |
| ------------------ | -------------------- | ------------------------------------------------- | ------------------------------------------------------- |
| `orga.demo`        | `demo-cashless-2026` | `ORGANIZER_ADMIN` (organisateur de l'événement A) | organisatrice : événements, ventes, anomalies, finances |
| `presta.demo`      | `demo-cashless-2026` | `OPERATOR_ADMIN` (prestataire A)                  | prestataire : terminaux, modèles, recherche, demandes   |
| `superviseur.demo` | `demo-cashless-2026` | `SUPERVISOR` (événement A)                        | superviseur : lecture de l'événement                    |
| `sansrole.demo`    | `demo-cashless-2026` | aucun                                             | écran « aucun accès »                                   |
| `plateforme.demo`  | `demo-cashless-2026` | `PLATFORM_ADMIN` (plateforme, aucun prestataire)  | plateforme : `/platform/cash-position`, couverture      |

Les rôles **ne viennent pas du jeton** : l'API lit `iss` et `sub` et cherche la personne dans `app_user`. Les `sub` sont
fixes (`5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0001` à `…0005`).

## Relier l'API

Variables à poser sur l'API (par exemple celle lancée depuis la lane, jamais l'API partagée sans accord) :

```
OIDC_ISSUER=http://localhost:8180/realms/cashless
OIDC_AUDIENCE=cashless-api
OIDC_JWKS_URI=http://localhost:8180/realms/cashless/protocol/openid-connect/certs
```

Création des comptes du personnel depuis le back-office (« Personnel » → « Nouveau membre », ADR-346) : l'API crée le
compte dans ce royaume par le compte de service `cashless-staff-admin` (rôle `manage-users` de `realm-management`
seulement). Sans ces variables, l'API garde un faux (comptes en mémoire, connexion impossible) :

```
IDENTITY_ADMIN=real
IDENTITY_ADMIN_CLIENT_ID=cashless-staff-admin
IDENTITY_ADMIN_CLIENT_SECRET=secret-demo-comptes-personnel-publique-2026   # CASHLESS_STAFF_ADMIN_CLIENT_SECRET de .env
```

Royaume et adresse sont tirés de `OIDC_ISSUER`. Un royaume déjà importé (base H2 existante) n'a pas ce client : le
recréer (`down` puis `up`, comptes créés perdus) ou l'ajouter dans la console (client confidentiel, « Service accounts
roles » seul, rôle `realm-management` → `manage-users`).

Puis, sur la base de l'API (après `seed-demo.ts`), les personnes et leurs rôles (idempotent) :

```bash
source tools/dev-db/env.sh
OIDC_ISSUER=http://localhost:8180/realms/cashless \
  npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts
```

Vérifier sans navigateur (crée puis supprime un client temporaire `cashless-verif` ; l'API visée par `API`, défaut
`http://localhost:3999`) :

```bash
bash tools/keycloak/verifier-jeton.sh orga.demo             # 200, rôle ORGANIZER_ADMIN
bash tools/keycloak/verifier-jeton.sh sansrole.demo         # 200, aucun rôle
bash tools/keycloak/verifier-jeton.sh plateforme.demo       # 200, rôle PLATFORM_ADMIN
bash tools/keycloak/verifier-jeton.sh orga.demo --altere    # 401 (signature altérée)
```

### Invitation par lien (ADR-375)

« Nouveau membre » avec un e-mail, et « Renvoyer l'invitation », demandent à Keycloak d'envoyer un lien de 72 h. Le
royaume de démonstration n'a **aucun serveur d'envoi** : l'envoi répond `503` et l'écran propose le mot de passe
provisoire. Pour l'activer : console d'administration → royaume « cashless » → _Realm settings_ → _Email_ (expéditeur,
hôte, port, chiffrement, identifiants), puis _Test connection_. Ne mets aucun identifiant SMTP dans le dépôt.

## Ce que contient le royaume

Client `cashless-back-office` : confidentiel, flux standard seul (pas de flux implicite, direct ni compte de service),
PKCE `S256` exigé, redirection `http://localhost:3100/auth/callback`, fin de session limitée à `http://localhost:3100/fr/login` et `/en/login` (plus de joker),
mappeur d'audience `cashless-api`. Jeton d'accès : 5 minutes ; session SSO : 30 min d'inactivité, 8 h au plus ;
inscription fermée, protection contre la force brute. Aucun mappeur de rôles. Secrets et mots de passe sont substitués
à l'import (`${...}`) : aucun n'est écrit dans `realm-cashless.json`.

## Thème de connexion (mission 14c)

Le thème `themes/cashless/login` donne aux pages servies par Keycloak (connexion, définition du mot de passe d'un
invité, code à usage unique, erreurs) l'apparence des maquettes COM-01 et COM-02 : deux panneaux, marque dorée sur fond
`#121214`, champs de 36 px, bouton principal `#121214`.

**Ce qu'il fait** : il hérite de `keycloak.v2`, remplace la mise en page générale (`template.ftl`), ajoute une feuille
(`css/cashless.css`), des polices servies par Keycloak (`fonts/`, licence OFL) et des libellés (`messages_fr/en`).
**Ce qu'il ne fait pas** : aucun gabarit de formulaire n'est surchargé, aucun `<script>` ni aucune URL externe n'est
ajouté, aucun flux, action requise, politique de mot de passe, OTP, durée de session, client ou redirection ne change.
Le seul changement du royaume est `"loginTheme": "cashless"`. Le thème est monté en lecture seule
(`./themes/cashless:/opt/keycloak/themes/cashless:ro`).

**Vérification sur une instance jetable** : `bash tools/keycloak/verifier-theme.sh` (conteneur `kc-theme-14c`, port
8181, supprimé en fin de script ; ne touche jamais `cashless-keycloak` ni le port 8180). Prérequis : Docker démarré et
`tools/keycloak/.env` (ou les valeurs de `.env.example`).

**Appliquer au Keycloak partagé (à suivre par le porteur)** :

1. Copier `tools/keycloak/themes/cashless` dans `exports/keycloak/themes/cashless`.
2. Ajouter dans le `docker-compose.yml` partagé le volume `./themes/cashless:/opt/keycloak/themes/cashless:ro`.
3. Le royaume n'est importé qu'au premier démarrage : deux voies. Soit, dans la console d'administration, royaume
   `cashless` > Paramètres du royaume > Thèmes > « Login theme » = `cashless`. Soit ajouter `"loginTheme": "cashless"`
   au royaume puis le réimporter.
4. Recréer le conteneur pour monter le volume : **la connexion est coupée quelques dizaines de secondes**.

**Retour arrière** : remettre « Login theme » à sa valeur d'origine (ou retirer `loginTheme` du royaume), puis
retirer le volume si l'on veut.

**À faire relire par une personne** (règle 4 du 13/10/2026) : `themes/cashless/login/template.ftl` (copie modifiée du
gabarit parent, l'en-tête liste les modifications) et `realm-cashless.json`. C'est la page qui reçoit les mots de passe.

## Remplir les écrans : `seed-backoffice-demo.ts`

Après `seed-demo.ts` et `seed-staff.ts`, sur la même base (de dev/test connue ; refusé en production) :

```bash
source tools/dev-db/env.sh
node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts
```

(SWC et non `tsx` : le script démarre l'API de `apps/api` dans son processus, dont l'injection exige les métadonnées de
décorateurs que `tsx` n'émet pas ; aucune dépendance nouvelle.) Il passe par les routes de l'API (ventes, annulations,
recharges en espèces, sessions de caisse, demandes à deux personnes, versement). Idempotent : si des ventes de
l'événement A existent déjà, il n'écrit rien. Un lancement interrompu laisse des données partielles : recréer la base.

## Ce que montrent les données de démo

Constat du 02/12/2026 sur une base neuve, pour l'événement A (`16f8cb90-4cfd-4052-89e6-e3f155d0b29d`, `LIVE`) :

| Élément                                        | Après `seed-demo` + `seed-staff` | Après `seed-backoffice-demo`                                     |
| ---------------------------------------------- | -------------------------------- | ---------------------------------------------------------------- |
| Ventes (`sale_overview`)                       | 0                                | 66 (dont 3 annulées, avec lignes, 2 points de vente, 2 vendeurs) |
| Anomalies (toutes / classables ouvertes)       | 0 / 0                            | 1 / 1 (`CASH_DIFF`, écart de 1 500) ; aucune non classable       |
| Sessions de caisse (ouvertes / closes)         | 0 / 0                            | 1 / 1                                                            |
| Droits à versement (positions `net_claim` > 0) | 0                                | 2                                                                |
| Versements (`payout`)                          | 0                                | 1 (`INITIATED`, 5 000 XOF, par virement)                         |
| Terminaux de l'événement A                     | 0                                | 4 (2 caisses, 2 guichets ; `TOLERATED` : 1, `UNTESTED` : 3)      |
| Demandes à deux personnes `PENDING`            | 0                                | 1 (`SALE_REVERSAL`) ; 1 `PAYOUT` exécutée                        |
| Modèles de téléphone                           | 0                                | 2 (1 `RECOMMENDED`, 1 `TOLERATED`)                               |

Limites : les ventes portent la date du lancement (le serveur n'accepte pas l'horodatage libre) ; la recharge PSP est
simulée par la même fonction que `seed-demo.ts` (2 bracelets) et non par un webhook ; aucune anomalie non classable.

## Royaume des terminaux (mission E)

`realm-cashless-terminal.json` est importé à côté de `realm-cashless.json` (second volume de `docker-compose.yml`) : le
PIN du caissier ou du superviseur y est le mot de passe de son compte miroir (6 chiffres exactement, différent de
l'identifiant ; la liste des PIN faibles est dans l'API). Force brute : seconde couche (10 échecs, 15 min) ; la base de
l'API bloque à 5 avant. Trois clients confidentiels, flux navigateur fermé : `cashless-terminal-session` (direct grant,
jeton de 12 h, audience `cashless-api`), `cashless-terminal-approval` (direct grant, 5 min, audience
`cashless-approval`), `cashless-terminal-admin` (compte de service `manage-users`, borné côté API à six actions :
`createUser`, `setEnabled`, `setPassword`, `deleteCredential`, `getBruteForceStatus`, `clearBruteForce`). Secrets :
`CASHLESS_TERMINAL_*_CLIENT_SECRET` (`.env.example`), jamais écrits dans le fichier. Un Keycloak déjà démarré n'a pas ce
royaume : l'importer (`--import-realm` sur une base neuve) ou le créer par la console d'administration. Keycloak 26.8
refuse l'API d'administration à un jeton sans l'étendue `kc-admin-api` : elle est posée par défaut sur
`cashless-terminal-admin` (et sera à poser de même sur `cashless-staff-admin`, mission E WP05). Le fichier de
`docker-compose.yml` exige les trois nouveaux secrets dans `.env` : copier les lignes de `.env.example`.

```
bash tools/keycloak/verifier-pin.sh    # PIN juste, formes refusées, durées 12 h et 5 min, client étranger refusé
```
