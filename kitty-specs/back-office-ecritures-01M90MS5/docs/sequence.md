# Séquences : mission back-office-ecritures-01M90MS5

> État : **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion : pas encore dans `main`** (code testé dans la lane l ; revue du 04/12/2026). Diagramme `/illustre` généré le 04/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image ; **non redessiné à la review** : le code (`write-guard.ts`, `reauth.ts`, `app/auth/callback`, `reauth/done`) suit le flux dessiné, aucun échange ni acteur n'a changé. **Le flux n'a pas été joué de bout en bout** : les tests unitaires et d'intégration de ses étapes passent (`write-guard.test.ts`, `route-write.test.ts`, `reauth-flow.test.ts`, `use-write.test.tsx`), la page `reauth/done` et son `postMessage` sont prouvés en navigateur, mais le parcours Playwright (test 7) et la vérification de `auth_time` sur Keycloak sont écrits, non exécutés.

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
- **Plafond de connexions** : 21e connexion en cours depuis une adresse : `429` avec `Retry-After`, sans toucher aux autres adresses (table `pending_login`). L'adresse vient de `X-Forwarded-For` (`BO_TRUSTED_PROXY_HOPS` ≥ 1 en production, sinon démarrage refusé). Le cookie `__Host-bo_login` porte le `state` (divergence avec le plan, OP-N246 point 4).
- **Décision d'une demande** : `409` ou état « expirée » → état actuel affiché (message local, `errors.CONFLICT_STATE` n'existe pas dans les messages communs) ; `422` d'une configuration → refus affichés par clé (`ApiFailure.violations`, retouche de WP09 sur `bff-client.ts`).
- **Page sans nonce** : en production, `/auth/reauth/done` n'émet aucun script sans nonce valide.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Double validation au back-office » (la décision est désormais faite depuis l'écran) et « Connexion du personnel et relais du back-office vers l'API » (mission 14, dont l'authentification récente est une extension). Le flux d'authentification récente est nouveau : indexé dans `docs/05-sequence-diagrams.md`.

## Nécessaire pour cette mission ? Oui : interaction nouvelle navigateur, relais, Keycloak, API qui porte NFR-001 et NFR-003 ; confirmé par le code ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour ce qui est dessiné (un flux, cas d'échec en texte, recalés sur le code) ; réserve : flux non joué de bout en bout ; proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 04/12/2026).
