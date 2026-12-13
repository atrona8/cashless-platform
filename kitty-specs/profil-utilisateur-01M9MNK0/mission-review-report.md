# Revue post-fusion, mission K `profil-utilisateur-01M9MNK0`

Fusion dans `main` par la PR #66 (commit `37a96ea3c`), base avant la mission `b05003608` (48 commits).
Revue faite le 13/12/2026 en lecture seule sur `git diff b05003608..37a96ea3c` : lecture du code, des migrations
`0126` et `0127`, de `post-roles.sql` (section 24), des services de l'API, du relais et des tests, de la fiche
`docs/passation-K/fiche-implementation.md`, des ADR-353 à 356 et des OP-N326 à N329. Aucune suite rejouée : la preuve
d'exécution est la CI de la PR #66 (verte). Pas de `git checkout`, aucun fichier modifié hors ce rapport.

Historique des lots : 10 lots, tous `done` (`status.json` : 10 `done`, 0 autre ; 96 événements). Cycles de rejet :
WP01 (1, OP-N326 « bloque la production » incohérent, plus la raison de l'écart absente), WP03 (1, E9 : plus
d'oracle des numéros), WP06 (1, E11 : 204 sans corps, et E12 : `updated_at`), WP07 (1, bloquant : 403
`permission denied for table customer_identity` à la confirmation du numéro, corrigé au cycle 2 par la fonction
`customer_phone_apply`). Reprises après approbation avec relecture distincte : WP01 (`498fb2a41`, ADR-355 point 5) et
WP10 (`aabff519e`, E13). `force_count` : WP01 = 2, WP03 = 1 (garde `kitty-specs`, autorisé par la règle du porteur).
Les quatre points bloquants sont corrigés dans le code fusionné (voir « Information »).

## Verdict : PASS WITH NOTES

Aucun écart de sécurité n'est resté sans entrée, ADR ni test de garde, à une exception près qui demande la décision du
porteur (M2 : l'anneau `PROFILE_KEYRING` est exigé par tous les processus, ce que ni l'ADR-354 ni OP-N326 ne disent).
Les quatre écarts déclarés (OP-N326 à N329, ADR-353 à 356) sont complets. Un constat majeur de preuve (M1 : matrice
d'acceptation limitée aux FR, NFR-005 jamais mesuré) est à solder.

Les « gates » du dépôt Spec Kitty (contrats, E2E inter-dépôts) ne s'appliquent pas ; leur équivalent est la CI.
Aucune `issue-matrix.json` (la spec ne cite aucun ticket).

## Constats par gravité

### Majeur

- **M1. Matrice d'acceptation incomplète et NFR-005 sans mesure.** `acceptance-matrix.json` a 15 critères (FR-001 à
  FR-015, tous `pass`, preuve = fichiers de test, vérificateur « claude (orchestrateur) ») ; aucun NFR ni aucune
  contrainte C-001 à C-007 n'y figure. NFR-005 (enregistrement et relecture du profil sous 1 s au p95, statistiques de
  50 000 utilisateurs sous 3 s) n'a aucun test chronométré : `grep` de `performance.now`, `Date.now` et `p95` dans
  `apps/api/test/integration/profile/**` ne trouve rien ; les en-têtes de `customer-profile.spec.ts:2` et
  `staff-profile.spec.ts:3` citent NFR-005 sans le mesurer. `event_audience_stats` (`0127:158-189`) lit toute la
  population d'un événement avec un index ajouté (`wallet_ledger_customer_idx`, `0127:21`) mais n'a jamais tourné à
  50 000 comptes. Action : compléter la matrice avec NFR et C (preuves ci-dessous) et soit mesurer (semer 50 000
  comptes, une mesure de la grille), soit consigner NFR-005 comme non mesuré dans `POINTS_OUVERTS.md`.
