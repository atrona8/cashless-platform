# Séquences : mission back-office-web-01M8W82D

> État : **acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves** (9 lots approuvés le 03/12/2026). Diagramme `/illustre` régénéré le 03/12/2026 par
> [`diagrams/generate.py`](diagrams/generate.py) (badge et note recalés ; flux inchangé, conforme au code) et relu en image.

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
- **Classement d'une anomalie** : `Idempotency-Key` créé par l'écran ; `409` → « déjà traitée » ; `403` → le profil est relu et les menus recalés (`72cff828`).

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Double validation » (lecture seule des demandes au premier lot). Le flux de
connexion du personnel par le back-office est nouveau : proposé pour l'index de 05 à la review.

## Nécessaire pour cette mission ? Oui, recalé à la review (03/12/2026 ; proposition de l'Agent, à confirmer par le porteur) : interaction nouvelle navigateur ↔ back-office ↔ Keycloak ↔ API, qui porte NFR-001 (confirmé par le porteur le 02/12/2026).
## Complet ? Oui, recalé à la review (03/12/2026) : connexion et relais dessinés, déconnexion, expiration, classement et `403` en texte ; proposition de l'Agent, à confirmer par le porteur.
## Validé par : le porteur, le 02/12/2026 pour le plan ; review du 03/12/2026 en attente de confirmation du porteur.
