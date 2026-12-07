# Notes d'architecture : mission back-office-mise-en-place-argent-01M984P6

> État : **plan finalisé le 07/12/2026, prévu, non implémenté, rien n'est codé** (mission 14f). Sources : `plan.md`, `research.md` R1 à R7, `data-model.md`, `contracts/api-additions.md`, `contracts/bff-operations.md`.

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office web** (`apps/back-office`, modifié, prévu) : liste fermée du relais portée de **88 à 119 opérations** (26 existantes du contrat et 5 nouvelles ; `setOperatorEmailSettings` reçue en `POST`, transmise en `PUT` par la propriété `upstream`) ; écrans (`features/merchants`, `points-of-sale`, `enrollment`, `staff`, `media`, `payouts`, `statements`, `cash-sessions`, `vendors`, `operator-dashboard`, `operator-preferences`, `app-ledger`, etc.) ; le relais ne journalise aucun corps pour `createDeviceEnrollmentCode`, `setVendorPin`, `setOperatorEmailSettings`.
- **API centrale** (`apps/api`, modifiée, prévu) : **5 opérations nouvelles** sous `/operators/{operator_id}/…`, `x-roles: [OPERATOR_ADMIN]`, processus `public` : `getOperatorDashboard`, `getOperatorEmailSettings`, `setOperatorEmailSettings`, `sendOperatorTestEmail`, `getOperatorAppLedger` ; modules `operator-dashboard`, `operator-settings`, `app-ledger` ; clé `customer_app_mode` dans `settings-catalog.ts` (niveau `OPERATOR`, défaut `NONE`).
- **Base PostgreSQL** : table `operator_email_settings` (migration `0111`, RLS par prestataire, droits dans `post-roles.sql`), mot de passe scellé `enc:v1:<kid>:…`.
- **Anneau de clés `SMTP_KEYRING`** (dans le processus public, calqué sur `iban-vault.ts`) : AES-256-GCM, AAD `CASHLESS/SMTP/v1|<operator_id>`, **aucun droit KMS ajouté au processus public**.
- **Système externe nouveau** : serveur SMTP du prestataire (service `mail.smtp`, adaptateur `nodemailer`, faux pour les tests, refus du faux en production).
- Dépendance nouvelle : `nodemailer`, API seulement, version exacte épinglée (ADR à écrire au lot).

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

## Écarts qui affaiblissent la sécurité (règle du 13/10/2026)

**Un écart, soumis et accepté avant le code** : anneau de clés `SMTP_KEYRING` au lieu du KMS (DM `01M985VDHS3K4H731M0WV60XRA`) ; risque accepté : clé dans la configuration du processus, lisible par qui lit l'environnement. **OP et ADR à écrire au lot de consignation IC-12**, avec test de borne (le module ne doit importer aucun port KMS ; un mot de passe non scellé écrit fait échouer un test) et report à la mission d'hébergement. **Renforcements** (consignés) : garde anti-SSRF, TLS obligatoire, destinataire imposé, limite de débit. **Aucun faux en production** : faux client SMTP, anneau absent et `customer_app_mode` ≠ `NONE` refusés, un test par refus.

**Contradictions spec / contrat signalées au plan (le contrat prime)** : SUP-09 (`closeCashSession` n'a pas de corps : l'écran ne saisit aucun montant) ; ORG-12 (`createUser` ne rend aucun code d'activation, écran « partiel », mission E) ; mode de l'app réglé au niveau du prestataire et non par événement (mission H).

**Fichiers à faire relire par une personne** : `apps/api/src/operator-settings/**` (scellement, SSRF), migration `0111` et `post-roles.sql`, `apps/api/src/configuration/settings-catalog.ts`, `apps/back-office/src/server/bff/operations.ts` et `validate.ts`. L'agent qui écrit le code ne vaut pas relecture indépendante.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, conteneur « Back-office » et « API centrale », table « Décisions notables » ; `docs/03-context-diagram.md` (serveur SMTP du prestataire) ; `docs/07-api-reference.md` (5 routes) ; `docs/08-pile-logicielle.md` (`nodemailer`) ; `docs/09-class-diagram.md` (`operator_email_settings`).

## Nécessaire pour cette mission ? Oui : un système externe, une table, une dépendance, 5 routes et un écart de sécurité accepté apparaissent ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui pour le plan ; vue C4 non redessinée (aucun conteneur nouveau) ; à recaler à la revue ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
