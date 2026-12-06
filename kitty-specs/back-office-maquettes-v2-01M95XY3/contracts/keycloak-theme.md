# Contrat du thème Keycloak `cashless` (C-007, FR-014, FR-015, NFR-003)

**Permis** : `theme.properties` (`parent=keycloak.v2`, feuilles de style, locales `fr,en`), `template.ftl` (mise en
page, panneau de marque), `resources/css/*`, `resources/fonts/*` (woff2 OFL), `resources/img/*`,
`messages/messages_{fr,en}.properties` (libellés uniquement), montage en lecture seule dans `docker-compose.yml`,
`"loginTheme": "cashless"` dans `realm-cashless.json`.

**Interdit** : surcharger un gabarit de formulaire (`login.ftl`, `login-otp.ftl`, `login-update-password.ftl`,
`login-reset-password.ftl`…), modifier un flux, une action requise, une politique de mot de passe, l'OTP, la durée des
sessions, les clients ou les redirections du royaume ; toute URL absolue vers une autre origine (police, image, script) ;
tout `<script>`.

**Invariants vérifiés** :
1. `#username`, `#password`, `#kc-login` présents sur la page de connexion (parcours e2e).
2. Toutes les ressources chargées par la page de connexion ont l'origine du serveur d'identité.
3. Diff du royaume limité à la clé `loginTheme`.
4. `template.ftl` garde l'affichage des messages (`message.summary`) et le contenu `#nested "form"` du parent.

**Relecture humaine** : `template.ftl` et `realm-cashless.json`, signalés au porteur (règle 4 du 13/10/2026).
