# Research: Back-office, cycle de l'événement de l'organisateur

## R1 — Source du nom de chaque type d'objet

- **Decision** : table fixe type → (opération de lecture, champ du nom) tirée du contrat :
  événement → `getEvent`.`name` ; organisateur → `getOrganizer`.`legal_name` ; prestataire → `getOperator`.`legal_name` ;
  commerçant → `getMerchant`.`legal_name` ; profil de législation → `getJurisdictionProfile`.`country_code` (le
  contrat n'a pas de nom de profil : libellé « SN · abcd1234 », choix assumé) ; personne → `listUsers`.`display_name`.
  Terminal : aucun champ de nom au contrat → identifiant abrégé seul. Points de vente, vendeurs, bracelets : hors
  périmètre (identifiant abrégé seul ; un nom déjà présent dans une liste peut être passé en `name`).
- **Rationale** : contrat figé (C-001) ; chaque lecture est déjà autorisée par `x-roles` pour au moins un rôle.
- **Alternatives** : noms embarqués dans les réponses (absents du contrat) ; ajout d'une opération de résolution
  groupée (refusé : contrat figé).

## R2 — Garde des droits avant lecture (NFR-003)

- **Decision** : le résolveur interroge `can(operationId)` (carte des rôles générée, `gen:roles`) avant tout appel ;
  sans droit, aucun appel et identifiant seul.
- **Rationale** : un appel refusé produirait un `403` journalisé et une requête inutile ; le masquage ne remplace pas
  l'API, qui reste seule juge.
- **Alternatives** : appeler puis ignorer le `403` (refusé : bruit et requêtes inutiles).

## R3 — Personnes par `listUsers` (DM `01M96P50HQR9Q4T99ACWB6HZTA`)

- **Decision** : le contrat n'a pas de lecture unitaire d'une personne ; le résolveur charge `listUsers` du prestataire
  une fois par session de page (cache TanStack Query), au plus 5 pages de 100 ; au-delà, identifiant seul. Seul
  `display_name` est retenu (jamais e-mail ni téléphone), rien n'est écrit dans l'URL, les journaux ni le stockage.
  E-mail et téléphone figurent dans la réponse `listUsers` et arrivent déjà au navigateur (transit inchangé) : ils ne
  sont ni conservés au-delà de la réponse ni affichés. `listUsers` est borné par le contrat au périmètre du rôle : une
  personne hors périmètre reste un identifiant abrégé.
- **Rationale** : rôles autorisés (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN) lisent déjà cette liste.
- **Alternatives** : identifiant seul pour les personnes (écarté par le porteur).

## R4 — Cache et dédoublonnage (NFR-004)

- **Decision** : clé de cache `['name', type, id]`, `staleTime` 5 min, requêtes simultanées fusionnées par TanStack
  Query ; aucun préchargement.
- **Rationale** : une lecture par objet et par page, même pour 50 objets.

## R5 — Aperçu obligatoire avant exécution d'une étape de clôture (DM spec)

- **Decision** : l'état « aperçu ouvert » est local à l'écran de l'étape ; le bouton d'exécution n'apparaît qu'après
  une réponse `200` de `previewEventClosingStep` pour cette étape ; l'exécution passe par `useWrite`
  (réauthentification, clé d'idempotence).
- **Rationale** : protection d'interface contre une exécution par mégarde ; l'API vérifie les conditions (`409`).

## R6 — Réservé à l'organisateur (DM spec)

- **Decision** : entrées de barre et pages **nouvelles** (création, réglages, hors ligne, clôture) sous
  `RequireOperation` et contrôle du profil ORG ; un autre rôle voit « accès refusé » sans requête d'écriture. La liste
  et la fiche d'événement existantes restent accessibles comme aujourd'hui (PLT, OPE, ORG, SUP) : seules leurs
  nouvelles actions (création, liens vers les pages nouvelles) sont réservées à l'organisateur (NFR-006).
- **Rationale** : restriction plus étroite que le contrat ; aucun affaiblissement de sécurité.

## R7 — Méthodes amont `PATCH`/`PUT` par `POST` du navigateur (DM `01M96Q6DP6BM1B8CWQP53D31DD`)

- **Decision** : trois opérations du contrat sont en `PATCH` (`updateEvent`) ou `PUT` (`setEventOfflinePolicy`,
  `setDeviceOfflinePolicy`), alors que le relais ne connaît que `GET` et `POST`. Le navigateur n'envoie que `POST` ;
  l'entrée de liste porte `method: 'POST'` et `upstream?: 'PATCH' | 'PUT'`, lu seulement par `api-client.ts`
  (`method: op.upstream ?? op.method`). Aucune route `PATCH`/`PUT` n'est exposée ; contrôles d'origine, d'en-tête, de
  garde de réauthentification, de clé d'idempotence et de corps inchangés ; liste fermée bornée à 87 par test.
- **Rationale** : élargissement borné du relais, sans ouvrir de méthode au navigateur. Accepté par le porteur
  (DM `01M96Q6DP6BM1B8CWQP53D31DD`, 06/12/2026) avant tout code. `api-client.ts` (et `operations.ts`, `validate.ts`) à
  faire relire par une personne ; ADR et point ouvert écrits en WP09.
- **Alternatives** : exposer `PATCH`/`PUT` dans `route.ts` (refusé : surface élargie) ; contourner `api-client.ts`
  (refusé).

## Supply chain

Aucune dépendance ajoutée, retirée ni mise à jour : contrôle DIRECTIVE_051 sans objet.
