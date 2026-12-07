# Interfaces entre lots — mission 14f (mise en place, argent, écrans du prestataire)

Fait foi entre les lots pour les noms, chemins, signatures, codes et la répartition des fichiers. En cas de doute :
contrat (`packages/contracts/openapi.yaml`) > ce fichier > `plan.md`.

Abréviations : `<A>` = `apps/back-office` ; `<P>` = `apps/api` ; `<M>` =
`kitty-specs/back-office-mise-en-place-argent-01M984P6` ; `<S>` = `<A>/src/app/[locale]/(staff)` ; `<D>` =
`docs/maquettes-backoffice-v2` (PNG dans `<D>/png/`, HTML dans `<D>/html/`).

## §0 Règles communes

1. **Contrat** : seul WP01 modifie `openapi.yaml`, `tools/contract-stability/**`, `packages/contracts/generated/**` et
   `<A>/src/generated/operation-roles.ts`. Ajouts rétrocompatibles seulement (§1). Aucun autre lot n'invente un champ.
2. **Back-office** : règles §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` (14e) reprises
   telles quelles : `useWrite` + `ReauthPrompt`/`WriteDialog`, `202` → `Banner` `gold` avec lien
   `/${locale}/approvals/${id}`, `violations` sous le champ, `RequireOperation` par page, composants et jetons de la
   14c, aucun `style`, `messages.{fr,en}.json` par fonctionnalité, `ObjectLabel` pour tout identifiant affiché,
   `useStaff().operatorId`, `useCursorList` + `LoadMore`. La clé d'idempotence est renouvelée après un refus 4xx
   définitif par `useWrite` lui-même (OP-N267 levé sur `main`) : ne rien recoder.
3. **Seul WP06** touche `<A>/src/server/bff/**`, `<A>/src/server/api-client.ts`, `<A>/src/lib/api/types.ts`. Une
   opération manquante se signale.
4. **Seul WP13** touche `<A>/src/lib/nav/**`, `<A>/src/i18n/common.{fr,en}.json`, `docs/DECISIONS_ADR.md`,
   `docs/POINTS_OUVERTS.md`, `<D>/carte-ecrans.md`, `<A>/e2e/**`.
5. **Secrets à affichage unique** (NFR-001) : code d'enrôlement, PIN d'un vendeur, mot de passe SMTP. Jamais dans
   une URL, `localStorage`/`sessionStorage`, la console, un journal, le cache TanStack Query (`gcTime: 0` ou état
   local seulement), ni réaffichés après fermeture. Champ PIN et mot de passe : `type="password"`,
   `autoComplete="new-password"`, vidés après envoi (réussi ou non). Un test par écran le prouve.
6. **Double clic** : bouton d'envoi désactivé pendant l'envoi (déjà fait par `useWrite` : vérifier, ne pas recoder).
7. **API** (`<P>`) : rôles par `TenantAccess.actor(req, ['OPERATOR_ADMIN'])` (`<P>/src/organization/tenant/tenant-access.ts`)
   et lectures par `TenantAccess.read` (transaction cloisonnée, RLS) ; `operator_id` du chemin contrôlé par
   `IdentityTenantContext` (`<P>/src/identity/identity-tenant-context.ts`) : autre prestataire → `404 NOT_FOUND`
   (jamais `403`). Erreurs au format `ProblemException` existant. Montants en unités mineures, entiers (`bigint` →
   `string` si le contrat le dit, sinon `number` sûr), devise toujours jointe.
8. **Tests API** : base Docker partagée, **en série** (`--runInBand`), jamais en tâche de fond ; lancer seulement
   les fichiers du lot. Voir la fiche commune.
9. **Fichiers** : seulement les `owned_files` du lot (§9) ; retouches hors carte autorisées **et seulement** celles
   listées au §9 bis. Lignes de 100 caractères au plus.

## §1 Contrat (WP01)

Cinq opérations, `x-roles: [OPERATOR_ADMIN]`, `x-process: public`, tag `Operators` (ou celui des opérations
`/operators/{operator_id}/…` voisines), paramètre `$ref: '#/components/parameters/OperatorId'`, réponses d'erreur
par les `$ref` existantes (`Unauthorized`, `Forbidden`, `NotFound`, `ValidationFailed`, `Conflict`,
`TooManyRequests` s'il existe ; sinon réponse `429` décrite comme les autres `Problem`).

| operationId | Méthode, chemin | Corps | Réponse succès |
|---|---|---|---|
| `getOperatorDashboard` | `GET /operators/{operator_id}/dashboard` | — | `200 OperatorDashboard` |
| `getOperatorAppLedger` | `GET /operators/{operator_id}/app-ledger` | — | `200 OperatorAppLedger` |
| `getOperatorEmailSettings` | `GET /operators/{operator_id}/email-settings` | — | `200 OperatorEmailSettings` ; `404 EMAIL_SETTINGS_NOT_SET` |
| `setOperatorEmailSettings` | `PUT /operators/{operator_id}/email-settings` | `OperatorEmailSettingsUpdate` | `200 OperatorEmailSettings` |
| `sendOperatorTestEmail` | `POST /operators/{operator_id}/email-settings/test` | aucun | `200 OperatorTestEmailResult` |

`setOperatorEmailSettings` et `sendOperatorTestEmail` : en-tête `Idempotency-Key` requis (même `$ref` que les
écritures existantes), réauthentification récente (décrire comme les écritures du personnel existantes,
`REAUTH_REQUIRED`). Codes : `setOperatorEmailSettings` `200, 400, 401, 403, 404, 422` ;
`sendOperatorTestEmail` `200, 401, 403, 404, 409 (SMTP_PASSWORD_MISSING, EMAIL_SETTINGS_NOT_SET,
RECIPIENT_MISSING), 422
(SMTP_HOST_NOT_ALLOWED), 429 (RATE_LIMITED)`. Les codes nouveaux s'ajoutent à l'énumération des codes d'erreur
s'il en existe une (ajout `enum-value`), avec la même décision.

### Schémas (`additionalProperties: false` partout ; montants `MinorAmount` / `Currency` existants si présents)

- `OperatorDashboard` : `generated_at` (Timestamp) ; `events_live` (int) ; `organizers_live` (int) ;
  `topups_today` : tableau `{currency, total, app}` ; `devices` : `{online, offline}` (int) ;
  `payouts_to_process` : `{to_validate, to_pay}` (int) ; `alerts` : tableau
  `{kind: enum[APP_TOPUP_TO_REFUND, EVENT_ENDED_STILL_LIVE], count, event_id: uuid|null}` ;
  `live_events` : tableau `{event_id, name, organizer_id, organizer_name, ends_at, currency, topups_today,
  topups_today_app, open_anomalies}`.
- `OperatorAppLedger` : `generated_at` ; `customer_app_mode` (enum §4) ; `by_method` : tableau `{method:
  enum[WAVE, ORANGE_MONEY, CARD], currency, succeeded_amount, count}` ; `by_event` : tableau `{event_id, name,
  status (EventStatus), currency, succeeded_amount, pending_amount}` ; `to_refund` : `{total: [{currency, amount}],
  count, items: [{anomaly_id, topup_id, event_id, method, currency, amount, confirmed_at, phone_masked, failure_reason}]}`
  (`items` limité à 100, les plus récents ; `count` = total réel).
- `OperatorEmailSettings` : `from_address` (email), `display_name` (≤ 100, `pattern: '^[^\r\n]*$'`), `smtp_host`
  (hostname ≤ 253), `smtp_port` (enum 25, 465, 587, 2525), `smtp_username` (≤ 254), `password_set` (bool),
  `password_set_at` (Timestamp|null), `last_test` (`{tested_at, ok, failure_code|null}` | null), `updated_at`.
  **Aucune propriété de mot de passe.**
- `OperatorEmailSettingsUpdate` : mêmes champs modifiables (requis : `from_address`, `display_name`, `smtp_host`,
  `smtp_port`, `smtp_username`) + `password` (`writeOnly: true`, 1 à 256, facultatif ; absent = conservé).
- `OperatorTestEmailResult` : `ok` (bool), `failure_code` (enum `AUTH_FAILED`, `CONNECTION_FAILED`,
  `TLS_REQUIRED`, `TIMEOUT`, `ADDRESS_REFUSED`, ou null), `tested_at`, `recipient_masked` (ex. `a•••@exemple.sn`).

### Inscriptions

`tools/contract-stability/x-roles/roles.json` (5 entrées, `source` = ligne du contrat, note « 14f, ADR-321 ») puis
`node tools/contract-stability/x-roles/apply.mjs` ; `contract-baseline.json` : une entrée par pointeur ajouté
(`path`, `schema`, `extension`, `enum-value`), empreinte par `subtreeHash` ; paragraphe ajouté à `_comment` :
« Mission 14f (back-office du prestataire) : cinq opérations … Décision du porteur : 07/12/2026 ADR-321 ». Le
message du commit contient aussi `Décision du porteur : 07/12/2026 ADR-321`. Régénérer
`npm run generate -w @cashless/contracts` (et `generate:dart`) puis `npm run gen:roles -w @cashless/back-office`.

**Rouge attendu entre WP01 et WP05** : `x-roles-matrix.spec.ts` signale « route non servie » pour les opérations
dont le contrôleur n'existe pas encore. WP01 écrit le fichier de cas
`<P>/test/integration/end-to-end/x-roles-cases/operator-console.cases.ts` (5 cas, inscrits dans `registry.ts`) ; la
matrice redevient verte à la fin de WP05. Toute autre rougeur est une faute.

## §2 `customer_app_mode` (WP02)

- `<P>/src/configuration/settings-catalog.ts` : `{ key: 'customer_app_mode', storage: { kind: 'SETTINGS' }, levels:
  ['OPERATOR'], type: { kind: 'enum', values: CUSTOMER_APP_MODES }, setBy: 'OPERATOR_ADMIN', default: 'NONE',
  resolved: true }`. `export const CUSTOMER_APP_MODES = ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'] as
  const`.
- `<P>/src/configuration/customer-app-mode.ts` (nouveau) :
  - `allowedAppModes(rules: unknown): readonly CustomerAppMode[]` : lit `rules.app_modes_allowed` (tableau de
    valeurs connues) ; absent, mal formé ou vide → `['NONE']`.
  - `effectiveAppMode(chosen: CustomerAppMode, allowed: readonly CustomerAppMode[], production: boolean):
    CustomerAppMode` : en production → `'NONE'` ; sinon `chosen` s'il est dans `allowed`, sinon le plus permissif
    de `allowed` inférieur à `chosen` dans l'ordre `NONE < MEDIA_TOPUP < MEDIA_TOPUP_QR` (`APP_WALLET` : seulement
    s'il est dans `allowed`, sinon `MEDIA_TOPUP_QR` s'il est permis, etc.), à défaut `'NONE'`.
  - `assertAppModeWritable(value, production)` : en production, `value !== 'NONE'` → `422 VALIDATION_FAILED`
    (`violations: [{field: 'settings.customer_app_mode', code: 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION'}]`). Branché dans
    la validation de `createOperatorConfigVersion` (`bounds-validator.ts` ou le service appelant, au plus près).
- `production` = le drapeau de production existant de la configuration (celui de `assertNoFakeInProduction`).
- Aucune lecture du mode ailleurs (contrôles d'usage : mission H).

## §3 Lectures du prestataire (WP03)

- Module `<P>/src/operator-console/` : `operator-console.module.ts`, `operator-dashboard.controller.ts`,
  `operator-dashboard.service.ts`, `operator-app-ledger.controller.ts`, `operator-app-ledger.service.ts`,
  `operator-console.sql.ts` (requêtes). Enregistré dans `<P>/src/app.module.ts`.
- Une transaction de lecture par appel, requêtes SQL paramétrées sur les tables existantes, cloisonnées par RLS **et**
  par `WHERE operator_id = $1` explicite :
  - événements `LIVE` : `event.status = 'LIVE'` ; organisateurs distincts ;
  - achats du jour : `psp_topup` `status = 'SUCCEEDED'` et `succeeded_at` dans le jour local
    (`(succeeded_at AT TIME ZONE e.timezone)::date = (now() AT TIME ZONE e.timezone)::date`), plus les recharges
    espèces du jour (`journal_transaction` `type = 'TOPUP_CASH'`, même jour local) dans `total` ; `app` = part
    `requested_by_kind = 'CUSTOMER'` ;
  - terminaux : `device.status = 'ACTIVE'` des événements `LIVE` ; en ligne si `last_seen_at >= now() - 3 *
    heartbeat_seconds` (valeur résolue de l'événement : colonne `event.heartbeat_seconds`, défaut 60) ;
  - versements : `to_validate` = parties dont le disponible de `party_position` > 0 sur les événements du
    prestataire (réutiliser `<P>/src/payouts/entitlements.ts` si possible), `to_pay` = `payout.status = 'INITIATED'` ;
  - alertes : `APP_TOPUP_TO_REFUND` = anomalies `PSP_TOPUP_NOT_CREDITED` `OPEN` liées à un `psp_topup`
    `requested_by_kind = 'CUSTOMER'` (une ligne, `event_id` null) ; `EVENT_ENDED_STILL_LIVE` = une ligne par
    événement `LIVE` avec `ends_at < now()` (`count` = 1) ;
  - `open_anomalies` par événement : anomalies `OPEN`.
- Grand livre : même module ; `phone_masked` = indicatif + 2 chiffres + `•••` + 4 derniers en groupes (format de la
  maquette) ; aucun autre champ personnel ; `customer_app_mode` = valeur choisie au niveau `OPERATOR` (défaut `NONE`), forcée à `NONE` en production.
- Isolation : nouveau `<P>/test/integration/end-to-end/operator-console-isolation.spec.ts` + dossier
  `operator-console-isolation-cases/` (`registry.ts` + un fichier par lot) : prestataire B → `404` sur les 5
  opérations, aucune donnée de B dans les réponses de A ; garde de liste à 5 opérations, « non servie » sautée et
  nommée (comme `backoffice-isolation.spec.ts`).

## §4 Compte d'envoi (WP04)

- Migration `packages/ledger-sql/migrations/0111_operator_email_settings.sql` (table de `data-model.md` §1, RLS
  `operator_id = current_operator()` comme les tables voisines, `FORCE ROW LEVEL SECURITY` si c'est la convention) ;
  droits dans `packages/ledger-sql/post-roles.sql` (`SELECT, INSERT, UPDATE` à `cashless_app`) ; aucun `.sql`
  généré touché. Test pgTAP ou d'intégration : CHECK `enc:v1:%`, CHECK port, CHECK nom sans retour à la ligne,
  isolation RLS.
- Coffre `<P>/src/operator-settings/smtp-vault.ts`, calqué sur `<P>/src/common/iban-vault.ts` :
  `sealSmtpPassword(operatorId, plain): string`, `openSmtpPassword(operatorId, sealed): Buffer` (appelant met à
  zéro), AAD `CASHLESS/SMTP/v1|<operator_id>`, anneau `SMTP_KEYRING` (`kid:base64(32 o)[,…]`) et `SMTP_ACTIVE_KID`
  lus par `<P>/src/config/config.ts` (même parseur que les IBAN, factorisé si simple, sinon dupliqué). Production sans
  anneau valide → démarrage refusé (même mécanisme que `IBAN_KEYRING`), testé. **Aucun import de `<P>/src/kms/`**
  (test de borne : lecture du fichier source).
- `<P>/src/operator-settings/` : `operator-settings.module.ts` (enregistré dans `app.module.ts`),
  `email-settings.controller.ts` (GET, PUT), `email-settings.service.ts`, `email-settings.repository.ts`.
  `PUT` : réauthentification récente et idempotence par les décorateurs/intercepteurs existants des écritures du
  personnel ; `password` absent → conservé ; premier enregistrement sans mot de passe → `password_sealed` NULL. Audit
  `OPERATOR_EMAIL_SETTINGS_UPDATED` (champs changés nommés, `password: 'changed'` au plus, jamais la valeur).
  `GET` : mot de passe jamais lu par la requête (`SELECT` explicite sans `password_sealed`).
- Le corps de la requête `PUT` ne doit apparaître dans aucun journal : vérifier le journal des requêtes de l'API
  (masquage de `password` si le corps est journalisé), testé.

## §5 Essai SMTP (WP05)

- `<P>/src/operator-settings/mail/` : `mail-sender.port.ts` (`MAIL_SENDER` jeton ; `interface MailSender {
  readonly isFake: boolean; readonly service: 'mail.smtp'; send(input: TestMailInput): Promise<TestMailOutcome> }`),
  `smtp-mail-sender.ts` (nodemailer, `isFake = false`), `fake-mail-sender.ts` (`isFake = true`, résultats
  programmables), `smtp-host-guard.ts`, `test-email.controller.ts`, `test-email.service.ts`, `mail.module.ts`
  (importé par `operator-settings.module.ts`).
- `TestMailInput = { host: string; ip: string; port: 25|465|587|2525; username: string; password: Buffer; from:
  string; displayName: string; to: string }` ; `TestMailOutcome = { ok: true } | { ok: false; code: FailureCode }`.
- nodemailer : `createTransport({ host: ip, port, secure: port === 465, requireTLS: port !== 465, tls: { servername:
  host, rejectUnauthorized: true }, auth: { user, pass }, connectionTimeout: 10000, greetingTimeout: 10000,
  socketTimeout: 10000, logger: false, debug: false })`, `transporter.close()` en `finally`, mot de passe mis à zéro.
  Correspondance des erreurs nodemailer (`EAUTH` → `AUTH_FAILED`, `ETIMEDOUT` → `TIMEOUT`, `ESOCKET`/`ECONNECTION` →
  `CONNECTION_FAILED`, refus STARTTLS → `TLS_REQUIRED`, `EENVELOPE` → `ADDRESS_REFUSED`, autre → `CONNECTION_FAILED`).
  Le texte d'erreur du serveur n'est jamais renvoyé ni journalisé.
- `smtp-host-guard.ts` : `resolveAllowedSmtpAddress(host): Promise<string>` : `dns.lookup(host, { all: true })` ;
  refus (`422 SMTP_HOST_NOT_ALLOWED`) si **une** adresse est privée, de bouclage, lien local, CGNAT `100.64/10`,
  multidiffusion, non spécifiée, `0.0.0.0/8`, IPv6 ULA `fc00::/7`, lien local `fe80::/10`, IPv4 mappée vers une
  adresse refusée, ou si `host` est une adresse IP littérale refusée ; renvoie la première adresse admise (connexion
  à cette IP, nom gardé pour SNI). Liste des plages dans une constante testée cas par cas.
- Service : lit les réglages (aucun → `409 EMAIL_SETTINGS_NOT_SET`), mot de passe absent → `409
  SMTP_PASSWORD_MISSING` ; destinataire = e-mail de la personne connectée (`app_user.email` ; absent → `409
  RECIPIENT_MISSING`), limite 5 essais / 10 min / prestataire (compteur en base ou mémoire du
  processus ; mémoire acceptée en V1, noté) → `429 RATE_LIMITED` ; enregistre `last_test_*` ; audit
  `OPERATOR_TEST_EMAIL_SENT` (`ok`, `failure_code`).
- Service externe : `'mail.smtp'` ajouté à `EXTERNAL_SERVICES` (`<P>/src/external-services/services.ts`) ; le
  fournisseur réel ou faux est passé à `assertNoFakeInProduction` dans `<P>/src/processes/bootstrap.ts` ; tests :
  faux refusé en production, réel non listé refusé en production (`processes.spec.ts`,
  `production-enabled.spec.ts` inchangé pour la liste vide). En développement et en test : faux par défaut,
  réel si `MAIL_SMTP_REAL=1`
  (lu par `config.ts` sous le nom `mailSmtpReal: boolean`, **ajouté par WP04** avec l'anneau).
- Dépendance : `nodemailer` version exacte (dernière stable, sans `^`), `@types/nodemailer` en dev, dans
  `<P>/package.json` seulement ; contrôles de `research.md` R5 rendus dans la note du lot.

## §6 Relais (WP06)

`contracts/bff-operations.md` fait foi : 26 existantes + 5 nouvelles, borne 88 → 119. `setOperatorEmailSettings` :
`method: 'POST'`, `upstream: 'PUT'`. Journal du relais (`<A>/src/server/bff/log.ts`) : corps jamais journalisé pour
toute opération ; vérifier, et ajouter un test qui prouve qu'aucun corps de `createDeviceEnrollmentCode`,
`setVendorPin`, `setOperatorEmailSettings` n'apparaît dans le journal (requête et réponse). Validation des paramètres
de chemin comme l'existant (uuid ; `party_kind` contre son énumération). `exportPayoutBatch` et `exportAccounting` :
réponse non JSON possible (CSV) : suivre le traitement existant des exports (`csv-download.tsx`, finance) ; si le
relais ne le permet pas, le dire.

## §7 Écrans (WP07 à WP12)

Routes (toutes sous `<S>`), opérations de garde (`RequireOperation`) :

| Écran | Route | Garde |
|---|---|---|
| ORG-06/07 | `events/[eventId]/merchants` (liste + dialogue d'ajout) | `listParticipations` |
| ORG-08 | `events/[eventId]/merchants/[participationId]` (points de vente, catalogue) | `listPointsOfSale` |
| ORG-09/10 | `devices` (action « Code d'enrôlement ») + `devices/enrollment-codes` | `listDeviceEnrollmentCodes` |
| ORG-11/12 | `staff` (liste, création, rôles) | `listUsers` |
| ORG-13 | `media/batches`, `media/batches/[batchId]` | `listMediaBatches` |
| MCH-04/05 | `vendors` | `listVendors` |
| ORG-16 | `anomalies/[anomalyId]` | `listAnomalies` |
| ORG-18, OPE-09 | onglet Versements de `finance/[eventId]` (actions) + `payouts` (vue prestataire) | `listPayouts` |
| ORG-19 | onglets Relevé et Export de `finance/[eventId]` | `getPartyStatement` |
| SUP-09 | `finance/[eventId]/cash/[cashSessionId]` (action « Fermer ») | `getCashSession` |
| COM-04/05 | `approvals`, `approvals/[approvalRequestId]` | `listApprovalRequests` |
| OPE-07 | `events/[eventId]/settings` (rôle-dépendant) | `getResolvedEventConfig` |
| OPE-06 | `app-mode` | `listOperatorConfigVersions` |
| OPE-01 | `dashboard` | `getOperatorDashboard` |
| OPE-11 | `preferences` (onglet E-mails seul) | `getOperatorEmailSettings` |
| OPE-12 | `app-ledger` | `getOperatorAppLedger` |

Règles particulières :
- **Enrôlement** : `createDeviceEnrollmentCode` rejouée = refus de l'API ; après une erreur réseau ou 5xx, ne pas
  renvoyer : message « code peut-être créé et perdu, créez-en un autre ». Le code s'affiche dans un dialogue avec
  « J'ai noté le code » ; à la fermeture, il est effacé de l'état. `personal_phone` sans défaut (choix explicite) ;
  `true` impose `app_mode = KEYPAD_TPE`.
- **Personnel** : aucun code d'activation (contrat) ; texte d'aide « le code d'activation viendra avec la connexion
  du personnel ». Nom d'affichage seulement dans les listes, pas d'e-mail ni de téléphone hors de la fiche.
- **SUP-09** : « Fermer la session » sans saisie ; visible si `can('closeCashSession')` ; `409` → « session non
  comptée ou déjà fermée » ; `403` → « le superviseur qui ferme ne doit pas avoir compté » ; écart lu de la
  `CashSession` rendue.
- **OPE-07** : la page des réglages devient accessible à `OPERATOR_ADMIN` ; éditables = clés du rôle connecté
  (`ORGANIZER_KEYS` ou `OPERATOR_KEYS` de `features/event-settings/diff.ts`), les autres en lecture ; un envoi = les
  clés changées d'un seul rôle ; `status` jamais ; `OrganizerOnly` remplacé sur cette page par une garde « organisateur
  ou prestataire ». Les champs de la maquette absents d'`EventUpdate` (inactivité d'un caissier, durée d'une
  session) ne sont pas ajoutés.
- **OPE-06** : quatre cartes radio ; valeur courante = dernière version du niveau `OPERATOR`
  (`listOperatorConfigVersions`), envoi `createOperatorConfigVersion` avec **le contenu complet du niveau** (toutes
  les clés existantes reprises + `customer_app_mode`) ; `422` `APP_MODE_NOT_ALLOWED_IN_PRODUCTION` sous le choix ;
  bandeau `info` « Ce réglage n'a pas encore d'effet : les contrôles arrivent avec la mission H ». Moyens de
  paiement : lien vers l'écran PSP existant.
- **OPE-11** : mot de passe en écriture seule (§0.5) ; « Enregistré le … » ; champ vide → non envoyé ; essai :
  résultat lisible par `failure_code`, jamais d'autre détail ; `404 EMAIL_SETTINGS_NOT_SET` → formulaire vide avec
  « aucun compte d'envoi réglé ».
- **OPE-01 et OPE-12** : `KeyFigures`, `Table`, `Money` ; états vides lisibles ; aucun calcul d'argent local (sommes
  affichées telles que rendues) ; OPE-12 sans aucun bouton d'action, bandeau « liaisons et remboursements notés :
  mission H ».

## §8 Consignation (WP13)

ADR-321 (ajouts au contrat 14f), ADR-322 (anneau `SMTP_KEYRING`, écart accepté, DM `01M985VDHS3K4H731M0WV60XRA`),
ADR-323 (`nodemailer`, service `mail.smtp`, garde anti-SSRF), ADR-324 (`customer_app_mode` avancé de H, `NONE` en
production), ADR-325 (indicateurs approchés, grand livre partiel). Points ouverts à partir de OP-N271 : anneau →
KMS (hébergement, bloque la production), mode de l'app sans contrôle d'usage (H), OPE-12 partiel (H), ORG-12 sans
code d'activation (E), limite d'essais en mémoire du processus, alertes de retard de règlement (G), restes signalés
par les relectures. Vérifier les numéros libres au moment d'écrire (une autre mission a pu en prendre).

## §9 Répartition des fichiers

| Lot | Fichiers |
|---|---|
| WP01 | `packages/contracts/openapi.yaml`, `packages/contracts/generated/**`, `packages/contracts/dart/**`, `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`, `<A>/src/generated/operation-roles.ts`, `<P>/test/integration/end-to-end/x-roles-cases/operator-console.cases.ts`, `<P>/test/integration/end-to-end/x-roles-cases/registry.ts` |
| WP02 | `<P>/src/configuration/settings-catalog.ts`, `<P>/src/configuration/customer-app-mode.ts`, `<P>/src/configuration/bounds-validator.ts`, `<P>/test/unit/configuration/customer-app-mode.spec.ts`, `<P>/test/integration/configuration/customer-app-mode.spec.ts` |
| WP03 | `<P>/src/operator-console/**`, `<P>/src/app.module.ts`, `<P>/test/unit/operator-console/**`, `<P>/test/integration/operator-console/**`, `<P>/test/integration/end-to-end/operator-console-isolation.spec.ts`, `<P>/test/integration/end-to-end/operator-console-isolation-cases/registry.ts`, `<P>/test/integration/end-to-end/operator-console-isolation-cases/reads.cases.ts` |
| WP04 | `packages/ledger-sql/migrations/0111_operator_email_settings.sql`, `packages/ledger-sql/post-roles.sql`, `<P>/src/operator-settings/*.ts` (hors `mail/`), `<P>/src/config/config.ts`, `<P>/test/unit/operator-settings/smtp-vault.spec.ts`, `<P>/test/integration/operator-settings/email-settings.spec.ts`, `<P>/test/integration/end-to-end/operator-console-isolation-cases/email-settings.cases.ts` |
| WP05 | `<P>/src/operator-settings/mail/**`, `<P>/src/external-services/services.ts`, `<P>/src/processes/bootstrap.ts`, `<P>/package.json`, `package-lock.json`, `<P>/test/unit/operator-settings/mail/**`, `<P>/test/integration/operator-settings/test-email.spec.ts`, `<P>/test/unit/processes.spec.ts`, `<P>/test/integration/end-to-end/operator-console-isolation-cases/test-email.cases.ts`, `docs/08-pile-logicielle.md` |
| WP06 | `<A>/src/server/bff/**`, `<A>/src/server/api-client.ts`, `<A>/src/lib/api/types.ts`, `<A>/test/server/bff/**` |
| WP07 | `<A>/src/features/merchants/**`, `<S>/events/[eventId]/merchants/**`, `<A>/test/ui/merchants/**` |
| WP08 | `<A>/src/features/enrollment/**`, `<A>/src/features/staff/**`, `<A>/src/features/devices/devices-screen.tsx`, `<S>/devices/enrollment-codes/**`, `<S>/staff/**`, `<A>/test/ui/enrollment/**`, `<A>/test/ui/staff/**` |
| WP09 | `<A>/src/features/media-batches/**`, `<A>/src/features/vendors/**`, `<S>/media/batches/**`, `<S>/vendors/**`, `<A>/test/ui/media-batches/**`, `<A>/test/ui/vendors/**` |
| WP10 | `<A>/src/features/finance/**`, `<A>/src/features/anomalies/**`, `<A>/src/features/payouts/**`, `<S>/finance/**`, `<S>/anomalies/[anomalyId]/**`, `<S>/payouts/**`, `<A>/test/ui/finance/**`, `<A>/test/ui/anomalies/**`, `<A>/test/ui/payouts/**` |
| WP11 | `<A>/src/features/approvals/**`, `<A>/src/features/event-settings/**`, `<A>/src/features/app-mode/**`, `<S>/approvals/**`, `<S>/events/[eventId]/settings/**`, `<S>/app-mode/**`, `<A>/test/ui/approvals/**`, `<A>/test/ui/event-settings/**`, `<A>/test/ui/app-mode/**` |
| WP12 | `<A>/src/features/operator-dashboard/**`, `<A>/src/features/operator-preferences/**`, `<A>/src/features/app-ledger/**`, `<S>/dashboard/**`, `<S>/preferences/**`, `<S>/app-ledger/**`, `<A>/test/ui/operator-dashboard/**`, `<A>/test/ui/operator-preferences/**`, `<A>/test/ui/app-ledger/**` |
| WP13 | `<A>/src/lib/nav/**`, `<A>/src/i18n/common.{fr,en}.json`, `<A>/test/ui/nav/**`, `<A>/test/ui/shell/**`, `<A>/e2e/**`, `<D>/carte-ecrans.md`, `<D>/captures-14f/**`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `<P>/test/integration/invariants-cloture/consignation.spec.ts` |

### §9 bis Retouches hors carte admises (une ligne de justification dans la note)

- WP04 et WP05 : une ligne d'import dans `<P>/src/app.module.ts` (WP04 seulement) et une ligne dans
  `operator-console-isolation-cases/registry.ts` (WP04, WP05).
- WP05 : `<P>/src/operator-settings/operator-settings.module.ts` (import de `MailModule`).
- WP08 : `<S>/devices/page.tsx` si l'action doit y être montée.
- WP02 : le service d'écriture des versions de configuration, au point d'appel de `assertAppModeWritable`, si
  `bounds-validator.ts` ne convient pas.
- Tout lot d'écran : `<A>/src/i18n/common.*.json` **non** (demander à WP13 par la note).
