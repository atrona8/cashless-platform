# Session du personnel (back-office ↔ navigateur ↔ Keycloak)

Contrat interne du back-office ; aucune route de l'API n'est concernée.

## Routes du back-office

| Route | Rôle |
|---|---|
| `GET /{locale}/login?returnTo=…` | Démarre le flux : `state`, `nonce`, vérificateur PKCE (S256) gardés côté serveur 10 min sous un cookie `__Host-bo_login` (`HttpOnly`, `Secure`, `SameSite=Lax`) ; redirection vers Keycloak |
| `GET /auth/callback` | Vérifie `state`, échange le code (client confidentiel), vérifie l'`id_token` (`iss`, `aud`, `nonce`), crée la session, pose `__Host-bo_sid`, redirige vers `returnTo` |
| `POST /auth/logout` | Supprime la session, efface le cookie, redirige vers `end_session_endpoint` avec `id_token_hint` et `post_logout_redirect_uri` |
| `GET /api/bff/*` | Voir `bff-operations.md` |

`returnTo` n'accepte qu'un chemin relatif du back-office (commence par `/`, pas `//`) : pas de redirection ouverte.

## Cookie de session

`__Host-bo_sid=<256 bits aléatoires en base64url>` ; `HttpOnly; Secure; SameSite=Lax; Path=/` ; pas de `Domain`.
La valeur ne contient aucun jeton ; elle est une clé du magasin côté serveur.

## Session côté serveur

```
StaffSession {
  id, createdAt, lastSeenAt,
  accessToken, accessTokenExpiresAt, refreshToken, idToken,
  subject, locale
}
```

- Inactivité > 30 min ou session Keycloak expirée → session supprimée → `401 SESSION_EXPIRED`.
- Jeton d'accès expirant dans moins de 30 s → rafraîchi avant l'appel ; un seul rafraîchissement à la fois par
  session.
- Keycloak injoignable à la connexion → page de connexion avec message, sans boucle de redirection.

## Invariants vérifiés par des tests

1. Aucun jeton dans le HTML, le JavaScript envoyé, ni un cookie lisible en JavaScript (NFR-001).
2. `returnTo` absolu ou `//hôte` refusé.
3. `state` ou `nonce` faux → connexion refusée, aucune session créée.
4. Configuration de production avec émetteur ou API en `http`, ou variable de test présente → démarrage refusé
   (C-003).
