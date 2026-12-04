# Séquences : mission back-office-ecritures-01M90MS5

> État : **plan finalisé le 04/12/2026 (`0eda0082`, `3aece676`), non implémenté**. Diagramme `/illustre` généré le 04/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (note de bas de page raccourcie après une première relecture).

## Flux internes propres à cette mission

### Écriture et authentification récente

![Écriture et authentification récente](diagrams/sequence-reauth-recente.png)

Sources : [`sequence-reauth-recente.excalidraw`](diagrams/sequence-reauth-recente.excalidraw), [`sequence-reauth-recente.svg`](diagrams/sequence-reauth-recente.svg).

Toute écriture (méthode POST) passe par le relais `/api/bff/{operationId}` avec une clé d'idempotence créée par la page à l'ouverture de l'action. Si `now − auth_time > 300 s`, le relais répond `401 REAUTH_REQUIRED` sans appeler l'API. La page ouvre `/auth/reauth` dans une fenêtre (sur le geste de la personne) ; Keycloak est interrogé avec `max_age=300`, `prompt=login` et PKCE. Au retour, `/auth/callback` vérifie la signature du jeton d'identité, la présence et la fraîcheur d'`auth_time`, et que `sub` est celui de la session. La fenêtre prévient la page par `postMessage` (même origine, sans donnée sensible) et se ferme ; la page renvoie l'écriture avec la **même** clé : une seule écriture côté serveur (FR-017).

Restent en texte :
- **Autre compte au retour** : session supprimée, fenêtre « session fermée », action non reprise.
- **`auth_time` absent ou trop ancien** : refus, jamais d'acceptation par défaut.
- **Fenêtre bloquée par le navigateur** : bouton « se réauthentifier ».
- **Durée absolue** : la réauthentification ne prolonge pas les 12 h ; au-delà, `401 SESSION_EXPIRED` et connexion complète.
- **Plafond de connexions** : 21e connexion en cours depuis une adresse : `429`, sans toucher aux autres adresses (table `pending_login`).
- **Décision d'une demande** : `409` ou état « expirée » → état actuel affiché ; `422` d'une configuration → refus affichés par clé.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Double validation au back-office » (la décision est désormais faite depuis l'écran) et « Connexion du personnel et relais du back-office vers l'API » (mission 14, dont l'authentification récente est une extension). Le flux d'authentification récente est nouveau : proposé pour l'index de 05.

## Nécessaire pour cette mission ? Oui : interaction nouvelle navigateur, relais, Keycloak, API qui porte NFR-001 et NFR-003 ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan : un flux dessiné, cas d'échec en texte ; à recaler sur le code à la review ; proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 04/12/2026).