- **M2. Anneau `PROFILE_KEYRING` exigé par tous les processus, écart non consigné.** `config.ts` (`profileKeyring`,
  appelé par `loadConfig`) refuse le démarrage en production sans anneau ; or `loadConfig()` est appelé par `main.ts:7`,
  `db/maintenance-db.module.ts:26`, `db/notifier-db.module.ts:42`, `db/psp-poller-db.module.ts:25`,
  `db/snapshot-*-db.module.ts`, `processes/bootstrap.ts:229`. La clé des photos doit donc être déployée dans
  `maintenance`, `notifier`, `psp-poller` et les autres, alors que `profile-photo-vault.ts:99` (« `maintenance` n'a pas
  l'anneau ») et ADR-354 (« dans la configuration du processus public ») disent le contraire. C'est « un secret plus
  exposé » (règle 1) au-delà de ce que l'ADR accepte. Même défaut hérité d'`IBAN_KEYRING` et `SMTP_KEYRING`, ce qui
  explique mais n'excuse pas. Action : soit exiger l'anneau seulement dans le processus public, soit ajouter une phrase
  à ADR-354 et OP-N326 (liste des processus qui reçoivent la clé) avec un test qui échoue si la liste grandit ; à
  soumettre au porteur.

### Mineur

- **m1. `customer_phone_apply` : droit nouveau sans ADR.** `0127:308-323`, `post-roles.sql:1467`. La fonction DEFINER
  pose le numéro de n'importe quel `(operator_id, customer_id)` que l'appelant lui donne, sans preuve du code dans la
  base (le code est contrôlé par l'API). Avant K, `cashless_app` n'avait aucun UPDATE sur `customer_identity`
  (`REVOKE UPDATE`) : c'est un droit nouveau sur l'identité de connexion du festivalier (compromettre l'API ou la
  connexion `cashless_app` permet de rediriger un compte vers un numéro choisi). L'option est bien plus étroite qu'un
  GRANT et conforme à la demande du relecteur de WP07, mais le rejet de WP07 disait « soumettre au porteur » ; aucune
  trace de cet accord ni d'ADR (elle n'est que dans `architecture-notes.md:23` et `interfaces.md:117`). Tests de borne
  présents (`tests_user_profile_functions.sql:648-665`, `tests_execute_grants.sql:159`). Action : une phrase dans
  ADR-353 ou 355 (droit, raison, limite héritée des `ops_*`).
- **m2. Fonctions `staff_*` : l'identité vient de l'appelant.** `0127:36-216`. Chaque fonction DEFINER accepte
  `(p_user_id, p_operator_id)` fournis par la requête SQL et ne les relie à rien dans la base. Même limite héritée des
  `ops_*` (post-roles § 12c), nommée en commentaire (`0127:10`) mais ni dans un ADR ni dans un point ouvert ; la
  traversée de la RLS par la purge est dite « prévue ». À consigner avec m1.
- **m3. OP-N328 sans test de borne.** Règle 3 : « un test qui échoue si la limite s'élargit ». OP-N328 (le numéro et
  l'historique nominatif du compte festivalier survivent à l'anonymisation, bloque la production) décrit un test « à
  écrire par cette mission » qui n'existe pas ; `profile-purge.spec.ts` prouve que le profil et la photo sont effacés,
  pas que le numéro reste. Faible gravité (c'est une lacune de conservation, pas un droit), mais la règle est littérale.
- **m4. NFR-001 : le parcours des journaux n'inclut pas le personnel.** `no-profile-data-in-logs.spec.ts:62-136` ne
  parcourt que le festivalier (PUT profil, photo, lecture par le support, refus 422, changement de numéro). Aucune
  route `/staff/me/profile*` ni `/staff/me/phone-verification*`, et la valeur du sexe n'est pas dans la liste des
  secrets cherchés. Contrôle positif présent (les `X-Request-Id` sont dans le journal).
- **m5. Photo : contrôle des octets magiques seulement.** `profile-photo-format.ts:34-52` : JPEG (`FF D8 FF`) ou PNG
  (signature de 8 octets), 2 Mio, base64 strict ; pas de décodage de l'image, EXIF conservé (dit dans ADR-354, R-02).
  Un fichier à en-tête valide mais au contenu quelconque est accepté ; il n'est servi qu'en JSON/base64 et rendu par
  `data:` seulement si le type est exact (`photo.ts:photoSrc`), donc pas de vecteur de script. Gardé en mineur ; à
  porter à la relecture humaine.
- **m6. Corps de 3 Mio lu avant l'authentification.** `photo-body.ts:20-30` : l'analyseur `express.json({limit: 3 Mio})`
  des deux routes de dépôt est monté avant les gardes d'authentification (même modèle que `applyBatchBody`, 1 Mio). Un
  appelant sans jeton peut donc faire lire 3 Mio par requête avant le 401. Voulu pour le contrat (413) et borné, mais
  c'est un plafond élargi non consigné ; le relais, lui, porte 3 Mio sur deux opérations seulement
  (`operations.ts`, `maxBodyBytes: 3_145_728`).
- **m7. E13 : `customer_id` selon « a un rôle OPERATOR_ADMIN » sans la portée.** `search.service.ts` (diff) :
  `scope.principal.assignments.some((a) => a.role === 'OPERATOR_ADMIN')`. Une personne administrateur d'un prestataire A
  et organisatrice d'un prestataire B recevrait l'identifiant opaque d'un festivalier de B. Aucune donnée n'en sort (la
  lecture du profil exige le rôle sur B), mais le test d'E13 ne couvre que « `null` pour ORGANIZER_ADMIN et SUPERVISOR ».
- **m8. Activité du personnel limitée au profil.** `0127:61-67` et `purge_expired_profiles` : l'échéance du personnel
  ne regarde que `staff_profile.last_activity_at` (posé par la lecture ou l'écriture de son propre profil), pas la
  connexion. Un caissier actif depuis plus de 395 jours qui n'a pas ouvert son profil est anonymisé. Voulu par E8
  (« lecture de son propre profil »), mais la spec dit « dernière activité » ; à confirmer par le juriste (OP-N327).
- **m9. Constantes du code à usage unique plus strictes que NFR-004.** 300 s, 3 par 15 min, 5 essais (spec : 10 min,
  5 par heure). Renforcement, consigné ADR-353 point 6 et `customer-phone-change.spec.ts:364`.

### Information

- **Les points bloquants des cycles de rejet sont corrigés dans le code fusionné.**
  - WP07 : `customer_phone_apply` (DEFINER, `EXECUTE` à `cashless_app` seul), la confirmation passe par elle
    (`customer-phone.service.ts:89`) ; `has_table_privilege('cashless_app','customer_identity','UPDATE') = false`
    (`tests_user_profile_functions.sql:650`) ; le spec `customer-phone-change.spec.ts` tourne avec `cashless_app`.
  - WP03/E9 : `staff_phone_challenge_create` ne regarde plus le numéro (`0127:123-146`), CL084 seulement dans
    `staff_phone_challenge_check` (`0127:174-178`) ; tests `E9` des deux specs de téléphone.
  - WP06/E11 : `putMyProfile` et `putMyStaffUserProfile` en 204 (`staff-user-profile.controller.ts`), test de la table
    `api_idempotency` (`customer-profile.spec.ts:118`, `staff-profile.spec.ts:129`, `customer-phone-change.spec.ts:105`).
  - WP06/E12 : garde `updated_at` de `0126`, tests `customer-profile.spec.ts:94`, `staff-profile.spec.ts:106`.
  - WP01 : OP-N326 « bloque la production : oui », raison de l'écart ajoutée.
- **Droits de la base (règle 4, point 1).** Aucun GRANT direct sur une table là où une fonction étroite est prévue :
  `cashless_app` a SELECT/INSERT/UPDATE sur `customer_profile`, SELECT/INSERT/DELETE sur `profile_photo`, SELECT sur
  `staff_profile`, aucun droit sur `staff_phone_challenge` (`post-roles.sql:1445-1451`) ; le personnel n'est accessible
  que par les fonctions `staff_*`. Toutes les fonctions DEFINER fixent `search_path = public, pg_temp`
  (`0126:109,136,162,184` ; `0127`, 9 fonctions) ; les trois fonctions d'aide n'ont aucun `EXECUTE` ; `PUBLIC` révoqué.
  `cashless_maint` : `EXECUTE purge_expired_profiles` seul (`tests_user_profile_functions.sql:585`). Les droits de
  table sont comptés par `aclexplode` (`tests_user_profile_functions.sql:32`).
- **RLS.** `ENABLE` + `FORCE` + `tenant_isolation` sur les quatre tables (`0126:35-37,59-61,77-79,100-102`) ;
  `event_audience_stats` est `SECURITY INVOKER`, donc sous la RLS du prestataire ; isolation testée (`tests_user_profile.sql:176`,
  `profile.cases.ts` des balayages d'isolation et de la matrice `x-roles`).
- **Rien de personnel dans `api_idempotency` ni dans les journaux.** E11 : réponses 204, demande de code sans le code,
  corps de photo jamais journalisé ; erreurs du coffre à message fixe ; `no-profile-data-in-logs.spec.ts` (voir m4).
  Le registre n'est toujours pas purgé (lacune antérieure à K, signalée dans `interfaces.md` E11) : aucun point ouvert
  ne la porte (`POINTS_OUVERTS.md` ne cite `api_idempotency` que pour la consigne de déploiement du 21/10, ligne 580).
- **Code à usage unique et E9.** La demande répond pareil, numéro libre ou pris (festivalier : `requestPhoneChange`,
  personnel : `staff_phone_challenge_create`), la collision n'est dite qu'à la confirmation à qui a reçu le code ;
  limite de 3 par 15 min qui freine le sondage ; le défi du festivalier est lié au compte (`subject_id`) avant tout
  essai ; essais comptés dans une transaction propre (`customer-phone-change.spec.ts:164`, `staff-phone-verification.spec.ts:158`).
- **Photo (NFR-002).** AES-256-GCM, `iv ‖ chiffré ‖ tag`, AAD `CASHLESS/PROFILE-PHOTO/v1|<prestataire>|<type>|<id>`
  (`profile-photo-vault.ts:30-35`), `kid` inconnu refusé, message fixe ; plafonds 2 Mio décodés (422) et 3 Mio de corps
  (413) testés, photo précédente intacte, type annoncé comparé au type réel (`profile-self.service.ts:checkedPhoto`).
- **Aucun faux en production (règle 2).** Le seul « faux » de K est la clé de test de la photo : refusée en production
  (`profile-config.spec.ts`), anneau obligatoire, aucun faux stockage. L'envoi de code réutilise `FakeOtpSender` déjà
  gardé (`production-guard.spec.ts`, ADR-346) ; l'en-tête de code de test n'est posé que si l'envoyeur est faux
  (`customer-phone.controller.ts`, `staff-phone.controller.ts`). `production-guard.spec.ts` a gagné le cas
  `FakeIdentityAccounts` (rattrapage hors périmètre K, sans effet).
- **Audit.** `PROFILE_VIEWED` et `PROFILE_PHOTO_VIEWED` : une ligne par lecture réussie dans la même transaction,
  identifiants seuls (`profile-support.service.ts`, méthode `record`), prestataire lu posé pour `PLATFORM_ADMIN`, aucune ligne
  sur 404 ni sur photo absente, pas de ligne pour la lecture par soi-même (`profile-support.spec.ts:36-405`).
- **Pas de code mort.** `ProfilePurgeModule` est importé par `processes/maintenance.module.ts:26` et son travailleur
  s'enregistre à `onModuleInit` (`profile-purge.worker.ts`) ; `integration/maintenance/purge.spec.ts:85` liste
  `profile-purge` parmi les travailleurs attendus ; `ProfileVaultModule`, `ProfileSelfModule`, `ProfileSupportModule`,
  `AudienceStatsModule`, `ProfilePhoneModule` sont dans `app.module.ts`. Aucune erreur avalée : la purge journalise un
  nom d'erreur seul puis relance.
- **Non-objectifs tenus.** Aucun contrôle d'âge à la vente (aucun fichier du terminal ni de `shared-rules`), aucune
  condition d'âge à la création du compte, aucun export, aucune lecture nominative par l'organisateur (`ORGANIZER_ADMIN`
  n'a que les statistiques, `customer_id` à `null` pour lui, E13). KA est dans `PROMPTS-A-ENVOYER.md:1385-1407` et
  `PRD.md:363`.
- **Contrat.** 23 opérations ajoutées, aucune retirée ; `getMe` et `/staff/me` inchangés ; `pii-params.test.mjs` interdit
  toute donnée du profil en chemin ou requête ; le relais est une liste fermée (193 opérations, 16 pour K, les 7 `/me/*`
  restent hors relais).
- **Statistiques.** 18 cases toujours, case de 1 à 4 masquée (`count` NULL, forcé aussi côté service
  `audience-stats.service.ts:56`), aucun total ni marge ; test de bornes 1, 4, 5 (`audience-stats.spec.ts:169`).

## Matrice FR / NFR / C

| Exigence | Preuve | Verdict |
|---|---|---|
| FR-001 profil du festivalier | `customer-profile.spec.ts:84,150` ; `tests_user_profile.sql` | OK |
| FR-002 profil du personnel | `staff-profile.spec.ts:63-106,223` ; `tests_user_profile_functions.sql` | OK |
| FR-003 champs et valeurs | `customer-profile.spec.ts:166-198` (date future, avant 1900, sexe hors liste) ; CHECK de `0126` | OK |
| FR-004 invitation non bloquante | `profile-reminder.test.tsx`, `shell.test.tsx` ; `customer-profile.spec.ts:78` (SC-002), `staff-profile.spec.ts:154` | OK |
| FR-005 téléphone par code | `customer-phone-change.spec.ts` (15 cas) ; `staff-phone-verification.spec.ts` ; `tests_user_profile_functions.sql` | OK |
| FR-006 suppression de la photo | `customer-profile.spec.ts:418` ; `staff-profile.spec.ts:331` ; `profile-photo-vault.spec.ts` | OK |
| FR-007 lecture par OPERATOR_ADMIN | `profile-support.spec.ts` ; `backoffice-isolation-cases/profile.cases.ts` | OK |
| FR-008 lecture par PLATFORM_ADMIN | `profile-support.spec.ts:257,379` | OK |
| FR-009 journal des lectures | `profile-support.spec.ts` (une ligne par lecture, `last_activity_at` non posé `:390`) | OK |
| FR-010 aucun autre lecteur | `profile-support.spec.ts:319` ; `x-roles-cases/profile.cases.ts` ; `roles.json` | OK |
| FR-011 statistiques | `audience-stats.spec.ts:113` ; `tests_user_profile_functions.sql` ; `audience.test.tsx:30` | OK |
| FR-012 masquage < 5 | `audience-stats.spec.ts:169` | OK |
| FR-013 anonymisation à l'échéance | `profile-purge.spec.ts:158,240,257` (394 j gardé, 396 j purgé, 30 j par juridiction) | OK, compte festivalier hors périmètre (OP-N328, m3) |
| FR-014 bracelet anonyme | `tests_user_profile.sql:163-168` (aucune colonne de média ou de portefeuille, clé étrangère vers `customer_identity`) | OK, preuve faible (schéma seul) |
| FR-015 écrans du back-office | `my-profile.test.tsx`, `support-profile.test.tsx`, `links.test.tsx`, `i18n-translations.test.ts` | OK |
| NFR-001 journaux | `no-profile-data-in-logs.spec.ts:62` | Partiel (m4 : personnel, sexe) |
| NFR-002 photo protégée | `profile-photo-vault.spec.ts`, `profile-photo-format.spec.ts`, `customer-profile.spec.ts:293-372` | OK |
| NFR-003 cloisonnement | `profile.cases.ts` (isolation), `x-roles-cases/profile.cases.ts`, `mission-k-strip.ts`, `tests_user_profile.sql:176` | OK |
| NFR-004 code borné | `customer-phone-change.spec.ts:231,364` ; `staff-phone-verification.spec.ts:177` | OK (plus strict que la spec, ADR-353) |
| NFR-005 rapidité | aucun test chronométré | **Non prouvé (M1)** |
| NFR-006 langues | `i18n-translations.test.ts`, `i18n-complete.test.ts` ; `language.ts` (`satisfies`) ; `sqlstate-map.spec.ts` | OK |
| C-001 ADR avant tout code | ADR-353 | OK |
| C-002 avis du juriste | OP-N327, bloque la production | OK (dette nommée) |
| C-003 ajouts seulement | `mission-k-strip.ts`, `contract-baseline.json`, `check.test.mjs` | OK |
| C-004 droit nouveau soumis au porteur | ADR-355, `roles.json`, cas `x-roles` ; fichiers à relire | OK (m1, m2 à compléter) |
| C-005 aucun faux en production | `profile-config.spec.ts`, `production-guard.spec.ts` | OK (M2 pour l'exposition de la clé) |
| C-006 contrôle d'âge hors de K | `PROMPTS-A-ENVOYER.md:1385-1407`, `PRD.md:363`, aucun code | OK |
| C-007 méthode commune | migrations `0126` et `0127`, CL083 à CL085, aucun `.sql` généré touché, mutations citées par les lots | OK |

## Écarts de sécurité ouverts (règle 4)

| Écart | POINTS_OUVERTS | ADR | Test qui échoue si la limite s'élargit | Report PROMPTS / PRD |
|---|---|---|---|---|
| Clé des photos dans la configuration du processus public (secret plus exposé) | OP-N326 (`:310`, `:4846`), bloque la production | ADR-354 (`DECISIONS_ADR.md:6708`), levée : mission d'hébergement, KMS | `profile-config.spec.ts` (démarrage refusé sans anneau, clé de test refusée), AAD liée au propriétaire (`profile-photo-vault.spec.ts`) ; **aucun test sur les processus qui reçoivent la clé (M2)** | `PRD.md:359-362` ; hébergement dans PROMPTS |
| Profil nominatif lisible par OPERATOR_ADMIN et PLATFORM_ADMIN (droit nouveau) | non applicable (décidé, pas une dette) | ADR-355 | `roles.json`, `x-roles-cases/profile.cases.ts`, `profile.cases.ts`, `profile-support.spec.ts:319` | `PRD.md:352` |
| Statistiques lues par OPERATOR_ADMIN en plus d'ORGANIZER_ADMIN ; `customer_id` de la recherche à OPERATOR_ADMIN | idem | ADR-355 points 4 et 5 | `audience-stats.spec.ts:195`, `search-customer.spec.ts` (E13) | `PRD.md` |
| Cinq routes du personnel hors de la garde d'idempotence RISK-2 | OP-N329 (`:313`, `:4873`), ne bloque pas la production | ADR-356 (`:6761`), levée : fonctions dédiées sous la transaction de la plateforme | `RISK2_EXCEPTIONS` (liste fermée de 5, `idempotency-guard.spec.ts:65-81`) | `PRD.md:361-362` |
| Anonymisation du compte festivalier (numéro, historique) non faite | OP-N328 (`:312`, `:4865`), bloque la production | ADR-353 « Hors décision » | **aucun (m3)** | `PRD.md:360` |
| Avis du juriste (sexe, photo, mineurs, durée) | OP-N327, bloque la production | ADR-353 | sans objet (condition de production) | `PRD.md:360` |
| Fonction DEFINER `customer_phone_apply` (droit nouveau d'écriture du numéro) | **aucun** | **aucun** | `tests_user_profile_functions.sql:648-665`, `tests_execute_grants.sql:159` | **aucun** (m1) |
| Fonctions `staff_*` : identité fournie par l'appelant, traversée de la RLS par la purge | **aucun** | **aucun** (commentaire `0127:10`) | `tests_user_profile_functions.sql` (droits, `search_path`) | `docs/06-docs-status.md:273` (dit « prévue ») (m2) |
| Clé des photos exigée par tous les processus | **aucun** | **aucun** (contredit ADR-354) | **aucun** | **aucun** (M2) |

Non consignés : les trois dernières lignes. M2 est la seule qui élargit réellement une exposition ; m1 et m2 sont des
droits étroits déjà bornés par des tests et des droits `EXECUTE`, mais la règle 3 demande une entrée et un ADR pour chaque
écart accepté. À soumettre au porteur avant de les classer.

## Fichiers à faire relire par une personne

- `packages/ledger-sql/migrations/0127_user_profile_functions.sql` : `customer_phone_apply` (`:308`), `staff_profile_put`
  (`:67`), `staff_phone_challenge_check` (`:158`), `purge_expired_profiles` (`:243`, traversée de la RLS), identité
  fournie par l'appelant (m2).
- `packages/ledger-sql/migrations/0126_user_profile.sql` (gardes `0126:107-180`, `app_user.phone_verified_at`, contrainte
  d'usage de `otp_challenge`) et `packages/ledger-sql/post-roles.sql` section 24 (`:1435-1469`).
- `apps/api/src/profile/vault/profile-photo-vault.ts` et `apps/api/src/config/config.ts` (`profileKeyring`) : clé, AAD,
  processus qui reçoivent l'anneau (M2).
- `apps/api/src/profile/support/profile-support.service.ts` et ses deux contrôleurs : droit nouveau sur des données
  personnelles, audit.
- `apps/api/src/profile/purge/profile-purge.worker.ts` : purge hors tenant.
- `apps/api/src/profile/phone/*.ts`, `apps/api/src/customer-auth/customer-auth.service.ts` (`requestPhoneChange`,
  liaison `subject_id`) : oracle des numéros, comptage des essais.
- `apps/api/src/profile/self/photo-body.ts` (corps lu avant l'authentification, m6) et
  `apps/back-office/src/server/bff/operations.ts` (16 opérations, plafond de 3 Mio sur deux).
- `apps/api/src/search/search.service.ts` (E13, m7), `tools/contract-stability/x-roles/roles.json`,
  `packages/contracts/openapi.yaml` (23 opérations).
- OP-N327 : avis écrit du juriste, hors code.

## Rétrospective

`kitty-specs/profil-utilisateur-01M9MNK0/retrospective.yaml` existe déjà (généré à la fusion, 13/12/2026 01:28). Lancer
`spec-kitty retrospect summary` (sous `LC_ALL=C LANG=C`) pour la synthèse. Leçons à y verser :

1. Deux rejets sur quatre (WP03/E9, WP06/E11-E12) étaient des renforcements décidés par l'orchestrateur à partir du
   compte rendu de l'implémenteur, pas des défauts : la boucle « signaler en note, corriger au cycle 1 » a bien marché.
2. Le rejet de WP07 (403 réel à la confirmation) n'a été vu que parce que le relecteur a rejoué avec les droits réels
   de `cashless_app` sur une base neuve ; un test d'API sous `cashless_owner` l'aurait laissé passer. À garder comme règle
   de relecture pour tout lot qui écrit une table dont le droit a été retiré.
3. La matrice d'acceptation a été remplie avant la fusion (M1 de la 14k n'est pas reproduit) mais elle ne couvre que les
   FR : prévoir NFR et C dès le gabarit.
4. Les anneaux de clés (`IBAN_KEYRING`, `SMTP_KEYRING`, `PROFILE_KEYRING`) sont tous exigés par `loadConfig`, donc par
   tous les processus : reprendre cela dans la mission d'hébergement (KMS) plutôt que d'écrire un nouvel ADR par clé.
5. Les gardes ajoutées après la fusion (`RISK2_EXCEPTIONS`, ADR-356) montrent qu'un test d'architecture (garde RISK-2)
   a détecté tard un écart de conception du plan (les fonctions `staff_*` hors de la transaction d'idempotence).

## Suites proposées (aucune faite : revue en lecture seule)

- M1 : compléter `acceptance-matrix.json` (NFR, C) à partir de la matrice ci-dessus ; mesurer NFR-005 ou le consigner.
- M2 : décision du porteur (anneau limité au processus public, ou phrase dans ADR-354/OP-N326 et test de la liste).
- m1, m2, m3 : une phrase d'ADR (ADR-353 ou 355) et une ligne de `POINTS_OUVERTS.md` ; test d'OP-N328 quand la mission
  qui la lève est fixée.

## Suites données (13/12/2026, orchestrateur)

- **Relecture humaine** des fichiers sensibles de K faite par le porteur le 13/12/2026 (« relecture faite »).
- **M2 corrigé** sur choix du porteur (« restreindre à l'API publique ») : l'anneau `PROFILE_KEYRING` n'est plus lu par
  `loadConfig` ; `profileKeyringSettings` n'est appelé que par `ProfileVaultModule`, importé par le seul `AppModule`
  (processus public). Garde `apps/api/test/unit/profile/vault/profile-keyring-scope.spec.ts`, rouge sur le code fusionné
  (2 cas sur 3), verte après correction. ADR-354 et OP-N326 complétés (portée resserrée).
- **m1 et m2 consignés** sur choix du porteur : ADR-357 et OP-N330 (identité de l'appelant fournie par l'API aux
  fonctions DEFINER de K, comme les `ops_*` ; tests de borne existants `tests_execute_grants.sql` et
  `tests_user_profile_functions.sql`), reportés dans `PRD.md` et `PROMPTS-A-ENVOYER.md`.
- **Non traités dans ce correctif** (non bloquants, gardés ouverts) : M1 (NFR-005 sans mesure), m3 (test de borne
  d'OP-N328), m4 (journaux du personnel), m5 à m9.
