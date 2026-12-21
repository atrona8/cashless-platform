# Inventaire de l'alignement sur la SPEC (WP01, ADR-411)

- **Date** : 21/12/2026. **SPEC lue** : version 1.4, commit `3485358e6` (avant les règles ajoutées par WP02).
- **Dépôt lu** : `feat/rattrapage-spec20` au même commit ; `main` à `bec379a44`. **Schéma réel** : base recréée par les migrations `0001` à `0135`.
- **Arrêt obligatoire** : aucune ligne n'est alignée avant la décision du porteur, ligne par ligne (FR-002, `DM-01MACG50Y10X9743RKY5PP3VK0`). La colonne « Décision du porteur » est vide.

## Décisions du porteur (21/12/2026, dialogue de l'orchestrateur)

Ces décisions remplissent la colonne « Décision du porteur » ; WP21 en fait le découpage.

1. **Les 41 lignes neutres ou qui renforcent : propositions adoptées en bloc.** La « Correction proposée » de chaque
   ligne vaut décision, selon le découpage proposé (lots A, B, C, D, E, G). Le porteur peut revenir sur une ligne.
2. **AL-046 et AL-057 : coder (lot F).** L'écriture manuelle au grand livre (`ADJUSTMENT`, `ANOMALY_RESOLUTION`) est
   validée par deux personnes distinctes et bornée par l'écart réel. **Les bornes sont soumises au porteur avant le
   code.** OP-N185 est rattaché à la mission qui porte le lot F.
3. **AL-009, AL-055, AL-062, AL-074, AL-097 : aligner le code sur la SPEC**, contre la proposition de l'inventaire,
   qui était d'amender la SPEC. Chacune de ces lignes **affaiblit la sécurité** : droit plus large ou donnée plus
   exposée. Règle du 13/10/2026 : avant tout code, chaque ligne reçoit une entrée dans `docs/POINTS_OUVERTS.md`, un
   ADR (risque, raison, mission, condition de levée), un test qui échoue si la limite s'élargit au-delà de la SPEC, et
   un report dans `PROMPTS-A-ENVOYER.md` et `PRD.md`. Le détail de chaque mise en œuvre (rôle, durée de conservation,
   plateforme iOS…) reste soumis au porteur lot par lot.
