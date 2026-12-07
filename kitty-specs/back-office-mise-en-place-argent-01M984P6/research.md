# Research — 14f

Lecture du code du 07/12/2026 (API, contrat, base, maquettes `docs/maquettes-backoffice-v2/html/OPE-*.html`).

## R1 — Garde du mot de passe SMTP (écart soumis, accepté)

- **Constat** : le processus public de l'API ne porte volontairement aucun port KMS (`apps/api/src/kms/kms.ports.ts`,
  tableau des droits ; `KmsModule.forCapabilities` câblé seulement dans les processus de clés). La décision
  `01M9857TG0AJNH630H5JSAZ1RC` (clé de données KMS) exigerait de donner `GenerateDataKey` et `Decrypt` au processus
  public pour envoyer l'essai.
- **Decision** (DM `01M985VDHS3K4H731M0WV60XRA`, porteur, 07/12/2026) : anneau de clés applicatif calqué sur
  `apps/api/src/common/iban-vault.ts` : AES-256-GCM, `enc:v1:<kid>:<b64url(iv‖chiffré‖tag)>`, AAD
  `CASHLESS/SMTP/v1|<operator_id>`, `SMTP_KEYRING` / `SMTP_ACTIVE_KID`, CHECK `LIKE 'enc:v1:%'` en base. Démarrage
  refusé en production sans anneau. Remplace la décision KMS.
- **Rationale** : aucun droit KMS ajouté ; précédent existant et relu (ADR des IBAN) ; secret moins sensible que les
  clés des bracelets.
- **Risque accepté** : clé dans la configuration du processus (lisible par qui lit l'environnement). **Dette** : OP et
  ADR (passage au KMS par la mission d'hébergement, avec la clé des sessions du back-office) ; test de borne : le
  module ne doit importer aucun port KMS ; un test échoue si un mot de passe non scellé est écrit.
- **Alternatives** : droit KMS au processus public (élargit un droit) ; processus d'envoi dédié (plus sûr, trop long).

## R2 — Grand livre de l'app sans la mission H

- **Constat** : aucun grand livre `APP`, aucune liaison, aucun `customer_app_mode` dans la base ni l'API. Les achats de
  l'app sont des `psp_topup` `requested_by_kind = 'CUSTOMER'` (`0038_psp_topups.sql`) ; un paiement reçu non crédité
  ouvre une anomalie `PSP_TOPUP_NOT_CREDITED` (`fail_psp_topup`) ; les remboursements automatisés ont été retirés
  (`0105_refund_drops.sql`).
- **Decision** (DM `01M985VN2K87QJVVQV7B0BMMCC`) : lecture sur ces seules données ; écran « partiel » ; liaisons,
  comptes `L-APP`, arrêté mensuel et « Noter le remboursement » reportés à H.
- **Alternatives** : reporter l'écran à H.

## R3 — Mode de l'app (`customer_app_mode`)

- **Constat** : défini par la SPEC 2.0 cible (§17, ligne `customer_app_mode` : prestataire, cascade, parmi
  `jurisdiction_profile.app_modes_allowed`, ADR-306 ; seul `NONE` sans avis écrit du juriste) ; absent du code. Le
  catalogue `apps/api/src/configuration/settings-catalog.ts` accepte une clé `SETTINGS` enum au niveau `OPERATOR`,
  écrite par `createOperatorConfigVersion` (corps `settings` libre au contrat).
- **Decision** (DM `01M985VWF4Z94YNTKVV65W04TC`) : ajouter la clé maintenant ; plafond lu dans
  `jurisdiction_profile.rules.app_modes_allowed` (absent = `NONE`) ; en production, toute valeur ≠ `NONE` refusée.
  Les contrôles d'usage restent à H. Valeur par défaut `NONE` (et non « le plus large permis » de la SPEC cible : tant
  que l'avis manque, c'est la même valeur ; écart à reprendre en H, noté).
- **Alternatives** : reporter à H.

## R4 — Indicateurs du tableau de bord

- **Constat** : pas de seuil « en ligne » (`device.last_seen_at`, `heartbeat_seconds` 30 à 300 s, défaut 60) ; pas
  d'alerte « règlement en retard » (rappels : mission G) ; aucune liste de recharges au contrat.
- **Decision** (DM `01M985W3Z1309G6ZHEKQEPB4WK`) : en ligne = `ACTIVE` et vu depuis 3 × `heartbeat_seconds` ; alertes :
  achats de l'app à rembourser à la main, événements terminés (`ends_at` passé) encore `LIVE` ; retard de règlement à G.

## R5 — `nodemailer` (DIRECTIVE_051, chaîne d'approvisionnement)

- **Decision** (DM `01M98581WGBCSABW4DB0RB43B3`) : `nodemailer`, version exacte épinglée (pas de `^`), dans
  `apps/api/package.json` seulement.
- **Contrôles à rendre au lot (résultat consigné dans l'ADR)** : aucune dépendance transitive (vérifié par
  `npm ls nodemailer`) ; `npm audit --omit=dev` sans avis haut ou critique ; provenance du paquet
  (`npm view nodemailer dist.attestations`) ; aucun script `install`/`postinstall` ; intégrité du `package-lock.json`
  (`npm ci` propre) ; licence MIT-0 compatible ; inscription dans `docs/08-pile-logicielle.md`.
- **Alternatives** : client SMTP écrit à la main (risque plus grand), service d'envoi HTTP (nouveau prestataire).

## R6 — Passe contradictoire de l'essai SMTP

Pas d'escouade indépendante déployée au plan ; lecture contradictoire faite par le planificateur, escouade reportée au
point « post-tasks » (procédure `adversarial-squad-deployment`). Constats et suites :

| # | Constat | Suite |
|---|---|---|
| A1 | SSRF : l'API se connecte à un hôte saisi par le prestataire (réseau interne, métadonnées du nuage) | Retenu : résolution DNS, refus des adresses privées, de bouclage, lien local, CGNAT, multidiffusion, IPv6 ULA ; connexion à l'adresse vérifiée ; ports 25, 465, 587, 2525 |
| A2 | Relais de pourriel par l'essai | Retenu : destinataire imposé = adresse de la personne connectée ; 5 essais par 10 min |
| A3 | Fuite du mot de passe ou du dialogue SMTP dans une erreur ou un journal | Retenu : `logger` et `debug` de nodemailer coupés ; réponse `failure_code` d'une liste fermée (`AUTH_FAILED`, `CONNECTION_FAILED`, `TLS_REQUIRED`, `TIMEOUT`, `ADDRESS_REFUSED`) |
| A4 | Envoi en clair | Retenu : `requireTLS` (STARTTLS) ou TLS direct sur 465 ; certificat vérifié |
| A5 | Injection d'en-têtes par le nom affiché | Retenu : nom sans retour à la ligne, 100 caractères, validé au contrat |
| A6 | Rebinding DNS entre contrôle et connexion | Retenu : connexion à l'IP vérifiée, nom gardé pour le SNI |

## R7 — Rejeu et secrets à affichage unique

`createDeviceEnrollmentCode` : route `transient`, un rejeu de la même clé ne renvoie pas le code (contrat). Le
back-office ne relance donc jamais cette écriture après une erreur réseau ; il propose d'en créer un autre.
`createUser` ne rend aucun code d'activation (contradiction 2 du plan). `setVendorPin` : PIN dans le corps seul.
