# Session, authentification récente et CSP (second lot)

Complète `kitty-specs/back-office-web-01M8W82D/contracts/session.md`. Ce qui change :

## Session

- Cookie `__Host-bo_sid` inchangé (`HttpOnly`, `Secure`, `SameSite=Lax`, chemin `/`), valeur de 256 bits aléatoires.
- Stockage : base `cashless_bo` (`data-model.md`), identifiant haché, jetons chiffrés (AES-256-GCM, clé
  `BO_SESSION_KEYS`).
- Fin de session : inactivité 30 min, ou **12 h après la connexion** même active, ou déconnexion, ou réauthentification
  avec un autre compte.
- Configuration de production refusée au démarrage sans `BO_SESSION_DATABASE_URL` ni `BO_SESSION_KEYS` valides, ou
  avec le magasin en mémoire.

## Connexions en cours

- Au plus 20 par adresse (10 min de vie, usage unique) ; la 21e rend `429` sans toucher aux autres.
- Adresse : socket, ou `X-Forwarded-For` à `BO_TRUSTED_PROXY_HOPS` sauts (défaut 0 : en-tête ignoré).

## Authentification récente

1. Écriture relayée avec `now − auth_time > 300 s` → `401 REAUTH_REQUIRED`, rien n'est envoyé à l'API.
2. La page ouvre `GET /auth/reauth` dans une fenêtre (sur le geste de la personne).
3. `/auth/reauth` exige une session valide, crée une connexion en cours `purpose = reauth` liée à la session, et
   redirige vers le serveur d'identité avec `prompt=login`, `max_age=300`, PKCE et `nonce`.
4. `/auth/callback` : jeton d'identité vérifié ; `auth_time` présent et de moins de 300 s, sinon refus ; `sub` égal à
   celui de la session, sinon la session est supprimée et la fenêtre affiche « session fermée ». Les jetons et
   `auth_time` de la session sont remplacés ; `created_at` ne change pas.
5. La fenêtre envoie `postMessage({type: 'bo-reauth-done'})` à `window.opener` sur la même origine et se ferme ; la
   page renvoie l'écriture avec la même `Idempotency-Key`.

## CSP

En-tête posé par `middleware.ts` à chaque requête, nonce de 128 bits :

```
default-src 'self'; script-src 'self' 'nonce-<n>' 'strict-dynamic'; style-src 'self' 'nonce-<n>';
img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self';
form-action 'self'
```

Hors production seulement : `'unsafe-eval'` ajouté à `script-src` (Next.js en développement). Les autres en-têtes du
premier lot sont gardés.
