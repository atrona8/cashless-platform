# Back-office en HTTPS sur le poste de développement

Les cookies de session du back-office (`__Host-bo_sid`, `__Host-bo_login`) exigent `Secure`. Safari refuse un
cookie `Secure` sur `http://localhost` : la connexion y échoue (« La connexion a échoué »). Servi en HTTPS, le
back-office se connecte dans tous les navigateurs, sans affaiblir les cookies. En production, le proxy de tête
termine TLS ; ce relais ne sert qu'au poste de développement.

## Mise en place (une fois)

```sh
brew install mkcert
mkcert -install            # approuve l'autorité locale dans le trousseau (mot de passe du Mac demandé)
mkdir -p ~/.cashless-certs && cd ~/.cashless-certs
mkcert -cert-file localhost.pem -key-file localhost-key.pem localhost 127.0.0.1 ::1
```

Keycloak : le client `cashless-back-office` accepte déjà `https://localhost:3443/auth/callback` et les pages de
connexion en `https://localhost:3443/<langue>/login` (`tools/keycloak/realm-cashless.json`).

Back-office : `BO_PUBLIC_URL=https://localhost:3443` dans `apps/back-office/.env.local`, puis redémarrer.

## Lancement

```sh
node tools/dev-https/relais-https.mjs     # https://localhost:3443 → http://127.0.0.1:3100
```

Le relais n'écoute que sur la machine locale (127.0.0.1 et ::1). Il transmet au back-office l'adresse réelle du
client (`x-real-ip`, celle du socket) et retire tout `X-Forwarded-For` reçu. Variables : `RELAIS_PORT`,
`RELAIS_CIBLE`, `RELAIS_CERT`, `RELAIS_CLE`.
