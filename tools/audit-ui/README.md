# Banc d'audit UI/UX (mission AU)

Joue en **local** les scénarios de `docs/audit-ui-ux/SCENARIOS_TEST.md` (CU-01 à CU-15, MCH-08) avec Playwright, sur une
pile dédiée. Jamais en CI GitHub (décision du plan, `DM-01M9XJWHGRDQXH1Z08E03Y2MN1`). Développement seulement : le
script refuse `NODE_ENV=production` et `BO_ENV=production`.

```bash
bash tools/audit-ui/run-scenarios.sh --only CU-01      # un scénario
bash tools/audit-ui/run-scenarios.sh                   # CU-01 à CU-15 puis MCH-08, dans l'ordre
bash tools/audit-ui/run-scenarios.sh --keep            # laisse la pile ; arrêt : --stop
bash tools/audit-ui/run-scenarios.sh --report <dossier> # rapport HTML, JSON, captures, constats.jsonl
bash tools/audit-ui/run-scenarios.sh --a11y            # ajoute e2e/a11y/ecrans-au.spec.ts (lot WP15)
```

## Ce que le script monte (rien n'est partagé)

| Élément | Valeur | Remarque |
| --- | --- | --- |
| Base | `cashless_audit_ui` (`AUDIT_DB`) | recréée à chaque passage, dans le conteneur `cashless-platform-pg17` |
| Keycloak | conteneur `cashless-audit-keycloak`, port 8280 | royaume copié de `tools/keycloak` dans `.run/realm.json` (port du back-office réécrit, courrier ajouté) |
| Courrier | récepteur SMTP du banc, port 2525 | les invitations de Keycloak y arrivent (`.run/mail`), rien ne sort |
| API | port 3090, processus `vendor-pin` port 3093 | compilés depuis le checkout courant |
| Back-office | port 3190, compilé, sessions en mémoire | `BO_ENV=development` |

Interdits au script : le Keycloak du porteur (`exports/keycloak`, 8180), l'API partagée (ngrok, port 80), le
back-office du porteur (3100), toute autre base, tout `pkill`. Chaque processus lancé est arrêté par son PID (ou par
le PID qui écoute **son** port) ; le conteneur Keycloak par son nom. Un port occupé arrête le script avant tout
lancement. Les mots de passe du banc sont tirés au hasard à chaque passage (`AUDIT_PASSWORD`,
`AUDIT_KC_ADMIN_PASSWORD`) ou fournis par ces variables ; rien n'est écrit dans le dépôt.

## Semis (`apps/back-office/e2e/audit/seed.ts`)

Tout passe par l'API avec le jeton de la personne qui a le droit (code d'autorisation Keycloak sans navigateur : le
jeton porte `auth_time`). Seul accès direct à la base : l'amorçage de la première personne de la plateforme et de la
partie « plateforme » (racine de confiance, comme `tools/demo-data/seed-staff.ts`). Deux comptes par rôle
(`PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`, `MERCHANT_ADMIN`, `CASHIER`), un second
prestataire et un second organisateur (refus croisés), un commerçant interne et un externe, un événement déjà En cours.
Les données sont préfixées par l'identifiant du passage (`AUDIT_PASS`) : deux passages ne se recouvrent pas. Pour le
semis seulement, l'activation d'un compte invité remplace le lien du courrier par la pose du mot de passe du banc
(`kcActivate`) ; CU-03 et CU-04 jouent, eux, le vrai lien reçu.

## Règles des scénarios (`support.ts`)

- Après la connexion, `page.goto` lève une erreur : navigation **par clics seulement** (aucun appel par URL tapée).
- Aucun secret (PIN, code d'activation, code d'enrôlement) dans une capture, un journal ou un rapport (A11).
- Un constat d'écran est écrit dans `constats.jsonl` (`finding`), repris par le rapport de WP15.
- Un scénario bloqué par une autre mission (G, H, F) serait marqué `test.fixme` avec la mission nommée, jamais retiré.
- Expiration (CU-15) : le banc suspend, pour cette seule instruction et dans sa base locale, la garde d'immutabilité
  des demandes pour vieillir une demande de 25 h (`expirePendingRequests`, refuse tout hôte non local).

## Prérequis et durée

Docker (colima) avec `cashless-platform-pg17` démarré ; Node 22 ; Playwright 1.65 déjà installé. Le navigateur est
celui que Playwright attend s'il est présent ; sinon le `chrome-headless-shell` le plus récent déjà téléchargé
(`AUDIT_CHROMIUM` pour en imposer un). Compter 2 à 3 minutes de compilation (API et back-office, `--no-build` pour les
sauter), 40 s pour Keycloak, puis 6 à 10 minutes de scénarios. Une commande d'agent est tuée à 45 minutes : au besoin,
découper par `--only`.

## Pannes connues

- Port occupé : `bash tools/audit-ui/run-scenarios.sh --stop`, ou libérer le port (`AUDIT_*_PORT` pour en changer).
- Keycloak qui ne répond pas : `docker logs cashless-audit-keycloak` ; le montage du royaume exige un chemin sous le
  répertoire personnel (colima ne partage pas `/tmp`).
- `Executable doesn't exist` : la révision du navigateur attendue manque ; la configuration prend le navigateur déjà
  téléchargé, sinon `npx playwright install chromium`.
- Création d'un vendeur en erreur serveur : le processus `vendor-pin` n'est pas lancé (le script le lance).
- Un scénario d'une suite dépend du précédent (événement, demandes) : relancer la suite entière après un échec amont.
