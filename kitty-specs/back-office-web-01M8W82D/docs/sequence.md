# Séquences : mission back-office-web-01M8W82D

> État : **plan finalisé le 02/12/2026**, non implémenté. Diagramme `/illustre` généré par
> [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Flux internes propres à cette mission

### Connexion du personnel et relais vers l'API

![Connexion et relais](diagrams/sequence-connexion-relais.png)

Sources : [`sequence-connexion-relais.excalidraw`](diagrams/sequence-connexion-relais.excalidraw), [`sequence-connexion-relais.svg`](diagrams/sequence-connexion-relais.svg).

Flux code + PKCE avec `openid-client` ; le back-office garde les jetons en mémoire côté serveur et ne pose qu'un cookie
opaque `__Host-bo_sid` (`HttpOnly`, `Secure`, `SameSite=Lax`). Chaque écran appelle `/api/bff/{operationId}` ; le relais
n'accepte que la liste fermée de `contracts/bff-operations.md`, ajoute le jeton et relaie la réponse (dont
`problem+json`, `Retry-After`, CSV). L'API relie `iss`/`sub` à `app_user` et applique les rôles en base.

Restent en texte :
- **Déconnexion** : session supprimée, cookie effacé, redirection vers la fin de session Keycloak (`id_token_hint`).
- **Expiration** : jeton rafraîchi côté serveur ; session morte → `401 SESSION_EXPIRED` → connexion avec `returnTo`.
- **Classement d'une anomalie** : `Idempotency-Key` créé par l'écran ; `409` → « déjà traitée ».

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Double validation » (lecture seule des demandes au premier lot). Le flux de
connexion du personnel par le back-office est nouveau : proposé pour l'index de 05 à la review.

## Nécessaire pour cette mission ? Oui : interaction nouvelle navigateur ↔ back-office ↔ Keycloak ↔ API, qui porte NFR-001 (confirmé par le porteur le 02/12/2026).
## Complet ? Oui pour le plan : connexion et relais dessinés, déconnexion, expiration et classement en texte (confirmé par le porteur le 02/12/2026).
## Validé par : le porteur, le 02/12/2026 (nécessaires et complets pour le plan).
