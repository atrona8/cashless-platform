# Notes d'architecture : mission back-office-mise-en-place-argent-01M984P6

> État : **implémentée, revue terminée (13 lots approuvés le 07/12/2026), acceptation et fusion à venir, non mergée** (mission 14f). Recalé sur le code de la lane m le 07/12/2026. Sources : `plan.md`, `research.md` R1 à R7, `data-model.md`, `contracts/api-additions.md`, `contracts/bff-operations.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, réalisé) : liste fermée du relais portée de **88 à 119 opérations** (26 existantes du contrat et 5 nouvelles ; `setOperatorEmailSettings` reçue en `POST`, transmise en `PUT` par la propriété `upstream`) ; écrans (`features/merchants`, `points-of-sale`, `enrollment`, `staff`, `media`, `payouts`, `statements`, `cash-sessions`, `vendors`, `operator-dashboard`, `operator-preferences`, `app-ledger`, etc.) ; le relais ne journalise aucun corps pour `createDeviceEnrollmentCode`, `setVendorPin`, `setOperatorEmailSettings`.
- **API centrale** (`apps/api`, modifiée, réalisé) : **5 opérations nouvelles** sous `/operators/{operator_id}/…`, `x-roles: [OPERATOR_ADMIN]`, processus `public` : `getOperatorDashboard`, `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail`, `getOperatorAppLedger` ; modules `operator-dashboard`, `operator-settings`, `app-ledger` ; clé `customer_app_mode` dans `settings-catalog.ts` (niveau `OPERATOR`, défaut `NONE`).
- **Base PostgreSQL** : table `operator_email_settings` (migration `0111`, RLS par prestataire, droits dans `post-roles.sql`), mot de passe scellé `enc:v1:<kid>:…`.
- **Anneau de clés `SMTP_KEYRING`** (dans le processus public, calqué sur `iban-vault.ts`) : AES-256-GCM, AAD `CASHLESS/SMTP/v1|<operator_id>`, **aucun droit KMS ajouté au processus public**.
- **Système externe nouveau (réalisé, jamais essayé contre un vrai serveur)** : serveur SMTP du prestataire (service `mail.smtp`, adaptateur `nodemailer`, faux pour les tests, refus du faux en production).
- Dépendance nouvelle : `nodemailer`, API seulement, version exacte épinglée (ADR-323).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Mot de passe SMTP scellé par un anneau de clés applicatif, pas par le KMS (DM `01M985VDHS3K4H731M0WV60XRA`, **écart de sécurité accepté par le porteur**) | le processus public ne porte volontairement aucun port KMS ; précédent relu (IBAN) | droit KMS au processus public (élargit un droit) ; processus d'envoi dédié (trop long) |
| Garde anti-SSRF de l'essai : résolution DNS, refus des adresses privées, connexion à l'IP vérifiée, ports 25, 465, 587, 2525, TLS exigé, destinataire imposé, 5 essais par 10 min | l'API se connecte à un hôte saisi par le prestataire (R6) | essai sans garde |
| Grand livre de l'app partiel (DM `01M985VN2K87QJVVQV7B0BMMCC`) | aucun grand livre `APP` ni liaison avant la mission H | reporter l'écran à H |
| `customer_app_mode` ajouté au catalogue maintenant, `NONE` seul en production (DM `01M985VWF4Z94YNTKVV65W04TC`) | plafond lu dans `jurisdiction_profile.rules.app_modes_allowed` ; contrôles d'usage à H | reporter à H |
| Indicateurs du tableau de bord : en ligne = vu depuis 3 × `heartbeat_seconds` ; alertes limitées à l'existant (DM `01M985W3Z1309G6ZHEKQEPB4WK`) | pas de seuil ni d'alerte de retard au code | alertes de retard de règlement (mission G) |
| `nodemailer` version exacte, ADR avec contrôles de chaîne d'approvisionnement (DM `01M98581WGBCSABW4DB0RB43B3`) | DIRECTIVE_051 | client SMTP écrit à la main ; service d'envoi HTTP |
| Relais étendu de 31 opérations, liste fermée bornée par test (88 à 119) | seule porte du navigateur ; l'API reste seule juge | relais générique par motif |
| Code d'enrôlement jamais rejoué : après une erreur réseau, « code perdu, en créer un autre » (R7) | route `transient`, un rejeu ne renvoie pas le code | relance automatique |

## Réalisé : écarts entre le plan et l'implémentation

- **Garde de réauthentification côté API** (renforcement, décision du porteur du 07/12/2026, ADR-321) : `RecentAuthGuard` / `@RequireRecentAuth()` (`identity/recent-auth.guard.ts`, lecture d'`auth_time` dans `oidc-verifier.ts`) sur `setOperatorEmailSettings` et `sendOperatorTestEmail`, avant l'idempotence ; `REAUTH_REQUIRED` ajouté à `ProblemCode` et réponse `401` au contrat (base de stabilité, types générés) ; le relais garde la session sur ce 401.
- **Contrat** : 4 codes `EMAIL_SETTINGS_NOT_SET`, `SMTP_PASSWORD_MISSING`, `RECIPIENT_MISSING`, `SMTP_HOST_NOT_ALLOWED` ajoutés ; `exportPayoutBatch` relayé en `csv: true` ; `closeCashSession` par la voie `humanBearer` sans corps. Relais à 119 opérations, conforme au plan.
- **Module `operator-console`** (tableau de bord et grand livre, `operator-console.sql.ts`, `phone-mask.ts`) à la place des noms `operator-dashboard` et `app-ledger` du plan.
- **Retouches hors carte admises** : `config-versions.service.ts` (drapeau de production de `customer_app_mode`) ; `media-isolation`, `payment-isolation` et `configuration-isolation` excluent les cinq opérations du prestataire (`OPERATOR_CONSOLE_OPERATIONS`).
- **ADR-321 à 325 et OP-N271 à N285** consignés dans la lane m (arrivent par la consolidation). Aucun écart de sécurité silencieux.
- **`auth_time` vérifié en vrai** le 07/12/2026 sur le Keycloak de démo (`tools/keycloak/verifier-auth-time.sh`, étendu au jeton d'accès) ; l'enregistrement de bout en bout par le back-office reste à prouver (OP-N285, à lever après la fusion ; la ligne de la lane m dit encore « non faite »).
- **Écarts de sécurité réalisés, tous acceptés et nommés** : anneau `SMTP_KEYRING` sans KMS (OP-N271, ADR-322, bloque l'hébergement) ; limite d'essais en mémoire (OP-N275) ; garde SSRF incomplète (OP-N278, à lever avant d'activer `mail.smtp`) ; écritures du personnel gardées au relais seul (OP-N277) ; `mail.smtp` non essayé (OP-N279, bloque la production). Tests de borne et refus du faux en production présents.
- **Fichiers à faire relire par une personne** (OP-N280) : `smtp-vault.ts`, `0111_operator_email_settings.sql`, `post-roles.sql` §19, parseur `SMTP_KEYRING` de `config.ts`, `smtp-host-guard.ts`, `smtp-mail-sender.ts`, `recent-auth.guard.ts`, `oidc-verifier.ts`, `customer-app-mode.ts`, `config-versions.service.ts`, `operator-console.sql.ts`, `phone-mask.ts`, `operations.ts`, `log.ts`, route du relais, `contract-baseline.json`, `enrollment-dialog.tsx`, `role-scope.ts`, `pin-dialog.tsx`, `batch-request-dialog.tsx`, `email-settings-form.tsx`, `app-mode-screen.tsx`, `diff.ts`.

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026) : état au plan

**Un écart, soumis et accepté avant le code** : anneau de clés `SMTP_KEYRING` au lieu du KMS (DM `01M985VDHS3K4H731M0WV60XRA`) ; risque accepté : clé dans la configuration du processus, lisible par qui lit l'environnement. **OP-N271 et ADR-322 écrits (lane m)**, avec test de borne (le module ne doit importer aucun port KMS ; un mot de passe non scellé écrit fait échouer un test) et report à la mission d'hébergement. **Renforcements** (consignés) : garde anti-SSRF, TLS obligatoire, destinataire imposé, limite de débit. **Aucun faux en production** : faux client SMTP, anneau absent et `customer_app_mode` ≠ `NONE` refusés, un test par refus.

**Contradictions spec / contrat signalées au plan (le contrat prime)** : SUP-09 (`closeCashSession` n'a pas de corps : l'écran ne saisit aucun montant) ; ORG-12 (`createUser` ne rend aucun code d'activation, écran « partiel », mission E) ; mode de l'app réglé au niveau du prestataire et non par événement (mission H).

**Fichiers à faire relire par une personne** : `apps/api/src/operator-settings/**` (scellement, SSRF), migration `0111` et `post-roles.sql`, `apps/api/src/configuration/settings-catalog.ts`, `apps/back-office/src/server/bff/operations.ts` et `validate.ts`. L'agent qui écrit le code ne vaut pas relecture indépendante.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » et « API centrale », table « Décisions notables » ; `docs/03-context-diagram.md` (serveur SMTP du prestataire) ; `docs/07-api-reference.md` (5 routes) ; `docs/08-pile-logicielle.md` (`nodemailer`) ; `docs/09-class-diagram.md` (`operator_email_settings`).

## Nécessaire pour cette mission ? Oui : un système externe, une table, une dépendance, 5 routes, une garde d'API et des écarts de sécurité acceptés apparaissent ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui, recalé sur l'implémentation (07/12/2026) ; vue C4 non redessinée (aucun conteneur nouveau) ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