4. **AL-089 et AL-058 : corriger le code.** `security_invoker` sur `vendor_public` et `edge_device_seq_acked` (si
   c'est impossible, une exception nommée par un ADR). Destruction programmée de la clé désactivée, délai KMS de 30 jours.
5. AL-077 et AL-078 (écarts connus ADR-315, OP-N237) : inchangés, à soumettre par la mission qui les portera.

## Synthèse

### Les 10 lignes les plus importantes

1. **AL-011, argent.** Au guichet, une opération en espèces s'écrit sur la session ouverte du terminal, même si un autre caissier l'a ouverte.
2. **AL-046, argent, affaiblit.** La clôture exige que `S-ATTENTE` revienne à zéro, mais rien en production n'écrit `ADJUSTMENT` ni `ANOMALY_RESOLUTION` : un écart en attente peut bloquer la clôture. Consigné (OP-N185), mais plus porté par aucune mission.
3. **AL-051, argent.** Des règles de frais (`PER_TERMINAL_DAY`, `FIXED`, taxe à part…) s'enregistrent, puis ne s'appliquent jamais, sans erreur.
4. **AL-008.** Aucun vendeur n'est habilité par point de vente (ADR-277) : `VENDOR_NOT_ALLOWED` n'est jamais levé.
5. **AL-053.** Un agent sans téléphone enregistré peut identifier son propre compte festivalier : le contrôle est sauté.
6. **AL-022, argent.** Une version du profil de législation peut prendre effet à une date passée.
7. **AL-064.** Le terminal choisit la durée du QR de 15 à 300 s ; la SPEC la fixe à 60 s.
8. **AL-042, argent.** Les comptes `A-PSP-*` peuvent devenir négatifs (ADR-133), ce que la SPEC interdit.
9. **AL-009, affaiblit.** La SPEC confie le mode SMS à l'`OPERATOR_ADMIN` ; le code le réserve au `PLATFORM_ADMIN` (ADR-336).
10. **AL-097.** La surveillance signale les transactions de plus de 60 s sans les interrompre ; le délai de 60 s du rôle applicatif les coupe déjà.

### Lignes dont une des issues affaiblit la sécurité, à décider à part (règle du 13/10/2026)

| Ligne | Ce que l'alignement du code ouvrirait | Proposition |
|---|---|---|
| AL-046 | Écriture manuelle au grand livre, à deux personnes | Coder, avec bornes à fixer par le porteur (voir aussi AL-057) |
| AL-009 | Le prestataire écrit les identifiants d'un fournisseur SMS | Amender la SPEC, garder l'ADR-336 |
| AL-055 | Conservation d'un numéro de pièce complet | Ne rien coder tant qu'aucun pays ne l'exige |
| AL-062 | Guichet de recharge permis sur iOS | Amender la SPEC, garder la contrainte |
| AL-074 | Conservation du corps d'un webhook non authentifié | Amender la SPEC, garder l'empreinte et l'alerte |
| AL-089 | Rien : c'est amender la SPEC qui affaiblirait, en admettant deux vues sans `security_invoker` | Essayer `security_invoker` sur `vendor_public` et `edge_device_seq_acked` ; sinon, exception nommée par un ADR |
| AL-058 | Rien : c'est amender la SPEC qui affaiblirait, en laissant une clé désactivée sans destruction programmée | Programmer la destruction, délai KMS de 30 jours, ou garder une décision humaine |
| AL-097 | Droit de terminer les sessions d'autres rôles | Amender la SPEC, garder le délai du rôle |

AL-077 et AL-078 (accès du `PLATFORM_ADMIN` au paiement et aux caisses d'un prestataire) élargiraient aussi un droit. Ce sont des écarts connus (ADR-315, OP-N237), à soumettre par la mission qui les portera ; aucune n'est nommée à ce jour.

### Découpage proposé

| Lot | Contenu | Lignes |
|---|---|---|
| A. Textes de la SPEC | Amender la SPEC là où le code est juste ou plus strict ; aucun code | AL-043, AL-044, AL-045, AL-050, AL-098, AL-062, AL-073, AL-074, AL-079, AL-087, AL-089, AL-097, AL-101, AL-009, AL-032 |
| B. Guichet et identification | Session du caissier, KYC, plafond sans date | AL-011, AL-053, AL-054, AL-049 |
| C. Vendeurs | Habilitation par point de vente, limite à 100 ; touche le contrat | AL-008, AL-010 |
| D. Frais et configuration | Règles ignorées, dates, versions, casse, comptes PSP | AL-051, AL-022, AL-026, AL-047, AL-042 |
| E. Contrat et réglages | QR à 60 s, étiquettes, `CHECK` des actions, région, OTP, parent des parties | AL-064, AL-018, AL-014, AL-002, AL-065, AL-005 |
| F. Écritures manuelles | Seulement si le porteur l'accepte | AL-046, AL-057 |
| G. Preuves et compléments | Test de coupure, registre règle → test, relevé par article, casse au guichet en `SETTLING`, activation à la recharge | AL-111, AL-115, AL-061, AL-080, AL-059 |

Hors lots, à renvoyer ou à laisser : AL-021 (mission RV, ADR-392 encore « Proposée »), AL-040 (mission MU), AL-055, AL-052 et AL-106 (sans effet aujourd'hui), AL-058 (destruction de clés, décision humaine), AL-060 (corrigé par WP02), AL-090 (application terminal), AL-095 (durées à fixer par le juriste), AL-104 (cinq langues de l'API, à décider ; notifications portées par WP17).

### Méthode

- Chaque règle normative (« DOIT », tableaux, listes fermées, bornes) est rapprochée du schéma réel, du code, du contrat et des tests. Les règles conformes ne sont pas listées une à une.
- **Contradiction** : le dépôt fait autre chose que la SPEC. **Absent du code** : règle introuvable, non marquée « à coder ». **Écart connu** : règle portée par une autre mission (FR-004). **À confirmer** : doute dit dans la ligne.
- **Sécurité** : effet de la correction, pas de l'écart. **Coût** : S, M ou L. Une ligne marquée « argent » entre par un test qui échoue d'abord.
- Les règles de C, D, F et G n'ont pas de ligne : voir « Renvois aux lots de RS ».

### Limites

- Les tests pgTAP ont été lus par leur titre, pas exécutés ; aucun banc de charge n'a été lancé.
- `sync_protocol.md` n'a pas été relu ligne à ligne contre le §9 : les contrôles ont porté sur le code et la base.
- Les règles d'hébergement (IAM, KMS réels, restauration) et des applications mobiles sont hors dépôt.
- Les nombres de règles par section sont des estimations.

### Comptes

| Section | contradiction | absent du code | à confirmer | écart connu |
|---|---|---|---|---|
| §0 Comment utiliser | 0 | 0 | 0 | 0 |
| §1 Périmètre | 0 | 0 | 0 | 0 |
| §2 Architecture | 1 | 0 | 0 | 3 |
| §3 Acteurs et droits | 6 | 0 | 1 | 8 |
| §4 Configuration | 3 | 0 | 2 | 17 |
| §5 Grand livre | 2 | 2 | 6 | 1 |
| §6 Portefeuilles | 1 | 1 | 2 | 1 |
| §7 Bracelets | 0 | 1 | 1 | 0 |
| §8 Terminaux | 2 | 1 | 2 | 2 |
| §9 Hors ligne | 0 | 0 | 0 | 5 |
| §10 API | 1 | 0 | 0 | 1 |
| §11 Argent réel | 1 | 0 | 0 | 4 |
| §12 Clôture et contrôles | 2 | 0 | 1 | 7 |
| §13 Sécurité et données | 2 | 0 | 2 | 5 |
| §14 Compléments de schéma | 0 | 0 | 1 | 0 |
| §15 Exigences non fonctionnelles | 0 | 1 | 2 | 6 |
| §16 Acceptation | 0 | 2 | 0 | 6 |
| §17 Valeurs par défaut | 0 | 0 | 0 | 0 |
|  Annexe A | 0 | 0 | 0 | 1 |
| **Total** | **21** | **8** | **20** | **67** |

Lignes à décider (hors écarts connus) : **49**. Sécurité : affaiblit 8, neutre 23, renforce 18. Coût : L 2, M 17, S 30.

Lignes « affaiblit », écarts connus compris : AL-009 (contradiction), AL-046 (absent du code), AL-055 (absent du code), AL-058 (absent du code), AL-062 (à confirmer), AL-074 (contradiction), AL-077 (écart connu), AL-078 (écart connu), AL-089 (contradiction), AL-097 (contradiction).

## Tableaux par section

### §0 Comment utiliser

Aucune ligne : section conforme (voir « Sections passées en revue »).

### §1 Périmètre

Aucune ligne : section conforme (voir « Sections passées en revue »).

### §2 Architecture

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-001 | 2.1 | `/apps/terminal` et `/apps/customer` | Absents (`ls apps` : api, back-office, gateway). La SPEC l'écrit elle-même (D-040) | écart connu (applications mobiles, hors RS) | Aucune avant lancement des applications | neutre | L |  |
| AL-002 | 2.2 r.6 | « Le code NE DOIT PAS supposer une région particulière » | Défaut codé `'eu-west-3'` si `AWS_REGION` absent : `apps/api/src/config/config.ts:1776`, `kms/kms.module.ts:42,74`, `psp/psp.providers.ts:139`, `sealing/sealing.module.ts:38` | contradiction | Retirer le défaut ; exiger `AWS_REGION` (refus de démarrer en production si absent) ; test de config | renforce | S |  |
| AL-003 | 2.2 r.6 | « La région AWS DOIT être un paramètre de déploiement, par prestataire » ; sauvegardes copiées dans une seconde région | Une seule région par processus (`config.ts:243`) ; aucune région par prestataire ; copie des scellements (`sealCopy`, `config.ts:1780`) mais pas de copie des sauvegardes | écart connu (HE : mission d'hébergement) — à confirmer, la mission HE (PROMPTS) ne cite pas la région par prestataire | Décider si « par prestataire » reste en V1 (la SPEC dit aussi « région provisoire ») ; sinon préciser la SPEC | neutre | L |  |
| AL-004 | 2.3 | « L'aiguillage des requêtes … (OP-N45), les fréquences et le schéma de déploiement sont à écrire par la mission d'hébergement » | Les 12 processus existent (`main.*.ts`, scripts `start:*`, 12 `DATABASE_URL_*` lus dans `config.ts`) ; aiguillage et planification non versionnés | écart connu (HE) | Aucune dans RS | neutre | L |  |

### §3 Acteurs et droits

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-005 | 3.1 / 2.2 r.1 | Hiérarchie `OPERATOR → ORGANIZER → MERCHANT` (ADR-284) | Base : `party_merchant_has_parent` (parent non nul) seulement ; aucune contrainte sur le type du parent ni déclencheur sur `party` (`\d party`) ; l'API choisit le parent (`organization/tenant/tenant.controller.ts`) — non relu ligne à ligne | à confirmer | Si l'API ne couvre pas : déclencheur `party_parent_kind` (MERCHANT→ORGANIZER, ORGANIZER→OPERATOR) | renforce | S |  |
| AL-006 | 3.2 `OPERATOR_ADMIN` | « ne crée aucun événement » (aussi §4.3 « Seul l'organisateur crée un événement ») | `createEvent` : x-roles `OPERATOR_ADMIN,ORGANIZER_ADMIN` ; `events/events.controller.ts:39` (`WRITERS`), `:134` ; `settingRolesOn` rend `OPERATOR_ADMIN` | écart connu (RV : « droits retirés … création d'événement par le prestataire », PROMPTS l.2641) | Retirer `OPERATOR_ADMIN` de `createEvent` (contrat + contrôleur) + test de refus 403 | renforce | S |  |
| AL-007 | 3.2 `OPERATOR_ADMIN` / `ORGANIZER_ADMIN` | « Ne crée ni code d'enrôlement (ADR-285) » ; l'organisateur est « seul à les créer » | `createDeviceEnrollmentCode` : x-roles `OPERATOR_ADMIN,ORGANIZER_ADMIN` ; `devices/enrollment-codes/enrollment-codes.controller.ts:22` (`ADMINS`) | écart connu (RV : « code d'enrôlement par l'OPERATOR_ADMIN (D-010) ») | Retirer `OPERATOR_ADMIN` de la création (lecture gardée) + test de refus | renforce | S |  |
| AL-008 | 3.2, 3.3 | Le vendeur DOIT être « habilité sur le point de vente du terminal » (`403 VENDOR_NOT_ALLOWED`, ADR-277) ; création : « habilitation par point de vente » ; `listTerminalVendors` ne rend que les habilités | Aucune table d'habilitation (tables `vendor*` : `vendor, vendor_session, vendor_pin_check, vendor_public, vendor_activation_code`) ; `VENDOR_NOT_ALLOWED` jamais levé (présent seulement dans `messages.*.json` et tests de forme) ; `vendors/vendor-sessions.service.ts:52-63` filtre sur le seul commerçant ; l'ADR-277 prévoyait « table d'habilitation » (`DECISIONS_ADR.md:4716`) | contradiction (ADR-277 « en vigueur », ADR-408) | Table `vendor_pos_authorization` + opérations d'habilitation au contrat (ajout rétrocompatible : à signaler au porteur, contrat figé) + contrôle `VENDOR_NOT_ALLOWED` sur ventes, annulations, QR, hors ligne ; filtre de `listTerminalVendors` | renforce | L |  |
| AL-009 | 3.2 `PLATFORM_ADMIN` / `OPERATOR_ADMIN` | Le `PLATFORM_ADMIN` règle `sms_operator_choice` ; l'`OPERATOR_ADMIN` enregistre « le mode SMS du prestataire (ADR-288) » (`sms_mode` `PLATFORM`/`OWN`) | Seul `PLATFORM_ADMIN` écrit le compte SMS (`getOperatorSmsAccount`, `setOperatorSmsAccount`… x-roles `PLATFORM_ADMIN`) ; `per_operator_sms_account` vaut `false` ; pas de `sms_operator_choice` ni de `sms_mode`. Écart consigné : OP-N287, OP-N307, ADR-336 (modifie ADR-288) | contradiction (écart accepté mais postérieur à la SPEC 1.4, qui prime : ADR-411) | Deux voies : amender la SPEC (garder ADR-336) ou coder `sms_mode` pour le prestataire. La seconde donne au prestataire l'écriture d'identifiants d'un fournisseur SMS | affaiblit (code aligné sur la SPEC) ; neutre (SPEC amendée) | M |  |
| AL-010 | 3.3 | `listTerminalVendors` : « 100 au plus » | Aucune limite : requête sans `LIMIT` (`vendor-sessions.service.ts:55-61`), `TerminalVendorList` sans `maxItems` (contrat) ; `DeviceConfig.cashiers` a bien `maxItems: 100` | contradiction | `LIMIT 100` + `maxItems: 100` au contrat (rétrocompatible) ; à lier à AL-008 | neutre | S |  |
| AL-011 | 3.3 « Relève au guichet » | « les opérations en espèces ne désignent qu'une session du caissier connecté (`409 CONFLICT_STATE`) » | La session utilisée est celle ouverte du terminal, quel que soit l'ouvreur : `media/lifecycle/counter-access.ts:82-85` (`LEFT JOIN cash_session s ON s.device_id = d.id AND s.status = 'OPEN'`), aucun test `opened_by = principal.userId` côté écriture (la lecture « AGENT » le fait : `cash-session-read.service.ts:106`) ; index `cash_session_open_per_device` (`0036_cash_sessions.sql:116`) ; `opened_by` n’est lu que par la lecture des sessions (`cash-session-read.service.ts:106`) | contradiction | Dans `authorize()`, refuser (409 `CONFLICT_STATE`) si `opened_by ≠ principal.userId` ; test à deux caissiers sur un terminal. **argent** (espèces du guichet : test qui échoue d'abord) | renforce | M |  |
| AL-012 | 3.3 | Second facteur obligatoire pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` (ADR-403) | Pas de contrôle du second facteur dans l'API ; la SPEC dit « à configurer (mission d'hébergement) : aujourd'hui un mot de passe suffit » | écart connu (HE ; ADR-413 : « Mission qui le lève : HE ») | Aucune dans RS | neutre | M |  |
| AL-013 | 3.3 | Empreinte de session argon2id côté terminal ; 5 PIN faux hors ligne ferment la session ; déverrouillage hors ligne | Règles du terminal : `apps/terminal` n'existe pas (AL-001) ; côté serveur, `DeviceConfig` ne porte aucune empreinte (conforme) | écart connu (applications mobiles) | Aucune | neutre | L |  |
| AL-014 | 3.4 | Liste fermée `ApprovalAction` : « une action nouvelle s'y ajoute avec la migration de `approval_request.action` » | Le contrat compte 29 valeurs dont `APP_PSP_SELECTION` ; le CHECK de `approval_request.action` en liste 28 (sans `APP_PSP_SELECTION`) et est `NOT VALID` (`\d approval_request`) | contradiction | Migration qui ajoute `APP_PSP_SELECTION` au CHECK (et le valide si possible) ; test comparant contrat et CHECK | neutre | S |  |
| AL-015 | 3.4 ADR-333 | Demande d'annulation hors délai : « refusées hors `LIVE` et `CLOSING` » | `sale-reversal-requests.service.ts:96` : la demande exige `LIVE` seul ; la validation accepte `LIVE`/`CLOSING` (`:217`). La SPEC écrit elle-même « À coder par la mission v3 … la demande du terminal est refusée hors `LIVE` » | écart connu (RV ; OP-N366) | Voir RV | neutre | S |  |
| AL-016 | 3.4 (D-019) | Annulation en ligne : `LIVE` et `CLOSING` seulement, quelle que soit la voie ; « dès `SETTLING` : aucune » | `reversePayment` (back-office et terminal) ne contrôle pas le statut ; marqué « À coder par la mission v3 » | écart connu (RV ; OP-N366) | Voir RV. **argent** | renforce | M |  |
| AL-017 | 3.4 ADR-398 | Avertissement si un seul administrateur actif ; acceptation du contrat par un seul `ORGANIZER_ADMIN` réauthentifié < 300 s | Aucun avertissement ni acceptation (pas de contrat négocié, AL-032) ; `REAUTH_MAX_AGE_SECONDS = 300` existe (`identity/recent-auth.guard.ts:19`) | écart connu (RV ; OP-N371, OP-N372) | Voir RV | neutre | M |  |
| AL-018 | 3.4 | Acteurs : `GATEWAY` « V2 seulement … aucun accès en V1 » ; `PUBLIC` : « webhook signé d'un PSP » | Le contrat étiquette `GATEWAY` (non V2) `receivePspWebhook`, `verifyWhatsAppWebhook`, `receiveWhatsAppWebhook` ; `getDebitAuthority` admet `GATEWAY` (`edgeMtls`, non marqué V2). Les routes sont publiques (HMAC) dans le code | contradiction (étiquette du contrat) | Remplacer `GATEWAY` par `PUBLIC` sur les trois webhooks ; marquer `getDebitAuthority` pour la passerelle `x-release: V2` ou retirer `GATEWAY`. Changement de contrat (étiquette) à signaler | neutre | S |  |
| AL-019 | 3.4 (KMS) | Droits KMS par service (API publique : aucun) | Séparation par capacité dans le code : `kms.module.ts:2-3`, `processes/public.module.ts:2` (pas de `KmsModule`), faux refusé en production (`kms/production-guard.ts`) ; rôles IAM non versionnés | écart connu (HE) — à confirmer | Aucune dans RS | neutre | M |  |

### §4 Configuration

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-020 | 4.1 | Profil actif = version la plus récente du **pays** dont `valid_from` ≤ date de l'opération ; événement soumis au profil de son pays, « non figé sur l'événement » ; `event.country_code` obligatoire | `event.jurisdiction_id` (FK vers une version précise, `NOT NULL`) et aucun `country_code` sur `event` (`\d event`) ; `event_jurisdiction_bounds` lit le profil figé (`0007_configuration.sql:232`) ; `createEvent` prend `jurisdiction_id` | écart connu (RV : ADR-383, ADR-388) | Voir RV (colonne `country_code`, résolution par pays et `occurred_at`) | neutre | L |  |
| AL-021 | 4.1 | « l'écriture garde la version utilisée (`journal_transaction.jurisdiction_profile_id`) » | Colonne absente de `journal_transaction` (colonnes : id … `config_version_id`, `created_by`, `approved_by`, `metadata`) ; ADR-392 qui la prévoit est « Proposée » (sans rang) ; `check_wallet_limits` et `wallet_topup_headroom` prennent le profil sans date (`ledger_jurisdiction(ledger)`), et `event.country_code` n’existe pas (`docs/POINTS_OUVERTS.md:5175`) | à confirmer (la SPEC l'écrit sans « à coder » ; rattachée à RV par ADR-383) | Migration + `post_transaction` ; **argent** (écritures) : test pgTAP d'abord | neutre | M |  |
| AL-022 | 4.1 | Une version de profil ne peut avoir de `valid_from` antérieur à sa création (« aucune règle légale ne s'applique rétroactivement ») | `jurisdiction.service.ts:148` compare seulement à la version précédente ; `valid_from` est un `date`, pas de `created_at`, pas de contrôle en base (`jurisdiction_profile_immutable` interdit seulement UPDATE/DELETE) | contradiction | Refuser `valid_from` < date UTC du jour (API et déclencheur) ; test. **argent** (change le profil actif d'écritures postérieures) | renforce | S |  |
| AL-023 | 4.1 | Devise « toujours celle du profil … elle n'est pas saisie » ; fuseau par défaut `jurisdiction_profile.default_timezone` | `jurisdiction_profile` n'a ni `currency` ni `default_timezone` ; `createEvent` reçoit `currency` et `timezone` (`events/events.service.ts:118-121`) | écart connu (RV : ADR-383, ADR-388) | Voir RV | neutre | M |  |
| AL-024 | 4.1 | Profil dont la devise n'est ni XOF ni XAF refusé (C-D05-007) | Aucune garde ; la SPEC écrit « garde à coder par la mission v3 » | écart connu (RV) | Voir RV | renforce | S |  |
| AL-025 | 4.1 | Pays et fuseau modifiables seulement tant que l'événement est `DRAFT`, non publié et sans contrat accepté | Pas de pays ; `name`, `starts_at`, `ends_at`, fuseau modifiables en `LIVE` par demande à deux (`settings-catalog.ts`, `events.controller.ts:186-190`) ; pas de publication | écart connu (RV) | Voir RV | renforce | M |  |
| AL-026 | 4.1 | « Chaque transaction DOIT enregistrer la version de configuration » (`p_config_version` → `config_version_id`) ; « chaque ligne de frais DOIT enregistrer sa règle » (`posting.fee_rule_id`) | Colonnes `NULL` autorisées ; `post_transaction(... p_config_version uuid DEFAULT NULL ...)` ; `ledger-queries.ts:214` passe `?? null` ; le moteur ne renseigne la version que s'il en trouve une (`sql-config-resolver.ts:94,119`) ; aucune contrainte pour `fee_rule_id` sur les lignes de frais | contradiction — à confirmer (les chemins hors ligne et PSP renseignent-ils la version ? non relevé) | Rendre `p_config_version` obligatoire pour les types de vente/recharge, `NOT NULL` après nettoyage ; contrôle de `fee_rule_id` sur les lignes de frais. **argent** : test d'abord | renforce | M |  |
| AL-027 | 4.2 `wallet_scope` | `ORGANIZER` permis si même pays et même détenteur | Catalogue : `oneOf('EVENT')` seul (`settings-catalog.ts`, commentaire C-007) ; garde en base « à coder par la mission v3 » | écart connu (RV ; OP-N355) | Voir RV | neutre | M |  |
| AL-028 | 4.2 `funds_holder` | « ce n'est pas un réglage de la cascade » ; « fixé par le contrat … ne se saisit ni ne se modifie sur l'événement » | `funds_holder` et `funds_holder_party_id` sont des colonnes de `event` réglées par l'`ORGANIZER_ADMIN` en `DRAFT` (`settings-catalog.ts`, `column('funds_holder', … 'ORGANIZER_ADMIN', { draftOnly })`) ; `event.funds_holder NOT NULL` sans défaut | écart connu (RV : ADR-385) | Le détenteur vient du contrat accepté ; retirer la saisie par l'organisateur. Le détenteur du guichet détient les espèces : à relire par une personne | renforce | L |  |
| AL-029 | 4.2 `psp_fee_bearer` | Élément du contrat, « proposé par le prestataire, accepté ou refusé par l'organisateur » | Réglage de cascade écrit par `OPERATOR_ADMIN` aux niveaux prestataire/organisateur/événement (`settings-catalog.ts`, `setting('psp_fee_bearer', …)`) ; pas de colonne sur `contract` | écart connu (RV : ADR-391) | Voir RV | neutre | M |  |
| AL-030 | 4.2 `uv_deadline` | Réglage de la plateforme, 31 janvier par défaut, remise à zéro annuelle | Absent du catalogue et du code | écart connu (RV ; « À coder par la mission v3 » ; OP-N359) | Voir RV. **argent** | neutre | L |  |
| AL-031 | 4.2 `offline_policy` | Plafonds du prestataire par événement, recopiés dans chaque événement non clos ; niveau organisateur retiré | `offline-ceiling` au prestataire, `organizers/{id}/offline-policy`, événement et terminal existent (`offline/policy/*`) ; recopie et retrait du niveau organisateur absents | écart connu (RV ; ADR-393 ; OP-N362) | Voir RV | neutre | M |  |
| AL-032 | 4.2 `spend_order` | Niveau « Événement » | Réglable aux niveaux `PLATFORM`, `OPERATOR`, `ORGANIZER`, `EVENT` (`settings-catalog.ts`) ; clé de cascade (`config_version.settings`) et non colonne | contradiction mineure | Réduire `levels` à `['EVENT']`, ou amender la SPEC (la cascade est le modèle de §4.1) | neutre | S |  |
| AL-033 | 4.3 (tableau) | Champs du contrat `OPERATOR_ORGANIZER` : `psp_fee_bearer`, `funds_holder`, `funds_holder_party_id`, `event_id`, `status`, `operator_accepted_at`, `organizer_accepted_at` ; `payout_delay`, `payout_day_type` | `contract` n'a que : `offline_loss_bearer`, `cash_diff_bearer`, `breakage_organizer_bps`, `operator_fee_basis`, `chargeback_bearer`, `platform_fee_mode`, `version`, `valid_from` (`\d contract`) ; `valid_from` est saisi | écart connu (RV : ADR-384 à 391) ; `payout_delay`/`payout_day_type` : voir « Renvois » (F) | Voir RV | neutre | L |  |
| AL-034 | 4.3 | Négociation `PROPOSED → ACCEPTED/REFUSED`, une personne réauthentifiée, versions refusées consultables, un contrat par événement, migration ADR-384 | Aucune opération d'acceptation ou de refus au contrat (`p1-ops` : pas de `accept*`/`refuse*` contrat) ; `createOrganizerContract(+Version)` seulement | écart connu (RV) | Voir RV | neutre | L |  |
| AL-035 | 4.3 | Publication, acceptation, refus (motif obligatoire) de l'événement ; retrait de publication ; écritures déjà faites (D-020) | Ni `published_at`, `accepted_at`, `refusal_reason` (`\d event`) ni opération ; OP-N357 parle de `withdrawEventPublication`, `refuseEvent` : absents | écart connu (RV ; « À coder par la mission v3 » pour le retrait) | Voir RV. **argent** (annulation des écritures avant retrait) | neutre | L |  |
| AL-036 | 4.3 | Modèles de contrat (`contract_template`), archive (`contract_archive`) | Tables absentes (`tables like '%contract%'` : `contract` seule) | écart connu (RV ; ADR-386) | Voir RV | neutre | L |  |
| AL-037 | 4.3 | Dès `LIVE`, `createFeeRule`/`replaceFeeRule` DOIVENT refuser la portée `OPERATOR_CONTRACT` ; `FEE_RULE_CHANGE` limité aux frais de l'organisateur | `fee_rule.scope_type` admet `OPERATOR_CONTRACT` ; `participation-approval-actions.ts:163-166` traite `FEE_RULE_CHANGE` sans cette garde ; marqué « À coder par la mission v3 » | écart connu (RV : « frais OPERATOR_CONTRACT dès LIVE ») | Voir RV. **argent** (frais) | renforce | M |  |
| AL-038 | 4.3 | Contrat validé contre le profil ; signalement et blocage de `LIVE` si le profil contredit | Pas de `funds_holders_allowed` ni de `payout_delay_max` au profil ; `JURISDICTION_SET` seul (`events/status/status.service.ts:169`) | écart connu (RV ; OP-N358 pour `LIVE`) | Voir RV | renforce | M |  |
| AL-039 | 4.4 | Grand livre créé à l'acceptation du contrat ; avant, pas de grand livre ni d'écriture (ADR-390) | `createEvent` appelle `open_event_ledger` (`events/events.service.ts:~135`) ; la SPEC écrit « À coder par la mission v3 : aujourd'hui `createEvent` crée encore le grand livre » ; `event.ledger_id` n'existe pas (lien par `ledger.scope_id`) | écart connu (RV ; OP-N354) | Voir RV. **argent** | renforce | L |  |
| AL-040 | 4.4 | « Le champ `issuer` est retiré (ADR-307) » | `event.issuer` existe (`NOT NULL DEFAULT 'ORGANIZER'`, CHECK `event_issuer`) ; `ledger.issuer_id` aussi ; aucun usage dans `apps/api/src/events` | contradiction (probablement levée avec le retrait de `LEGACY` : mission « modèle unique » MU, ADR-407) | Migration de retrait de `event.issuer` (avec MU) | neutre | S |  |
| AL-041 | 4.4 | `PLATFORM` « seul modèle des événements nouveaux » | L'API force `funds_model = 'PLATFORM'` (`events.service.ts:107-124`) mais la colonne garde le défaut `'LEGACY'` en base (`event.funds_model`, `ledger.funds_model`) et `0106` laisse `LEGACY` admis | écart connu (MU : retrait de `LEGACY`, ADR-407) | Défaut `PLATFORM` puis retrait avec MU ; RS n'écrit rien pour `LEGACY` (ADR-412) | renforce | S |  |

### §5 Grand livre

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-042 | 5.2 | `A-PSP-<canal>` : « Négatif permis : Non » | `packages/ledger-sql/migrations/0037_psp_configurations.sql:591` et `:601` créent les trois `A-PSP-*` avec `allow_negative = true`, `hot = true`. ADR-133 (4) (`docs/DECISIONS_ADR.md:2227`) l'accepte « conformément à ADR-77 » et note la contradiction avec §5.2. `post_transaction` ne contrôle pas le sens d'un compte chaud ; `hot_account_side_check` (vue) ne regarde que les comptes sans `allow_negative` | contradiction | Migration : `UPDATE account SET allow_negative = false WHERE purpose = 'PSP'` et création des nouveaux comptes avec `false` (`open_psp_accounts`). Le contrôle de sens devient alors périodique (alerte `ops_ledger_controls`), pas bloquant, puisque le compte est chaud. Alternative : amender §5.2 pour dire « Oui (ADR-133) » (porteur). **argent** : un test qui échoue d'abord (sens inversé détecté par la vue) | renforce | M |  |
| AL-043 | 5.2 | `A-PSP-<canal>` et `A-BANQUE` : titulaire « Plateforme » | `0037:591` : `owner_party_id = lg.funds_holder_id` ; `open_event_ledger` : `A-BANQUE` à `owner_h_bank` = détenteur du guichet en LEGACY, plateforme seulement en `PLATFORM` (`0106_platform_ledger.sql`, fonction lue en base). `A-TRANSIT`, `A-CAISSE` : détenteur du guichet, conforme | à confirmer | La SPEC décrit sans doute le modèle `PLATFORM` (ADR-313). Amender §5.2 : « détenteur des fonds (la plateforme en modèle `PLATFORM`) ». Si la SPEC est maintenue telle quelle, le code LEGACY la contredit et la clôture « droit net par partie » (§12.1) en dépend : à trancher | neutre | S (texte) |  |
| AL-044 | 5.2 | `allow_negative` de `MERCHANT`, `ORG_CASSE`, `OPE_CASSE`, `LEGAL_BREAKAGE` « posé par le déclencheur `account_merchant_hot`, quelle que soit la valeur demandée » | Déclencheur `account_merchant_hot` (fonction `merchant_account_hot`, lue en base) : ne force que `MERCHANT` (`hot = true`, `allow_negative = true`). Les comptes de casse sont créés `allow_negative = false` dans `open_event_ledger` (cohérent avec le tableau, « sans négatif à la création, ADR-309 », et avec §14.3 ligne 3) | à confirmer | La phrase de §5.2 contredit son propre tableau et §14.3. Corriger la phrase de la SPEC : le déclencheur ne force que `MERCHANT`. Aucun changement de code | neutre | S (texte) |  |
| AL-045 | 5.3 | `journal_transaction.type` « liste fermée, imposée par une contrainte `CHECK` » (25 types) | `journal_transaction_type_check` (base, `NOT VALID`) admet encore `WALLET_REFUND` et `BREAKAGE_REVERSAL` ; `post_transaction` les refuse (`CL001`, ADR-302). `journal_transaction_check2` cite aussi `BREAKAGE_REVERSAL`. Contrat `TransactionType` (`packages/contracts/openapi.yaml:17534-17540`) : 25 types exacts | à confirmer | §14.3 ligne 2 dit « refusés par `post_transaction` » : conforme. Écart seulement sur la lettre de §5.3 (la liste de la contrainte est plus large que le tableau). Choisir : laisser (lignes historiques lisibles) ou retirer les deux valeurs de la contrainte `NOT VALID` | neutre | S |  |
| AL-046 | 5.3 / 10.4 | `ADJUSTMENT`, `ANOMALY_RESOLUTION` : « Source `BACKOFFICE`, deux personnes » ; `S-ATTENTE` « DOIT revenir à 0 avant `SETTLING` » (§5.2, `CL019`) | Constructeurs présents (`apps/api/src/ledger/builders/closing/backoffice.ts:36-80`), contraintes de base présentes (`journal_transaction_check`, `_check2`). **Aucune opération du contrat ni exécuteur d'approbation ne les écrit** : `packages/contracts/openapi.yaml:21970-21972` « à ajouter au contrat (§10.4) » ; `git grep "action: 'ADJUSTMENT'\|'ANOMALY_RESOLUTION'"` dans `apps/api/src` : rien hors constructeur ; seuls des supports de test (`apps/api/test/support/demo-approval-action.ts:31`) les écrivent. `classifyAnomaly` (`openapi.yaml:13643`) n'écrit « aucune écriture ». Consigné par OP-N185 (`docs/POINTS_OUVERTS.md:179`, bloque la production) et ADR-236, mais la mission 11c qui devait le lever a été refondue (ADR-307) sans que rien ne le reprenne. Un `REVERSAL` de la vente réduit déjà `S-ATTENTE` (`0061_edge_post_transaction.sql:744`) ; seul le reste est bloqué. La vente tardive du §12.1 (`SYNC_DEADLINE_PASSED`) dépend de la même écriture manquante. | absent du code (OP-N185, aucune mission ne le porte) | Ajouter les deux opérations du back-office (contrat partagé gelé : ajout rétrocompatible, à signaler avant) et les exécuteurs `ADJUSTMENT` / `ANOMALY_RESOLUTION` sur le flux d'approbation. Borner `ADJUSTMENT` : refuser tout transfert entre portefeuilles et toute sortie d'UV (§6.5 règles 2 et 3), `PLATFORM` garde 5 de `post_transaction` ne couvre que le crédit net. **argent** | affaiblit (nouveau droit d'écriture manuelle au grand livre, même à deux personnes) | L |  |
| AL-047 | 5.3 | `BREAKAGE` : « partage selon `breakage_organizer_bps` ; destination bornée par la loi » ; §4.2 : `ORGANIZER` ou `OPERATOR` « partage selon le contrat » | `apps/api/src/ledger/builders/closing/backoffice.ts:102-104` : si destination `OPERATOR`, toute la casse va à `OPE_CASSE` et `breakage_organizer_bps` est ignoré (« décision du porteur »). Documenté : OP-N227 (`docs/POINTS_OUVERTS.md:221`, commentaire corrigé, comportement conservé) | contradiction | Aligner le constructeur et `closing/calculators/breakage.ts` : partager selon `breakage_organizer_bps` pour `OPERATOR` comme pour `ORGANIZER`, ou amender §4.2 / §5.3 (« `OPERATOR` : tout au prestataire »). **argent** | neutre | S |  |
| AL-048 | 5.3 | `CHARGEBACK` : « Une contestation reçue après le verrouillage n'est écrite nulle part : refus `CL003`, webhook gardé (OP-N222, mission H) » | `post_transaction` refuse `LOCKED` sans exception (`CL003`) ; `record_chargeback` lève `CL003` (base). Webhook gardé : non écrit, marqué « jusqu'à la mission H » (`docs/POINTS_OUVERTS.md:216`, `:4173`) | écart connu (mission CT, `PROMPTS-A-ENVOYER.md:2675` ; H est suspendue) | Coder avec CT ; remplacer « mission H » par « mission CT » dans la SPEC et `docs/POINTS_OUVERTS.md` | neutre | — |  |
| AL-049 | 5.3 | `TOPUP_CASH` / `wallet_topup_headroom` : « `occurred_at` est obligatoire » | `wallet_topup_headroom(uuid, timestamptz)` (base) n'est pas `STRICT` et ne refuse pas NULL : avec NULL, `p_occurred::date` est NULL, le niveau retombe à `NONE` et le total du mois vaut 0 (marge mensuelle pleine). L'API passe toujours une date (`apps/api/src/ledger/db/ledger-queries.ts:98-103`, `psp-topups.service.ts:243`) | à confirmer | Migration : `RAISE EXCEPTION … CL001` si `p_occurred IS NULL`, avec test pgTAP. Risque réel faible (seul l'API appelle) | renforce | S |  |
| AL-050 | 5.4 | « Les huit derniers paramètres sont facultatifs » ; ordre des étapes 0 à 10 | `post_transaction` (base, 14 paramètres, 8 avec défaut) : ordre conforme (tenant, lignes, verrou partagé, idempotence, état, comptes, verrous, sens, lignes, plafonds, `check_balanced` différé). Écart de détail : le contrôle `EDGE_SYNC` (`42501`) et le refus des types retirés (`CL001`) passent avant l'étape 1 | à confirmer | Aucune correction fonctionnelle. Compléter §5.4 : deux gardes avant l'étape 1 (ADR-302, migration 0060). Texte | neutre | S (texte) |  |
| AL-051 | 5.5 / 5.6 | `fee_rule` : bases `PER_TERMINAL_DAY`, `FIXED`, `SALE_AMOUNT` (hors commission), `tax_inclusive`, `tax_code`, `trigger` | Tous acceptés à l'écriture (`fee_rule_basis_check`, `fee_rule_trigger_check` en base ; `apps/api/src/organization/platform/platform.dto.ts:376-384` ; `operators.service.ts:278-291`). **Le moteur n'en lit que cinq combinaisons** : `sql-config-resolver.ts:11-17`, `:58` (`OPERATOR_BASES = TOPUP_AMOUNT, PER_MEDIA`), `:108-115`, `:140-153` (commission `SALE_AMOUNT` par participation, activation `PER_MEDIA`, redevance `FEE_AMOUNT`, PSP `TOPUP_AMOUNT`). `tax_inclusive = false`, `tax_code` et `trigger` ne sont lus nulle part (taxe unique du profil, extraite du TTC ; déclenchement fixé par le type de frais). Une règle `PER_TERMINAL_DAY` ou `FIXED` est donc enregistrée puis ignorée sans erreur | absent du code | Soit refuser à l'enregistrement (`422 VALIDATION_FAILED`) toute règle que le moteur ne sait pas appliquer (renforce, S), soit coder les bases et `tax_inclusive` (L). Test qui échoue si une règle acceptée n'est pas appliquée. **argent** | neutre (refus) / neutre (codage) | M |  |
| AL-052 | 5.5 | « Aucun flottant, ni en TypeScript (utiliser `bigint`) » | Montants relus de la base en `Number` : 26 sites `Number(row.amount/balance/total/outstanding/…)`, par exemple `apps/api/src/cash-sessions/desk-debt.service.ts:114`, `anomalies/anomalies.dto.ts:165`, `customer-app/me.service.ts:218`, `anomalies/suspense-balance.service.ts:47`. Le moteur (`ledger/`, `shared-rules`) est en `bigint` | à confirmer | Lecture seule vers des entiers JSON : exact jusqu'à 2^53, donc sans effet tant que les montants restent sous 9×10^15. Choisir : laisser (consigner) ou convertir via `BigInt`/chaîne aux 26 sites. Aucun calcul n'est fait en flottant | neutre | M |  |

### §6 Portefeuilles

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-053 | 6.3 | « Un agent NE PEUT PAS identifier un portefeuille dont il est titulaire » | `create_kyc_verification` (base, `0096`) compare le téléphone de l'agent à celui du client et lève `CL061` ; **le contrôle est sauté si `app_user.phone` de l'agent est NULL** | contradiction | Refuser aussi quand le téléphone de l'agent est NULL, ou relier l'agent au client par une clé (pas par téléphone). Test pgTAP : agent sans téléphone | renforce | S |  |
| AL-054 | 6.3 | Révocation de l'identification « par deux personnes » (`KYC_REVOCATION`, motif ≥ 10 caractères) | Deux personnes imposées par l'API (`apps/api/src/kyc/kyc-revocation-action.ts:31-34`, `:95-125`) et par `approval_request_check` ; motif ≥ 10 en base. `revoke_kyc_verification(uuid, uuid, text)` est accordée telle quelle à `cashless_app` (`packages/ledger-sql/post-roles.sql:1229-1232`) et ne vérifie pas qu'une demande `APPROVED` existe : un appel direct révoque sans seconde personne | à confirmer | Faire passer l'identifiant de la demande approuvée à `revoke_kyc_verification` et le vérifier en base. La révocation ne fait que resserrer les plafonds, donc risque faible | renforce | M |  |
| AL-055 | 6.3 | « Ni photo, ni numéro complet, sauf si le profil de législation l'exige (`rules.kyc_storage`) » | `rules.kyc_storage` n'existe qu'en SPEC (`git grep kyc_storage` : `docs/SPECIFICATION.md:730` seul). `kyc_verification.id_last4` limité à 4 caractères (`kyc_verification_id_last4_check`) : aucun chemin ne stocke un numéro complet | absent du code | Ne pas coder tant qu'aucun pays ne l'exige (la règle est conditionnelle). Si un profil l'exige : décision du porteur avant code | affaiblit (stocker un numéro de pièce complet expose des données personnelles) | M |  |
| AL-056 | 6.5 | Règle 5 : portefeuille commun (`wallet_scope = ORGANIZER`) « remis à zéro à la date annuelle `uv_deadline` » | `wallet_scope` n'accepte que `EVENT` (`apps/api/src/configuration/settings-catalog.ts:157`, test `settings-catalog.spec.ts:153`) ; `uv_deadline` n'existe pas dans `apps/`, `packages/` ni migrations. La SPEC l'annonce : « À coder par la mission v3 » (lignes 355 et 1463) ; OP-N359 (`docs/POINTS_OUVERTS.md:347`) | écart connu (mission v3) | Aucune avant la mission v3 | neutre | — |  |
| AL-057 | 6.5 | Règles 2 et 3 : « aucune API, aucun écran ne permet de transférer un solde » ; « aucun retrait ni remboursement » | Aucune opération de transfert ni de remboursement au contrat. Garde 5 de `post_transaction` (PLATFORM seulement) laisse passer un `ADJUSTMENT` à net nul entre portefeuilles (commentaire de la garde). Sans route `ADJUSTMENT` en production (AL-046) l'exposition est nulle aujourd'hui | à confirmer | À la création des routes d'`ADJUSTMENT` (AL-046) : interdire en base un `ADJUSTMENT` qui touche un `WALLET_PAID`/`WALLET_PROMO` autrement que par un contre-passation motivée, et le prouver par test | renforce | M |  |

### §7 Bracelets

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-058 | 7.7 (clé dédiée) | « l'application DOIT ensuite désactiver la clé dans KMS (`DisableKey`, puis `ScheduleKeyDeletion`) et renseigner `kms_disabled_at` » | `DisableKey` + `kms_disabled_at` faits : `apps/api/src/kms/aws/aws-kms.ts:200-204`, `apps/api/src/media/keys/key-admin.worker.ts:113-137`. `ScheduleKeyDeletion` n'existe nulle part dans `apps/` ni `packages/` ; `apps/api/src/external-services/trial/aws-trial.ts:5` écrit que la suppression est « une décision humaine ». | absent du code (partiel) | Soit ajouter `scheduleKeyDeletion` au port KMS et l'appeler après `DisableKey` (délai d'attente KMS 7 à 30 jours), soit amender la SPEC (« la suppression planifiée reste une décision humaine »). | affaiblit (SPEC amendée : exigence retirée) ; renforce (code, destruction irréversible) | S |  |
| AL-059 | 7.8 (modes d'activation) | `FIRST_TOPUP` : « Automatiquement à la première recharge » | `apps/api/src/media/lifecycle/lifecycle.dto.ts:16` (`CHANNELS = DESK, FIRST_TOPUP`), `activation.service.ts:67-85` : le canal est un paramètre fourni par l'appelant et seulement contrôlé contre `event.activation_modes`. Aucune activation déclenchée par `apps/api/src/topups/*`. | à confirmer | À confirmer : le guichet appelle-t-il `activateMedia` avec `FIRST_TOPUP` au moment de la première recharge (alors conforme) ? Sinon coder le déclenchement dans le parcours de recharge. | neutre | S à M |  |

### §8 Terminaux

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-060 | 8.1 / 9.3 | Tableau 8.1 `TOPUP_DESK` hors ligne : « Espèces seulement, si `cash_topup_offline` » ; §9.3 : « `cash_topup_offline` : Faux, toujours », « Jamais hors ligne : … recharge en espèces (ADR-137) » | Dépôt = §9.3 : `offline_policy_offline_policy_cash_topup_off` (CHECK `cash_topup_offline IS NOT TRUE`), `set_offline_policy` lève `CL047`, `offline-operation.processor.ts:148-151` rejette `TOPUP_CASH` (`OFFLINE_NOT_ALLOWED`). | contradiction (interne à la SPEC) | Texte de la SPEC seulement ; corrigé par WP02 (`f4237d225`), sous réserve de sa relecture. | neutre | S |  |
| AL-061 | 8.1 (catalogue) | « Les relevés commerçants DOIVENT pouvoir détailler les ventes par article et par taux de taxe » | La donnée existe (`sale_line` : `label_fr/en`, `vat_rate_bps`, `unit_price`, copiés à la vente ; `apps/api/src/sales/sales.service.ts:105` la rend par vente via `getSale`). `apps/api/src/statements/*` (relevé de partie) n'utilise pas `sale_line` ; seul `event-charts.sql.ts:152` agrège par article, sans taux, hors relevé commerçant. | absent du code | Ajouter au relevé commerçant (ou à une opération dédiée) un agrégat par article et par taux. Ajout rétrocompatible au contrat : à signaler au porteur avant (consigne du 05/11). | neutre ; argent (lecture seule, aucune écriture) | M |  |
| AL-062 | 8.1 / 8.2 | `TOPUP_DESK` : moyens « Espèces, Wave, Orange Money, carte » ; aucune règle sur l'OS | `device_ios_no_topup_desk` (`0022_device_enrollment.sql:85`) interdit `TOPUP_DESK` sur iOS ; refus d'enrôlement `0022:337, :409`. La SPEC ne le dit pas. | à confirmer | Le dépôt est plus strict que la SPEC. Ajouter la règle à §8.2 (« iOS : pas de guichet de recharge ») plutôt que de retirer la contrainte. | affaiblit (contrainte retirée) ; neutre (SPEC amendée) | S |  |
| AL-063 | 8.2 | « Version minimale de l'application … servie dans `DeviceConfig` … après un délai, ne peut plus **ouvrir** de session. **À coder par la mission v3.** » | Aucun champ `min_app_version` dans `DeviceConfig` ni dans `openapi.yaml` ; `device.app_version` seul (`device_app_version` CHECK). | écart connu (mission v3) | Rien dans RS. Vérifier que POINTS_OUVERTS et PROMPTS (mission v3) portent la règle. | renforce (une fois codée) | M |  |
| AL-064 | 8.3 / 9.8 | « le terminal affiche un QR dynamique (… expiration 60 s) » ; §9.8 : « Durée de vie d'un QR : 60 s, **fixe**, plateforme » | `apps/api/src/payment-requests/payment-request.dto.ts:16, :51-54` : défaut 60 s mais le terminal choisit `ttl_seconds` de 15 à 300 s ; contrat `openapi.yaml:6768-6772` (`minimum 15, maximum 300, default 60`). | contradiction | Fixer la durée à 60 s : retirer `ttl_seconds` (retrait du contrat : à soumettre) ou borner `minimum = maximum = 60`. Test : une demande avec `ttl_seconds = 300` est refusée ou ramenée à 60 s. | renforce (durée maximale 300 s → 60 s) | S |  |
| AL-065 | 8.5 (OTP) | « 10 demandes par adresse IP et par heure » | Défaut 10 (`apps/api/src/config/config.ts:675-678`) mais réglable de 1 à 100 000 par `CUSTOMER_OTP_IP_HOURLY_MAX` (variable d'environnement). Le reste (3 envois / 15 min, 5 essais, blocage 30 min, `429 OTP_RATE_LIMITED`) est conforme (`customer-auth.service.ts:27-31, :254-255`). | à confirmer | La SPEC fixe 10 ; l'environnement peut l'élargir à 100 000. Soit plafonner la variable à 10 en production, soit écrire dans la SPEC « 10 par défaut, réglable ». | renforce (variable plafonnée à 10 en production) | S |  |
| AL-066 | 8.5 (aucun remboursement) | « Aucun remboursement du solde … ni demande de remboursement » | Fonctions, routes et table `refund_request` retirées (`0105_refund_drops.sql`). Reste historique : `WALLET_REFUND` dans le CHECK de `journal_transaction.type` (NOT VALID) et colonnes `event.refund_*` gardées (`0105` en-tête, ADR-309). Aucun constructeur : `apps/api/src/statements/account-mappings.service.ts:18`. | écart connu (ADR-309, mission B) | Aucune correction RS. Vérifier qu'un test interdit toute nouvelle écriture `WALLET_REFUND`. | neutre | S |  |

### §9 Hors ligne

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-067 | 9.3 niveau 1 | Plafond prestataire « rattaché à l'événement » ; route `/operators/{id}/events/{event_id}/offline-ceiling` | Plafond rattaché au prestataire : `offline_policy_scope_guard` exige `scope_id = operator_id` (`0043_offline_policy.sql:90`), `set_offline_policy` idem ; routes `GET/PUT operators/{operator_id}/offline-ceiling` (`offline-policy.controller.ts:56-61`, `openapi.yaml:5473`). | écart connu (mission v3 : ADR-393, OP-N362) | Pas dans RS. Hors RS : migration des politiques (valeur effective avant = après), nouvelle route. | renforce | L |  |
| AL-068 | 9.3 niveau 2 | « Sans plafond posé pour l'événement : hors ligne interdit » ; l'organisateur « ne peut l'accepter que si le prestataire l'a autorisé » | `effective_offline_policy` (base) : `coalesce((SELECT offline_enabled FROM cap), true)` : **sans plafond, le hors ligne reste permis** si l'organisateur l'a activé. | écart connu (mission v3 : ADR-393) | Quand v3 code ADR-393 : absence de plafond ⇒ `false`. À signaler : tant que v3 n'est pas faite, un événement sans ligne `OPERATOR_CEILING` peut vendre hors ligne sur la seule décision de l'organisateur. | renforce (la correction) | M |  |
| AL-069 | 9.3 niveau 2 | « Un champ vide hérite de la valeur posée par le prestataire » ; « valeur supérieure … refusée à l'écriture (`422 VALIDATION_FAILED`) » | Un champ `EVENT` vide ne reprend pas la valeur du prestataire : défaut `false`/`0` (`effective_offline_policy`). Aucun refus à l'écriture : seulement rabotage à la lecture (`capped`) ; `offline-limits-action.ts:58` ne valide que la forme. | écart connu (mission v3 : ADR-393) | Hors RS. Test à écrire par v3 : l'organisateur ne peut ni augmenter un plafond ni activer sans autorisation du prestataire. | renforce | M |  |
| AL-070 | 9.3 | « portée `ORGANIZER` retirée, ADR-393 » | `offline_policy.scope_type` admet `ORGANIZER` ; priorité 3 dans `effective_offline_policy` ; routes `getOrganizerOfflinePolicy` / `setOrganizerOfflinePolicy` (`openapi.yaml:5561`, `offline-policy.controller.ts:67-79`) ; action `OFFLINE_LIMITS_CHANGE` niveau `ORGANIZER` (`offline-limits-action.ts:25-27`). | écart connu (mission v3 : ADR-393) | Hors RS. Attention WP17 (RS) : « `OFFLINE_LIMITS_CHANGE` couvre les quatre écritures » inclut aujourd'hui `ORGANIZER` ; ne pas la consolider avant v3. | renforce | M |  |
| AL-071 | 9.6 (table) | Lignes de catalogue invalides : « anomalie `SALE_LINES_MISMATCH` (audit, D-018 ; mission v3) » | Aucun `SALE_LINES_MISMATCH` dans `apps/api/src/offline/**` ni dans la liste des anomalies (`anomaly-writer.ts:9-13`). | écart connu (mission v3) | Rien dans RS. | renforce | M |  |

### §10 API

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-072 | 10.1, 15 | « Limite de débit générale : `429` avec `Retry-After`, sur toutes les opérations… À coder » (300/min par personne, 600/min par terminal) | Aucun limiteur global : `git grep Throttler\|rate.limit` ne trouve que des limites par parcours (`customer-auth.service.ts:46`, `enrollment.service.ts:275`, `claims.service.ts:153`…). `docs/10-charte-performance-securite.md:34,83` (API-4, « Écart ») | écart connu (mission CP, `PROMPTS-A-ENVOYER.md:2751`) | Coder après décision du porteur sur l'emplacement des compteurs (Redis écarté, ADR-78) ; jamais sur les lots hors ligne | renforce | M |  |
| AL-073 | 10.2 | Clés d'idempotence « que le serveur préfixe (`app:`, `pos:<client_id>:`, `bo:`) » | 18 routes en `scope: 'plt:'` (`apps/api/src/approval/approval.controller.ts:3-4,54`) pour les personnes de la plateforme ; préfixe absent de la liste de la SPEC (`pos:` : V2, non servi) | contradiction (SPEC incomplète) | Ajouter `plt:` au §10.2 (clé d'une personne de la plateforme) ; aucun changement de code | neutre | S |  |

### §11 Argent réel

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-074 | 11.1 | « Un webhook DOIT être vérifié (signature), stocké brut… Un webhook inconnu ou invalide est conservé et signalé » | Un refus n'écrit « AUCUNE ligne… ni au registre brut » : compteur durable sans corps, journal avec empreinte SHA-256, alerte bornée (`apps/api/src/webhooks/webhook-rejections.ts:1-4`) ; `UNKNOWN_CONFIG` répond 404 neutre (`webhook-intake.service.ts:63-69`). Seuls les webhooks vérifiés sont stockés bruts (`0038_psp_topups.sql:248`) | contradiction (voulue par le code : on ne stocke pas le corps d'un appelant non authentifié) | Préciser la SPEC : « signalé (compteur, empreinte du corps, alerte), corps non conservé ». Conserver le corps (alignement sur la lettre) élargirait la surface : à ne faire que sur décision | neutre (correction de la SPEC) ; affaiblit si l'on code la conservation | S (SPEC) / M (code) |  |
| AL-075 | 11.1 | « Webhooks entrants des PSP : signature HMAC ou mécanisme du PSP, vérifiée avant tout traitement » (§10.3) | PayDunya : la preuve d'origine est une valeur fixe `sha512(clé maître)` ; la notification n'est qu'un signal, le crédit vient d'une relecture authentifiée (`apps/api/src/psp/paydunya/paydunya-adapter.ts:3-9`) | écart connu (ADR-238, OP-N199 à N201, décision D2 du porteur) | Aucune ; levée par l'essai réel PayDunya (mission 13). Vérifier que l'entrée `POINTS_OUVERTS`/ADR-238 porte la condition de levée | neutre | S |  |
| AL-076 | 11.1 | Carte : agrégateur local « adaptateur V1 : PayDunya », 3-D Secure obligatoire | PayDunya renvoie toujours `threeDs: 'NOT_PERFORMED'` ; `topups/psp/card-checks.ts:3` ne crédite que `SUCCEEDED` : une recharge carte PayDunya est reçue, jamais créditée (`paydunya-adapter.ts:9,239`) | écart connu (ADR-238, D7) | Aucune avant l'essai réel ; la SPEC peut noter « carte PayDunya non créditée en V1 » | neutre | S |  |
| AL-077 | 11.1 | « Limite connue : aucune route ne permet à un `PLATFORM_ADMIN` de créer une configuration au titulaire plateforme (ADR-315, OP-N237), et `storePspSecret` ne l'accepte pas (ADR-348) » | Toujours vrai : `psp-configuration-action.ts:92,122` ne traite le titulaire plateforme que par `assertPlatformHolderPerson` ; ADR-315 « reporté » | écart connu (ADR-315, OP-N237, ADR-348 ; mission non nommée dans `PROMPTS`) | Porter l'accès HTTP du `PLATFORM_ADMIN` aux prestataires : décision du porteur (droit nouveau) | affaiblit (élargit un droit) | M |  |
| AL-078 | 11.2 | « Limite connue : le passage en créance n'est pas servi à un `PLATFORM_ADMIN` par HTTP (ADR-315, OP-N237) » | `desk-debt.controller.ts:43-65` : la demande de passage en créance utilise `actor.operatorId` ; seule la lecture a une route plateforme (`OperatorDeskDebtController`, ADR-350) | écart connu (ADR-315, OP-N237) ; argent | Même décision que AL-077 ; test d'abord (argent) | affaiblit | M |  |

### §12 Clôture et contrôles

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-079 | 12.1 (matrice) | Colonne « Types acceptés » : `RECONCILING` et `SETTLING` ne citent pas `DESK_DEBT_TO_OPERATOR` | Le moteur l'accepte en `RECONCILING` et `SETTLING` (source `BACKOFFICE`) (`apps/api/src/ledger/status-matrix.ts:114,128`) ; cohérent avec §11.2 (la dette bloque `SETTLING`, donc le passage en créance précède) | contradiction (SPEC incomplète) ; argent | Ajouter le type aux deux lignes de la matrice du §12.1 | neutre | S |  |
| AL-080 | 12.1 (matrice) | `SETTLING` : « D'abord `BREAKAGE` (clé `closing:…`) » ; `BREAKAGE` du guichet de retour listé en `LIVE`, `CLOSING`, `RECONCILING` seulement | `SETTLING` accepte aussi la clé du guichet de retour (`status-matrix.ts:137` : `[CLOSING_BREAKAGE_KEY, COUNTER_BREAKAGE_KEY]`) | à confirmer (plus permissif que la SPEC ; aucun ADR trouvé : une restitution au guichet pendant le règlement est peut-être voulue) | Soit ajouter la casse du guichet de retour à `SETTLING` dans la SPEC, soit retirer la clé du motif en `SETTLING` | renforce (si retrait du code) ; argent | S |  |
| AL-081 | 12.1 (`DRAFT`) | « Aucune écriture tant que le contrat de l'événement n'est pas `ACCEPTED` (la base refuse) » | `contract` n'a pas de colonne de statut ni d'`ACCEPTED` (`\d contract`) ; `createEvent` crée encore le grand livre (SPEC §4.2 ligne 419 : « À coder par la mission v3 ») ; aucune fonction de la base ne teste un contrat accepté | écart connu (mission RV) | Coder avec RV (contrat négocié, grand livre créé à l'acceptation) | renforce | L |  |
| AL-082 | 12.1 | « Si `wallet_scope = ORGANIZER`… Règles du grand livre commun (D-015, D-021) : conditions de clôture limitées à l'`event_id` ; chaque contrat garde sa part de casse… À coder par la mission v3 » | Colonne `wallet_scope` absente (`information_schema`), `set_event_status` calcule sur tout le grand livre (`closing_new_conditions`, `desk_debt`) | écart connu (mission RV) ; argent | Coder avec RV | neutre | L |  |
| AL-083 | 12.1 | « Remise à zéro annuelle (`uv_deadline`, D-016)… `BREAKAGE`, au plus une par portefeuille et par an. À coder par la mission v3 » | Aucune trace de `uv_deadline` dans le code ni la base (`git grep uv_deadline` : seulement `audit-spec` et `PROMPTS`) | écart connu (mission RV) ; argent | Coder avec RV | neutre | M |  |
| AL-084 | 12.1 | « Événement annulé (D-022, ADR-399)… Rien n'est codé, points à décider » | Aucun type d'écriture ni statut d'annulation ; statuts de l'événement : `DRAFT…CLOSED` seulement (`event_status_transition`) | écart connu (mission EA) ; argent | Décisions du porteur d'abord (OP-N373) ; l'agent ne choisit pas | neutre | L |  |
| AL-085 | 12.1 | « Ordre de clôture (ADR-309), seul valable… Le scénario de référence suit encore l'ancien ordre » ; critères 1 et 3 §16 | Les six étapes et leur ordre sont imposés par `record_closing_step` et `closing_new_conditions` (`CLOSING_STEPS_DONE`) ; le scénario rejoué par l'API repasse l'événement en `LEGACY` (`apps/api/test/scenario/api-config-fixture.ts:45-56`) | écart connu (mission MU, ADR-407) | Réécrire le scénario en `PLATFORM` avec MU | neutre | L |  |
| AL-086 | 12.2 | « Alerte critique : WhatsApp et e-mail à la personne d'astreinte, accusé en 10 min, sinon seconde personne. À coder » | Une alerte = ligne d'audit `OPS_ALERT` + `pg_notify` + journal ; « aucun envoi à une personne » (`apps/api/src/processes/ops-alerts.ts:1-7`, décision C-010) | écart connu (mission HE, `PROMPTS-A-ENVOYER.md:2663`, OP-N132) | Coder avec HE ; deux personnes à désigner | renforce | M |  |
| AL-087 | 12.2 | Types d'anomalie : « Liste fermée… ajouter un type exige… une ligne dans ce tableau » ; « 10 types classables, 13 autres » | `CHECK` de `anomaly.kind` : 22 types, dont `ISSUANCE_COVERAGE_GAP` (mission J, citée au §12.1) **absent du tableau** ; 10 classables (`anomaly_classifiable`) et 12 non classables ; le tableau en liste 22 dont `SALE_LINES_MISMATCH` (pas en base) ; le texte dit 13 | contradiction (SPEC interne) | Ajouter la ligne `ISSUANCE_COVERAGE_GAP` (Classable : non) et corriger « 13 » en « 12 » (ou 13 avec `SALE_LINES_MISMATCH`) | neutre | S |  |
| AL-088 | 12.2 | `SALE_LINES_MISMATCH` « (mission v3, pas encore en base) » | Absent du `CHECK` | écart connu (mission RV) | Coder avec RV | renforce | S |  |

### §13 Sécurité et données

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-089 | 13.1 | « Les vues sont en `security_invoker = true` » | Deux vues sans l'option : `vendor_public` (`security_barrier` seul, `0031_vendors.sql:126` ; masque `pin_hash`) et `edge_device_seq_acked` (`0063_edge_replication.sql:237` ; filtrée par `app.gateway_id`, droit étroit) ; les autres vues (dont `desk_debt`, `party_position`, `ledgers_to_seal`) sont en `security_invoker` | contradiction (vues voulues en définisseur, sans ADR trouvé) | Écrire l'exception dans la SPEC et un ADR, ou passer en `security_invoker` après essai (peut casser la lecture étroite) | affaiblit (SPEC amendée : exception à une règle d'isolation) ; renforce (code) | S |  |
| AL-090 | 13.4 | « Appareil rooté, attestation invalide ou application altérée : révocation » | L'attestation n'est vérifiée qu'à l'enrôlement (`apps/api/src/attestation/*`, `devices/enrollment`) ; aucune nouvelle attestation au renouvellement ni au signal de vie (`git grep -i attest apps/api/src/devices/tokens apps/api/src/devices/heartbeat` : rien) ; révocation manuelle seulement (`device-admin.controller.ts:26`) | à confirmer (peut relever de l'app terminal, non commencée, §2.1) | Décider si le serveur doit révoquer sur attestation périodique ; sinon préciser la SPEC | renforce | M |  |
| AL-091 | 13.4, 13.2 | Clés dans l'Android Keystore, SQLCipher, mode kiosque, PIN vendeur côté terminal | Application terminal absente du dépôt (`tools/nfc-bench/README.md` : code Flutter/Android « NON TESTÉ SUR APPAREIL ») ; côté serveur, PIN vendeur conforme (`VENDOR_PIN_INVALID`, mission 11a) | écart connu (SPEC §2.1 : apps non commencées ; mission non nommée) | À planifier avec les applications Flutter | neutre | L |  |
| AL-092 | 13.5 | « Pas encore codé pour le numéro et l'historique du compte… une mission dédiée le fait avant le premier événement réel » ; « Anonymisation ; à coder (D-028) » | Seul le profil est anonymisé (`profile-purge.worker.ts`, `0127_user_profile_functions.sql:239-255`, défaut 395 jours) | écart connu (mission AF, `PROMPTS-A-ENVOYER.md:2687`) | Coder avec AF | renforce | L |  |
| AL-093 | 13.5 | « Aucune donnée personnelle dans `memo` ni `metadata`… Un test DOIT le vérifier » | Aucun test trouvé (`git grep` sur `memo` avec nom ou téléphone dans `apps/api/test/unit`, `packages/ledger-sql/tests` : rien) | écart connu (mission AF, C-D05-008) | Ajouter le test avec AF (échec si un nom, téléphone ou e-mail apparaît dans `memo`/`metadata`) | renforce | M |  |
| AL-094 | 13.5 | « Restauration d'une sauvegarde : les anonymisations faites après la date de la sauvegarde DOIVENT être rejouées » | Aucun mécanisme de rejeu | écart connu (missions AF et HE) | Coder avec AF ; procédure dans le guide d'exploitation (HE) | renforce | M |  |
| AL-095 | 13.5 | Durées « à fixer » : codes à usage unique (« Purge »), journal d'audit, KYC, personnel | Pas de purge des codes à usage unique repérée ; journal d'audit en ajout seul sans durée ; « Les durées « à fixer » bloquent la production » | à confirmer (durées à décider par le juriste ; la purge technique des codes n'a pas été retrouvée) | Décision du porteur et du juriste, puis purge | renforce | M |  |
| AL-096 | 13.6 | « Fiche d'incident (six types) et guide d'exploitation DOIVENT exister avant le premier événement réel » | Aucun document `docs/` correspondant (`ls docs`) | écart connu (mission HE) | Rédiger avec HE | neutre | M |  |
| AL-097 | 13.7 (2) | « une tâche de surveillance DOIT, toutes les 10 s, repérer… toute transaction… ouverte depuis plus de 60 s, l'interrompre (`pg_terminate_backend`) et lever une alerte » | La tâche repère et alerte, mais « Aucun arrêt de session : `transaction_timeout = 60 s` du rôle applicatif coupe déjà » (`apps/api/src/processes/controls/long-transactions.worker.ts:1-7` ; `ops_long_transactions` ne fait que lire `pg_stat_activity`, `0087_ops_functions.sql:287`) | contradiction (décision de la mission 9b, sans ADR retrouvé) | Soit retirer « l'interrompre » de la SPEC (le délai du rôle suffit), soit coder `pg_terminate_backend` (droit sur les sessions des autres rôles : à soumettre) | neutre (SPEC) ; affaiblit si l'on donne le droit de terminer les sessions | S (SPEC) / M |  |

### §14 Compléments de schéma

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-098 | 14.3 | `otp_challenge.purpose` : « seul `LOGIN` » | `otp_challenge_purpose_check` (base, `NOT VALID`) : `LOGIN`, `PHONE_CHANGE`. `PHONE_CHANGE` est utilisé (`apps/api/src/customer-auth/customer-auth.service.ts:59`, mission K, profil de l'utilisateur). Aucun ADR ni OP ne l'explique | à confirmer | Amender §14.3 : « `LOGIN` et `PHONE_CHANGE` (mission K) » ; le retirer casserait le changement de numéro | neutre | S (texte) |  |

### §15 Exigences non fonctionnelles

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-099 | 15 (Charge) | « Le test de charge DOIT démontrer deux fois cette cible (400 terminaux, 100 ventes/s)… trois événements simultanés » | **Aucune mesure de charge dans le dépôt** (`docs/10-charte-performance-securite.md:31,146`, MES-1 « Écart »). Existent : mesures en série sur la base d'essai, `apps/api/test/integration/end-to-end/payment-latency.spec.ts` (200 paiements, p95 ≤ 200 ms, p99 ≤ 500 ms), `offline-concurrency.spec.ts` (100 rejeux, 50 envois), `cash-concurrency.spec.ts`, `psp-concurrency.spec.ts` ; `tools/activite-simulee` génère de l'activité mais ne mesure pas | écart connu (missions CP et 13) | Banc à débit imposé (MES-1) sur la production avant ouverture | neutre | L |  |
| AL-100 | 15 (Latence) | « bout en bout p95 ≤ 1,2 s… réseau + serveur p95 ≤ 800 ms… à confirmer par la mesure depuis Dakar (OP-N11) » | Seule la tranche « serveur seul » est mesurée (même fichier, seuils identiques à la SPEC, tests écartés de la passe parallèle) ; aucune mesure réseau ni bout en bout | écart connu (mission 13, OP-N11) | Mesure à Dakar, en début de mission 13 | neutre | M |  |
| AL-101 | 15 (Lecture NFC) | « Recommandé : 95 % des lectures en 300 ms ou moins et au plus 2 % d'échecs… Toléré : 500 ms et 5 % » | Banc `tools/nfc-bench` (non testé sur appareil) ; critères du banc ajoutent un p99 (500 ms et 800 ms) que la SPEC ne cite pas (`tools/nfc-bench/README.md:5-9`) | à confirmer (l'ADR-39 fait peut-être foi) | Aligner la SPEC sur l'ADR-39 ou retirer le p99 du banc | neutre | S |  |
| AL-102 | 15 (Observabilité) | « Journaux structurés avec `X-Request-Id`, métriques (latence, erreurs, taille des files hors ligne), alertes » | `X-Request-Id` et journaux conformes (`apps/api/src/http/request-id.middleware.ts`) ; aucune métrique (`git grep prom-client\|opentelemetry\|/metrics` : rien ; charte MES-3 « Écart ») | écart connu (mission CP) | Métriques et traces (OpenTelemetry, CloudWatch selon `docs/08`) | renforce | M |  |
| AL-103 | 15 (Disponibilité, Sauvegardes) | « repartir en 1 heure au plus » ; « perte admise 5 minutes » ; « essai de restauration chronométré » ; région `eu-west-3` ; seconde région | Hors dépôt : pas d'infrastructure ni de procédure de restauration | écart connu (mission HE) | Mission HE | neutre | L |  |
| AL-104 | 15 (Langues) | « Cinq langues dans toutes les interfaces… notifications du personnel partent en français seulement (OP-N315) » | Back-office : cinq langues contrôlées par test (`test/ui/i18n-translations.test.ts`). `ProblemCode` : fr et en seulement (`apps/api/src/http/language.ts:6`) ; notifier : `MessageLocale = 'fr' \| 'en'` (`apps/api/src/notifier/messages.ts:4`) | à confirmer (le fr/en des `ProblemCode` est décidé dans `interfaces.md` §5 ; les rappels sont portés par G) | Notifier : renvoi WP17. `ProblemCode` en cinq langues : à décider (la SPEC ne précise pas si l'API est une « interface ») | neutre | M |  |
| AL-105 | 15 (Accessibilité) | « WCAG 2.1 AA… contrôlé automatiquement dans chaque application… défauts connus : contraste (OP-N251) et focus des dialogues (OP-N259) » | Contrôle automatique du back-office par axe (`apps/back-office/e2e/a11y/*.spec.ts`) ; OP-N251 (`ink3` 4,44:1) et OP-N259 toujours ouverts (`docs/POINTS_OUVERTS.md:239,247`) ; apps festivalier et terminal absentes | écart connu (OP-N251, OP-N259 ; mission non nommée) | Décision du porteur sur `ink3` ; corriger les dialogues | renforce | S |  |
| AL-106 | 15 (Volumétrie) | « `posting` DEVRAIT être partitionné… au-delà de 50 millions de lignes » | `posting` non partitionné (`relkind = 'r'`) ; condition non atteinte | absent du code (conditionnel, sans effet avant le seuil) | À revoir avec le banc de charge | neutre | M |  |
| AL-107 | 15 (Limite de débit) | « 300 requêtes par minute et par personne, 600 par terminal… À coder » | Voir AL-072 | écart connu (mission CP) | Voir AL-072 | renforce | M |  |

### §16 Acceptation

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-108 | 16 (1, 3) | pgTAP et scénario de référence « jusqu'à `CLOSED` et `LOCKED` en modèle `PLATFORM` » | Scénario encore `LEGACY` (voir AL-085) | écart connu (mission MU, ADR-407) | Avec MU | neutre | L |  |
| AL-109 | 16 (4) | Vecteurs du format B, dérivation, chiffrement par les apps Flutter et le serveur | Apps non commencées (§2.1) ; vecteurs serveur seulement | écart connu (apps clientes) | Avec les apps | neutre | L |  |
| AL-110 | 16 (5) | Test de charge, trois événements simultanés | Voir AL-099 | écart connu (CP, 13) | Voir AL-099 | neutre | L |  |
| AL-111 | 16 (6) | « Coupure : 10 terminaux hors ligne pendant 30 minutes, puis synchronisation ; zéro doublon… `S-ATTENTE` = somme des dépassements » | Pas de test à 10 terminaux sur 30 minutes ; le parcours `offline-journey.spec.ts` couvre un terminal et trois ventes ; `offline-concurrency.spec.ts` couvre les rejeux | absent du code (test automatisé introuvable) | Écrire le test (argent : écarts en `S-ATTENTE`) | renforce | M |  |
| AL-112 | 16 (9) | « Contrat négocié : proposer, refuser, reproposer, accepter ; publication et retrait » | Contrat sans statut (voir AL-081) | écart connu (mission RV) | Avec RV | neutre | L |  |
| AL-113 | 16 (10) | « Clôture complète d'un événement `PLATFORM` : dette du guichet, six étapes, versement unique, verrouillage » | `apps/api/test/scenario/closing-journey.spec.ts:343` joue la clôture complète en `LEGACY` seulement ; aucun parcours complet en `PLATFORM` | écart connu (mission MU) | Lever avec MU | neutre | M |  |
| AL-114 | 16 (13, 14, 15 à 19) | Recharge réelle Wave/OM/carte ; événement annulé ; restauration ; test d'intrusion ; avis juriste et expert-comptable ; guide d'exploitation ; zéro point ouvert bloquant | Preuves hors dépôt, par nature (essais réels, rapports) ; 14 : voir AL-084 | écart connu (missions 13, HE, EA ; avis externes) | — | neutre | — |  |
| AL-115 | 16 (Traçabilité) | « Un registre séparé donnera à chaque règle un identifiant stable et le test qui échoue si elle est violée. À créer » | Aucun registre règle → test (seulement `audit-spec/registre_constats.csv` et `registre_decisions.csv`) | absent du code (non marqué à coder par une mission nommée) | Créer le registre ; la présente liste (WP01) peut en être la base | renforce | M |  |

### §17 Valeurs par défaut

Aucune ligne : section conforme (voir « Sections passées en revue »).

### Annexe A

| ID | § SPEC | Règle (citation courte) | État du dépôt (fichier:ligne) | Classement | Correction proposée | Sécurité | Coût | Décision du porteur |
|---|---|---|---|---|---|---|---|---|
| AL-116 | Annexe A | Termes « Contrat (statuts `PROPOSED`, `ACCEPTED`, `REFUSED`) », « Modèle de contrat », « Publication », « wallet_scope » | Aucune table ni colonne correspondante (`\d contract` : pas de statut ; pas de table de modèle ni de publication ; pas de `wallet_scope`) | écart connu (mission RV) | Avec RV | neutre | L |  |

## Sections passées en revue

### §0 à §4

| Sous-section | Règles vérifiées (environ) | Résultat |
|---|---|---|
| §0.1 Mots normatifs | 0 (définitions) | sans objet |
| §0.2 Fichiers livrés | 14 fichiers : présence et rôle | 14 présents ; schéma historique (ADR-400) respecté ; 1 point à confirmer ((ligne retirée : conforme)) |
| §0.3 Priorité | 3 (ordre, signalement, alignement) | conforme (CLAUDE.md et ADR-411 l'appliquent) |
| §0.4 Points non tranchés | 3 (OP-B port + faux ; OP-N valeur par défaut ; Q1 à Q6) | conforme ; faux refusé en production (`kms/production-guard.ts`, `config.ts:220-338`) |
| §1.1 Ce que fait le système | 2 | conforme |
| §1.2 Composants | 7 (PostgreSQL 17, KMS, NestJS, Next.js…) | conforme ; Flutter : voir AL-001 |
| §1.3 Hors périmètre | 8 (V2 non implémenté, pas de billetterie, `nfc-sdk` absent…) | conforme |
| §2.1 Monorepo | 14 chemins | 12 conformes ; `apps/terminal`, `apps/customer` absents (AL-001) ; éléments V2 interdits absents |
| §2.2 Règles d'architecture | 7 | r.1 conforme (`cashless_app` : SELECT seul sur les 3 tables) ; r.2 conforme (aucun `INSERT` direct dans `apps/api/src`) ; r.3 conforme (`db/tenant-tx.ts:38`, `set_config(…, true)`, 128 tables sous RLS forcée, `platform-tx.ts`) ; r.4 conforme (19 opérations sans clé = liste fermée §10.2) ; r.5 conforme (types générés) ; r.6 contradiction (AL-002, AL-003) ; r.7 conforme (aucune colonne `timestamp` sans fuseau) |
| §2.3 Processus | 12 | 12 processus, 12 `DATABASE_URL_*` ; aiguillage : AL-004 |
| §3.1 Hiérarchie | 12 entités | conforme sauf AL-005 (à confirmer) ; `operator_id` sur chaque table sauf 8 tables de référence |
| §3.2 Rôles humains | 9 rôles × droits, « Qui attribue quoi », serveur d'identité (≈ 45 règles) | écarts AL-006 à AL-009 ; reste conforme ou consigné (OP-N331 à N337, OP-N352) |
| §3.3 Connexion du personnel | ≈ 18 règles | écarts AL-008, AL-010, AL-011, AL-012, AL-013 ; reste conforme |
| §3.4 Double validation | ≈ 40 règles (liste, 2 mécanismes, 28 actions, acteurs non humains, KMS) | écarts AL-014 à AL-019 ; rôles et jeton conformes ; versements : renvoi F |
| §4.1 Cascade | ≈ 20 | écarts AL-020 à AL-026 |
| §4.2 Paramètres | 17 lignes | écarts AL-027 à AL-032 ; 8 lignes conformes |
| §4.3 Contrats | ≈ 30 | écarts AL-033 à AL-038 (RV) ; champs conformes listés ci-dessus |
| §4.4 Détenteur des fonds | ≈ 12 | écarts AL-039 à AL-041 ; `funds_model` figé et titulaires conformes |

Non vérifié (à dire) : équivalence cas par cas du moteur (renvoi §5) ; comportement hors ligne d'un vendeur retiré (`sync_protocol.md` §7.2, renvoi §9) ; contrôle `PSP_CONFIGURATION` quand le titulaire est la plateforme (ADR-313 E5, OP-N237) ; `unlockVendor`/`unlockCashier` « jamais la personne bloquée » (cité par OP-N337, non relu dans le code) ; chemins hors ligne et PSP pour `config_version_id` (AL-026).

### §5, §6 et §14

| Section | Règles vérifiées (≈) | Résultat |
|---|---|---|
| 5.1 Invariants | 9 (G1 à G8, unités mineures) | Conforme : `posting_balanced` différé, clés étrangères composites, `ledger_invariant`, `tx_immutable`/`posting_immutable`, unicité + `request_hash`, `bigint`, `balance_drift`, `hot_account_side_check` (contrôlés par `ops_ledger_controls`) |
| 5.2 Plan de comptes | 43 (37 comptes + 6 règles) | 3 écarts : AL-042 (contradiction), AL-043 et AL-044 (à confirmer). Tous les codes, familles, sens, `hot`, `allow_negative` autres que ceux-là conformes (`open_event_ledger`, `open_participation_account`, `open_event_wallet`, `0036`) ; `account_hot_switch` conforme ; portefeuille jamais chaud (contrainte) |
| 5.3 Types | 35 (25 types, sources, contraintes, exemple, gardes de conversion) | 5 écarts : AL-045, AL-046, AL-047, AL-048, AL-049 ; le reste conforme. Lignes DEPOSIT_*, BREAKAGE (restitution), PAYOUT_* : renvoyées (voir « Renvois ») |
| 5.4 Moteur | 24 | 1 écart de texte (AL-050) ; conforme sinon |
| 5.5 Calculs | 28 (9 règles, 19 cas) | Conforme en moteur et tests ; AL-052 (`Number`) à confirmer |
| 5.6 Règles de frais | 12 | 1 écart : AL-051 (bases et champs acceptés mais non appliqués) |
| 5.7 Erreurs | 44 | Conforme ; `CL024` retiré tenu ; nouveaux codes `CL093`-`CL101` renvoyés à WP05/WP06 |
| 5.8 Scénario | 3 | Conforme : rejeu API deux fois, 0 transaction au second (`apps/api/test/scenario/replay.spec.ts:172`, `api-config-replay.spec.ts:326`, `closing-journey.spec.ts:634`) ; titre de test périmé « frais de remboursement » (`api-config-replay.spec.ts:274`), sans effet |
| 6.1 Portefeuille et support | 5 | Conforme |
| 6.2 Ordre de consommation | 3 | Conforme (`spendSplit`, cas 13, 14, 19) |
| 6.3 Plafonds et identification | 22 | 4 écarts : AL-021, AL-053, AL-054, AL-055 ; le reste conforme |
| 6.4 Plusieurs devises | 5 | Conforme |
| 6.5 Réseau limité | 8 | 2 écarts : AL-056 (écart connu v3), AL-057 (à confirmer) ; règles 1, 4, 6, 7 conformes par construction |
| 14.1 Déjà dans le schéma | 15 lignes (S4, S6 à S13, S24, S25, statut, passages, `approval_request`) | Conforme : colonnes `device`, `device_seq_registry` en ajout seul, une clé de signature active par signataire (`snapshot_signing_key_one_active`), garde `CL070` sur les 4 objets V2, `ledger_seal` en ajout seul, 28 actions `approval_request` |
| 14.2 Livrés par migration | 19 lignes (S1 à S5, S14, S17 à S22, S26, S26b) | Les 26 tables existent ; contenus minimaux non contredits à la lecture des colonnes ; `event_psp_selection_guard` (organisateur, `ACTIVE`, titulaire = `funds_holder_id`, seconde personne en `LIVE`) conforme ; S15 absente (V2) comme voulu ; S16 absente |
| 14.3 Retirés | 5 lignes | Conforme sauf AL-098 : tables, fonctions, index et déclencheurs retirés absents ; `anomaly_kind_check` sans valeurs retirées ; `approval_request_action_check` sans `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` ; `breakage_destination` sans `NONE` |

Non vérifié (limites de la revue) : contenu des tests pgTAP (lus par leur titre seulement, non exécutés) ; comportement des fonctions de lot et de passerelle `CL010` à `CL017` au-delà de leur existence et de leur mapping (sections §9, autre partie) ; colonnes exactes de `catalog_*`, `media_claim`, `device_enrollment_code`, `customer_identity`, `api_idempotency` (« contenus minimaux » : existence confirmée, colonnes non comparées une à une) ; règles Dart (`int`) du terminal, absent du dépôt ; relecture des libellés du back-office dans les cinq langues pour la règle 5 de §6.5 (recherche du seul mot « rembours »).

### §7 à §9

Chiffres : règles normatives examinées / conformes / listées ci-dessus. « Hors dépôt » = règle d'app terminal ou festivalier, partie serveur vérifiée.

| Sous-section | Règles examinées | Résultat |
|---|---|---|
| 7.1 Puce et principe | 3 | 3 conformes (`token_hash = SHA-256`, `media.token_hash` ; aucune identité en clair : `register_personalized_media` ne reçoit que l'empreinte). |
| 7.2 Format B 1.0 | 9 | 9 conformes : `packages/tag-format/src/format-b.ts` (28 octets, majeur refusé, mineur accepté, CRC-32/ISO-HDLC, index 0 à 65 535) ; vecteurs `packages/tag-format/vectors/vectors.json` (CRC `CBF43926`, page 4, identité) rejoués par `kit-vectors.spec.ts` ; serveur : `taps.dto.ts:92-99` refuse majeur ≠ 1. Réglages de la puce (`AUTH0`, `PROT`, `AUTHLIM`) : hors dépôt. |
| 7.3 Dérivation du mot de passe | 6 | 6 conformes : `kdf.ts` (message, label 22 octets, longueur `00000030`), `aws-kms.ts:102` `GenerateMac` ; table `tag_key` (statuts, `scope`) ; terminaux sans clé maître (aucun `GenerateMac` hors postes de personnalisation et contrôle quotidien). |
| 7.4 Stockage chiffré | 11 | 11 conformes : AES-256-GCM, nonce 12, 34 octets (`media_pwd_pack_enc_check`), AAD (`envelope.ts:15-27`), vecteur `f282e1ec…` ; une DEK active (`tag_data_key_one_active`) ; `media_check1` (NFC personnalisé sans chiffré refusé) ; contrôle quotidien de 100 bracelets (`daily-check.service.ts:26`) ; rotation (`reencrypt.worker.ts`) ; DEK effacée (`auth-keys.service.ts` `zeroize`). Droits IAM : processus séparés (`main.tag-check`, `main.key-admin`, `main.personalization`) ; la matrice IAM elle-même n'est pas dans le dépôt (à vérifier en déploiement). |
| 7.5 Personnalisation | 5 | 5 conformes côté serveur (`register_personalized_media` : signature invalide refusée `CL020`, `PERSONALIZED`, lot/clé actifs, quantité). Étapes d'écriture de la puce, verrouillage et confirmation : hors dépôt. |
| 7.6 Lecture à chaque passage | 31 | 31 conformes ou hors dépôt. Serveur : `register_tap` (ordre des contrôles, 13 résultats, signature, compteur, réutilisation ADR-50/71, `online_tap_id`), `consume_tap` (CL022, fenêtre `greatest(win,1)`), frontières de transaction (`tap.service.ts:1-8`, `DURABLE_RESULTS`), `POST /taps` 200, vue `counter_time_inversion` (tolérance 2 min), `pack_verified` obligatoire, `MEDIA_*` (`taps.dto.ts:40-53`). `originality_signature` « obligatoire » : optionnelle au schéma pour porter `SIGNATURE_MISSING` ; cohérent avec la même section, classé conforme. Lecture Android, `INCR_CNT`, `READ_SIG` à chaque passage : hors dépôt. |
| 7.7 Lots | 22 | 19 conformes, 3 listées (AL-058 ; une ligne levée, conforme ; AL-059 relève de 7.8). Cycle de vie : `media_batch_transition` contient les 8 passages du diagramme (+ `DELIVERED→CLOSED`, `PERSONALIZED→CLOSED`, admis : « la table fait foi »). `preload_media` / `preload_batch(500)` / `close_batch` (CL020 > 500) / `forfeit_batch_deposits` / `retire_dedicated_key` / `check_batch_key` / vue `batch_inventory` (11 colonnes) / inventaire affiché au back-office. |
| 7.8 Cycle de vie d'un bracelet | 28 | 27 conformes, 1 listée (AL-059). `media_transition` : les 12 passages du diagramme présents ; réponses de `register_tap` par statut ; `activate_media` (mode d'activation, événement obligatoire si lot sans événement), `release_media` (CL020, verrou des soldes, anomalie historique), `reassign_pool_media` (identité → `media_identity_history`, `RETIRED_IDENTITY`), `replace_media` (états, caution suit, même organisateur, pas de préchargement), `recover_media`, `reinstate_media` (deux personnes, `SUPERVISOR`). Code de rattachement : alphabet, 10 caractères, empreinte seule, 5/h/compte, 20/j/appareil, demande 24 h, 3 au plus, 5 essais, `PUBLIC` seulement, invalidation à la clôture (`batches.service.ts:289`), consultation anonyme 20/code et 60/IP (`public_balance_lookup`). |
| 7.9 Caution | 12 | Modes C/D, « jamais rendue » en mode C, mobile money du mode D : **renvoyés à WP12/WP13** (partie D de RS, règle marquée « À coder »). Conformes : `take_deposit` (solde payé seul, `DUE`), appel après `TOPUP`/`TOPUP_CASH` en transaction distincte (`cash-topup.service.ts:131`, `psp-payment-processor.ts:153`), ordre du guichet de retour (`release.service.ts:4-6, :272-285`, clés `promo-expiry:`/`breakage:`). Affichage des UV avant l'appel : hors dépôt. |
| 7.10 Exigences de sécurité | 8 | 8 sans écart de dépôt (mesures déjà vues en 7.2 à 7.6) ; Keystore, PIN, verrouillage : hors dépôt ; révocation : `assert_device_active` dans `auth-keys.service.ts`. |
| 8.1 Modes du terminal | 14 | 11 conformes, 3 listées (AL-060, AL-061, AL-062). `PAIRED_TPE` refusé (`device_app_mode_check`, `DEVICE_MODE_NOT_ALLOWED` : `enrollment-codes.dto.ts:70-74`, CL027) ; catalogue : `catalog_item` (TTC, `vat_rate_bps`, libellés fr/en), `sale_line` copiée à la vente (immuable), un catalogue par point de vente. |
| 8.2 Règles communes | 13 | 11 conformes, 1 listée (AL-062 en commun), 1 écart connu (AL-063). iOS jamais NFC (`device_check`) ; `personal_phone` obligatoire, limité à `KEYPAD_TPE` (`0022:118-119`, donc ni recharge ni caution) et jamais hors ligne (`effective_offline_policy`) ; `serial` unique parmi les non révoqués (`device_serial_active`, par prestataire) ; `SUSPENDED` / `REVOKED`. Épinglage d'écran, SQLCipher, PIN côté app : hors dépôt. |
| 8.3 Paiement par QR | 6 | 5 conformes, 1 listée (AL-064). `nonce_hash` unique, `PURCHASE`, deux sens autorisés. Pas de jeton préchargé côté app : hors dépôt. |
| 8.4 Caisses tierces (V2) | 3 | Hors périmètre V1 : `/payment-intents` marqué `x-release: V2` (`openapi.yaml:6359`), aucune implémentation dans `apps/api/src` ; le refus de `MANUAL` est décrit au contrat (`:6372`) sans code à écrire. |
| 8.5 Recharges et identité | 14 | 12 conformes, 2 listées (AL-065, AL-066). Recharge PSP par webhook, OTP (3/15 min, 5 essais, 30 min), `identity_mode` (`activation.service.ts:150`), solde anonyme en lecture seule. WhatsApp 10 s / SMS 20 s : `config.ts:74-76`. Perte déclarée et snapshot ≤ 5 s : `lost-media.service.ts`, `snapshot-latency.spec.ts`. L'app ne lit jamais la puce : hors dépôt. |
| 9 (introduction, V1 sans passerelle) | 3 | 3 conformes (autorité toujours au central ; hors ligne limité aux ventes et annulations ; `TOPUP_CASH` rejeté). |
| 9.1 Principe | 4 | 4 conformes (pas de règle exécutable autre que les plafonds de 9.3). |
| 9.2 Invariants | 6 | 6 conformes : écriture au plus une fois (clés `<serial>:<seq>`), `SEQ_GAP` à deux personnes (`device_seq_registry_check2`), part non couverte en `S-ATTENTE` (`conflict-outcome.ts`), `STALE_AUTHORITY_EPOCH`. |
| 9.3 Politique hors ligne | 20 | 14 conformes, 4 écarts connus v3 (AL-067 à AL-070). Défauts (`false`, 0, 15 min), `cash_topup_offline` (CL047), `OFFLINE_NOT_ALLOWED` + `NON_COMPLIANT_OPERATION`, risque maximal affiché (`GET /events/{id}/offline-risk`, `offline-policy.tsx`), `effective_offline_policy` (`capped`). Écriture durable avant succès (fsync) et refus en ligne définitif : hors dépôt. |
| 9.4 Snapshot | 12 | 12 conformes : colonnes de `offline_snapshot_rows` = liste de la SPEC ; en-tête, JCS (`content-hash.ts`), `ECDSA_P256_SHA256` par défaut, clé `EDGE` sans `kms_key_ref` (`snapshot_signing_key_check2`), version croissante, FULL/DELTA, blocage publié sans délai (`snapshot-cadence.ts:20-26`), chiffrement par terminal (ECDH-ES), terminal révoqué exclu (`offline_snapshot_targets`). Rejet d'un snapshot invalide côté terminal : hors dépôt. |
| 9.5 Numérotation et lots | 14 | 14 conformes : `seq` + `padStart(4)` (`device-key.ts:22`), registre, `contiguous_acked_seq`, 500 opérations / 1 Mio (`offline_batch_op_hashes_check`, `size_bytes`), un lot en vol (`offline_batch_one_in_flight`), `CL010`, `CL021` (`max_seq_jump = 10000`), lot abandonné 15 min (`0046:276`), `config_id` hors empreinte. |
| 9.6 Conflits à la synchronisation | 12 | 11 conformes, 1 écart connu (AL-071). `conflictOutcome` relu ligne à ligne contre la table (9 lignes) ; `lossBearer` (ADR-58) ; `CLOCK_SKEW` (tolérance 120 s : `compliance-input.reader.ts:15`) ; `NON_COMPLIANT_OPERATION` non écrite au grand livre. |
| 9.7 Passerelle locale (V2) | 14 | 14 conformes ou hors périmètre V1 : `CL070` (`0103_gateway_v2_guard.sql`), `422 GATEWAY_V2_ONLY` (`debit-authority.service.ts:93`), démarrage refusé en production (`apps/gateway/src/processes/startup-guard.ts:47-53`, `main.edge.ts:3`), interrupteur par prestataire accessible au seul propriétaire de la base, `STANDBY` jamais débiteur (`authority.service.ts:331`), `X-Authority-Epoch` (`batch-intake.ts:111-148`). Réserve : `grant_edge_authority`, `set_debit_authority`, `ack_edge_handover` bruts ne portent pas `CL070` (révoqués de tout rôle applicatif, risque accepté OP-N218, fichier à faire relire par une personne). |
| 9.8 Valeurs par défaut | 14 | 13 conformes, 1 listée (AL-064, durée du QR). Les 9 colonnes de `event` ont défauts et bornes de la SPEC (CHECK `event_*_check`) ; réglées par `OPERATOR_ADMIN` sauf `reversal_window_minutes` (`ORGANIZER_ADMIN`) : `settings-catalog.ts:138-153`. |

Total : environ 253 règles examinées (hors règles marquées hors dépôt) ; 15 lignes listées.

### §10 à §13, §15 à §17, annexe A

« Règles vérifiées » = règles normatives rapprochées du code, de la base ou d'un test (conformes ou en écart). Les règles purement
organisationnelles (juriste, audit externe, choix de région) ne sont pas comptées : elles sont dites hors dépôt.

| Section | Règles vérifiées | Résultat |
|---|---|---|
| 10.1 Conventions | 8 | `/v1`, `problem+json`, `X-Request-Id`, `Accept-Language`, version 1.0.0 conformes ; 429 général absent (AL-072) |
| 10.2 Idempotence | 7 | Liste fermée = `idempotency-exceptions.spec.ts` (16 opérations, test qui compare à la SPEC) ; rejeu `Idempotency-Replayed`, `IDEMPOTENCY_KEY_REUSED`, `IN_PROGRESS`, relâche des refus transitoires (`idempotency.interceptor.ts:202`) conformes ; préfixe `plt:` non listé (AL-073) |
| 10.3 Authentification | 3 | Prestataire déduit de l'identité, terminaux à trois preuves, jeton d'approbation : conformes à la lecture ; mTLS passerelle et client credentials : V2, non vérifiés |
| 10.4 Groupes d'opérations | 1 | Contrat de 329 opérations, groupes présents ; pas de contrôle un à un |
| 11.1 PSP | 11 | Plafonds `card_topup_daily_max_per_card` 100 000 et `card_alert_cards_per_wallet` 3 (base) ; 3-D Secure (`card-checks.ts:3`) ; titulaire = `ledger.funds_holder_id` (`event_psp_selection_guard`, `resolve_psp_configuration`) ; secrets rattachés au titulaire ; webhook conservé (AL-074), PayDunya (AL-075, AL-076), limite plateforme (AL-077) |
| 11.2 Caisses d'espèces | 5 | Vue `desk_debt`, condition `DESK_DEBT_OPEN` (`closing_new_conditions`), délai 15 jours (`edge_platform_setting`), deux `PLATFORM_ADMIN`, `DESK_DEBT_TO_OPERATOR` : conformes ; solde non négatif de `A-TRANSIT` non relu (à confirmer) ; HTTP plateforme (AL-078) |
| 11.3 Rapprochements | 1 | `external_statement_line.matched_tx_id` présent |
| 11.4 Versements | 9 | `create_payout_batch` (auteur ≠ valideur, borne au droit net `CL055`, bénéficiaires `OPERATOR`/`PLATFORM`/`LEGAL`, `CL001` sinon), alerte 48 h (`ops_overdue_payouts`, worker quotidien), `payout_check` : conformes ; résultat à deux personnes et calendrier : renvoi WP14 ; états de `royalty_line` (7 transitions, `CL029`, 1 à 90 jours, 15 par défaut) conformes (`royalty_line_transition`) ; lien redevance-versement : renvoi WP14 |
| 12.1 Statuts, clôture | 24 | Transitions et `CL018` (`guard_event_status`), ordre des verrous, conditions `CL019` (autorité, `S-ATTENTE`, droit net, `L-VERS-ENCOURS`, positions soldées, `LEGAL_BREAKAGE` toléré, `locked_until`, `lock_settled_ledger`, scellement final), six étapes ordonnées, date limite de synchronisation `event_sync_deadline` et `event_device_sync_status`, `SYNC_DEADLINE_PASSED`, casse définitive sans `BREAKAGE_REVERSAL` ni `check_late_claim`, matrice des types par statut : conformes sauf AL-079, AL-080 ; écarts connus AL-081 à AL-085, AL-046 |
| 12.2 Contrôles permanents | 14 | Cadences (5 min grand livre et droits nets, 1 h cache et comptes chauds, 24 h versements > 48 h et relevés, 5 min anomalies et scellement, 24 h vérification) : conformes ; envoi des alertes (AL-086) ; types d'anomalie (AL-087, AL-088) ; `classifiable` = 10 types conformes |
| 12.3 Relevés et exports | 3 | Relevés (`apps/api/src/statements/*`) et `account_mapping` configurable : présents ; correspondance SYSCOHADA indicative non vérifiable |
| 13.1 Isolation | 9 | RLS forcée sur 128 tables ; 8 tables de référence sans RLS (`currency_exponent`, `event_status_transition`, `gateway_v2_switch` sans droit pour l'application, `handover_transition`, `jurisdiction_profile` et `phone_model` en lecture seule, `media_*_transition`) : acceptées ; fonctions internes retirées à `cashless_app` (9 fonctions listées, `has_function_privilege` = faux) ; `assert_tenant` couvert par les tests d'isolement de `gen_tests.py:107-115,808` ; vues (AL-089) |
| 13.2 Clés et secrets | 3 | Configuration par références KMS, jamais de clé en variable d'environnement (`config.ts`) ; séparation des rôles IAM non vérifiable hors dépôt |
| 13.3 Journal d'audit | 2 | `audit_log` en ajout seul (`audit_log_append_only`), tous les champs de la SPEC présents ; couverture « toute action d'administration » non vérifiable par lecture |
| 13.4 Terminaux | 2 | AL-090, AL-091 |
| 13.5 Données personnelles | 8 | Profil anonymisé (395 jours, `rules.retention_days`), webhooks WhatsApp bruts purgés à 30 jours (`0122:160-171`) : conformes ; AL-092 à (ligne retirée : renvoi) |
| 13.6 Audit externe | 3 | CI `npm audit --omit=dev --audit-level=high` (`.github/workflows/ledger-tests.yml:162,297`, ADR-395) conforme ; fiches d'incident (AL-096) ; test d'intrusion hors dépôt |
| 13.7 Scellement | 12 | Ligne canonique = `ledger_lines_sha256` (même ordre de champs), `seal_hash` et genèse, plage à 5 minutes, `ledgers_to_seal` tous statuts, rôle `cashless_app` à 60 s/30 s/10 s, copie S3 Object Lock (`s3-seal-copy.ts`), vérification quotidienne, scellement final : conformes ; surveillance des transactions (AL-097) |
| 14 | — | Fait par un autre agent |
| 15 | 10 | AL-099 à AL-107 ; conforme : `X-Request-Id`, cinq langues du back-office, `axe` du back-office |
| 16 | 19 critères | 8 lus avec preuve présente (2, 7 `offline-minimal.spec.ts`, 8 `isolation-sweep.spec.ts`, 11/12 en partie) ; écarts AL-108 à AL-115 |
| 17.1 | 11 | Conformes : caution espèces 50 000 (base), `tap_replay_window_seconds` 120 (0 à 600), `max_seq_jump()` 10 000, lot abandonné 15 min, tranche 500 (`p_limit`) ; casse définitive ; frais `operator_fee_basis` ; faux PSP tant que sans accès ; réglage NFC côté app non vérifiable |
| 17.2 | 9 | Conformes : plafonds Sénégal 200 000 et 2 000 000 sans plafond de solde (`provisional-defaults.ts:50-56`), TVA 18 % TTC (`:57`), `sync_deadline_hours` 72, `card_*`, conservation 13 mois (395 jours), ECDSA P-256 (`snapshot_signing_key.algorithm`) ; région : AL-103 |
| Annexe A | 14 termes | Termes présents dans le code : `desk_debt`, `party_position`, `wallet_topup_headroom`, `register_tap`/`consume_tap`, `ledger_unsettled`, `CASHIER`, `pitch_fee_mode` ; absents : AL-116 |

## Renvois aux lots de RS

### §0 à §4

Règles de ma partie portées par C, D, F, G : pas de ligne propre ici.

| Règle (SPEC) | Lot | Remarque |
|---|---|---|
| §3.4 achat d'UV en « Autre » au-delà de `event.other_payment_supervisor_threshold` (`SUPERVISOR`, ADR-293) ; réglage absent de `event` et du catalogue | WP03 (base), WP08 (API) | C |
| §3.4 fermeture d'une session de caisse au guichet : jeton d'approbation (`closeCashSession`) | WP04, WP09 (fermeture par moyen) | le jeton lui-même figure dans la liste RV de PROMPTS ; la fermeture par moyen est C |
| §3.2 `CASHIER` : déclaration de perte (`reportMediaLost`), remise en stock (`reassignPoolMedia`), identification | WP05, WP10 (écarts, perte) | C |
| §3.4 caution rendue en espèces au-delà de `deposit_cash_return_single_max` (`releaseMedia`, `APPROVAL_REQUIRED`) et caution du lot | WP12, WP13 | D ; la règle de jeton existe déjà (`media/lifecycle/release.service.ts:204`) |
| §3.4 `PAYOUT` : initiation et résultat à deux personnes (ADR-397), rôles par bénéficiaire (ADR-204) | WP14, WP15, WP16 | F ; ADR-413 remplace la validation pour le versement unique `PLATFORM` |
| §3.2 `OPERATOR_ADMIN`/`ORGANIZER_ADMIN` « valider les versements » | WP14, WP15 | F |
| §4.2 et §4.3 `payout_delay`, `payout_day_type`, `payout_delay_max` (contrat et profil) | WP14 (base), WP15, WP16 | F |
| §4.4 « Un versement NE DOIT JAMAIS dépasser le droit net du bénéficiaire » | WP14 | F (`validate_payout` borné au justificatif) |
| §4.2 réglages d'enrôlement (`enrollment_max_failures_per_hour`) et rappels de clôture | WP17, WP18 | G ; non présents dans les tableaux de §4 de la SPEC 1.4 |

### §5, §6 et §14

| Règle de la partie 2 | Lot |
|---|---|
| §5.3 `DEPOSIT_TAKEN` / `DEPOSIT_REFUNDED` / `DEPOSIT_FORFEITED`, mode C « rendue » (`DEPOSIT_NOT_REFUNDABLE`), caution figée (`DEPOSIT_FROZEN`, `CL097`), §6.5 règle 3 (« seule la caution rendue sort ») | D : WP12 (gel), WP13 (rendu) |
| §5.3 `BREAKAGE` « restitution d'un bracelet au guichet de retour », `BREAKAGE_MISMATCH`, `BREAKAGE_CONFIRMATION_REQUIRED`, §6.4 « `release_media` exige que tous les portefeuilles soient soldés » (message SQL encore « à rembourser ») | D : WP13 |
| §5.3 `PAYOUT_INITIATED` / `PAYOUT_CONFIRMED` / `PAYOUT_FAILED`, `PREPARED` / `BLOCKED`, `CL098` à `CL101`, redevance liée au versement, jours fermés | F : WP14 (base), WP15 (calendrier), WP16 (écrans) |
| §5.7 nouveaux codes `CL093` à `CL101` et leurs `ProblemCode`, messages fr et en | WP05 (base), WP06 (contrat, `sqlstate-map.ts`, `language.ts`) |
| §5.2 compte `A-AUTRE-<suffixe>` (`OTHER_PAYMENT`), §5.3 `TOPUP_OTHER`, gardes de conversion étendues, plafonds comptant `TOPUP_OTHER` dans `check_wallet_limits`, `CL093` | C : WP03 |
| §5.3 `CASH_CLOSE` (transit = compté + déclarés par moyen), `finish_cash_close`, dette du guichet `desk_debt` | C : WP04 (clôture), WP05 (droits) |
| §5.3 `TOPUP_CASH` : « plafond », « interdite hors ligne », `A-CAISSE` | Conforme dans le dépôt ; C (WP03, WP04) l'étend sans changer ces règles |
| §14.2 S20 `cash_session` (colonnes ajoutées par C), S26b `event_psp_selection` si G touche l'enrôlement | C : WP04 ; G : WP17 (réglages d'enrôlement seulement, pas S26b) |

### §7 à §9

| Règle de la SPEC | Lot de RS |
|---|---|
| 7.9 : « mode C n'est permis que pour une caution jamais rendue » ; « Le terminal et l'app NE DOIVENT PAS annoncer comme rendue une caution en mode C » (partie serveur) ; rendu de caution refusé en mode C ; mode D rendu en espèces seulement (le mode D accepte aujourd'hui le mobile money) | WP13 (D), `DEPOSIT_NOT_REFUNDABLE` |
| 7.9 : casse confirmée par le terminal égale au solde payé réel (OP-N225) ; l'appel vaut confirmation | WP13 (D), `BREAKAGE_MISMATCH`, `BREAKAGE_CONFIRMATION_REQUIRED` |
| 7.7 / 7.9 : caution d'un lot figée après la publication de l'événement | WP12 (D), `CL097 DEPOSIT_FROZEN` |
| 8.1 / 8.5 : moyens de paiement du guichet (`TOPUP_DESK`) et moyen « Autre » ; 7.9 caution due après `TOPUP_OTHER` | WP02 (SPEC), WP03 et WP08 (C) : à vérifier quand WP02 aura réécrit §8.1 ; AL-060 (hors ligne du guichet) doit être traité dans la même retouche de §8.1 |
| 9.3 : réglages d'enrôlement (hors de ce périmètre de la SPEC mais touche 8.2 « Enrôlement ») ; `OFFLINE_LIMITS_CHANGE` couvrant les écritures de plafonds | WP17 (G) : voir AL-070 avant de consolider |
| 7.6 / 9.8 : aucune règle de RS ; passerelle et balayages d'isolement | WP19 : la passerelle ne sert jamais le moyen « Autre » (à contrôler contre 9.7, « ce que sert la passerelle ») |

### §10 à §13, §15 à §17, annexe A

| Règle de la SPEC | Lot de RS |
|---|---|
| §11.4 : résultat d'un versement saisi et validé par deux personnes (`PAYOUT_CONFIRMED` aujourd'hui à une personne, ADR-397) ; `payout.status` `PREPARED` et `BLOCKED` ; préparation par le système, calendrier (`payout_delay`, jours ouvrés, jours fermés du prestataire) ; validation et blocage | WP14 (base), WP15 (API), WP16 (back-office) |
| §11.4 : « Son rapprochement avec le versement est à faire » (`royalty_line.payout_id`, `ROYALTY_PAYOUT_MISMATCH`, `CL101`) ; jours fermés par prestataire, `closed_day_remove_guard` (`CL100`) | WP14 (base), WP15 (API) |
| §11.4 : versement unique `PLATFORM`, justificatif lu par le `PLATFORM_ADMIN` (OP-N237, partie lecture) | WP14 (`operator_payout_justification_for_platform`), WP15 |
| §11.2 et §7.9 : caution d'un lot figée après publication (`CL097`), restitution avec casse confirmée (`BREAKAGE_MISMATCH`), caution de mode C non rendue | WP12 (base), WP13 (API) |
| §11.2 et §12.1 : achat « autre moyen » au guichet, fermeture de caisse par moyen, reçus, photo « Autre » à 90 jours (ADR-352), écarts et perte | WP03 à WP05 (base), WP07 (coffre des photos), WP08 à WP10 (API), WP11 (back-office) |
| §12.1 rappels de clôture (1 h, 6 h, puis 24 h ; escalade au 4e envoi ; rien après `CLOSED`) et §15 « notifications en français seulement » (cinq langues) | WP17 (base et notifier), WP18 (back-office) |
| §12.2 alerte d'échecs d'enrôlement et réglages `enrollment_max_failures_per_hour` (3 à 10), `enrollment_alert_failures_per_hour` (5 à 200) | WP17 (base), WP18 (back-office) |
| §10.2 et §10.4 : contrat modifié (nouvelles opérations, codes `CL093` à `CL101`, `ProblemCode` fr/en) ; balayages d'isolement et `x-roles` à mettre à jour | WP06 (contrat), WP19 (balayages) |
| §13.1 : droits des nouvelles fonctions (`post-roles.sql`, `tests_execute_grants.sql`) | WP05, WP14, WP17 (blocs de droits) |
