# Prompts à envoyer — Cashless Platform (V1)

La documentation se met à jour automatiquement après `/spec-kitty.plan` et `/spec-kitty.review` grâce au skill
`spec-kitty-docs-maintain` installé dans ce projet — rien à faire de plus pour ça tant que ces missions sont
pilotées via les slash-commands. Si tu pilotes une mission autrement (boucle CLI bas niveau, autre skill
d'orchestration), invoque `spec-kitty-docs-maintain` toi-même après le plan et après la review — voir `CLAUDE.md`
pour la procédure.

**Avant de commencer.**
- Syntaxe vérifiée le 07/10/2026 sur Spec Kitty 3.2.7 (`~/.claude/commands/spec-kitty.*.md`, `spec-kitty --help`).
- Le slug indiqué pour chaque mission est **proposé** : le slug réel est celui que renvoie `/spec-kitty.specify`
  (`mission create`). Remplace-le dans les commandes suivantes de la mission s'il diffère.
- `/spec-kitty.review` s'applique à un work package (`WP##`) ; la boucle `spec-kitty next` enchaîne implémentation
  et review des WP. Lance `/spec-kitty.review` à la main pour un WP en attente de review si besoin.
- Le dépôt a désormais un remote (`github.com/atrona8/cashless-platform`, constaté le 08/10/2026 ; la contrainte
  C-010 de la mission 1 est caduque) : `spec-kitty merge` reste local, sans `--push`, tant que le porteur n'a pas
  explicitement demandé de pousser (action extérieure).
- Chaque mission lit d'abord `README.md` (kit), `docs/SPECIFICATION.md`, `PRD.md` ; la règle de priorité de
  SPECIFICATION §0.3 s'applique, et les fichiers `.sql` générés ne se modifient jamais à la main.

---

## Feuille de route en vigueur (18/12/2026, décision du porteur, D-046)

Détail : `audit-spec/18_D17_synthese/ordre_de_travail.md`. Elle remplace celle du 29/10/2026, gardée ci-dessous pour l'historique.

| Étape | Mission | Dépend de |
|---|---|---|
| 1 | Phase 3 de l'audit (documents) ; démarches du porteur : juriste, comptable, auditeur, accès Wave, Orange Money et SMS | — |
| 1 bis | **14o** Graphes de l'événement au back-office (décision du porteur du 21/12/2026 : avant MU ; lectures seulement) | Étape 1 |
| 1 ter | **RS** Rattrapage de la SPEC 2.0 : C, D, F, G et alignement des tests sur la SPEC (décision du porteur du 21/12/2026, ADR-411, ADR-412 : avant MU) | Après 14o |
| 2 | **MU** Modèle unique (**fusionnée le 26/12/2026**, PR #87) | Étape 1 ; après RS |
| 2 bis | **AL** Alignement du code sur la SPEC, puis **PE** Pertes « Autre » (ordre fixé par le porteur le 23/12/2026 ; avant le premier événement réel) | MU |
| 2 ter | Changements du collaborateur, adaptés au modèle unique (décision du porteur du 24/12/2026, qui remplace celle du 23/12 : après MU, AL et PE) | PE |
| 3 | **RV** Revue v3 ; **HE** Hébergement (peut avancer en même temps) | MU ; région confirmée pour HE |
| 4 | Applications mobiles (10b, 12) contre le contrat de RV ; petites missions : **CT**, **AF**, **EA** (D, C et F passées dans RS) | RV |
| 5 | 13 Recette V1, puis test d'intrusion | Étapes 2 à 4, avis du juriste |

Aucune règle d'argent nouvelle avant la fin de MU, **sauf RS** (décision du porteur du 21/12/2026, ADR-412 : risque de double écriture accepté ; RS n'écrit rien pour `LEGACY`) **et le virement PSP → banque dans MU** (24/12/2026, ADR-429). Mission H suspendue jusqu'à l'avis du juriste. Règle de priorité : la SPEC prime sur les tests depuis le 21/12/2026 (ADR-411).

---

## Feuille de route révisée (29/10/2026, décision du porteur) — remplacée, historique

Deux principes, décidés le 29/10/2026 au lancement de la mission 7 :

1. **Les services externes sont simulés jusqu'à la fin.** Tout ce qui demande un accès extérieur (AWS KMS et Secrets
   Manager, PSP réels, fournisseurs SMS et WhatsApp, serveur d'identité réel, signatures NXP réelles) est regroupé
   dans la mission **12b — Intégrations réelles**, juste avant la recette. D'ici là, chaque mission travaille derrière
   un port avec un faux, refusé au démarrage en production (règle 2 de `CLAUDE.md`) et dette nommée.
2. **Les applications clientes sont déléguées.** Les missions 10, 11 et 12 sont coupées : la partie serveur reste chez
   nous, l'application part à une autre équipe, qui code contre `packages/contracts/openapi.yaml` (contrat déjà
   complet, routes simulées si elles ne sont pas encore servies). Toute route ou tout changement de contrat demandé
   par une équipe cliente passe par nous (mission serveur concernée ou mission N).

| Ordre | Mission | Qui | Peut démarrer |
|---|---|---|---|
| 7 | Hors ligne, côté serveur (KMS simulé) | nous | maintenant |
| 8 | Passerelle locale | nous | après 7 |
| 9a | Remboursements (festivalier, back-office, guichet) — découpée le 13/11/2026 | nous | en cours (16/11/2026) : WP01 à WP06 approuvés, WP07 (preuves, consignation) en relecture ; reste review, accept, merge |
| 9b | Versements, rapprochements et clôture | nous | après la fusion de 9a |
| 10a | Serveur de l'app festivalier (comptes par numéro, code à usage unique simulé, `/me`) | nous | après 9 |
| 11a | Durcissements serveur hérités (back-office et terminaux) | nous | **close le 20/11/2026** (`durcissements-serveur-01M7QAJD`, PR #20, `27d0ec50`) ; OP-N64 côté serveur prêt, reports en 12, 12b et 13 |
| 10c | Gestion des clients par une application cliente (décidée le 05/11/2026) | nous | après 10a |
| 10b | App festivalier (Flutter) | **déléguée** | contrat simulé maintenant ; routes réelles après 10a |
| 11 | Back-office web (Next.js) | **déléguée** | maintenant (routes des missions 1 à 6 servies) ; écrans 7 à 9 au fil de l'eau |
| 12 | App terminal (Flutter) | **déléguée** | partie en ligne maintenant ; hors ligne après 7 et 8 ; NFC après les actions 1 et 2 |
| 12b | Intégrations réelles (ex-6b, KMS, coffre, OTP, identité, NXP) | nous | dès les accès (actions 10, 11, OP-N11) |
| 13 | Recette V1 | nous | en dernier |

---

## Mission 1 — Fondations du grand livre et de l'API

- [x] /spec-kitty.specify Fondations du système cashless (SPECIFICATION §2, §5, §10.1-10.2, §13.1, §14.2 S21, §16 critères 1 à 3). Mettre en place le monorepo imposé (§2.1, npm/pnpm workspaces), la CI (`.github/workflows/ledger-tests.yml` : schéma, `roles.sql`, `pg_prove` sur les 400 + 64 assertions sous PostgreSQL 17) et l'outillage local (pgTAP absent du PostgreSQL 17 Windows actuel ; Docker absent). Mettre en place les migrations de `packages/ledger-sql` à partir du schéma de référence. Créer le squelette NestJS de `apps/api` : connexion au rôle `cashless_app`, `set_config('app.operator_id', …, true)` en début de chaque transaction, traduction SQLSTATE → `ProblemCode` en problem+json (RFC 9457) sans message SQL brut, magasin d'idempotence applicatif (S21 : `Idempotency-Key`, `Idempotency-Replayed`, `IDEMPOTENCY_KEY_REUSED`, `IDEMPOTENCY_KEY_IN_PROGRESS`), `X-Request-Id`, `Accept-Language`. Écrire le moteur d'écritures (§5.4) : un constructeur par type de transaction, seul appelant de `post_transaction`, calculs en `bigint` (§5.5) avec les 19 cas normatifs en tests TypeScript (identiques à `moteur_ecritures_reference.py`), refus des types non acceptés selon le statut de l'événement (§12.1). Rejouer `scenario_reference.json` par les constructeurs dans un test d'intégration : soldes exacts après la transaction 23 et en fin de clôture, second rejeu sans aucune nouvelle transaction. Types TypeScript générés depuis `openapi.yaml`, jamais écrits à la main.
- [x] /spec-kitty.plan Stack imposée : NestJS (TypeScript), PostgreSQL 17 minimum (AWS RDS en production), entiers `bigint` sans flottant. Contraintes : point d'écriture unique `post_transaction` (le rôle applicatif n'a aucun INSERT/UPDATE/DELETE sur `journal_transaction`, `posting`, `account_balance`) ; RLS forcée, `set_config` de portée transaction (jamais `SET` de session, pool de connexions) ; rôle applicatif avec `transaction_timeout = 60s`, `statement_timeout = 30s`, `idle_in_transaction_session_timeout = 10s` ; fonctions internes jamais rendues au rôle applicatif (§13.1) ; schéma de référence = point de départ des migrations, tests pgTAP toujours verts ; générateurs `gen_tests.py`/`gen_golden.py` modifiés, jamais les `.sql` générés. Environnement local : Windows 10, Node 22, PostgreSQL 17 sans pgTAP, pas de Docker. Latence cible serveur seul p95 ≤ 200 ms (§15).
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission fondations-grand-livre-01M4AY8M
- [x] /spec-kitty.review --mission fondations-grand-livre-01M4AY8M
- [x] /spec-kitty.accept --mission fondations-grand-livre-01M4AY8M
- [x] spec-kitty merge --mission fondations-grand-livre-01M4AY8M
- [x] Revue post-merge (`mission-review-report.md` : PASS WITH NOTES) ; branche poussée, CI GitHub verte (08/10/2026)

## Mission 2 — Identité, rôles et double validation

- [x] /spec-kitty.specify Identité des personnes, rôles et double validation (SPECIFICATION §3.2, §10.3, §13.3, §14.2 S1 et S3, ADR-74). Tables `app_user` et `role_assignment` (rôles `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, `VENDOR`, `CUSTOMER`, avec portée plateforme, partenaire, organisateur, événement, commerçant) ; journal d'audit en ajout seul (`audit_log` : acteur, rôle, action, objet, avant, après, valideur, date, origine) pour toute action d'administration et toute action à deux. Authentification par JWT court et jeton de rafraîchissement ; le partenaire est toujours déduit de l'identité. Jeton d'approbation sur place au guichet (`X-Approval-Token` : 5 min, usage unique par `jti`, `act` = operationId, `act_hash` = SHA-256 de la requête canonique JCS, `sub` ≠ appelant, rôle vérifié ; `403 APPROVAL_REQUIRED` / `APPROVAL_INVALID`). Demande puis approbation au back-office (`approval_request` déjà au schéma, `decide_approval_request`, `202 Accepted`, `/approval-requests` liste, consultation, approbation avec exécution unique, refus avec note ; `409 APPROVAL_INVALID` sur `CL023`) ; un `approved_by` reçu dans un corps est ignoré. Le mécanisme d'exécution des actions est générique : chaque mission suivante y branche ses actions (`PAYOUT`, `WAIVE_SEQ_GAP`, etc.).
- [x] /spec-kitty.plan Serveur d'identité OIDC derrière une interface (authentification renforcée pour le jeton d'approbation), faux fournisseur pour les tests. Migrations avec RLS forcée, `operator_id` et tests pgTAP par contrainte (§14.2). Rôles et valideur ≠ auteur déjà imposés par la base pour plusieurs actions : ne pas affaiblir ces contraintes. Test de cloisonnement entre partenaires dès cette mission.
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission identite-roles-double-validation-01M4DNDN
- [x] /spec-kitty.review --mission identite-roles-double-validation-01M4DNDN
- [x] /spec-kitty.accept --mission identite-roles-double-validation-01M4DNDN
- [x] spec-kitty merge --mission identite-roles-double-validation-01M4DNDN
- [x] Revue post-merge (`mission-review-report.md` : PASS WITH NOTES) ; PR #1 mergée sur `main` (09/10/2026)

## Mission 3 — Configuration, parties et événements

- [x] /spec-kitty.specify Configuration et organisation des parties (SPECIFICATION §3.1, §4, §5.6, §12.1, §10.4). Gestion des partenaires (plateforme), organisateurs, commerçants et participations (`INTERNAL`/`EXTERNAL`, commission, droit de place et `pitch_fee_mode`), points de vente, événements (devise, `funds_holder` obligatoire, `issuer`, `identity_mode`, `activation_modes`, réglages des terminaux bornés §9.8, `cash_refund_single_max`, `refund_deadline`, `sync_deadline_hours`, plafonds carte, remboursement vers un autre numéro). Cascade de configuration versionnée plateforme → partenaire → organisateur → événement → participation, bornée par le profil de législation (refus à l'enregistrement avec un message qui cite la règle). Contrats versionnés `PLATFORM_OPERATOR` et `OPERATOR_ORGANIZER`. Règles de frais `fee_rule` pour les quatre flux. Création des grands livres et des comptes à la demande (§5.2). Passage des statuts d'événement par `set_event_status` uniquement, avec affichage des conditions et de leur état. Ajouter au contrat `openapi.yaml` les endpoints back-office correspondants (§10.4), puis régénérer les types.
- [x] /spec-kitty.plan Les tâches de niveau plateforme (partenaires, profils de législation) utilisent un rôle de base distinct (§2.2). Valeurs par défaut provisoires (§17.2) codées et paramétrables, jamais présentées comme validées (plafonds Sénégal, TVA 18 %). Chaque transaction enregistre `config_version_id`, chaque ligne de frais `fee_rule_id`. Un contrat ne se modifie pas : nouvelle version.
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission configuration-parties-evenements-01M4GCJ9
- [x] /spec-kitty.review --mission configuration-parties-evenements-01M4GCJ9
- [x] /spec-kitty.accept --mission configuration-parties-evenements-01M4GCJ9
- [x] spec-kitty merge --mission configuration-parties-evenements-01M4GCJ9

## Mission 4 — Bracelets NFC (format, clés, lots, cycle de vie)

Cadrage arrêté avec le porteur le 13/10/2026 (slug réel `bracelets-nfc-01M4TD3W`, branche `feat/bracelets-nfc`) : routes de
terminal et de festivalier servies derrière un port d'identité avec un faux pour les tests (l'enrôlement réel vient en
mission 5, les comptes festivaliers avec leur mission) ; bibliothèque Dart livrée et prouvée dès cette mission (SDK Dart
3.8 installé sur le poste) ; KMS : ports et faux seulement, adaptateur AWS réel plus tard ; caution payée à part en
espèces seulement.

Décisions de plan du 13/10/2026 : un seul code et quatre processus à droits séparés sur les clés ; rôles de base
distincts ; rôle `PERSONALIZER` ; mot de passe jamais transmis en clair, y compris au poste ; clé de données en mémoire
5 minutes au plus ; création et désactivation d'une clé du KMS par une commande d'administration séparée. Dettes de
sécurité à reprendre : mission 5 (identité réelle du terminal, requêtes signées), mission 10 (identité réelle du
festivalier), adaptateur AWS KMS (après OP-N11).

- [x] /spec-kitty.specify Bracelets NFC côté serveur et bibliothèques de format (SPECIFICATION §7, §6.1, §6.4, §14.2 S19, ADR-36, ADR-56, ADR-57, ADR-59). `packages/tag-format` en TypeScript et en Dart : format B 1.0 (28 octets, CRC-32/ISO-HDLC, majeur inconnu refusé), message de dérivation SP 800-108, AAD et chiffrement AES-256-GCM de PWD‖PACK, code de rattachement (10 caractères, alphabet de 32) ; les deux implémentations reproduisent `vecteurs_test_bracelet.py`. Ports KMS (GenerateMac, GenerateDataKey, Decrypt) avec faux pour les tests. Service des clés de bracelet (`POST /media/auth-keys`, un seul Decrypt de DEK, effacement en mémoire), service de personnalisation (enregistrement `token_hash`, UID, signature d'originalité et son empreinte, chiffré, lot), contrôle quotidien sur 100 bracelets, rotation de DEK, `tag_key` et `retire_dedicated_key` puis désactivation KMS. Lots (`media_batch` : kind, clé partagée ou dédiée, préchargement, caution, réutilisation, cycle de vie, inventaire). Codes de rattachement générés à la commande, empreinte seule conservée, association à la personnalisation, limites d'essais, demandes en attente pour un bracelet approvisionné (`media_claim`, confirmation au guichet). `POST /taps` (`register_tap`, effets de sécurité validés dans une transaction séparée), activation, consultation, caution et rendu, restitution, remplacement (la caution suit le bracelet), espèces dues (`refund_cash_due`), liste noire et `reinstate_media` à deux.
- [x] /spec-kitty.plan Rôles IAM séparés (§3.2, §13.2) : l'API publique n'a ni `kms:Decrypt` ni `kms:GenerateMac`. Les fonctions SQL des bracelets, lots et cautions font les règles ; NestJS les appelle sans les réimplémenter (§2.2). Mots de passe déchiffrés en mémoire seulement, puis effacés. Types Dart générés depuis `openapi.yaml`. Le code de lecture NFC du terminal n'est PAS dans cette mission.
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission bracelets-nfc-01M4TD3W
- [x] /spec-kitty.review --mission bracelets-nfc-01M4TD3W
- [x] /spec-kitty.accept --mission bracelets-nfc-01M4TD3W
- [x] spec-kitty merge --mission bracelets-nfc-01M4TD3W

## Mission 5a — Identité et enrôlement des terminaux

Découpage du 16/10/2026 (décision du porteur au premier point de cadrage de la mission 5) : la mission 5 devient 5a
puis 5b. Les héritages de la mission 4 notés « mission 5 » dans `docs/POINTS_OUVERTS.md` et `docs/DECISIONS_ADR.md`
reviennent à la mission 5a. Slug réel : `identite-enrolement-terminaux-01M52R6H`, branche `feat/identite-enrolement-terminaux`.

> **Hérité de la mission 4 (bracelets-nfc)** : remplacer le faux d'identité du terminal par la vérification du jeton
> d'appareil, du mTLS et de la signature de chaque requête (OP-N42, ADR-88) ; le faux ne doit plus être câblé hors des
> tests. Le port `DeviceIdentityPort` est prêt : aucun contrôleur à modifier (`media-port-swap.spec.ts`).
>
> **Hérité aussi de la mission 4, OP-N59 (ADR-96, bloque la production)** : 77 fonctions SECURITY DEFINER fixent
> `search_path = public` sans `pg_temp` ; une table temporaire d'une session compromise y masque une table de la base.
> Les `tenant_of_*` qui alimentent `assert_tenant` (`post_transaction`, etc.) en font partie : contournement probable
> du cloisonnement entre partenaires (non démontré de bout en bout). Retirer `TEMPORARY` aux rôles applicatifs
> (`post-roles.sql`), ou passer toutes ces fonctions à `search_path = public, pg_temp` par migration, ou les deux ;
> test : table temporaire sans effet sur un `tenant_of_*`, ou création refusée à chaque rôle `cashless_*`. Mettre à
> jour la section 4 de `tests/tests_definer_trigger_writers.sql` (aujourd'hui : au plus 77).
>
> **Hérités aussi de la mission 4 (missions proposées par l'agent et confirmées par le porteur le 15/10/2026, ADR-101
> et ADR-99)** : **OP-N44** — les rôles `cashless_tagkeys`, `cashless_perso`, `cashless_tagcheck`, `cashless_keyadmin`
> héritent de `PUBLIC` l'`EXECUTE` des fonctions d'API du schéma de référence ; à traiter avec OP-N59 : faire que le
> générateur `gen_tests.py` n'exige plus `EXECUTE` pour `PUBLIC` et accorder les droits rôle par rôle
> (`post-roles.sql`) ; test : chaque rôle de processus des clés n'exécute que ses fonctions. **OP-N50** — `consume_tap`
> accepte encore une lecture qui a confirmé une demande de rattachement (`consume_tap_for_claim`, migration 0016) ;
> ce lot touche `consume_tap` pour le paiement : la faire refuser (migration ou générateur), test pgTAP à la place de
> la borne de `tests/tests_media_claim_tap.sql`. **OP-N54** — `api_idempotency.request_hash` est un SHA-256 sans clé
> qui contient le code imprimé ; le passer à une empreinte à clé (HMAC, secret hors de la base) ou en exclure les
> champs secrets ; test : l'empreinte ne se recalcule pas à partir du code seul.
>
> **Hérités aussi du correctif post-fusion n° 1 de la mission 4 (16/10/2026 ; confirmé par le
> porteur le 16/10/2026)** : **OP-N62** (ADR-102) — la personnalisation peut encore appeler
> `retire_dedicated_key` sans travail `RETIRE_KEY` en cours ; avec OP-N44, ne la rendre appelable
> que par une fonction qui exige un travail `RETIRE_KEY` `RUNNING` issu d'une demande exécutée ;
> test : appel sans travail refusé (mettre à jour `tests/tests_tag_key_job_approval.sql`). **Aussi
> OP-N62 (complément d'ADR-102)** — `enqueue_tag_key_job` accepte encore, une fois, une demande
> `APPROVED` dont `expires_at` est dépassé ; la faire refuser (`CL023`) ; test : inverser la
> section 6 de `tests/tests_tag_key_job_approval.sql`. **OP-N63** (ADR-105, bloque la production)
> — `cashless_app` peut réécrire `device.agreement_public_key`, clé sous laquelle le processus des
> clés chiffre le mot de passe d'un bracelet ; avec l'enrôlement réel, écrire cette clé à
> l'enrôlement seulement, par une fonction, et retirer `UPDATE (agreement_public_key)` à
> `cashless_app` ; test : réécriture directe refusée (mettre à jour la section 7 du même fichier).
> Ne pas rouvrir `INSERT` sur `tag_key_job`
> (travaux par `enqueue_tag_key_job` et `enqueue_tag_key_child_job` seulement, migration 0020).

- [x] /spec-kitty.specify Identité et enrôlement des terminaux (SPECIFICATION §8.1, §8.2, §10.3, §13.2, §13.4, §14.2 S5, `docs/sync_protocol.md` §3.1, ADR-69, ADR-88). Codes d'enrôlement à usage unique (portée événement, point de vente, mode ; empreinte, expiration ; `PAIRED_TPE` refusé `422 DEVICE_MODE_NOT_ALLOWED`), enrôlement avec clés ECDSA et ECDH P-256 (clé d'accord écrite à l'enrôlement seulement, OP-N63), unicité du `serial` parmi les terminaux non révoqués, jeton d'appareil et rafraîchissement (`device_refresh_token`), requêtes signées par la clé du terminal et mTLS (OP-N42 : faux d'identité retiré hors des tests), suspension et révocation, configuration servie (`DeviceConfig`, `config_id`, `terminal_settings`), battement de cœur. Dettes de sécurité héritées de la mission 4 : OP-N59, OP-N44, OP-N50, OP-N54, OP-N62, OP-N63 (voir ci-dessus).
> **Décisions du porteur au specify (19/10/2026)** : chaque requête de terminal porte ensemble le jeton lié, le
> mTLS et la signature de la requête (`DM-01M52R88ZPZEA0NXVSDY9PBXW5` ; SPEC §10.3 et `openapi.yaml` disent « l'un ou
> l'autre » : contradiction signalée, contrat à mettre à jour dans le sens le plus sûr) ; attestation vérifiée sur
> Android (Key Attestation) et iOS (App Attest) (`DM-01M59RR2KCM2NMTGNR62HXJD76`) ; OP-N50 levée en 5a
> (`DM-01M59RSS09TMMZ9Y7VKGAQGQQ0`) ; routes back-office des terminaux ajoutées au contrat ; suspension, réactivation
> et révocation à une personne ; attestation à l'enrôlement seulement ; autorité des terminaux derrière un port avec
> faux refusé en production.
>
> **Décisions du porteur au plan (19/10/2026)** : mTLS vérifié dans les processus Node (pas d'en-tête de répartiteur) ;
> limite iOS consignée (OP-N64, ADR-106) ; Android 12 minimum (clé d'accord matérielle et attestée) ; grâce de 60 s au
> rafraîchissement (OP-N65, ADR-108, réexaminée en mission 13) ; `serial` unique par partenaire (ADR-109).
> **Décision du porteur à l'analyse (19/10/2026)** : tout code d'enrôlement vise un événement (terminal toujours
> affecté ; réaffectation par révocation puis ré-enrôlement).
>
> **Bilan de WP18 (21/10/2026)** : OP-N42, OP-N44, OP-N50, OP-N54, OP-N59, OP-N62, OP-N63, OP-N70 et OP-N71 levés,
> chacun avec son test (`docs/POINTS_OUVERTS.md` §5) ; restent ouverts et hérités : OP-N64 (mission 12), OP-N65,
> OP-N67, OP-N72 (mission 13), OP-N68, OP-N69 (mission 7). Consigne de déploiement : purge des lignes
> `api_idempotency` antérieures à T + 720 h (OP-N54, OP-N71).

- [x] /spec-kitty.plan Requêtes des terminaux signées par la clé du Keystore ; aucune clé maître sur le terminal. Terminal `SUSPENDED` : envoie ses lots mais n'autorise plus ; `REVOKED` : refusé (`DEVICE_REVOKED`). Téléphone personnel : en ligne seulement. Les deux dettes qui bloquent la production (OP-N59, OP-N63) sont levées avec leur test.
- [x] /spec-kitty.tasks (18 lots, 87 sous-tâches, 19/10/2026)
- [ ] spec-kitty next --agent claude --mission identite-enrolement-terminaux-01M52R6H
- [ ] /spec-kitty.review --mission identite-enrolement-terminaux-01M52R6H
- [ ] /spec-kitty.accept --mission identite-enrolement-terminaux-01M52R6H
- [ ] spec-kitty merge --mission identite-enrolement-terminaux-01M52R6H

## Mission 5b — Terminaux et paiement en ligne

Après la fusion de la mission 5a. Mission déjà créée avant le découpage : slug réel `terminaux-paiement-en-ligne-01M52QB9`,
branche `feat/terminaux-paiement-en-ligne` (à remettre sur `main` après la fusion de 5a) ; décision de découpage
consignée dans son dossier `decisions/`. Le schéma de référence n'a ni tables (S2, S18) ni routes de contrat pour les
vendeurs et le catalogue : la mission les ajoute.

> **Hérité de la mission 5a, OP-N74 (ADR-120 ; décision du porteur du 21/10/2026)** : l'enrôlement d'un terminal ne
> relit pas l'état de l'événement ni du point de vente du code. Faire refuser par `create_device_enrollment_code` et
> `enroll_device` un événement `CLOSED` (et les états de clôture jugés bloquants) et un point de vente supprimé ; test
> pgTAP par refus, aucune ligne écrite ; puis lever OP-N74.

> **Cadrage du 22/10/2026** (7 décisions du porteur, `decisions/`) : branche remise sur `main` après la fusion de 5a
> (PR #4) et du correctif SC-007 (PR #5). PIN vérifié par le serveur, session de vendeur liée au terminal, attribution
> par le serveur ; PIN de 6 chiffres, blocage dur après 5 échecs ; annulation par le seul vendeur de la vente dans la
> fenêtre ; prix des lignes contre la configuration servie ; OP-N74 : dès `CLOSING` sauf `TOPUP_DESK`. Le PIN hors
> ligne revient à la mission 7.

- [x] /spec-kitty.specify Encaissement en ligne (SPECIFICATION §8.1 à §8.3, §6.3, §7.6, §9.8, §14.2 S2, S18, S24). Vendeurs avec code PIN (argon2id), vente attribuée au vendeur. Paiement en un seul aller-retour (`POST /payments` : `register_tap`, `post_transaction`, `consume_tap` dans la même transaction SQL), parcours en deux temps avec `tap_id`, refus `WALLET_BLOCKED`, annulation dans la fenêtre du terminal, numérotation `<serial>:<seq>`. Catalogue par point de vente (catégories, articles TTC, taux par article, libellés FR/EN) et `sale_line` copiée dans la transaction de la vente. Paiement par QR commerçant et QR client (60 s, nonce haché, toujours en ligne). Identification au guichet (`kyc_verification`, révocation à deux).
- [ ] /spec-kitty.plan Latence serveur seul p95 ≤ 200 ms, p99 ≤ 500 ms ; un seul aller-retour pour le paiement. Téléphone personnel : en ligne seulement. iOS : QR uniquement.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission terminaux-paiement-en-ligne-01M52QB9
- [ ] /spec-kitty.review --mission terminaux-paiement-en-ligne-01M52QB9
- [ ] /spec-kitty.accept --mission terminaux-paiement-en-ligne-01M52QB9
- [ ] spec-kitty merge --mission terminaux-paiement-en-ligne-01M52QB9

> **Décision du porteur du 26/10/2026 (ADR-126, relecture WP09)** : un PIN de vendeur n'entre dans l'empreinte
> d'idempotence (`request_hash`) que sous un dérivé argon2 ; corrigé au cycle 2 de WP09, aucune dette héritée.

> **Livré par la mission 5b (état au 26/10/2026, lot WP14 de preuves et de consignation)** : vendeurs et sessions
> (PIN argon2id, 5 échecs bloquent sur tous les terminaux), catalogue versionné et lignes de vente, paiement par
> bracelet (un aller-retour, `tap_id`) et par QR client, QR commerçant et QR client côté festivalier, annulation
> (vendeur dans la fenêtre, `SUPERVISOR` sur place, demande à deux au back-office), enrôlement refusé sur un
> événement clos (**OP-N74 levé**, migration 0035). Preuves de bout en bout : `payment-journey`, `payment-isolation`,
> `payment-secrets`, `payment-latency` (p95 ≤ 200 ms, p99 ≤ 500 ms, étape CI propre) et `payment-concurrency`
> (`apps/api/test/integration/end-to-end/`). Dettes ouvertes héritées : OP-N76 et OP-N79 (levés par
> la mission 11a), OP-N77 et OP-N78 et OP-N80 (mission 13), OP-N43 complété (mission 10).

## Mission 6 — Recharges, caisses et PSP

> **Hérité de la mission 4 (bracelets-nfc)** : créer le compte de caisse `A-CAISSE-<n° de série>` à l'ouverture d'une
> session (ou adapter `counter-access.ts`) : sans lui, caution en espèces et rendu des espèces dues répondent `409`
> (décision n° 10, ADR-89, OP-N49) ; servir `cash_session_id` dans `refundCashDue` et `releaseMedia` ; appeler
> `DepositService.takeDueDeposit` après chaque crédit payé, dans une transaction distincte.

> **Spécifiée le 27/10/2026** (slug réel `recharges-caisses-psp-01M5YEBA`, branche `feat/recharges-caisses-psp`).
> Décisions du porteur du 27/10/2026 (règle 1 de CLAUDE.md) : adaptateurs PSP réels **reportés** à une mission
> dédiée dès les accès de test obtenus (action 11), faux par fournisseur refusé en production ; adaptateur AWS
> Secrets Manager reporté avec eux (port + faux coffre refusé en production). Dette nommée au plan (OP + ADR).
> Hors périmètre : caution payée par mobile money ou carte (restitution impossible sans remboursement PSP en V1).

- [x] /spec-kitty.specify Encaissement de l'argent réel (SPECIFICATION §8.5, §11.1, §11.2, §5.3, §14.2 S14, S20, S26, S26b, ADR-63, ADR-70, ADR-72, ADR-77). Sessions de caisse (`cash_session` : ouverture, comptage, fermeture `CASH_CLOSE` avec écart au payeur du contrat, anomalie `CASH_DIFF`, dépôt `CASH_DEPOSIT`). Recharge en espèces (`TOPUP_CASH`, marge de recharge `wallet_topup_headroom`, découpage vers `L-ESP-A-RENDRE` hors ligne). Prise de caution due après chaque crédit (`take_deposit`, transaction distincte). Configurations PSP par organisateur et par moyen (S26, activation à deux, au plus une par défaut) et choix par événement (S26b, titulaire = détenteur des fonds, sinon `PSP_NOT_CONFIGURED`). Interface commune d'adaptateur PSP (initier, vérifier un webhook, interroger un statut, lire un relevé) ; adaptateurs Wave, Orange Money, PayDunya, Stripe, avec faux PSP tant que les accès de test manquent. Demande de recharge (`POST /topups/psp`), webhook signé stocké brut puis traité de façon idempotente (`TOPUP` et frais PSP au payeur `psp_fee_bearer`), interrogation planifiée puis `EXPIRED`, anomalies `PSP_MISMATCH` et `PSP_TOPUP_OVER_LIMIT`. Carte : 3-D Secure obligatoire, plafond par carte et par jour (`422 CARD_DAILY_LIMIT`), anomalie `CARD_VELOCITY`, contestations (`CHARGEBACK`, portefeuille bloqué, payeur selon `chargeback_bearer`).
- [x] /spec-kitty.plan Secrets PSP dans AWS Secrets Manager, rattachés au détenteur des fonds, jamais partagés. Webhook inconnu ou invalide conservé et signalé, jamais ignoré. Clé d'idempotence des webhooks `<psp>:<id>`. Les taux PSP sont des `fee_rule` par configuration. Adaptateurs réels codés derrière l'interface, activés seulement après vérification des accès de test (action 11 de POINTS_OUVERTS).
- [x] /spec-kitty.tasks (27/10/2026 : 14 lots, T001-T074, 13 lanes, `de274f5`)
- [x] spec-kitty next --agent claude --mission recharges-caisses-psp-01M5YEBA (27-29/10/2026, 14 lots)
- [x] /spec-kitty.review --mission recharges-caisses-psp-01M5YEBA (14 lots approuvés, relecteurs distincts)
- [x] /spec-kitty.accept --mission recharges-caisses-psp-01M5YEBA (29/10/2026, `d62258a2`)
- [x] spec-kitty consolidate --mission recharges-caisses-psp-01M5YEBA (ex-`merge` ; 29/10/2026, squash `a865462c` sur feat)

## Mission 6b — Adaptateurs PSP réels et coffre des secrets

> **Fondue dans la mission 12b le 29/10/2026** (décision du porteur : intégrations réelles en fin de feuille de route).
> Les commandes ci-dessous ne sont plus à lancer seules ; leur contenu est repris en 12b.

> **Ajoutée le 27/10/2026** (décision du porteur au cadrage de la mission 6 : OP-N81, ADR-131). À lancer dès que les
> accès de test sont obtenus (action 11 de `docs/POINTS_OUVERTS.md`). Lève aussi OP-N82 (remboursement au payeur).

- [ ] /spec-kitty.specify Adaptateurs PSP réels derrière le port `PspAdapter` de la mission 6 (SPECIFICATION §11.1, §10.3, §13.2, ADR-70, ADR-72, ADR-131) : Wave (API Wave Business), Orange Money, PayDunya et Stripe (initier, vérifier une notification avec le mécanisme propre au PSP, interroger un statut, lire un relevé, rembourser un paiement non crédité, attestation 3-D Secure et empreinte de carte pour la carte). Coffre des secrets AWS Secrets Manager derrière le port `PspSecretStore`, secrets rattachés au détenteur des fonds, rotation à deux secrets. Retrait des faux des processus de production. Remboursement au payeur des paiements non crédités (OP-N82), anomalie clôturée dans la même transaction.
- [ ] /spec-kitty.plan Chaque adaptateur essayé contre le bac à sable du PSP avec des vecteurs de signature réels ; dépendances (`axios`, `@aws-sdk/client-secrets-manager`) vérifiées et épinglées selon `docs/08-pile-logicielle.md` ; région AWS (OP-N11) ; activation d'une configuration impossible en production pour un adaptateur non essayé.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission 7 — Hors ligne (snapshots et lots)

> **Services externes simulés (29/10/2026)** : la signature des snapshots passe par un port de clés dont le faux reste
> refusé en production ; les adaptateurs AWS (signature des snapshots, OP-N41, OP-N73) partent en mission 12b.

> **Hérité de la mission 6 (27/10/2026)** : la base refuse toute écriture sur une caisse inscrite (`cash_desk`) sans
> session de caisse ouverte (garde sur `posting`, ADR-132). Définir la session d'une recharge espèces hors ligne
> (`TOPUP_CASH` en `OFFLINE_SYNC`/`EDGE_SYNC`) : session couvrant `occurred_at`, ou session de rattrapage, sans
> ouvrir d'exemption silencieuse à la garde (constat A17 de la passe contradictoire du plan de la mission 6).
>
> **Tranché le 30/10/2026 (porteur, plan de la mission 7)** : aucune recharge espèces hors ligne. `cash_topup_offline`
> interdit en base ; un `TOPUP_CASH` porté par un lot est rejeté par opération (`OFFLINE_NOT_ALLOWED`,
> `NON_COMPLIANT_OPERATION` portant le montant) ; garde de caisse inchangée. La mission 8 (passerelle) hérite de la
> même règle pour `EDGE_SYNC`, sauf décision contraire du porteur.

> **Hérité de la mission 4 (bracelets-nfc)** : deux faiblesses du kit, antérieures à la mission 4, consignées sans
> changement de comportement (relecture du lot 20, ADR-94). **OP-N57** : `cashless_app` choisit la version d'un
> snapshot et `check_offline_snapshot` n'exige qu'une version croissante ; une version très grande plantée bloque les
> snapshots suivants du grand livre (déni de service hors ligne). Faire inscrire les snapshots par une fonction qui
> calcule elle-même la version (dernière + 1) et retirer l'`INSERT` direct (ou le borner par une politique
> restrictive) ; test : version choisie par l'appelant refusée, snapshot suivant toujours possible. **OP-N58** :
> `log_offline_policy` écrit `offline_policy_history` aux droits de l'appelant ; passer cette fonction en SECURITY
> DEFINER (`search_path` fixé, comme `log_media_status` en migration 0018) et retirer `INSERT` à `cashless_app` ;
> test : ligne insérée directement refusée, historique toujours écrit par une modification de politique. Le test
> `tests/tests_definer_trigger_writers.sql` fige les droits actuels : le mettre à jour en levant ces deux points.
> **Les deux bloquent la production** (OP-N58 classé « Oui » par le porteur le 15/10/2026, comme OP-N57 : une version
> plantée en avance est un déni de service) : à lever avant toute mise en production.
>
> **Déplacé en mission 12b le 29/10/2026.** Hérité aussi de la mission 4, OP-N41 (ADR-88 ; mission proposée par l'agent le 15/10/2026,
> confirmée par le porteur le même jour, ADR-101 ; bloque la production)** : le service de clés des
> bracelets n'existe qu'en faux
> (`apps/api/src/kms/fake-kms.ts`). Avec l'adaptateur KMS de la signature des snapshots, écrire l'adaptateur AWS des
> ports `MacPort`, `DataKeyPort`, `DecryptPort`, `KeyAdminPort`, un rôle IAM par processus (SPEC §3.2), après la
> région (OP-N11) ; le faux reste refusé en production (`production-guard.spec.ts`).

> **Hérité de la mission 5a, OP-N68 (ADR-111 ; décision du porteur du 20/10/2026)** : une fonction créée à la main,
> hors de `migrate.ts`, reste exécutable par `PUBLIC` jusqu'au rejeu de `post-roles.sql` (la mission 5a rejoue les
> droits dans la transaction des migrations). Poser le droit par défaut global `ALTER DEFAULT PRIVILEGES FOR ROLE
> <propriétaire> REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` et adapter les suites pgTAP qui en dépendent (pgTAP installé
> avec des droits explicites, ou droit rendu dans chaque suite) ; inverser la première assertion de la §4 de
> `tests_execute_grants.sql` ; test : fonction créée à la main non exécutable par `PUBLIC`.

> **Hérité de la mission 5a, OP-N69 (ADR-112 ; décision du porteur du 20/10/2026)** : `cashless_app` modifie encore
> directement `device.next_seq_floor`, `last_seen_at`, `last_snapshot_version`, l'affectation (`event_id`, `pos_id`) et
> les réglages (`app_mode`, `nfc_enabled`, `station_name`, `personal_phone`). Faire passer ces écritures par des
> fonctions de la base (plancher qui ne descend jamais, affectation dans le périmètre, présence à l'heure de la base) et
> retirer les `UPDATE` directs ; mettre à jour la liste exacte de `tests_device_rights.sql` §1 ; test : écriture
> directe refusée depuis `cashless_app`. Inclure `personal_phone` et `app_mode` (contournement de la règle du
> téléphone personnel, revue post-fusion de la 5a). La mission 5b retire déjà l'`UPDATE` direct de `event_id` et
> `pos_id` (aucun usage dans l'API ; contournement d'OP-N74) : l'affectation par fonction de la base reste à faire si
> une réaffectation sans ré-enrôlement est voulue.
>
> **Hérité de la mission 5b (décision du porteur du 22/10/2026)** : le PIN des vendeurs est vérifié par le serveur
> (session de vendeur liée au terminal, empreinte argon2id avec secret hors base, jamais servie au terminal). Le hors
> ligne doit trancher comment un vendeur se connecte sans réseau sans envoyer d'empreinte de PIN au terminal (ou en
> nommer la dette).

> **Hérité de la mission 5a, OP-N75 (ADR-114 ; décision du porteur du 21/10/2026)** : les purges des nonces et des
> essais d'enrôlement sont exécutées par `cashless_app`. Créer un rôle et une connexion de maintenance dédiés, retirer
> `EXECUTE` à `cashless_app` (`post-roles.sql`, `tests_execute_grants.sql`), garder `tests_device_purge_window.sql`.

> **Déplacé en mission 12b le 29/10/2026.** Hérité de la mission 5a, OP-N73 (ADR-119 ; décision du porteur du 21/10/2026 ; bloque la production)** :
> l'autorité des terminaux (`DeviceCaPort`) et le signataire des jetons d'appareil (`TokenSignerPort`) n'ont que des
> faux (`fake-device-ca.ts`, `fake-token-signer.ts`). Avec l'adaptateur KMS d'OP-N41, écrire leurs adaptateurs réels
> (clés hors du code et de l'environnement, SPEC §13.2) et lever la garde de production pour ces deux ports seulement
> (`device-latency.spec.ts`, `production-guard.spec.ts`).
>
> **Hérité de la mission 5b (ADR-128 ; décision du porteur du 26/10/2026)** : le registre des numéros des terminaux
> est alimenté en ligne depuis la mission 5b. Reprendre telle quelle la forme de `content_sha256` (RFC 8785 de
> `{seq, type, occurred_at, amount, currency, tap, lines}`, champs absents omis ; vecteurs de
> `device-seq-registry.spec.ts`) ; traiter un `seq` au-delà de 2^53 ; un corps en ligne qui n'était pas un objet JSON
> a laissé un trou de numéro sans ligne au registre (refus `400`), à lever par la procédure des trous.
>
> **Sonde héritée de la mission 5b (relecture WP11 cycle 2, 26/10/2026)** : écrire une sonde qui pose un numéro hors
> idempotence puis présente un paiement falsifié (consigné comme anomalie), avant d'alimenter le registre par les
> lots hors ligne ; non écrite par la mission 5b (aucune dette de sécurité : le chemin en ligne refuse déjà `CL002`).

- [x] /spec-kitty.specify Fonctionnement hors ligne côté serveur (SPECIFICATION §9.1 à §9.6, `docs/sync_protocol.md` normatif, §14.1 S4 à S11). Politique hors ligne (`offline_policy` par organisateur, événement, terminal ; plafonds du partenaire ; `effective_offline_policy` ; affichage du risque maximal). Snapshots signés (en-tête JCS, ECDSA P-256 par KMS, `FULL`/`DELTA`, version croissante, nouvelle version en 60 s si changement et en 5 s après un blocage, mots de passe chiffrés par une clé de contenu enveloppée ECDH-ES P-256 par terminal, aucun envoi à un terminal révoqué). Lots (`POST /offline-batches` : numéros continus, 500 opérations et 1 Mio maximum, un lot en vol, signé et chaîné, traitement opération par opération dans l'ordre des seq, statuts `ACCEPTED`, `DUPLICATE`, `ACCEPTED_WITH_SHORTFALL`, `REJECTED`), registre des numéros, trous `SEQ_GAP` et levée à deux (`waiveSeqGap`), borne `CL021`, lot abandonné après 15 min. Conflits (§9.6 : part non couverte en `S-ATTENTE`, anomalies `OFFLINE_SHORTFALL`, `NON_COMPLIANT_OPERATION` avec porteur de la perte selon `provided_by`, `CLOCK_SKEW`, `SIGNATURE_MISMATCH`), contrôles de conformité sur la configuration détenue (`policy_in_force`), synchronisations tardives (`SYNC_DEADLINE_PASSED`, `LATE_OFFLINE_SYNC`). Import du journal d'un terminal révoqué (à deux).
- [x] /spec-kitty.plan Les fonctions S6 à S13 du schéma de référence existent avec leurs tests : les appeler, ne pas les réécrire, les compléter par migration sans affaiblir les contrôles. Algorithme de signature dans l'en-tête (OP-N13 : vérifier Ed25519 dans KMS, défaut ECDSA P-256). Tests minimaux de `sync_protocol.md` §13 côté serveur (rejeu de lots, panne au milieu d'un lot, horloges faussées, bracelet bloqué pendant un isolement).
- [x] /spec-kitty.tasks (30/10/2026 : 21 lots, 21 lanes)
- [x] spec-kitty next --agent claude --mission hors-ligne-snapshots-lots-01M645RN (21 lots)
- [x] /spec-kitty.review --mission hors-ligne-snapshots-lots-01M645RN (21 lots approuvés, relecteurs distincts)
- [x] /spec-kitty.accept --mission hors-ligne-snapshots-lots-01M645RN (05/11/2026, `2865183c`)
- [x] spec-kitty consolidate --mission hors-ligne-snapshots-lots-01M645RN (ex-`merge` ; 05/11/2026, squash `f3bef0c0` sur feat)

## Mission 8 — Passerelle locale

> **Tranché le 05/11/2026 (porteur)** : la passerelle sert les recharges espèces, sous session de caisse ouverte sur
> site (garde de caisse inchangée, aucune exemption). L'interdiction du 30/10/2026 (`cash_topup_offline`) vise les
> terminaux sans réseau et reste entière pour eux ; `x-edge-available` garde les recharges espèces.
>
> **Contrat stable (porteur, 05/11/2026, vaut pour toutes les missions suivantes)** : les endpoints sont partagés avec
> les équipes clientes. Éviter autant que possible de modifier `openapi.yaml` : servir ce qu'il déclare déjà ; aucun
> renommage, retrait ni changement d'une route, d'un schéma ou d'un code d'erreur existant ; un ajout seulement s'il est
> indispensable et rétrocompatible, soumis au porteur avant d'être codé.
>
> **Spécifiée le 05/11/2026** (slug réel `passerelle-locale-01M6NM1S`, branche `feat/passerelle-locale`). Décisions du
> porteur : bascule anticipée par un admin (aucune prise d'autorité automatique) ; sessions de caisse ouvertes au central
> et répliquées avant la bascule, fermées au central après le rendu ; clés de la passerelle derrière un port de stockage
> matériel, faux refusé en production, **adaptateur réel en mission 12b** (la passerelle n'ira pas en production avant) ;
> `STANDBY` promue par handover normal seulement ; ajouts au contrat limités à des champs facultatifs sous `/edge/*`,
> inscription d'une passerelle par un outil d'administration hors API publique.
>
> **Hérité de la mission 7 (plan du 30/10/2026)** : tests minimaux §13-4 et §13-5 de `sync_protocol.md` (bascules
> CENTRAL → EDGE sous charge et EDGE → CENTRAL avec 10 000 opérations en file), non couverts par la mission 7.

- [x] /spec-kitty.specify Passerelle locale de site (SPECIFICATION §9.7, `docs/sync_protocol.md` §8 et §9, §14.1 S12 et S13, ADR-52). `apps/gateway` réutilise les modules de l'API, avec sa base PostgreSQL locale. Flux de réplication des soldes et des mots de passe de l'événement ; bascule d'autorité de débit par les seules fonctions du schéma (`grant_edge_authority`, `ack_edge_handover`, `fail_edge_grant`, `request_edge_release`, `complete_edge_release`, `force_central_authority` à deux) ; `X-Authority-Epoch` et arrêt des débits sur époque supérieure (`STALE_AUTHORITY_EPOCH`) ; refus des débits centraux pendant `EDGE` (`DEBIT_AUTHORITY_EDGE`). Opérations servies par la passerelle (`x-edge-available` : ventes, annulations, recharges espèces, activation sans frais sur solde, caution en espèces) et refusées (prélèvements sur solde, remboursements, restitutions, QR). Retour : vidage de la file `POST /edge/sync-batches` (`EDGE_SYNC`, `origin_key`, `origin_occurred_at`, `origin_mode`), chaîne calculée par le central, anomalie `EDGE_REPLAY_FAILED`. Snapshots signés par la clé propre de la passerelle. Seconde passerelle `STANDBY` qui ne débite pas sans promotion.
- [ ] /spec-kitty.plan NestJS empaqueté en Docker (à prévoir pour le site ; Docker est présent sur le poste, l'image se construit et se balaie en CI). mTLS avec certificat propre, disque chiffré, révocation à distance, pas de clé maître. L'application n'appelle jamais `set_debit_authority`. Ordre de verrouillage : verrous consultatifs puis lignes. Tests de bascule sous charge (`sync_protocol.md` §13).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission passerelle-locale-01M6NM1S
- [ ] /spec-kitty.review --mission passerelle-locale-01M6NM1S
- [ ] /spec-kitty.accept --mission passerelle-locale-01M6NM1S
- [ ] spec-kitty consolidate --mission passerelle-locale-01M6NM1S

## Mission 9a — Remboursements (découpée le 13/11/2026)

> **Découpage du 13/11/2026 (décision du porteur)** : la mission 9 est coupée en 9a (remboursements, attendus par
> l'app festivalier : `POST`/`GET /me/refund-requests`, `holder-decision`, signalés en 404 par l'équipe Flutter le
> 13/11/2026) puis 9b (versements, rapprochements, clôture). Paiement des remboursements manuel en V1 (SPECIFICATION §8.5,
> ADR-53 ; décision du porteur du 13/11/2026 au specify) : aucun port de versement ; demande créée par le back-office
> (virement) reportée en 9b. Le contrat `openapi.yaml` est déjà complet pour ces routes : l'implémenter tel
> quel (consigne du 05/11/2026).

> **Hérité de la mission 4 (bracelets-nfc)** : enchaînement du guichet de retour (`releaseMedia` avec `settle_balance`,
> `refund_deposit_by`) — **servi par cette mission**, décision du porteur du 15/10/2026 (OP-N51, ADR-91 acceptée) ; le
> contrat `openapi.yaml` reste tel quel ; le refus provisoire `422` (`release.no_chaining`) disparaît avec cette mission.
>
> **Hérité aussi de la mission 4, OP-N55 (ADR-100)** : `replace_media` ne fait pas suivre au bracelet neuf les espèces
> dues (anomalies `CASH_TOPUP_OVER_LIMIT`) de l'ancien, et le rendu est refusé sur un bracelet `REPLACED` ; la dette
> reste au grand livre (`L-ESP-A-RENDRE`). Faire suivre les anomalies au remplacement (migration) ou servir un rendu au
> back-office sur décision de deux personnes ; test : espèces dues d'un bracelet remplacé rendues une fois, et une seule.

> **État au 16/11/2026 (WP07).** OP-N51 et OP-N55 levés par cette mission (preuves : `release-chaining.spec.ts`,
> `tests_replace_cash_due.sql`). Dettes et limites consignées à l'issue de la 9a, que la mission qui les lève hérite
> (missions de levée **confirmé par le porteur le 16/11/2026**) : OP-N124 (code du titulaire consommé avant sa décision, ADR-192) et
> OP-N128 (limites du guichet enchaîné, ADR-195) vers la 9b ; OP-N125 (quota de codes commun à tous les usages, alerte de
> `BLOCK` en ligne d'audit, ADR-193) vers la 12b ; OP-N126 (une seule personne habilitée recrédite un `FAILED`, ADR-191)
> vers la 9b (rapprochements Wave/Orange Money) ; OP-N127 clos le 16/11/2026 (décision 15, ADR-194 : FR-012 amendée, comportement strict `422 REFUND_NOT_ALLOWED`) ; OP-N129 (lien du titulaire) levé par la 9a (décision 14, `holder-link.spec.ts`). Revue post-fusion (16/11/2026) : OP-N130 (ordre des états d'une demande gardé par l'API seule, ADR-196) vers la 9b, **décidé par le porteur** : déclencheur de transition sur `refund_request`, montant et frais figés après `REQUESTED`.

- [x] /spec-kitty.specify Remboursements des festivaliers (SPECIFICATION §8.5, §7.9, §14.2 S16, ADR-49, ADR-53, ADR-67, ADR-73). Demandes de remboursement (`refund_request` : Wave, Orange Money, virement) par l'app (`POST`/`GET /me/refund-requests`) et par le back-office (`GET /refund-requests`, `approve`, `confirm`, `reject` ; la création d'une demande par le back-office, virement `BANK_TRANSFER`, est reportée en 9b) ; approbation à deux qui écrit `WALLET_REFUND` ; confirmation ou échec avec `REVERSAL` ; destination vers un autre numéro avec code au nouveau numéro, décision du titulaire (`POST /refund-requests/{refund_request_id}/holder-decision`, `CONFIRM` ou `BLOCK` par code à usage unique) ou attente du numéro vérifié, vérification d'identité au-delà du seuil ; respect de `refund_deadline` et des réglages d'événement (remboursement vers un autre numéro). Remboursement en espèces au guichet avec jeton d'approbation au-delà du seuil (`cash_refund_single_max`). Guichet de retour dans l'ordre imposé (§7.9) : caution, crédits offerts, solde, restitution (`releaseMedia` avec `settle_balance`, `refund_deposit_by`). Hors périmètre (mission 9b) : versements aux parties, rapprochements, clôture, réclamations tardives, scellement, relevés.
- [x] /spec-kitty.plan Montant remboursable = compte payé seulement (les crédits offerts ne se remboursent pas). Paiement hors système, confirmé au back-office (`confirmRefundRequest`). Les droits de base suivent `post-roles.sql` (un rôle par processus) ; aucune route nouvelle hors du contrat.
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission remboursements (implémentation : WP01 à WP06 approuvés le 16/11/2026, WP07 en relecture)
- [ ] /spec-kitty.review --mission remboursements
- [ ] /spec-kitty.accept --mission remboursements
- [ ] spec-kitty merge --mission remboursements

## Mission 9b — Versements, rapprochements et clôture

> **Décisions du porteur du 17/11/2026** : mission gardée entière (pas de découpage 9b/9c) ; ajouts au contrat
> `openapi.yaml` autorisés pour les opérations absentes, listés au plan et validés par le porteur avant l'implémentation,
> sans modification de l'existant (`docs/passation-9b/contexte-9b.md`).

> **Hérité de la mission 6 (27/10/2026)** : (1) un paiement réussi chez le PSP mais non crédité n'a aucune écriture
> (OP-N82) : le contrôle « grand livre = relevé » et le rapprochement doivent exclure les anomalies
> `PSP_TOPUP_OVER_LIMIT` et `PSP_TOPUP_NOT_CREDITED` ouvertes, ou les représenter (constat A16) ; (2) refuser le passage
> à `RECONCILING` tant qu'une session de caisse est ouverte (constat A32).

> **Hérité de la mission 9a (16/11/2026)** : (1) **OP-N123** : demande de remboursement créée par le back-office
> (`BANK_TRANSFER`, IBAN) ; la 9a répond `422 REFUND_NOT_ALLOWED` à `BANK_TRANSFER` à la création ; test de levée
> inchangé. (2) **Réclamations tardives de `WALLET_REFUND`** (R-03, « hors périmètre » de la 9a). (3) **OP-N126** (ADR-191) :
> une seule personne habilitée recrédite un `FAILED` ; levée par les rapprochements avec les relevés Wave et Orange Money
> (ou un second valideur au contrat). (4) **`requested_by`** jamais écrit en 9a : à rouvrir. (5) **Confirmé par le porteur le 16/11/2026** : OP-N124
> (ADR-192, code consommé seulement si la décision est écrite) et OP-N128 (ADR-195, `approved_by` porté par l'écriture,
> cumul relu sous verrou du portefeuille) ; OP-N125 (ADR-193) va à la 12b. (6) **OP-N130** (ADR-196, revue post-fusion) :
> déclencheur de transition d'état sur `refund_request`, montant et frais figés après `REQUESTED`.

> **État au 17/11/2026 (WP14, consignation)** : implémentation des 14 lots livrée sur `feat/versements-rapprochements-cloture`
> (revue post-fusion à faire). 20 opérations ajoutées au contrat (`contract-additions.md`, validé le 17/11/2026) ; paiement
> manuel (l'API ne verse rien) ; note aux équipes clientes : `docs/REPONSE-ENDPOINTS-BACKOFFICE-9B.md`. **Levés** : OP-N123,
> OP-N124, OP-N126, OP-N128, OP-N130, et la partie rapprochement d'OP-N82 (ADR-210). **Écarts acceptés** : copie externe des
> scellements simulée (OP-N131, ADR-197), alertes sans envoi (OP-N132, ADR-198), remboursement tardif en mobile money vers un
> autre numéro (OP-N139, ADR-207). **Limites consignées** : OP-N133 à OP-N138, OP-N140 à OP-N145, OP-N148 (reste d'OP-N126, ADR-212), OP-N149 (isolation entre organisateurs, mission 13). **Renforcements** : OP-N146 (dont enums Dart renommés, ADR-213).
> **Levé en fin de mission** : OP-N147 (masque de `result` dans `approvalRequestDto`, ADR-211).

- [ ] /spec-kitty.specify Versements, rapprochements et clôture d'un événement, plus la demande de remboursement créée par le back-office (virement `BANK_TRANSFER` avec IBAN, opération à ajouter au contrat, reportée de la 9a le 13/11/2026) (SPECIFICATION §11.3, §11.4, §12, §13.7, §14.2 S22, ADR-75, ADR-76 ; les remboursements des festivaliers sont livrés par la mission 9a). Versements manuels (droit net `party_position`, lot préparé et validé à deux, `PAYOUT_INITIATED`, export CSV, `PAYOUT_CONFIRMED`/`FAILED`, alerte à 48 h). Rapprochement des relevés (`external_statement_line`). Clôture : droits de place selon `pitch_fee_mode`, transfert de dette, frais du partenaire et redevance (régularisation `NET_OF_REFUNDS`), casse partagée, cautions acquises, expiration des crédits offerts, `set_event_status` jusqu'à `CLOSED`, clôture avec soldes restants, `lock_settled_ledger`. Réclamations tardives (`BREAKAGE_REVERSAL`, `ADJUSTMENT`, `WALLET_REFUND`, `LATE_CHARGEBACK`) à deux, bornées par `check_late_claim`. Scellement toutes les 5 min avec copie S3 Object Lock (faux jusqu'à la 12b) et vérification quotidienne, surveillance des transactions de plus de 60 s, contrôles permanents §12.2 avec alertes. Relevés (commerçant, festivalier, organisateur, partenaire, plateforme) et export comptable par `account_mapping` configurable.
- [ ] /spec-kitty.plan Ordre de clôture de référence du scénario (§12.1). Les tâches d'exploitation (scellement, exports) utilisent un rôle distinct qui n'écrit pas au grand livre. Correspondance SYSCOHADA indicative, à faire valider (OP-N3) : configurable, jamais codée en dur. Copie des scellements sous un compte AWS distinct. Scellement : la tâche planifiée et la copie hors de la base (S3 Object Lock, compte distinct) couvrent aussi les scellements du journal d'audit (`audit_seal`, fonctions de scellement et de vérification livrées par la mission 2), avec vérification quotidienne de leur chaîne.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission versements-rapprochements-cloture
- [ ] /spec-kitty.review --mission versements-rapprochements-cloture
- [ ] /spec-kitty.accept --mission versements-rapprochements-cloture
- [ ] spec-kitty merge --mission versements-rapprochements-cloture

## Mission 9c — Remboursement partiel en espèces au guichet, sans restitution du bracelet

> **Retrait décidé par le porteur le 01/12/2026 (ADR-307)** : la 9c part avec les remboursements de solde dans la mission B (SPEC 2.0).

> **État (24/11/2026) : mission `remboursement-partiel-especes-01M84932` livrée : lots WP01 à WP06 approuvés, acceptée, consolidée (`4365e93b`), revue post-fusion PASS WITH NOTES, dans `main` par la PR #26 le 26/11/2026 (`29ee220f`).** Décisions du porteur du 23/11/2026 : cumul par portefeuille (renforcement), bracelets anonymes avec frais à chaque rendu, le partenaire autorise et l'organisateur active, montant saisi débité et espèces nettes des frais, ajouts au contrat acceptés : ADR-233. Limites OP-N173 à OP-N184 : ADR-234, `docs/POINTS_OUVERTS.md` §13. Preuves : `docs/passation-9c/preuves.md`. `SPECIFICATION.md` §8.5 et §17 amendés sans changer le numéro de version.

> **Décidée par le porteur le 23/11/2026** : aujourd'hui, au guichet, le solde payé ne se rend en espèces qu'en rendant le
> bracelet (`releaseMedia`, guichet de retour). Le porteur veut permettre au festivalier de récupérer **tout ou partie** de
> son solde payé en espèces **en gardant son bracelet**, et que ce soit **l'organisateur qui décide**, événement par
> événement, si c'est permis. Ajout au contrat partagé (route et réglage d'événement nouveaux, rétrocompatibles) :
> soumis au porteur au plan, avant d'être codé. Écart actuel entre `SPECIFICATION.md` §8.5 (« sur présentation du
> bracelet ») et le contrat (restitution obligatoire), relevé le 23/11/2026 : cette mission le résout.
>
> **Décisions existantes à respecter** (`DECISIONS_ADR.md`) : **ADR-53** point 3 permet déjà le remboursement en espèces
> « sur présentation du bracelet lu par le terminal », bracelet anonyme compris, sans exiger la restitution ; **ADR-91** a
> rangé ce rendu dans le seul guichet de retour (`releaseMedia`) : la 9c réalise donc ADR-53. **ADR-190** (renforcement du
> 16/11/2026) compare le seuil de la seconde personne au **cumul** des espèces sorties pour empêcher le fractionnement :
> des remboursements partiels répétés ne doivent pas le contourner (cumul par bracelet et par période à trancher au
> specify). **ADR-195** (OP-N128) : `approved_by` porté par l'écriture et cumul relu sous verrou du portefeuille.

- [x] /spec-kitty.specify Remboursement partiel en espèces au guichet sans restitution du bracelet. Un nouveau réglage d'événement, réglé par l'organisateur (`ORGANIZER_ADMIN`) et désactivé par défaut, permet au guichet (terminal `TOPUP_DESK`, personne `CASHIER` ou `SUPERVISOR`, session de caisse ouverte) de rendre en espèces un montant choisi, au plus le solde payé du portefeuille du bracelet lu (lecture `POST /taps` valide) ; le bracelet reste actif et rattaché. Écriture `WALLET_REFUND` depuis la caisse de la session, frais de remboursement éventuels selon la règle de frais ; les crédits offerts ne sont jamais rendus et ne bougent pas ; caution non touchée. Seconde personne au-delà de `event.cash_refund_single_max` (jeton d'approbation sur place, comme `releaseMedia`). Ouvert aux bracelets anonymes comme le guichet de retour. Refus explicite si le réglage est désactivé. Indisponible pendant `EDGE`. Plafonds et contrôles anti-fraude à préciser (nombre de remboursements partiels par bracelet et par jour ?). Seuil de la seconde personne appliqué au cumul des rendus partiels du bracelet (ADR-190), pour qu'un fractionnement ne l'évite pas. Sections : SPECIFICATION §7.9, §8.5, §11.2 ; ADR-53, ADR-74, ADR-91, ADR-190, ADR-195.
- [x] /spec-kitty.plan Route nouvelle et champ d'événement nouveau seulement, rétrocompatibles, présentés au porteur avant d'être codés (contrat stable depuis le 05/11/2026) ; inscrits dans `contract-baseline.json` ; aucune route existante modifiée. Écriture par une fonction `DEFINER` de la base, idempotente ; contrôle de la session de caisse comme `releaseMedia`. Amendement de `SPECIFICATION.md` §8.5 (remboursement sans restitution, si l'organisateur l'a permis).
- [x] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

## Mission 10a — Serveur de l'app festivalier

> **Coupée le 29/10/2026** (décision du porteur) : la partie serveur de l'ancienne mission 10 reste chez nous ; l'app
> part en mission 10b, déléguée. Les fournisseurs OTP réels partent en mission 12b (faux d'ici là, refusés en
> production).

> **Hérité de la mission 4 (bracelets-nfc)** : remplacer le faux d'identité du festivalier par un vrai jeton de compte
> (OP-N43, ADR-88) ; servir `listMyMedia` et `reportMyMediaLost` (non servies par la mission 4) ; le rattachement par
> code, la demande en attente, l'activation depuis l'app (`SELF_APP`) et la consultation anonyme réduite sont déjà
> servis côté serveur (ADR-90).
>
> **Servi en avance le 10/11/2026 (demande du porteur, branche `feat/me-lectures`)** : `getMe`, `listMyWallets`,
> `listMyWalletTransactions`, `listMyMedia`, en lecture seule derrière le faux d'identité du festivalier (OP-N43). La 10a
> les reprend : jeton de compte au lieu des en-têtes, `phone` réel (aujourd'hui vide), `refund` réel (après la mission 9),
> `pending_offline_notice`, `printed_number`.
>
> **Servi en avance le 10/11/2026 (demande du porteur, branche `feat/me-lectures`, hors Spec Kitty) : authentification
> des festivaliers et déclaration de perte.** Livré : `POST /customer-auth/otp`, `/token`, `/refresh` (migration `0080`,
> code à 6 chiffres, 5 essais, blocage 30 min, 3 envois par numéro sur 15 min, `CUSTOMER_OTP_IP_HOURLY_MAX` par adresse,
> jeton d'accès HS256 de 900 s, renouvellement à usage unique avec révocation de la famille), `TokenCustomerIdentity`
> (jeton seul en production, en-têtes `X-Test-*` admis hors production sans `Authorization`), `GET /me` avec `phone`
> réel, `POST /me/media/{media_id}/report-lost`, port `OtpSender` avec faux (**écart accepté : code rendu en en-tête
> `X-Test-Otp-Code` par le faux, OP-N120, ADR-180, levé par la 12b**). **Reste pour la 10a (fait le 20/11/2026, voir l'état ci-dessus)** : identification au guichet
> (KYC, ci-dessous), OP-N47 (rotation du secret des codes de rattachement), remboursements (mission 9),
> `pending_offline_notice` et `printed_number` ; **reste pour la 12b** : envoi réel par WhatsApp puis repli SMS, relecture par une
> personne de `0080_customer_auth.sql`, de la section 10 de `post-roles.sql` et de `customer-auth.service.ts`.
>
> **Servi en avance le 10/11/2026 (porteur, hors Spec Kitty) : recharge PSP testable sur l'API de développement.**
> Configurations PSP de démo (`demo-wave|demo-om|demo-card`, événements A et B), secrets de démo du faux coffre et route
> `POST /v1/__dev/psp-topups/{topup_id}/outcome` hors contrat (**écart accepté : OP-N121, ADR-181, levé par la 12b** :
> adaptateurs réels, retrait du module de simulation et des secrets de démo).
>
> **Hérité de la mission 4, OP-N47 (ADR-87, ADR-104) : LEVÉ le 20/11/2026 par la 10a (ADR-228).** Texte d'origine,
> conservé pour l'historique : aucune procédure de rotation de `CLAIM_CODE_HMAC_KEY` ; changer le secret invalide
> toutes les empreintes. Décision du porteur du 20/11/2026 : **rotation immédiate, sans double empreinte** (la période
> bornée de l'énoncé d'origine est écartée) ; version du secret sur chaque empreinte, réémission par la commande
> `reissue-claim-codes`, procédure `docs/procedure-rotation-codes-rattachement.md`.
>
> **Hérité de la mission 5b (décisions du porteur au plan, 22/10/2026) — fait par la 10a le 20/11/2026 (ADR-226, ADR-227)** : (1) **identification au guichet**
> (SPECIFICATION §6.3, S24, `createKycVerification`, `revokeKycVerification`), reportée de la 5b : la base n'avait ni
> numéro vérifié du festivalier ni lien agent-festivalier. L'écrire par une fonction de la base qui exige un compte au
> numéro vérifié et refuse un agent titulaire du portefeuille (lien personne ↔ compte festivalier à créer) ; révocation
> par la demande d'approbation `KYC_REVOCATION` à deux personnes (contrat ; §6.3 dit « un administrateur » :
> contradiction à garder signalée) ; le registre des actions n'accepte qu'un rôle par action, le contrat en demande
> deux (`OPERATOR_ADMIN` ou `ORGANIZER_ADMIN`). La 5b a retiré à `cashless_app` les écritures directes dans
> `kyc_verification`. (2) **côté festivalier du QR** (`payPaymentRequest`, `createCustomerQrToken`) servi par la 5b
> derrière le port d'identité du festivalier : il devient utilisable en production quand l'identité réelle remplace le
> faux (OP-N43 complété).

> **État (23/11/2026) : mission `serveur-app-festivalier-01M7WB69` implémentée, lots WP01 à WP10 approuvés, WP11
> (consignation) à relire.** OP-N47 **levé le 20/11/2026** par rotation immédiate (ADR-228 ; la « double empreinte avec
> version du secret » du bloc hérité ci-dessus est écartée par décision du porteur). Livrés : identification au guichet
> et révocation à deux personnes (ADR-226, ADR-227), version du secret et réémission par la commande
> `reissue-claim-codes` sous le rôle `cashless_claimadmin` (ADR-228), `printed_number` et `pending_offline_notice`
> dans `/me` (ADR-230), chaîne d'envoi avec trois faux refusés en production (ADR-229, OP-N120 mis à jour), trois
> ajouts au contrat (ADR-225). Limites nommées, chacune avec son point ouvert, son ADR et son report, et un test de borne, ou une limite déclarée
> non figée (section 12 de `POINTS_OUVERTS.md` : OP-N167, OP-N168, OP-N169) : OP-N163 (agent titulaire non détecté dans deux cas, porteur), OP-N164 (§6.3 point 5 contre le contrat : **levé le 23/11/2026**,
> spécification amendée sur décision du porteur), OP-N165 (auteur de la révocation, portée `OPERATOR`, `403`), OP-N166 (code en mémoire,
> plafond de 35 s : 12b), OP-N167 (fichier de réémission en clair, cas non testés : 13), OP-N168 (avis de solde
> approximatif : 13), OP-N169 (mineurs : 13). OP-N120 reste à lever par la 12b.

> **Specify fait le 20/11/2026** (`serveur-app-festivalier-01M7WB69`, branche `feat/serveur-app-festivalier`). Décisions
> du porteur : périmètre = KYC au guichet, OP-N47, `printed_number` et `pending_offline_notice`, chaîne d'envoi des
> codes ; agent titulaire détecté par numéro vérifié identique au téléphone de l'agent (limite consignée) ; OP-N47 en
> rotation **immédiate**, sans période (codes réémis par un nouveau fichier de l'imprimeur). Hypothèse à trancher au
> plan : origine du numéro imprimé (colonne facultative du fichier de l'imprimeur, ajout soumis au porteur).

- [x] /spec-kitty.specify Serveur de l'app festivalier (SPECIFICATION §8.5 « App festivalier », §7.8, §8.3, §14.2 S17, ADR-42, ADR-57, ADR-64, ADR-66). Côté serveur : comptes par numéro E.164 vérifié par code à usage unique (`customer_identity`, `otp_challenge`), port `OtpSender` avec chaîne WhatsApp puis SMS principal puis SMS de repli (bascules à 10 s et 20 s, faux fournisseurs), limites (`429 OTP_RATE_LIMITED`), `/me` et ses portefeuilles et historiques.
- [x] /spec-kitty.plan Port `OtpSender` avec faux fournisseurs seulement (adaptateurs réels en 12b, action 10 de POINTS_OUVERTS). Routes servies conformes à `openapi.yaml` : l'équipe de l'app 10b code contre ce contrat.
- [x] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission serveur-app-festivalier-01M7WB69
- [ ] /spec-kitty.review --mission serveur-app-festivalier-01M7WB69
- [ ] /spec-kitty.accept --mission serveur-app-festivalier-01M7WB69
- [ ] spec-kitty merge --mission serveur-app-festivalier-01M7WB69

## Mission 10c — Gestion des clients par une application cliente

> **Décidée par le porteur le 05/11/2026** : « une méthode de pouvoir gérer facilement les clients de l'app cliente de
> cashless ». Une application cliente gère elle-même, de serveur à serveur, les comptes de ses utilisateurs sur le
> cashless ; ces utilisateurs ne voient jamais le cashless. Après 10a, dont elle réutilise les comptes et les routes `/me`.
> Le contrat partagé ne change pas : routes nouvelles seulement, soumises au porteur au plan.
>
> **À trancher au specify** : téléphone transmis ou comptes sans numéro ; qui porte le risque si l'application est
> compromise ; avis du juriste sur l'identification du client (SPEC §4, plafonds) ; parcours de remboursement, de perte
> et de rattachement d'un bracelet ; droits exacts de l'application.

> **Tranché par le porteur le 23/11/2026, avant le specify** : (1) le numéro de téléphone du client est **obligatoire et
> vérifié** par code à usage unique (chaîne d'envoi de la 10a) ; (2) avec le jeton de compte court, l'application agit au
> nom du client pour **consulter** solde et bracelets, **rattacher** un bracelet, **déclarer une perte**, **recharger** et
> **demander un remboursement** ; (3) le risque d'une application compromise n'est **pas tranché** : « à voir avec le
> juriste », point ouvert qui **bloque la production** de la fonction jusqu'à son avis.

- [ ] /spec-kitty.specify Gestion des clients par une application cliente. Une application inscrite auprès d'un partenaire s'authentifie de serveur à serveur. Elle crée ou retrouve un client par son identifiant externe (idempotent : le même identifiant donne toujours le même compte), lit la liste et le détail de ses clients, les recherche par identifiant externe, les désactive et les réactive. Pour agir au nom d'un client, elle obtient un jeton de compte court, identique à celui de `exchangeCustomerOtp`, utilisable sur les routes `/me` existantes. Correspondance (application, identifiant externe) vers compte, sans fusion entre applications ni entre partenaires ; une application ne voit jamais les clients d'une autre. Révocation immédiate d'une application, rotation de ses secrets, audit de chaque action et de chaque jeton délivré, limites de débit.
- [ ] /spec-kitty.plan Routes nouvelles seulement, rétrocompatibles, soumises au porteur avant d'être codées ; aucune route existante modifiée ; contrôle de stabilité du contrat (`passerelle-locale`, NFR-012) étendu. Secrets de l'application jamais en clair en base. Faux refusés en production. Reprendre si possible le schéma `posClient` (OAuth 2.0 client credentials) déclaré au contrat.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

## Mission 10b — App festivalier (déléguée)

> **Déléguée à une équipe cliente (29/10/2026).** Code contre `packages/contracts/openapi.yaml` (routes simulées tant
> que 10a n'est pas fusionnée) ; types Dart générés par `npm run generate:dart -w @cashless/contracts`. Toute route
> manquante ou tout écart de contrat est demandé à l'équipe serveur.

> **Hérité de la 10a (serveur livré le 20/11/2026, ADR-225 à ADR-231)** : routes réellement servies, plus de route
> simulée pour : identification au guichet (`createKycVerification`, `revokeKycVerification`), `/me` complet
> (`printed_number` rendu par `listMyMedia`, `getMe` et la déclaration de perte, `null` sinon ; `pending_offline_notice`
> par portefeuille, approximation assumée, OP-N168), chaîne d'envoi des codes WhatsApp puis SMS principal (10 s) puis
> SMS de repli (20 s) avec **faux fournisseurs** : l'en-tête `X-Test-Otp-Code` est encore rendu tant qu'un fournisseur
> est un faux (OP-N120, levé par la 12b). Types régénérés : `ClaimCodeAssociationResult.reason` gagne
> `BAD_PRINTED_NUMBER` et `PRINTED_NUMBER_TAKEN` (ADR-225) ; un client doit tolérer une valeur inconnue. Le code part
> même si l'app ne reçoit pas d'accusé : la bascule se fait côté serveur (limites : OP-N166).

- [ ] /spec-kitty.specify App festivalier Flutter, Android et iOS, contre le contrat (SPECIFICATION §8.5 « App festivalier », §7.8, §8.3, ADR-42, ADR-57, ADR-64, ADR-66). connexion, solde et historique, recharge en ligne, paiement par QR commerçant (confirmation par PIN ou biométrie) et QR client à usage unique (60 s, jamais préchargé), rattachement par QR ou code imprimé (demande en attente avec code de confirmation si le bracelet contient de l'argent), déclaration de perte (suspension immédiate, proposition de payer par QR), demande de remboursement, consultation anonyme du solde par code (`POST /public/balance-lookups`, lecture seule). L'app ne lit jamais la puce. Interfaces en français et en anglais.
- [ ] /spec-kitty.plan Flutter, types Dart générés depuis `openapi.yaml`. Pas de connexion Google ou Apple. Pas de portail web.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent <agent de l'équipe> --mission app-festivalier
- [ ] /spec-kitty.review --mission app-festivalier
- [ ] /spec-kitty.accept --mission app-festivalier
- [ ] spec-kitty merge --mission app-festivalier

## Mission 11a — Durcissements serveur hérités (back-office et terminaux)

> **État (19/11/2026) : mission `durcissements-serveur-01M7QAJD` implémentée, lots WP01 à WP13
> approuvés, WP14 (consignation) en cours de relecture.** Levés le 18/11/2026 : OP-N79 (ADR-216) et
> OP-N141 (ADR-220). Levés le 19/11/2026 : OP-N60 (ADR-216), OP-N76 (ADR-217), OP-N116 (ADR-221),
> OP-N137 (ADR-220), OP-N140 (ADR-218), OP-N145 (ADR-219) ; OP-N156 levé le 19/11/2026 par
> renforcement (`msisdn` et IBAN libres masqués, ADR-218). **OP-N64 : côté serveur prêt, non levé**
> (ADR-222) ; reste
> pour la mission 12. Limites nommées, chacune avec son entrée, son ADR, son test de borne et son
> report : clé de l'IBAN dans le processus public (OP-N150, 12b), PIN en transit (OP-N151, 12 et
> 12b), compteur App Attest (OP-N152, 12), `refund_deposit(uuid, uuid)` gardée (OP-N153) ; limites
> relevées en relecture : OP-N154 à OP-N162 (ADR-224). Reports : OP-N160 (b) en mission 11, OP-N153
> et OP-N158, OP-N159, OP-N161 en mission 13, OP-N154, OP-N155 et OP-N157 en 12b (OP-N155 :
> condition bloquante de production) ;
> OP-N153 : mission 13, confirmée par le porteur le 19/11/2026. Décisions du porteur du 19/11/2026 :
> relance de Colima (conteneur de test seulement), tests de borne écrits avant la fusion, `msisdn`
> masqué. Contradiction CL058 tranchée par le porteur le 19/11/2026 : `interfaces.md` corrigé (CL058
> traduit par edge-admin, absent de l'API). Les blocs «
> Hérité » ci-dessous décrivaient
> le besoin avant la mission ; ils sont conservés comme historique, **plus rien n'y est à faire**.

> **Créée le 29/10/2026** (décision du porteur) : les dettes serveur héritées par les anciennes missions 11 et 12
> restent chez nous quand les applications sont déléguées. OP-N56 (preuve de la personne qui décide, avec le serveur
> d'identité réel) et OP-N46 (signature NXP réelle) partent en mission 12b ; le reste se fait ici.

> **Hérité de la mission 4 (bracelets-nfc)** : la décision d'une demande d'approbation (`decide_approval_request`)
> croit le valideur que lui passe l'API ; une session de l'API compromise peut décider au nom d'un vrai superviseur
> (OP-N56, ADR-94). Avec le serveur d'identité réel, n'enregistrer une décision qu'avec une preuve que l'API ne peut
> pas fabriquer seule (jeton d'approbation signé d'ADR-74, ou signature de la décision par le valideur), vérifiée et
> conservée avec la décision ; test : décision sans preuve, ou avec la preuve d'une autre personne ou d'une autre
> demande → refusée. Ne pas rouvrir les droits de `cashless_app` sur les historiques, les règles de passage,
> `media_assignment` et `device_config_served`, et garder `log_media_status` / `log_batch_status` en SECURITY DEFINER
> (migration 0018).
>
> **Hérité de la mission 5b, OP-N76 (ADR-121 ; décision du porteur du 22/10/2026)** : le PIN des vendeurs est vérifié
> dans l'API ; la base rend l'empreinte (`begin_vendor_pin_check`) et ouvre la session sur la transaction de l'API
> (`open_vendor_session`). À lever avec OP-N56 : processus séparé, seul détenteur de `VENDOR_PIN_SECRET` et d'un rôle
> de base qui seul exécute ces deux fonctions (ou preuve infalsifiable par l'API) ; test : `cashless_app` n'exécute
> plus ces fonctions, une session sans vérification du processus dédié est refusée.
>
> **Hérité de la mission 5b, OP-N79 (ADR-127 ; durcissement reporté par le porteur le 26/10/2026)** : faire entrer
> `vendor_id` dans la clé composite référencée par `sale_attribution` (`(vendor_session_id, vendor_id)`), pour que le
> schéma refuse une vente attribuée à un autre vendeur que celui de sa session ; test pgTAP d'une attribution
> incohérente refusée, puis lever le point.
>
> **Hérité de la mission 8, OP-N116** : l'outil d'inscription des passerelles (`tools/edge-admin`, `register --ledger`)
> ne vérifie pas le grand livre passé à la main contre l'événement ; ajouter une lecture étroite pour
> `cashless_edgeadmin` ou faire rendre le grand livre par l'inscription (disponibilité seulement, aucune fuite).
>
> **Hérité aussi de la mission 4, OP-N60 (ADR-97, bloque la production)** : `cashless_app` a `INSERT` et `UPDATE` sur
> toutes les colonnes de `media_batch` (lot inséré directement en `ACTIVE` ou `CLOSED`, clôture sans `close_batch`,
> quantité, index de clé) et `UPDATE (status)` de `media` sans motif. La création passe aujourd'hui par un `INSERT`
> direct (`batches.service.ts:68`). Créer les lots par une fonction qui impose `ORDERED` (ou politique restrictive),
> borner `UPDATE` de `media_batch`, faire de `media_set_status` le seul chemin du statut d'un bracelet ; test depuis
> `cashless_app` : ces écritures directes refusées. Mettre à jour la section 4 de `tests/tests_definer_trigger_writers.sql`.

> **Hérité de la mission 9b (17/11/2026)** : OP-N137 (mineurs de la relecture de WP08 : approbateur du mauvais rôle, rejet par
> classe, rejeu de `confirm`, test d'auto-approbation, ADR-204) ; OP-N140 (masque d'IBAN dans `errors/redact.ts` avant tout
> journal de corps ; IBAN en clair au repos, ADR-203) ; OP-N141 (plafond de l'écart de régularisation `OPERATOR_FEE`, ADR-205) ;
> OP-N145 (garde d'insertion de `refund_request` et retrait des anciennes signatures `refund_deposit(uuid, uuid)` et
> `refund_deposit_for_session(uuid, uuid)`, ADR-201).

- [ ] /spec-kitty.specify Durcissements serveur hérités : OP-N60 (lots de bracelets et statut d'un bracelet par fonctions seulement), OP-N79 (`vendor_id` dans la clé composite de session des ventes), OP-N76 (vérification du PIN des vendeurs dans un processus séparé, seul détenteur de `VENDOR_PIN_SECRET`), côté serveur d'OP-N64 (stockage du `keyId` App Attest), OP-N116 (inscription des passerelles : grand livre vérifié contre l'événement), et les héritages de la 9b : OP-N137 (mineurs des versements, ADR-204), OP-N140 (masque de l'IBAN dans `errors/redact.ts`, IBAN au repos, ADR-203), OP-N141 (plafond de l'écart de régularisation `OPERATOR_FEE`, ADR-205), OP-N145 (garde d'insertion de `refund_request`, anciennes signatures de `refund_deposit` retirées, ADR-201), chacun avec son test et la levée du point.
- [ ] /spec-kitty.plan Migrations sans affaiblir aucun contrôle ; tests de borne inversés ; `tests_definer_trigger_writers.sql` mis à jour.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission durcissements-serveur
- [ ] /spec-kitty.review --mission durcissements-serveur
- [ ] /spec-kitty.accept --mission durcissements-serveur
- [ ] spec-kitty merge --mission durcissements-serveur

## Mission 11 — Back-office web (déléguée)

> **Reprise par l'agent (décision du porteur du 02/12/2026), prioritaire, premier lot pour le vendredi 04/12/2026.**
> Le back-office n'est plus délégué : il est construit dans ce dépôt (`apps/back-office`), pile de
> `docs/08-pile-logicielle.md` §2 (Next.js 15, React 19, Tailwind 4, shadcn/ui, TanStack Query 5, axios, types générés
> de `packages/contracts`). Premier lot : connexion du personnel (OIDC de la mission 2, aucun faux en production),
> `getStaffProfile` (menus et droits d'écran, `x-roles`), événements, ventes, anomalies, recherche (bracelet,
> portefeuille, numéro), terminaux et modèles de téléphone, identification. Les écrans de gestion du personnel
> attendent la mission E (lancée en parallèle, décision du même jour) ; ceux du guichet, des versements et de la clôture
> attendent C, F et G. Seulement les routes servies du contrat : **aucun ajout au contrat** sans accord du porteur.
>
> **Besoin du directeur, transmis par le porteur le 02/12/2026 : comptabilité et finances de l'événement.** Pour les
> partenaires et les organisateurs, tout ce qui touche à leur comptabilité liée à l'événement et à leurs finances.
> Routes déjà servies (lecture) : relevé par partie (`getPartyStatement`), export comptable (`exportAccounting`, avec
> `listAccountMappings`), rapprochement (`getLedgerReconciliation`, `listStatementLines`), droits à versement et
> versements (`listPayoutEntitlements`, `listPayouts`, `exportPayoutBatch`), soldes restants
> (`getEventRemainingBalances`), sessions de caisse (`listCashSessions`, `getCashSession`), étapes de clôture
> (`listEventClosingSteps`, `previewEventClosingStep`), règles de frais et participations. Les écrans de versements, de
> détenteurs et de clôture changent avec les missions C, F et G (SPEC 2.0) ; les écritures (import de relevé,
> rapprochement, lot de versements, étape de clôture) sont des actions à deux personnes ou à fort enjeu, pour un lot
> ultérieur. Calendrier (premier lot du 04/12 ou lot suivant) : à trancher par le porteur au plan.

> **Écarts de sécurité hérités du premier lot (décision du porteur du 03/12/2026, règle 3 de `CLAUDE.md`, ADR-310 à
> ADR-312, OP-N230 à OP-N232)** : le second lot du back-office les lève ou les ressert, avec un test qui échoue si la
> limite s'élargit. (1) Sessions en mémoire d'une seule instance : magasin de sessions partagé avant toute production à
> plusieurs instances (ADR-310). (2) Keycloak de démonstration en mode développement : levé par la mise en production du
> serveur d'identité, avec l'hébergement (ADR-311, bloque la production). (3) Limites de la connexion : durée absolue de
> session, plafond par adresse des connexions en cours (1000 au total, éviction de la plus ancienne), `id_token_hint`
> dans l'URL de déconnexion, journal de `next dev`, Safari et cookie `Secure` (ADR-312). Tests actuels :
> `apps/back-office/test/server/session/store.test.ts`, `test/server/auth/pending-login.test.ts`, `flow.test.ts`.

- [ ] /spec-kitty.specify Back-office web, premier lot (décision du porteur du 02/12/2026, pour le 04/12/2026 ; SPEC §3.2, §10.4 ; `docs/passation-11b/note-equipes.md`) : application web du personnel dans `apps/back-office` ; connexion OIDC du personnel ; menus et actions selon `getStaffProfile` et les `x-roles` de chaque opération (une action interdite est masquée) ; écrans : événements (liste, détail, configuration), ventes (liste par curseur, détail), anomalies (liste, classement « traitée », types non classables sans action), recherche (bracelet, portefeuille, client par numéro masqué), terminaux et modèles de téléphone, identification d'un client et révocation à deux personnes ; erreurs `problem+json` affichées en français par `code` ; demandes à deux personnes (`approval_request`) visibles et approuvables.
- [ ] /spec-kitty.plan Pile de `docs/08-pile-logicielle.md` §2 (ADR-78), aucune autre dépendance sans accord ; types générés de `@cashless/contracts`, jamais recopiés ; jeton du personnel jamais en `localStorage` (cookie `HttpOnly` par un relais serveur Next.js, ou équivalent à trancher au plan) ; aucun faux d'identité en production (règle 2) ; tests : composants et parcours contre l'API locale avec données de démo ; points de sécurité soumis au porteur avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : back-office-web-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

> **Hérité de la 11b (25/11/2026, ADR-235, ADR-236, OP-N185 à OP-N198 ; OP-N170 levé)** : routes servies, à coder contre
> `packages/contracts/openapi.yaml` (types générés) : `getStaffProfile` (`GET /staff/me`, menus et droits d'écran),
> `listEventSales` et `getSale` (ventes, pagination par curseur opaque, `limit` au plus 200), `listAnomalies` et
> `classifyAnomaly` (classer « traitée » sans écriture d'argent ; lire `classifiable` au lieu de recopier la liste des
> types ; `422` avec `reason = ANOMALY_KIND_NOT_CLASSIFIABLE`, `409 CONFLICT_STATE`), `searchMedia`, `getWalletOverview`,
> `searchCustomerByPhone` (numéro E.164 dans le corps, masqué en réponse, `429 RATE_LIMITED` avec `Retry-After`),
> `listPhoneModels`, `upsertPhoneModel`, `deletePhoneModel`, et `device_model` / `nfc_level` sur les fiches de terminaux
> (signalement, jamais un blocage). **`x-roles`** de chaque opération : masquer les actions que la personne ne peut pas
> faire ; huit opérations sans route n'en ont pas (OP-N188). Écrans à construire : tableau des ventes et détail, liste des
> anomalies et classement (les 13 types non classables s'affichent sans action : OP-N185), recherche (bracelet, portefeuille,
> numéro), liste des modèles de téléphone, signalement NFC. Limites à connaître : une personne de la plateforme s'appelle
> « Administration de la plateforme » (OP-N191) ; les ventes sans attribution sont invisibles (OP-N192) ; niveau NFC sans
> historique (OP-N190). Détail : `docs/passation-11b/note-equipes.md`.

> **Hérité de la 9c (23/11/2026, ADR-233, ADR-234, OP-N173, OP-N175)** : réglages du rendu partiel en espèces :
> l'organisateur (`ORGANIZER_ADMIN`) active `cash_partial_refund_enabled` pour chaque événement (`updateEvent`, demande à
> deux personnes en `LIVE`), le partenaire (`OPERATOR_ADMIN`) autorise par la clé `cash_partial_refund_allowed` de la
> configuration du partenaire. L'activation sans autorisation est refusée (`422`, règle
> `operator.cash_partial_refund_allowed`) : **l'écran affiche un message propre**, le serveur n'en a qu'un de repli
> (OP-N175). Un `REVERSAL` d'un rendu partiel ne diminue pas le cumul du jour (OP-N173).

> **Déléguée à une équipe cliente (29/10/2026).** Code contre `packages/contracts/openapi.yaml` ; types TypeScript
> générés par `@cashless/contracts`. Les routes des missions 1 à 6 sont servies ; les écrans de la politique hors
> ligne (7), de la clôture et des versements (9) s'ajoutent quand ces missions sont fusionnées. Les dettes serveur
> héritées sont en mission 11a.

> **Hérité de la 10a (20/11/2026, ADR-226, ADR-227, OP-N163 à OP-N165)** : écran d'identification (pièce : type, pays,
> 4 derniers caractères, expiration ; compte vérifié exigé, `422 ACCOUNT_REQUIRED` sinon) et écran de révocation à
> deux personnes (demande `KYC_REVOCATION`, motif de 10 caractères au moins, approbation par une autre personne
> habilitée). **L'écran doit expliquer à l'agent la règle de l'agent titulaire** : un compte dont le numéro vérifié est
> son propre téléphone est refusé (`403`) ; limite connue, non détectée : agent sans numéro ou compte à un autre numéro
> (OP-N163). Un client sans portefeuille d'événement répond `403` (OP-N165). Une identification posée sans
> portefeuille ne se révoque que par `OPERATOR_ADMIN`. SPECIFICATION §6.3 point 5 amendé le 23/11/2026 (décision du porteur) : deux personnes,
> comme le contrat (OP-N164 levé).

> **Hérité de la mission 11a (OP-N160, ADR-220, 19/11/2026)** : `canSee` montre encore un lot de
> versements mixte (plusieurs classes de bénéficiaires) en lecture seule à un détenteur d'une seule
> classe ; l'écran ne doit pas l'afficher, ni offrir décision, destination ou export. Test de borne
> serveur : `payouts/payout-mixed-visibility.spec.ts`. L'export illisible rend `500` sans CSV
> partiel (échec fermé voulu, `payout-export.spec.ts`) : l'écran affiche une erreur.

- [ ] /spec-kitty.specify Back-office Next.js (SPECIFICATION §1.2, §3.2, §7.7, §9.3, §11, §12, §15 « Lecture NFC »). Interfaces plateforme (partenaires, contrats, redevance, supervision), partenaire (organisateurs, contrats, index de clés, plafonds maximaux, profils de législation, configurations PSP), organisateur (événements, commerçants, catalogues, terminaux et codes d'enrôlement, politique hors ligne avec affichage du risque maximal, clôture avec liste des conditions et leur état, versements, relevés, exports, relevé des soldes restants), commerçant (ventes par article et par taux, relevés, vendeurs, catalogue si autorisé). Demandes d'approbation : liste, consultation, approbation, refus. Inventaire des lots, anomalies, remboursements. Liste des modèles de téléphone avec leur niveau NFC et signalement des terminaux « tolérés » ou non testés. Interfaces en français et en anglais.
- [ ] /spec-kitty.plan React / Next.js, types TypeScript générés depuis `openapi.yaml`. Les contrôles de clôture non calculables par la base (caisses comptées, PSP rapprochés, terminaux remontés) sont faits avant l'appel. Cloisonnement : un utilisateur d'un partenaire ne voit rien d'un autre.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission back-office
- [ ] /spec-kitty.review --mission back-office
- [ ] /spec-kitty.accept --mission back-office
- [ ] spec-kitty merge --mission back-office

## Mission 11b — Routes serveur manquantes au back-office

> **Décidée par le porteur le 23/11/2026** (« ce dont on a besoin pour faire un back-office »), après la 9c et avant la
> mission 11 déléguée. Manques relevés par le dossier de design du back-office (16/11/2026, revu le 17/11/2026) et
> vérifiés dans `openapi.yaml` le 23/11/2026 : aucune de ces opérations n'existe. Ajouts au contrat partagé, rétrocompatibles,
> soumis au porteur au plan avant d'être codés. Le dossier de design lui-même est à reverser au dépôt (perdu du
> checkout le 23/11/2026, copie en ligne) ; ses points ouverts prendront OP-N170 et OP-N171.

- [x] /spec-kitty.specify Routes serveur dont le back-office web a besoin et que le contrat ne sert pas : (1) profil de la personne connectée du personnel, avec ses rôles et leurs portées (plateforme, partenaire, organisateur, événement, commerçant), pour construire menus et droits d'écran ; (2) rôles autorisés de chaque opération lisibles par machine (extension `x-roles` dans `openapi.yaml`) ; (3) liste filtrée et paginée des ventes et des paiements (par événement, point de vente, commerçant, vendeur, période), avec le détail d'une vente et ses lignes ; (4) liste filtrée des anomalies et leur résolution (liste fermée des types, SPECIFICATION §12.2), à deux personnes si la résolution touche l'argent ; (5) recherche : bracelet par UID ou par code imprimé, portefeuille, festivalier (par numéro vérifié), utile aussi au guichet pour l'identification (KYC) ; (6) modèles de téléphone et niveau de lecture NFC (référentiel des terminaux, SPECIFICATION §15 « Lecture NFC »). Cloisonnement par partenaire et par portée, aucune donnée personnelle au-delà du besoin, audit des recherches.
- [x] /spec-kitty.plan Opérations et extension `x-roles` nouvelles seulement, présentées au porteur avant d'être codées ; inscrites dans `contract-baseline.json` ; aucune route existante modifiée. Lectures par vues ou fonctions de la base sous RLS ; latence et pagination bornées ; recherche limitée en débit.
- [x] /spec-kitty.tasks (24/11/2026 : 11 lots, T001-T044)
- [x] spec-kitty next --agent claude --mission routes-backoffice-01M86KT6 (WP01 à WP11 approuvés les 24 et 25/11/2026 par des relecteurs distincts)
- [x] /spec-kitty.review --mission routes-backoffice-01M86KT6 (25/11/2026, 11 lots sur 11)
- [x] /spec-kitty.accept --mission routes-backoffice-01M86KT6 (26/11/2026, `bf409ffa`)
- [x] spec-kitty consolidate --mission routes-backoffice-01M86KT6 (26/11/2026, squash `7a56d09b` sur `feat/routes-backoffice` ; revue post-fusion PASS WITH NOTES, `0d9e9d83`, 0 bloquant ; dans `main` par la PR #27 le 26/11/2026, `825263fc`)

> **État au 25/11/2026 (WP11).** Lots WP01 à WP10 livrés : `GET /staff/me`, `x-roles` sur 226 opérations (huit sans route :
> OP-N188), ventes (`listEventSales`, `getSale`), anomalies (`listAnomalies`, `classifyAnomaly`), recherche (`searchMedia`,
> `getWalletOverview`, `searchCustomerByPhone`), modèles de téléphone (`listPhoneModels`, `upsertPhoneModel`,
> `deletePhoneModel`), `device_model` et `nfc_level`. **OP-N170 levé** (ADR-235). Limites : ADR-236, OP-N185 à OP-N198 ;
> **OP-N194 levé le 25/11/2026** avant la fusion (trois tests et garde de consignation étendu). Limites reportées : OP-N185, OP-N186, OP-N187, OP-N188, OP-N189, OP-N190, OP-N191, OP-N192, OP-N193, OP-N194, OP-N195, OP-N196, OP-N197, OP-N198 (détail au §15 de `docs/POINTS_OUVERTS.md`).
> Preuves : `docs/passation-11b/preuves.md` ; note aux équipes : `docs/passation-11b/note-equipes.md`. Aucun écran (C-006).

## Mission 11c — Résolutions d'anomalie qui écrivent de l'argent

> **01/12/2026 (ADR-307)** : ne pas reprendre en l'état ; sa partie utile est refondue dans les missions B et C (SPEC 2.0).

> **Validée par le porteur le 25/11/2026** ; OP-N185 **bloque la production** (confirmé). Hérite d'OP-N185
> (résolutions d'argent reportées, **type par type**) et d'OP-N196 (auteur du classement non vérifié par la base). La 11b
> classe seulement les 10 types sans argent en attente (`classifyAnomaly`, `anomaly_classifiable`) ; aucune écriture au grand
> livre. SPECIFICATION §12.2 (colonne « Classable »), ADR-235, ADR-236 ; approbation à deux personnes : `ANOMALY_RESOLUTION`
> (§10.3).

- [ ] /spec-kitty.specify Résolution des anomalies dont le traitement écrit de l'argent (SPECIFICATION §12.2, colonne « Classable » = Non ; §9.5, §9.6, §11.1, §11.2 ; ADR-63, ADR-133, ADR-235). Types concernés, un par un : `OFFLINE_SHORTFALL`, `VOID_CONFLICT`, `ONLINE_CONFIRMED_MISSING`, `NON_COMPLIANT_OPERATION`, `LATE_OFFLINE_SYNC`, `PSP_MISMATCH`, `PSP_TOPUP_OVER_LIMIT`, `PSP_TOPUP_NOT_CREDITED`, `EDGE_REPLAY_FAILED`, `LATE_CHARGEBACK`, `PERIOD_CLOSED_OPERATION`, `CASH_TOPUP_OVER_LIMIT` ; `SEQ_GAP` garde `waiveSeqGap`. Pour chaque type : la voie existante de la base (fonction, écriture, approbation à deux), la route à ajouter au contrat, ou la décision de ne rien faire. Corriger OP-N196 : `classify_anomaly` vérifie que l'auteur appartient au partenaire. Aucun type d'anomalie ajouté ni retiré.
- [ ] /spec-kitty.plan Résolutions par fonctions de la base `SECURITY DEFINER`, jamais par `UPDATE anomaly` direct (droit retiré à `cashless_app` par la 11b, `post-roles.sql` § 15a) ; écriture au grand livre par les constructeurs existants, seconde personne par `ANOMALY_RESOLUTION` quand la politique l'exige ; ajouts au contrat rétrocompatibles présentés au porteur avant d'être codés, inscrits dans `contract-baseline.json`, avec `x-roles` ; aucun code d'erreur nouveau sans décision ; matrice `x-roles` et balayage d'isolement étendus ; tout droit nouveau de `cashless_app` nommé dans un ADR.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

## Mission 12 — App terminal (déléguée)

> **Hérité de la 12b-1 (27/11/2026, ADR-239, OP-N202, OP-N203 ; décisions du porteur du 26/11/2026)** : (1) **Apple** : contrôler
> `apple_validation_category_01` et `apple_bundle_version_01` de `authData.extensions` (étapes 10 et 11 de la validation de
> l'attestation) et la catégorie et la version de l'assertion (7 et 8), **avec un vecteur réel d'Apple** ; d'ici là, une attestation
> de catégorie invalide est acceptée (écart ouvert) ; test dans `apps/api/test/unit/attestation/ios.spec.ts` ; mineur : refuser
> l'aaguid de production en environnement `development`. Mettre à jour OP-N203 et le test de `consignation.spec.ts` à la levée.
> (2) **Android** : écrire le test qui refuse une chaîne RKP (extension `1.3.6.1.4.1.11129.2.1.30`) expirée sous la racine d'usine
> `f92009e853b6b045` (exclusion codée, sans test : mutation survivante) et confirmer l'OID sur une chaîne réelle ;
> test dans `apps/api/test/unit/attestation/android.spec.ts` ; l'exception reste limitée à cette racine (OP-N202).

> **Hérité de la 11b (25/11/2026, ADR-235, OP-N186)** : l'app envoie le modèle du téléphone, champ facultatif
> `device_model { manufacturer, model }`, dans `DeviceEnrollmentRequest` et `HeartbeatRequest` ; valeur informative, non
> vérifiée ; une valeur absente, inconnue ou mal formée ne fait jamais refuser l'enrôlement ni l'usage (C-003). Le niveau
> NFC du modèle (`nfc_level`) est affiché au back-office seulement. Détail : `docs/passation-11b/note-equipes.md`.

> **Hérité de la 9c (23/11/2026, ADR-233, ADR-234)** : écran du guichet de rendu partiel
> (`POST /media/{media_id}/partial-cash-refunds`, `refundPartialCash`, terminal `TOPUP_DESK`, session de caisse ouverte) :
> saisir le montant **débité** ; afficher les espèces à remettre (montant moins frais, réponse `201` : `amount_debited`,
> `fee`, `cash_handed`, `day_cumulative`) ; demander la seconde personne sur `403 APPROVAL_REQUIRED` (cumul du jour du
> **portefeuille**, tous bracelets, montant compris) ; distinguer `422 REFUND_NOT_ALLOWED` (raison
> `PARTIAL_CASH_REFUND_DISABLED`), `422 AMOUNT_OUT_OF_RANGE`, `422 INSUFFICIENT_FUNDS`, `422 WALLET_BLOCKED` (non listé
> dans la description de l'opération, OP-N176), `409 CONFLICT_STATE` (session fermée), `409 DEBIT_AUTHORITY_EDGE`. Les
> espèces dues ne sont pas rendues par cet écran (OP-N174). Détail : `docs/passation-9c/note-equipes.md`.

> **Déléguée à une équipe cliente (29/10/2026).** Partie en ligne dès maintenant (routes des missions 5a, 5b, 6
> servies) ; hors ligne après les missions 7 et 8 ; lecture NFC après les actions 1 et 2. Côté serveur : OP-N46 en
> mission 12b, stockage du `keyId` App Attest (OP-N64) fait en mission 11a (ADR-222).

> **Condition préalable** : validation de la puce sur de vrais bracelets et campagne de mesure NFC faites
> (actions 1 et 2 de `POINTS_OUVERTS.md` §7, ADR-39). Ne pas lancer cette mission avant.
>
> **Hérité de la mission 4, OP-N46 (ADR-85 ; mission confirmée par le porteur le 15/10/2026,
> ADR-101)** : à la personnalisation, la signature d'originalité NXP n'est vérifiée que par le poste ; le serveur n'en
> garde que l'empreinte. Avec la clé publique NXP et les signatures réelles issues de la validation de la puce, faire
> vérifier aussi la signature par le serveur (vecteurs dans le kit), décision avec l'auditeur sécurité (ADR-44).
>
> **Hérité aussi de la mission 4, contrat de `activateMedia` et `replaceMedia` (ADR-103)** : la
> lecture du bracelet est embarquée dans la requête (`tap` pour l'activation, `new_media_tap` pour
> le bracelet neuf d'un remplacement, schéma `TapInput`) ; `tap_id` et `new_media_tap_id` sont
> dépréciés et refusés seuls (`422`). Raison : un bracelet jamais activé n'a pas de `tap_id`
> (`register_tap` répond `NOT_ACTIVATED` sans enregistrer de lecture), le contrat de départ
> contredisait le schéma. L'app envoie donc la lecture complète au guichet, pas un identifiant de
> lecture.
>
> **Hérité de la mission 5a, OP-N64 (ADR-106 ; décision du porteur du 19/10/2026)** : sur iOS, App Attest atteste sa
> propre clé, pas la clé de signature ECDSA du terminal ; la mission 5a lie les clés publiques à l'instance attestée
> par le défi d'enrôlement et borne iOS au QR (`POST /media/auth-keys` refusé à un terminal iOS). Réexaminer : signer
> les requêtes iOS par assertion App Attest (ou preuve équivalente), puis lever la limite.
> L'app implémente aussi le profil de signature des requêtes (RFC 9421 restreint), le défi d'enrôlement et le mTLS de
> la mission 5a (`kitty-specs/identite-enrolement-terminaux-01M52R6H/contracts/`).
> Pour lever OP-N64 (relecture de WP11 de la mission 5a) : le port d'attestation iOS renvoie le
> `keyId` App Attest (credentialId) et le serveur le stocke (**fait par la mission 11a**, ADR-222) ;
> l'app passe `iosClientDataHash` tel quel à `attestKey`.
> Android 12 minimum (décision du porteur du 19/10/2026) : à confronter au parc visé et au banc NFC. Faisabilité à
> vérifier : mTLS en Flutter avec une clé Keystore ou Secure Enclave non exportable (canal natif).

> **Hérité de la mission 11a (OP-N64, ADR-222, consigné le 19/11/2026)** : le serveur garde la clé
> App Attest à l'enrôlement (`device_app_attest_key`) et sait vérifier une assertion
> (`IosAppAttestAssertionVerifier(settings{teamId, bundleId}).verify({deviceId, assertion,
> clientDataHash}, client)`, signature réelle de la note de WP13), **mais aucune route ne l'appelle
> et la borne iOS reste en place** (`/media/auth-keys` refuse iOS). La mission 12 doit : **envoyer
> les assertions App Attest** (choix des champs de la requête liée par `clientDataHash` ; ajout de
> ce transport au contrat `openapi.yaml`, **soumis au porteur avant**, puis inscrit dans
> `contract-baseline.json`, ADR-215) ; brancher le vérificateur sur les routes ; **retirer la borne
> iOS** de `/media/auth-keys` ; fournir un **vecteur d'assertion réel d'Apple** avant de se fier au
> vérificateur (les vecteurs actuels sont générés localement, un double hachage ECDSA y serait
> invisible, R1). Test : un terminal iOS sans assertion valide est refusé ; avec assertion valide et
> compteur croissant, accepté. Hérité aussi : compteur App Attest (OP-N152, déni de service accepté
> ; signature de l'avance si la mission 12 la fournit) et PIN en transit (OP-N151, preuve du PIN que
> l'API ne voit pas, avec OP-N56).

- [ ] /spec-kitty.specify App terminal Flutter (SPECIFICATION §7.6, §8.1, §8.2, §9.3 à §9.5, `docs/sync_protocol.md`, résultats du banc `tools/nfc-bench`). Modes `CATALOG_POS`, `KEYPAD_TPE`, `TOPUP_DESK` ; enrôlement par QR, clés ECDSA et ECDH dans l'Android Keystore (StrongBox si disponible) ou la Secure Enclave ; connexion des vendeurs par PIN ; épinglage d'écran. Lecture NFC Android en mode lecteur (`NfcA.transceive`) : page 4, `READ_SIG` à chaque passage, PWD/PACK depuis le snapshot ou `/media/auth-keys`, `PWD_AUTH`, `FAST_READ`, CRC, `INCR_CNT`/`READ_CNT` sur le compteur 2, effacement des mots de passe. Paiement en ligne en un aller-retour avec repli hors ligne après 3 s ; règle d'autorisation hors ligne dans l'ordre imposé (§9.3), journal SQLCipher (WAL, `synchronous = FULL`, fsync avant succès), compteur `seq` commun, snapshots vérifiés et deltas, lots signés et chaînés, exposition par bracelet et par terminal, bascule vers la passerelle. QR (iOS : QR uniquement). Guichet : recharges, cautions, restitutions, remplacements, remboursements, jeton d'approbation de la seconde personne. Vecteurs du format B produits et vérifiés par l'app.
- [ ] /spec-kitty.plan Flutter, Android et iOS ; `packages/tag-format` en Dart ; réglages de lecture par modèle de téléphone issus du banc. Aucune clé maître sur le terminal. Hors ligne jamais pour : QR, recharge PSP, remboursement, activation, caution, restitution, remplacement. Un refus en ligne est définitif. Latence NFC p95 ≤ 300 ms.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission app-terminal
- [ ] /spec-kitty.review --mission app-terminal
- [ ] /spec-kitty.accept --mission app-terminal
- [ ] spec-kitty merge --mission app-terminal

## Mission 12b — Intégrations réelles (services externes)

> **Précision du 30/11/2026 (mission 12b-2, ADR-241 et ADR-242)** : l'autorité des terminaux et le
> signataire des jetons d'appareil (OP-N73), nommés « 12b » dans la précision suivante, ont leurs
> adaptateurs réels (AWS KMS) écrits par la 12b-2 ; **OP-N73 est levé côté code, en attente de
> l'essai réel** (`device-ca`, `device-token-signer`, comptes rendus d'essai, PR relue ; procédure :
> `docs/SERVICES-EXTERNES.md` §2.3). Le reste de la liste ci-dessous est inchangé. Écart accepté :
> OP-N213 (C-006) ; limites : OP-N214 à OP-N217.

> **Précision du 27/11/2026 (mission 12b-1, ADR-237 à ADR-240)** : la 12b-1 a écrit les adaptateurs Wave, PayDunya, Stripe, du
> coffre des secrets des PSP, d'AWS KMS (cinq ports) et de la copie S3 des scellements ; **leur essai réel et la levée de la garde
> de production, service par service, restent à faire** (OP-N206, OP-N209 : commande `npm run essai -w @cashless/api --
> <service>`, puis PR relue). **Reste à la 12b (« 12b » sans suffixe)** : Orange Money (documentation non publique, D1), fournisseurs
> OTP, serveur d'identité OIDC (OP-N56, OP-N171), signature NXP (OP-N46), matériel de clés de la passerelle (OP-N100, OP-N101),
> autorité des terminaux et signataire des jetons d'appareil (OP-N73 : les processus public et `tag-keys` refusent de démarrer en
> production tant qu'il est un faux), notificateur d'alertes (OP-N132), clé de l'IBAN par le KMS (OP-N150), secrets applicatifs
> dans le coffre (OP-N154), banque. PayDunya : écarts OP-N199 à OP-N201 à réexaminer à l'essai en bac à sable ; **OP-N212** : l'exemple de hash publié par PayDunya
> (réponse `confirm`, IPN) n'est pas `sha512(clé principale)` (vérifié le 27/11/2026) : à confirmer à l'essai réel, avant toute mise en
> production de PayDunya.

> **Hérité de la 10a (23/11/2026, OP-N172, ADR-232)** : rendre impossible ou refuser au démarrage un changement du
> secret des codes de rattachement sans hausse de sa version (aujourd'hui seule la baisse est refusée). Avec le KMS réel,
> la version de clé portée par le service fait foi ; test : un secret changé à version égale est refusé.

> **Hérité de la 10a (20/11/2026, ADR-229, OP-N120, OP-N166)** : brancher les **trois fournisseurs réels** derrière
> `OtpProvider` (WhatsApp, SMS principal, SMS de repli ; `customer-auth/otp-providers.ts`) : accusés de livraison
> (`deliveryRef`, `onDelivery`), lien du titulaire (`HolderLink`), délais `OTP_WHATSAPP_TIMEOUT_MS` et
> `OTP_SMS_PRIMARY_TIMEOUT_MS` mesurés en réel ; **retirer `X-Test-Otp-Code`** et les trois faux, ainsi que leurs
> libellés dans `processes/bootstrap.ts` et `COVERAGE` de `production-refusals.spec.ts` (« l'envoi des codes par
> WhatsApp », « … par SMS (principal) », « … par SMS (repli) »). Limites propres à la 12b : code en mémoire du processus
> seulement (une bascule est perdue au redémarrage), chaîne arrêtée sans repli ni essai noté quand le plafond de 35 s
> tombe avant l'étape suivante, instabilité d'un échec sur 50 en intégration (OP-N166 ; tests de borne
> `unit/customer-auth/otp-chain.spec.ts`). Aussi : OP-N165, l'auteur de la révocation fixé par l'API, se lève avec la
> preuve signée de la personne qui décide (OP-N56).

> **Hérité de la mission 9b (17/11/2026, OP-N148, ADR-212)** : alerte dédiée « paiement vu à la banque après recrédit » quand une ligne
> de relevé importée après le recrédit d'un `FAILED` porte la référence de la demande (aujourd'hui : alerte générique
> `statement-unmatched`), envoyée à une personne (OP-N132) ; test : la ligne tardive lève l'alerte dédiée.

> **Hérité de la mission 8 (porteur, 05/11/2026 ; bloque la production de la passerelle)** : écrire l'adaptateur réel du port
> de stockage matériel de la passerelle (TPM ou équivalent, clé de signature des snapshots et clé d'accord), choisir le
> matériel du mini-PC, puis retirer le faux des processus de production.
>
> **Hérité de la mission 8, écarts de sécurité acceptés (passe contradictoire du plan, 05/11/2026, ADR-155 à ADR-165 ; bloquent la
> production de la passerelle)** : OP-N100 (adaptateurs réels de `HARDWARE_KEYSTORE` et `EDGE_CA`, faux retirés) ; OP-N101 (clé de
> jetons d'appareil de la passerelle en module matériel non exportable, rotation de `kid` éprouvée) ; OP-N102 (renouvellement du jeton
> d'appareil sans rotation : décider avec le porteur d'un canal de retour, sinon la limite reste) ; OP-N103 (jeton de coupure délivré
> par le central pour remplacer la tolérance des jetons de personne expirés, mission à fixer par le porteur, proposition : exploitation
> de la 12b) ; OP-N105 (approbation à deux à l'inscription d'une passerelle) ; OP-N106 (tables de la passerelle chiffrées sous une clé
> matérielle détruite à la révocation, limite du mini-PC volé avant la purge). OP-N118 (purge de la passerelle : WAL, blocs libres et
> tables d'ajout seul non effacés, purge hors de la transaction de la file ; même levée qu'OP-N106, ADR-186). OP-N119 (purge manuelle forcée sans accusé :
> levé le 11/11/2026 par WP25 de la mission 8, ADR-187). OP-N115 (curseur dans `edge_media_to_pack` et alerte au
> central : une page de 200 bracelets illisibles arrête le service des colis, ADR-184). À soumettre au porteur avant le codage de la mission 8 :
> valeurs des plafonds de rejeu `EDGE_ONLINE` (OP-N104) et délai avant l'envoi des mots de passe (OP-N105).

> **Hérité de la mission 9b (17/11/2026, écarts de sécurité acceptés ; bloquent la production)** : OP-N131 (copie réelle des
> scellements vers un stockage à verrou d'objet, sous un compte distinct ; le faux reste refusé en production, ADR-197) ; OP-N132
> (notificateur réel branché sur `ops_alert`, avec accusé de réception, ADR-198) ; OP-N133 (`GRANT pg_read_all_stats` au
> propriétaire des migrations dans la procédure de déploiement, et lecture des `ops_*` partenaire par partenaire sans
> propriétaire privilégié, ADR-199) ; OP-N139 (code à usage unique envoyé au numéro de destination d'un remboursement tardif en
> mobile money, ADR-207).

> **Hérité de la mission 11a (OP-N140, OP-N150, ADR-218, décision du porteur du 18/11/2026)** :
> **vrai KMS pour la clé de l'IBAN** : retirer `IBAN_KEYRING` et `IBAN_ACTIVE_KID` de la
> configuration de l'API et rouvrir par un port du service de clés, ce qui impose de lever la règle
> d'architecture du processus public ou de déplacer l'export (décision du porteur sur le contrat) ;
> test : production refusée sans le service de clés, aucun clair en base. Hérité aussi : preuve
> infalsifiable du PIN (OP-N151, avec OP-N56) si la mission 12 la fournit ; secrets distincts par
> rôle émis par le coffre (OP-N154) et politique `VENDOR_*` sur l'audit de `cashless_pin` (OP-N157).
>
> **Hérité de la mission 11a (OP-N155, décision du porteur du 19/11/2026) : condition bloquante de
> passage en production, bloque la production.** Avant la première donnée réelle : purger ou
> chiffrer les lignes anciennes en clair de `refund_request` et de `payout`, puis `ALTER TABLE …
> VALIDATE CONSTRAINT` sur les deux `CHECK` d'IBAN (`NOT VALID` depuis la 11a) ; réexaminer en
> même temps le statut des superutilisateurs exclus de `refund_request_insert_guard`. Test : les
> deux `CHECK` validés, aucune ligne en clair (`tests_iban_sealed.sql` adapté).

> **Créée le 29/10/2026** (décision du porteur) : toutes les intégrations qui demandent un accès extérieur, regroupées
> avant la recette. Prérequis : accès de test PSP (action 11), devis et comptes OTP (action 10), compte AWS et région
> confirmée (OP-N11), clé publique et signatures NXP réelles (action 1). Reprend la mission 6b.
> Contenu : adaptateurs PSP réels et remboursement des paiements non crédités (OP-N81, OP-N82) ; coffre des secrets
> AWS Secrets Manager ; adaptateurs AWS KMS de la signature des snapshots, du service de clés des bracelets (OP-N41)
> et de l'autorité des terminaux et du signataire des jetons (OP-N73), un rôle IAM par processus ; fournisseurs OTP
> réels (WhatsApp, SMS principal, SMS de repli) ; serveur d'identité OIDC réel et preuve de la personne qui décide une
> demande d'approbation (OP-N56) ; vérification serveur de la signature NXP à la personnalisation (OP-N46). Chaque faux
> remplacé reste refusé en production tant que son adaptateur n'est pas essayé contre le vrai service.
>
> **Hérité de la mission 7 (plan du 30/10/2026, OP-N89, ADR-138)** : deux processus de snapshots à adapter, chacun
> avec son rôle IAM : `snapshot-content` (`DecryptPort` + `DataKeyPort`) et `snapshot-signer` (`SignPort` seul,
> `kms:Sign` `ECDSA_SHA_256`, signature DER) ; vérifier Ed25519 (OP-N13) ; lever la garde de production pour ces
> ports seulement et retirer le `403 SNAPSHOTS_UNAVAILABLE`.

- [ ] /spec-kitty.specify Intégrations réelles derrière les ports existants (SPECIFICATION §10.3, §11.1, §13.2, ADR-65, ADR-66, ADR-70, ADR-72, ADR-88, ADR-119, ADR-131) : PSP Wave, Orange Money, PayDunya, Stripe (contenu de la mission 6b), AWS Secrets Manager, AWS KMS (snapshots, OP-N41, OP-N73), fournisseurs OTP, serveur d'identité OIDC (OP-N56), signature NXP (OP-N46). Retrait des faux des processus de production.
- [ ] /spec-kitty.plan Chaque adaptateur essayé contre le bac à sable ou le compte de test du service ; dépendances vérifiées et épinglées selon `docs/08-pile-logicielle.md` ; activation impossible en production pour un adaptateur non essayé.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission integrations-reelles
- [ ] /spec-kitty.review --mission integrations-reelles
- [ ] /spec-kitty.accept --mission integrations-reelles
- [ ] spec-kitty merge --mission integrations-reelles

## Mission 12b-1 — Adaptateurs conformes aux documentations des fournisseurs déjà choisis

> **Décidée par le porteur le 26/11/2026** : « si les placeholders des services externes ne prennent pas en compte leur
> fonctionnement, rends-les conformes à leur documentation en ligne, pour qu'il ne reste qu'à mettre les identifiants et
> les clés. Pour les fournisseurs pas encore décidés, ne rien faire. » Première partie de la 12b, sans accès extérieur.
> Constat du 26/11/2026 : le port `PspAdapter` est calqué sur Stripe (HMAC sur `t.corps`, ±300 s, deux secrets) ; Wave
> signe `t + corps` **sans séparateur**, plusieurs `v1=` en rotation (docs.wave.com/webhook) ; PayDunya prouve l'origine
> de son IPN par `data[hash] = sha512(clé maître)`, en formulaire, sans corps signé ni horodatage (SDK officiels
> `paydunyadev/*`, le site de documentation refusant la lecture automatique).
>
> **Décisions du porteur du 26/11/2026** : (1) notification PayDunya = simple signal : valeur vérifiée, puis crédit
> seulement après relecture du statut par `checkout-invoice/confirm/{token}` (appel authentifié par nos clés) ; écart à
> consigner (OP et ADR) ; (2) garde de production : chaque adaptateur reste **refusé en production** jusqu'à un essai
> réussi contre le vrai service (commande d'essai fournie par service), levée service par service par une modification
> relue ; (3) mission Spec Kitty.
>
> **Dans le périmètre** : Wave (Checkout API, webhooks signés, relevé `GET /v1/transactions`, remboursement), PayDunya
> (facture `checkout-invoice/create`, confirmation, IPN), Stripe (PaymentIntents, 3-D Secure, `Stripe-Signature`,
> remboursement, relevé `balance_transactions` ; éligibilité XOF/Sénégal à vérifier par le porteur), AWS Secrets Manager
> (`PspSecretStore`), AWS KMS (`MacPort`, `DataKeyPort`, `DecryptPort`, `SignPort`, `KeyAdminPort`), S3 Object Lock
> (`SealExternalCopy`). Vérifier aussi que l'attestation Android et Apple App Attest, déjà branchées, suivent les
> documentations de Google et d'Apple.
> **Hors périmètre (fournisseur non choisi ou documentation non publique)** : Orange Money (documentation derrière un
> compte du portail Sonatel `developer.orange-sonatel.com` ; à ajouter dès que le porteur la fournit), SMS et WhatsApp,
> serveur d'identité OIDC, matériel de clés de la passerelle, banque. Les faux de ces services restent tels quels.

> **État au 27/11/2026 (WP13, consignation ; ADR-237 à ADR-240, OP-N199 à OP-N212)** : adaptateurs Wave, PayDunya, Stripe,
> coffre AWS Secrets Manager, AWS KMS et copie S3 Object Lock écrits (lots WP01 à WP12), **aucun en production** :
> `PRODUCTION_ENABLED_SERVICES` est vide (OP-N209) ; chaque service se lève après sa commande d'essai réelle, par une PR relue
> (D6 ; paramètres à poser : `docs/SERVICES-EXTERNES.md`, étapes : `quickstart.md` de la mission, preuves :
> `docs/passation-12b-1/preuves.md`, note aux équipes : `docs/passation-12b-1/note-equipes.md`). Écarts de sécurité décidés par le
> porteur le 26/11/2026 : preuve d'origine PayDunya fixe (OP-N199), carte PayDunya non créditée (OP-N200), PayDunya sans relevé
> (OP-N201), exception Android des certificats d'usine expirés (OP-N202), contrôle Apple reporté (OP-N203). Limites : OP-N204
> (Wave sans clé d'idempotence), OP-N205 (bornes en mémoire de chaque processus), OP-N206 (« à confirmer à l'essai »), OP-N207
> (garde réseau des tests contournable par `lookup`), OP-N208 (litige Stripe relu), OP-N210 et OP-N211 (mineurs). **Levés côté code,
> en attente de l'essai** : OP-N41, OP-N89, OP-N131 et la partie « Wave, PayDunya, Stripe, coffre » d'OP-N81.

- [x] /spec-kitty.specify (26/11/2026, mission `adaptateurs-fournisseurs-choisis-01M8BXJA`, spec `d2ac2dcb` : 16 FR, 5 NFR, 6 C ; Stripe inclus, remboursement OP-N82 hors plateforme) Adaptateurs réels, conformes aux documentations publiques, des fournisseurs déjà choisis (SPECIFICATION §10.3, §11.1, §13.2, §13.7, ADR-65, ADR-70, ADR-72, ADR-131) : Wave, PayDunya, Stripe derrière `PspAdapter` (le port suit chaque fournisseur : mécanisme de notification propre, rotation, tolérance) ; AWS Secrets Manager, AWS KMS et S3 Object Lock derrière leurs ports. Seuls identifiants et clés restent à poser. Refus en production maintenu jusqu'à l'essai réel de chaque service ; une commande d'essai par service. PayDunya : notification = signal, crédit après confirmation par l'API.
- [x] /spec-kitty.plan (26/11/2026, plan `64a7f01c` ; décisions du porteur : levée de la garde par liste dans le code et PR relue, règle 3-D Secure gardée pour la carte PayDunya, rétention 10 ans des copies de scellement, ajout rétrocompatible au contrat de `receivePspWebhook` ; `axios` 1.21.1, SDK AWS 3.1172.0) Dépendances (`@aws-sdk/client-kms`, `@aws-sdk/client-secrets-manager`, `@aws-sdk/client-s3`, client HTTP) vérifiées et épinglées selon `docs/08-pile-logicielle.md` ; vecteurs de signature tirés des documentations (exemples officiels) ; aucun appel réseau en test (serveurs locaux simulant les réponses documentées) ; écart PayDunya consigné (OP, ADR, test de borne).
- [x] /spec-kitty.tasks (26/11/2026, `4d7f0752` : 13 lots, T001-T059, 13 lanes a…m ; fiche `docs/passation-12b-1/fiche-implementation.md`, `interfaces.md`) ; analyze : 1re passe `blocked` (I1 règle de production, 4 moyens), corrections `426cdf0c`, 2e passe `ready` (`f6b1eb72`)
- [ ] spec-kitty next --agent claude --mission adaptateurs-fournisseurs-choisis-01M8BXJA
- [ ] /spec-kitty.review --mission adaptateurs-fournisseurs-choisis-01M8BXJA
- [ ] /spec-kitty.accept --mission adaptateurs-fournisseurs-choisis-01M8BXJA
- [ ] spec-kitty consolidate --mission adaptateurs-fournisseurs-choisis-01M8BXJA

---

## Mission 12b-2 — Autorité des terminaux et signataire des jetons d'appareil sur AWS KMS

> **Décidée par le porteur le 30/11/2026**, pendant la refonte des specs d'argent (OP-B3) : avancer sur ce qui ne dépend
> pas du modèle d'argent. Lève **OP-N73** (ADR-119) : `DeviceCaPort` et `TokenSignerPort` n'ont que des faux, refusés en
> production ; les processus public et `tag-keys` refusent de démarrer tant que le signataire est un faux (OP-N209).
> Réutilise l'adaptateur AWS KMS de la 12b-1 (`SignPort`, clés `ECC_NIST_P256`, `apps/api/src/kms/aws/`).
>
> **Dans le périmètre** : adaptateur réel du signataire des jetons d'appareil (JWT ES256, `kid`, signature `kms:Sign`
> convertie du DER au format JOSE `r||s`) ; adaptateur réel de l'autorité des terminaux (certificat client signé par une
> clé KMS, mêmes règles d'émission que `issueDeviceCertificate` : sujet imposé, P-256, série de 128 bits) ; certificat de
> l'autorité ; rotation de `kid` et de l'autorité sans couper les terminaux enrôlés ; commande d'essai par service ; garde
> de production levée pour ces deux ports seulement, par la liste `PRODUCTION_ENABLED_SERVICES` et une PR relue.
> **Hors périmètre** : autorité et clés de la passerelle (OP-N100, OP-N101, matériel non choisi), serveur d'identité OIDC,
> fournisseurs OTP, tout ce qui touche à l'argent (OP-B3).
>
> **À trancher au specify** : (1) autorité auto-signée par une clé KMS ou AWS Private CA (coût mensuel, révocation
> fournie) ; (2) durée de vie du certificat de l'autorité et des certificats des terminaux ; (3) période de recouvrement
> lors d'une rotation (deux autorités dans `caCertificatesPem()`, deux `kid` publiés) ; (4) droits IAM du rôle qui signe
> (SPEC §13.2 : rôle dédié, `kms:Sign` sur ces deux clés seulement).

> **Hérité / limites (ADR-241, ADR-242 ; consignation de WP08 du 30/11/2026)** : (1) **OP-N213,
> écart C-006** (le processus public détient `kms:Sign` et `kms:GetPublicKey` sur les deux clés de
> la mission, et sur aucune autre ; décision du porteur du 30/11/2026, D3) : mission qui le lève :
> **mission 13**, réexamen à l'audit de sécurité externe (SPEC §13.6) ; « bloque la production » :
> `Non` (décision du porteur du 01/12/2026) ; tests de borne : `architecture.spec.ts` (borne C-006, liste fermée de la décision A
> : `cli/device-keys.ts`), `device-signing-keys.spec.ts`, `public-process-ports.spec.ts` ; (2)
> **OP-N73 levé côté code, en attente de l'essai réel** : services `device-ca` et
> `device-token-signer` à lever (hors de `PRODUCTION_ENABLED_SERVICES`, vide) ; (3) **essais réels à
> faire par le porteur** : `npm run essai -w @cashless/api -- device-ca` et `--
> device-token-signer`, comptes rendus `docs/essais/<service>.json`, PR relue qui ajoute les deux
> services à la liste (procédure : `docs/SERVICES-EXTERNES.md` §2.3) ; **aucun essai n'a eu lieu
> contre AWS** ; (4) **OP-N214 à OP-N217** (limites : bornes de preuve du test d'architecture,
> démarrage dégradé et clés, mineurs, clé retirée sans borne codée) : classées par le porteur le
> 01/12/2026, mission 13 ; **OP-N217 bloque la production** ; (5) **fichiers à faire
> relire par une personne** : liste au §17 de `docs/POINTS_OUVERTS.md` et dans
> `docs/passation-12b-2/preuves.md`.

- [x] /spec-kitty.specify (30/11/2026, mission `autorite-terminaux-kms-01M8NZVS`, spec `a59f11c3` : 14 FR, 5 NFR, 7 C ; décisions du porteur : autorité auto-signée à clé KMS, rotation par recouvrement, signature par le processus public, écart C-006 à consigner) Adaptateurs réels de l'autorité des terminaux (`DeviceCaPort`) et du signataire des jetons d'appareil (`TokenSignerPort`) sur AWS KMS (SPECIFICATION §8.2, §13.2, §13.4 ; ADR-107, ADR-119 ; OP-N73, OP-N209) : jetons ES256 signés par `kms:Sign` (DER vers `r||s`), certificats clients des terminaux signés par une clé KMS selon les règles d'émission existantes, rotation sans couper les terminaux enrôlés, commande d'essai par service, garde de production levée pour ces deux ports seulement après essai réel et PR relue. Clés jamais hors du KMS ; aucun faux en production.
- [x] /spec-kitty.plan (30/11/2026, plan `edb09e8a`, artefacts `7285b072` ; décisions du porteur : D4 démarrage en mode dégradé si KMS injoignable, D5 ajout rétrocompatible de `503 SERVICE_UNAVAILABLE` à `enrollDevice` et `refreshDeviceToken` ; signataire lié aux seules clés des terminaux dans le public, clés publiques en configuration, `tag-keys` sans droit KMS) Réutiliser `AwsKms` et `SignPort` de la 12b-1 (aucune nouvelle dépendance sans `docs/08-pile-logicielle.md`) ; vecteurs de test : signature ECDSA vérifiée par `jose` et `@peculiar/x509` contre la clé publique ; aucun appel réseau en test (KMS local simulé, comme la 12b-1) ; tests de borne d'OP-N73 (`device-latency.spec.ts`, `production-guard.spec.ts`) adaptés sans élargir la limite ; contrat `openapi.yaml` inchangé.
- [x] /spec-kitty.tasks (30/11/2026, `bf0f3bc7` : 8 lots, T001-T034, lanes a…h ; `interfaces.md`, fiche `docs/passation-12b-2/fiche-implementation.md`)
- [x] spec-kitty next --agent claude --mission autorite-terminaux-kms-01M8NZVS (30/11-01/12/2026, boucle CLI, 8 lots sur 8 approuvés)
- [x] /spec-kitty.review --mission autorite-terminaux-kms-01M8NZVS (01/12/2026, relecteurs distincts par lot ; WP02, WP03, WP06, WP08 au cycle 2 ; addendum post-review `c3348736`)
- [x] /spec-kitty.accept --mission autorite-terminaux-kms-01M8NZVS (01/12/2026, `56779085`, après la PR #32 dans `main`)
- [x] spec-kitty consolidate --mission autorite-terminaux-kms-01M8NZVS (01/12/2026, 1er essai, squash `efd691cb`, code = tête testée de la lane h `b5fab3c2` + PR #32)

---

## Refonte SPEC 2.0 — étape 0 et missions A à I

> **Décidée par le porteur le 01/12/2026 (ADR-307).** La SPEC 2.0 reçue le 30/11/2026 entre comme cible, sans valeur
> normative (`docs/archive/SPECIFICATION-2.0-CIBLE.md`) ; elle est incorporée mission par mission. Étape 0 (documentation seulement) : PR #31
> (ADR des patchs renumérotés 243 à 306, ADR-307, synthèse `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md`). Ordre et
> dépendances : `CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.3. Toujours bloquant : avis écrit du juriste (OP-B3).
>
> **SPEC 2.0 abandonnée comme cible le 17/12/2026 (D-003) ; tri validé le 18/12/2026 (D-045, ADR-408).** Les missions C, D, F, G, H
> et I ne se lancent plus telles quelles : lire la note en tête de chacune, qui l'emporte sur ses commandes.

## Mission A — Passerelle locale reportée en V2 (SPEC 2.0)

> Dépend de : Étape 0.
>
> **État (02/12/2026)** : mission Spec Kitty `passerelle-v2-01M8S54V`, six lots approuvés, acceptée et consolidée sur
> `feat/passerelle-v2` ; PR vers `main` à fusionner sur accord du porteur. ADR-308. **Dette consignée par la mission**
> (règle 3 de `CLAUDE.md`) : **OP-N218** (interrupteur de test `gateway_v2_switch` ouvrable par le propriétaire de la
> base ; risque accepté par le porteur le 01/12/2026 ; bloque la production : non ; levée : mission V2 de la
> passerelle, ci-dessous) ; **OP-N219** (collision des SQLSTATE avec la SPEC 2.0 cible : consigne dans chacune des
> missions B à H) ; **OP-N220** (scan Trivy de l'image de la passerelle retiré de la CI, décision du porteur du
> 02/12/2026 ; bloque la production : non ; levée : mission V2 de la passerelle) ; **OP-N221** (droit `INSERT` de
> `cashless_app` sur `ledger` et autres tables du kit ; bloque la production : non, étude hors mission, décision du
> porteur du 02/12/2026). OP-N100 à OP-N113 reclassés V2, non levés. Contrat : cinq opérations `/edge/*` marquées
> `x-release: V2`, `422 GATEWAY_V2_ONLY`, `cash_topup_offline` obsolète et toujours faux (note aux équipes :
> `docs/passation-A/note-equipes.md`, à envoyer avant la fusion).

- [x] /spec-kitty.specify Passerelle locale reportée en V2 (SPEC 2.0 §9, ADR-304 P10) : code gardé et désactivé ; inscription d'une passerelle refusée par une garde en base ; autorité de débit toujours `CENTRAL` ; opérations de la passerelle marquées V2 dans `openapi.yaml` (gardées, pas retirées) ; `sync_protocol.md` aligné (recharge espèces hors ligne retirée : §5.4, §7.5, §8, §11 cas 22 et 39) ; job `gateway-e2e` sorti des tests V1 ; hors ligne des stands gardé dans ses limites.
- [x] /spec-kitty.plan Étape 0. Garde en base prouvée par pgTAP ; aucun objet de la passerelle supprimé. Limites héritées de la mission 8 (OP-N100 à OP-N113) : les reclasser V2 dans `POINTS_OUVERTS.md` sans les lever. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [x] /spec-kitty.tasks
- [x] spec-kitty next --agent claude --mission passerelle-v2-01M8S54V
- [x] /spec-kitty.review --mission passerelle-v2-01M8S54V
- [x] /spec-kitty.accept --mission passerelle-v2-01M8S54V
- [x] spec-kitty consolidate --mission passerelle-v2-01M8S54V

---

## Mission B — Retrait des remboursements (SPEC 2.0)

> Dépend de : Étape 0.

> **Implémentée et relue le 02/12/2026, acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main : lots WP01 à WP10 (ADR-309)** (`review`, `accept` et
> `consolidate` non faits). Note aux équipes : `docs/passation-B/note-equipes.md`.
> **Plan fait le 02/12/2026** (ADR-309) : garde sur l'historique en base ; contestation tardive et régularisation
> tardive retirées (écart accepté, OP-N222, transmis à H) ; casse au guichet de retour (SPEC 2.0 §7.9) ; OP-N223 transmis
> à la V2 de la passerelle.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : si la mission crée un SQLSTATE, il prend un numéro libre de `sqlstate-map.ts` (jamais `CL065` à `CL070`) et met à jour la cible.

- [x] /spec-kitty.specify Retrait des remboursements de solde (SPEC 2.0 §2, ADR-302, ADR-307 point 5) : demandes et approbations de remboursement, `WALLET_REFUND`, `LATE_CLAIM`, `refund_request`, réclamations tardives, `REFUND_WINDOW`, `late_claims_until`, `check_late_claim`, `LATE_CHARGEBACK`, espèces à rendre (`refund_cash_due`, `L-ESP-A-RENDRE`), `settle_balance` de `releaseMedia`, rendu partiel en espèces de la mission 9c (ADR-233, ADR-234) ; casse définitive à la fin de l'événement ; dépassement de plafond du guichet refusé.
- [x] /spec-kitty.plan Étape 0. Retraits du contrat autorisés (ADR-307). Reprendre ce qui reste utile de la mission 11c (en pause, `docs/passation-11c/`) dans B et C ; OP-N155 (IBAN de `refund_request`) à reclasser. Les tests d'un domaine retiré partent avec son code. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [x] /spec-kitty.tasks (02/12/2026)
- [x] spec-kitty next --agent claude --mission retrait-remboursements-01M8VDPK (02/12/2026)
- [x] /spec-kitty.review --mission retrait-remboursements-01M8VDPK (02/12/2026, 10/10 approuvés)
- [x] /spec-kitty.accept --mission retrait-remboursements-01M8VDPK (02/12/2026, `925e665e`)
- [x] spec-kitty consolidate --mission retrait-remboursements-01M8VDPK (02/12/2026, `b81e66bd` sur feat ; PR vers main à ouvrir)

---

## Mission J — Conversion en UV sur un compte de la plateforme (SPEC 2.0)

> Dépend de : B. **Passe avant C**, qui en hérite (puis F et H).
>
> Besoin du porteur du 02/12/2026, consigné avant tout `/spec-kitty.specify` (`CLAUDE.md`). Choix du porteur : écriture
> de conversion explicite (pas d'unité de compte distincte), argent reçu sur un compte **de la plateforme**, juriste
> **pas encore** consulté (production bloquée par OP-B3).
>
> **État (02/12/2026)** : mission Spec Kitty `conversion-uv-01M8VE70`, spec commitée sur `feat/conversion-uv`. Décisions :
> compte unique de la plateforme pour tous les partenaires ; guichet encaisseur pour la plateforme (dette du
> détenteur du guichet) ; un versement de la plateforme au partenaire par événement, redistribution hors système.
>
> **Plan fait le 03/12/2026** (ADR-313, remplace ADR-294) : comptes `A-*` de chaque grand livre d'événement au nom de
> la plateforme (`ledger.funds_model = PLATFORM` pour les grands livres ouverts après la migration 0106, anciens
> inchangés) ; conversion par le compte de passage `C-CONVERSION` dans la même transaction ; dette du guichet =
> `A-CAISSE-*` puis `A-TRANSIT`, soldée par `CASH_DEPOSIT`, règlement refusé (`DESK_DEBT_OPEN`, `CL019`) ; dette non
> versée après 15 jours passée en créance sur le partenaire, à deux personnes de la plateforme ; versement unique au
> partenaire, justifié par bénéficiaire. Écart de sécurité accepté : concentration des fonds (**OP-N236**). Aucun
> SQLSTATE nouveau. **Hérité par C** (`TOPUP_OTHER` : comptes « Autre » au nom du détenteur du guichet, même dette),
> **F** (versement unique au partenaire, plus de compensation entre détenteurs), **H** (même émetteur).
>
> **Livré par J (04/12/2026, lots WP01 à WP09 approuvés ; ADR-313 complété, ADR-314, ADR-315)** :
> modèle `PLATFORM` (`0106`), garde de conversion à quatre contrôles (`0107`, dont « argent entrant
> exigé »), vues et versement unique avec retenue (`0108`), `desk_debt_writeoff_open_at` en
> `SECURITY DEFINER` étroit (`0109`), cinq routes, retrait d'`issuer`, démonstration
> (`tools/demo-data/README-plateforme.md`). **Écarts consignés** : OP-N236 (concentration, accepté
> au plan) et **OP-N237** (accès HTTP d'un `PLATFORM_ADMIN` reporté, décision du porteur du
> 04/12/2026, ADR-315 : levé par la mission P ci-dessous). Autres points ouverts nés de J : OP-N238
> à OP-N244 (position à une seule devise, export de la plateforme, relevé CSV à une ligne, purpose
> `CONVERSION`, `ADJUSTMENT` et `credited_other` (levé le 04/12/2026 : `0110`, ADR-316), `edge_ref_event`, `plateforme.demo` à semer sur
> l'API partagée) ; OP-N245 (`0109` en `SECURITY DEFINER`, ADR-314). Note aux équipes : `docs/passation-J/note-equipes.md`.
> **Dette héritée de la mission A (OP-N219, ADR-308)** : si la
> mission crée un SQLSTATE, il prend un numéro libre de `sqlstate-map.ts`.

- [x] /spec-kitty.specify Conversion de la monnaie en UV sur un compte de la plateforme (besoin du porteur du 02/12/2026 ; SPEC 2.0 §5, §6.5, §8.5, §11 ; ADR-48, ADR-275, ADR-294, ADR-302) : tout achat d'UV (guichet `CASH` et `OTHER`, app, PSP) crédite un compte de la plateforme qui reçoit l'argent du festivalier ; une écriture de conversion explicite, dans la même transaction, échange cet argent contre des UV au taux fixe 1 UV = 1 FCFA (la base reste en XOF, ADR-275) ; la plateforme est l'émetteur des UV ; les organisateurs et commerçants sont payés par versements depuis ce compte ; relevés et grand livre montrent la conversion ; aucune règle du réseau limité (§6.5) affaiblie (pas de retrait, de remboursement, de transfert entre festivaliers).
- [x] /spec-kitty.plan (03/12/2026, ADR-313, OP-N236) B. Écrire l'ADR qui modifie ADR-294 (détenteurs : la plateforme à la place du partenaire et du détenteur du guichet, ou en plus) et dire ce qu'il change à C (guichet), F (versements et compensation) et H (grand livre de l'app). Points de sécurité §7.4 à soumettre au porteur : la plateforme détient l'argent de tous les événements (concentration, séparation par événement dans le grand livre) ; règle 7 de réversibilité du §6.5 (détenteur remplaçable par un établissement agréé sans changer le grand livre ni les API). **Avis écrit du juriste exigé avant la production** (OP-B3) : la conversion seule ne fait pas sortir du régime de la monnaie électronique, et un compte de la plateforme qui reçoit l'argent destiné aux commerçants peut relever des services de paiement. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : chaque règle entre par un test qui échoue ; migrations au premier numéro libre ; `.sql` générés jamais modifiés.
- [x] /spec-kitty.tasks (03/12/2026, dix lots WP01 à WP10, huit lanes)
- [ ] spec-kitty next --agent claude --mission [slug réel : conversion-uv-…] (état du 04/12/2026 :
  WP01 à WP09 approuvés, WP10 documents en relecture ; reste la fusion des lanes, la batterie
  complète et la PR)
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission C — Guichet et deux détenteurs (SPEC 2.0)

> **Regroupée dans la mission RS le 21/12/2026 (décision du porteur, ADR-412)** : ne pas la lancer seule. Ce qui suit reste la source de son périmètre et de ses dettes héritées, reprises par RS.

> **Tri du 18/12/2026 (D-045)** : gardée (moyen « Autre », seuils, preuve, superviseur, comptage) ; deux détenteurs et compensation abandonnés. À lancer après RV, qui change le même contrat.

> Dépend de : B, J (compte de la plateforme et écriture de conversion, besoin du porteur du 02/12/2026).

> **Hérité de la mission J (ADR-313, livré le 04/12/2026)** : `TOPUP_OTHER` suit le modèle de dette
> du guichet : les comptes « Autre » (`A-AUTRE-<moyen>`) sont au nom du détenteur du guichet, leur
> solde est sa dette envers la plateforme, et l'achat passe par `C-CONVERSION` (garde de conversion
> de `0107` : l'argent entre par un compte `ASSET`, `CL001` sinon ; `TOPUP_OTHER` est à ajouter aux
> types admis de la garde, aujourd'hui `TOPUP`, `TOPUP_CASH`, `REVERSAL`). **À arbitrer par le
> porteur au plan de C** : le plan de C prévoit de retirer `CASH_DEPOSIT` à deux (ADR-302), alors
> que J le **garde** en
> `PLATFORM` (il solde la dette du guichet, `DESK_DEBT_OPEN` en dépend) ; la SPEC 2.0 cible le
> maintient pour `PLATFORM` (§5.3). Dette de J pour C : OP-N240 (relevé CSV à une ligne), OP-N241
> (purpose `CONVERSION`).

> **Hérité de la mission B (ADR-309)** : `createCashTopup` refuse déjà la recharge au-delà du plafond (`422
> WALLET_LIMIT_EXCEEDED`, rien d'écrit, plus de découpage ni d'espèces dues) ; `createDeskTopup` hérite de ce refus
> (`cash-topup.spec.ts`).

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : la cible réserve `CL066` à `OFFLINE_NOT_ALLOWED` (ADR-298), déjà pris sur `main` par la 11b (0101, anomalie introuvable) : choisir un numéro libre avant la migration et corriger la cible.

> **Specify fait le 11/12/2026** (mission `guichet-deux-detenteurs-01M9K9KD`, branche `feat/guichet-deux-detenteurs`,
> spec `a7e7301`, changement en masse : `occurrence_map.yaml` au plan). Cadrage du porteur : `A-DETENTEUR`, G9 et
> compensation retirés (ADR-313, `PLATFORM` seul) ; dette « Autre » arrêtée avec les espèces, soldée par le dépôt élargi ;
> `createCashTopup` retirée ; photo et 4 caractères. Au plan : stockage et clé de la photo, portée du jeton du superviseur,
> élargissement du dépôt, soumis au porteur avant tout code.

- [x] /spec-kitty.specify Guichet sans PSP et deux détenteurs (SPEC 2.0 §5, §8.5, §11 ; ADR-292 à ADR-294, ADR-298) : `createDeskTopup` (moyens `CASH` et `OTHER`) remplace `createCashTopup` ; comptes « Autre » par moyen et par événement (preuve au-delà de 10 000, superviseur au-delà de 50 000, photo effacée à 90 jours) ; compte `A-DETENTEUR-<titulaire>` à la place de `CASH_DEPOSIT`, `A-TRANSIT` et `A-BANQUE-*` ; fermeture de caisse par moyen ; positions des détenteurs et invariant G9.
> **Plan fait le 11/12/2026** (`7e907f8ad`, artefacts `a63d995da`) : photo chiffrée en base (`RECEIPT_KEYRING`, écart
> accepté, ADR-352, OP-N324), lecture par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`, seuils de l'organisateur sous plafond du
> partenaire, déclaration par moyen au comptage, dépôt inchangé en droits (ADR-351), OP-N325 (photo d'un écart jamais
> rapproché). Migration `0123`, codes CL078 à CL081.

- [x] /spec-kitty.plan B. Point de sécurité §7.4 à soumettre : retrait de `CASH_DEPOSIT` à deux (dépôt en banque plus suivi, ADR-302). Adaptateurs PSP gardés pour H : entre C et H, aucun achat PSP servi. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : guichet-deux-detenteurs-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission D — Bracelet, activation et caution (SPEC 2.0)

> **Regroupée dans la mission RS le 21/12/2026 (décision du porteur, ADR-412)** : ne pas la lancer seule. Ce qui suit reste la source de son périmètre et de ses dettes héritées, reprises par RS.

> **Tri du 18/12/2026 (D-045)** : à réécrire, petite. Garder : caution rendue en espèces seulement et mode C jamais rendu (SPECIFICATION §7.9), caution figée après la publication, confirmation de casse vérifiée par le serveur (OP-N225, bloque la production). Abandonner : « un bracelet = un événement » au sens strict, contraire aux portefeuilles communs.

> Dépend de : B.

> **Hérité de la mission B (ADR-309, OP-N225 — bloque la production, décision du porteur du 02/12/2026)** : au guichet de retour, un appel de
> `releaseMedia` sans corps passe le solde en casse sans confirmation vérifiée par le serveur (décision du porteur du
> 02/12/2026 : gardé tel quel). D exige la confirmation côté serveur ; les tests `release-breakage.spec.ts` et
> `release-chaining.spec.ts` (cas « settle_balance (retiré) ») sont à réécrire.
>
> **Hérité de la mission B (ADR-309)** : la casse est écrite en tête du règlement (première étape de `SETTLING`) ;
> le passage `RETIRED` des bracelets encore rattachés se place après elle. Au guichet de retour, B écrit déjà la casse
> du solde avant `release_media` ; D restreint le guichet aux cautions rendues et aux lots `POOL`.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : la cible réserve `CL068` à `FIRST_CREDIT_TOO_LOW` (ADR-305), déjà pris sur `main` par la 11b (0101, anomalie déjà traitée) : choisir un numéro libre avant la migration et corriger la cible et le texte de cette mission.

- [ ] /spec-kitty.specify Bracelet, activation et caution (SPEC 2.0 §6, §7 ; ADR-304, ADR-305) : un bracelet = un événement (retrait de `attach_wallet`, `media_wallet`, politique `PERSONAL`) ; activation au premier crédit payé ou au guichet (crédits offerts, caution de mode D), retrait de `activation_modes` et `identity_mode` ; `media.claimed_customer_id` ; `deposit_policy` figée après `DRAFT` ; `CL068 FIRST_CREDIT_TOO_LOW` ; pas de restitution sans caution rendue ; bracelet encore rattaché retiré au début du règlement ; `deposit_cash_return_single_max`.
- [ ] /spec-kitty.plan B. Point de sécurité §7.4 à soumettre : compte exigible par l'organisateur retiré, anonymat toujours permis (ADR-304). Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : bracelet-activation-caution-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission E — Personnel et droits (SPEC 2.0)

> **Hérité de la 14m (10/12/2026, OP-N311, ADR-339)** : le code d'activation du caissier est **émis** par la 14m
> (`resendCashierAccess`, 8 chiffres, 72 h, empreinte HMAC-SHA256(clé `CASHIER_CODE_HMAC_KEY`, `<user_id>:<code>`), un seul code
> ouvert, `cashier_activation_code`) ; **l'activation, le PIN et la session du personnel sont à cette mission**. À son
> plan : (1) chercher le code ouvert **par `user_id`**, jamais par empreinte seule ; (2) recalculer l'empreinte et la
> comparer **à temps constant** ; (3) **limiter les essais en base** (colonne `attempts`) : **aucune limite d'essais n'est
> codée en 14m** ; (4) un seul code ouvert de 72 h, l'émission annule le précédent ; (5) reprendre `cashierCodeHash`
> (`identity/cashier-access/cashier-code.ts`) et la garde de démarrage de la clé ; (6) la réauthentification d'`resendCashierAccess`
> (OP-N277) reste. Test de borne de l'émission : `apps/api/test/integration/identity/cashier-access.spec.ts`.


> **Hérité de la 14f (plan du 07/12/2026)** : `createUser` ne rend aucun code d'activation ; l'écran ORG-12 « Nouveau caissier : code d'activation » reste « partiel » (création et rôle seulement). Le code d'activation à affichage unique (jamais journalisé, ni dans l'adresse, ni dans le stockage du navigateur) est à servir avec la connexion du personnel, puis l'écran à compléter.

> Dépend de : Étape 0. **Prioritaire (décision du porteur du 02/12/2026)** : lancée avant J et C, en parallèle du back-office
> (mission 11), dont elle stabilise les droits et la connexion du personnel.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : si la mission crée un SQLSTATE, il prend un numéro libre de `sqlstate-map.ts` (jamais `CL065` à `CL070`) et met à jour la cible.

> **Dette héritée de la 14f (07/12/2026, OP-N274, OP-N277, ADR-321)** : l'écran ORG-12 attend le **code d'activation** du personnel, absent du contrat (texte d'aide en attendant) ; et la réauthentification récente n'est exigée par l'API que sur `setOperatorEmailSettings` et `sendOperatorTestEmail` : les écritures du personnel (`createUser`, `grantRole`, `revokeRole`, `setVendorPin`, `createDeviceEnrollmentCode`…) restent gardées par le relais seul. E lève ce second point (`@RequireRecentAuth()` sur chacune, un test par opération) ou le porteur décide d'une mission de durcissement ; le test de borne de `consignation.spec.ts` (14f) est à mettre à jour.

> **Élargie par le porteur le 13/12/2026 : gestion des utilisateurs selon « qui gère qui »** (`PRD.md` §2.10). Chaque
> administrateur gère au back-office les seules personnes de son périmètre (SPEC 2.0 §3.2 « Qui attribue quoi ») : lister,
> créer ou inviter, attribuer et retirer un rôle, désactiver et réactiver, renvoyer l'accès, débloquer ; jamais soi-même,
> `403` sans oracle hors périmètre. Point de départ dans le code : `apps/api/src/identity/users/role-rules.ts` (`GRANTERS`
> donne encore `GRANTABLE_ROLES` à `OPERATOR_ADMIN`, et `SUPERVISOR`/`CASHIER` acceptent la portée `ORGANIZER`), écrans
> `apps/back-office/src/features/staff/`. Questions à poser au specify : actions exactes par niveau ; un administrateur
> voit-il les personnes gérées par ses subordonnés (ex. `OPERATOR_ADMIN` → caissiers) en lecture ; sort des rôles déjà
> attribués par un `OPERATOR_ADMIN` hors de la nouvelle règle (retrait, maintien, migration) ; désactivation d'une personne
> qui a plusieurs rôles chez des gestionnaires différents. Toute réduction de droits est un renforcement (à faire puis
> consigner) ; tout ajout au contrat est signalé au porteur avant d'être codé.

- [x] /spec-kitty.specify (13/12/2026, `personnel-droits-01M9R1ES`, `666cbf923` ; 4 DM : descendance en lecture, rôles hors règle retirés par migration, désactivation par qui gère tous les rôles, tout dans E) Personnel et droits, **gestion des utilisateurs selon « qui gère qui »** (PRD §2.10, 13/12/2026), (SPEC 2.0 §3 ; ADR-291, Q1 et Q2) : commerçant rattaché à l'organisateur (`party.parent_id`) ; l'organisateur seul crée commerçants, superviseurs et caissiers, portée `EVENT` seule (réduction de droits) ; rôle `PERSONALIZER` ; connexion du personnel (`activateVendor`, `changeVendorPin`, `unlockVendor`, `createStaffSession`, `resendCashierAccess`, `unlockCashier`) ; `createApprovalToken` ; `WALLET_UNBLOCK` à deux `OPERATOR_ADMIN` ; action `OFFLINE_LIMITS_CHANGE` ; nouveaux réglages (`vendor_pin_mode`, `cashier_access_method`, `staff_session_*`, `vendor_idle_minutes`, `enrollment_*_failures_per_hour`).
- [x] /spec-kitty.plan (13/12/2026 ; 7 DM du plan : PIN dans un royaume Keycloak `cashless-terminal`, jeton d'approbation signé par Keycloak et lié en base, portée `EVENT` par l'API seule, `party.parent_id` rempli, compte de service élargi au personnel, session du caissier liée au terminal en base, `OFFLINE_LIMITS_CHANGE` et `enrollment_*` reportés à G ; écarts consignés ADR-358 à ADR-362, OP-N331 à OP-N335 ; migrations `0128` à `0130`, SQLSTATE dès `CL086` ; contrat à soumettre avant code : `kitty-specs/personnel-droits-01M9R1ES/contracts/operations.md`) Étape 0 ; peut aller en parallèle. Point de sécurité §7.4 à soumettre : `vendor_pin_mode` réglé par le commerçant seul, même en `LIVE` (exception aux deux personnes, ADR-291). Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
  Écarts acceptés en cours d'implémentation (14/12/2026, relecture 1 de WP03) : ADR-363 / OP-N337 (déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur), ADR-364 / OP-N338 (`staff_mirror_mark_synced`, `cashless_maint` seul). Puis ADR-365 / OP-N339 (`staff_mirror_subject`), ADR-366 / OP-N340 (code du caissier en personne seulement, `SMS`/`EMAIL` → `409`, envoi à distance à reprendre en WP14 ou mission W). Puis ADR-367 / OP-N341 (déblocage depuis un terminal sans session, `unlockVendor` et `unlockCashier` seulement), ADR-368 / OP-N342 (mode du PIN : `SELF_CHOSEN` si toutes les participations non closes du commerçant le demandent). Puis ADR-369 / OP-N343 (`staff_login_state`, lecture seule, `cashless_app` seul).
- [x] /spec-kitty.tasks (13/12/2026, `f86e797df` ; 14 lots, 72 sous-tâches, 14 lanes ; DM du porteur `01M9RHY1R4K37NDP6RW866BXBG` : PIN du superviseur par le même parcours que le caissier ; arbitrages E9 à E14 dans `interfaces.md`)
- [x] implémentation des 14 lots (15/12/2026, WP14 : clôture) : matrice SC-001, balayages d'isolement et `x-roles`, zéro secret, réauthentification, données de démonstration, SPECIFICATION §3.2 à §3.4, ADR-370 (réductions de droits, renforcement ; le numéro 363 annoncé au plan est pris par OP-N337) ; écarts à porter à la revue post-fusion : OP-N331, OP-N332, OP-N333, OP-N334, OP-N335, OP-N336, OP-N337, OP-N338, OP-N339, OP-N340, OP-N341, OP-N342, OP-N343, OP-N344 (réactivation par un `PLATFORM_ADMIN`, bornée, ADR-371 ; contrainte `MERCHANT ⇒ parent_id` posée, ADR-372)
- [x] spec-kitty next --agent claude --mission personnel-droits-01M9R1ES (boucle CLI, 14 lots)
- [x] /spec-kitty.review (15/12/2026 : 14/14 lots approuvés, relecteurs distincts)
- [x] /spec-kitty.accept (15/12/2026, `b7882bffb`, après la batterie locale complète)
- [x] spec-kitty consolidate (15/12/2026, squash `67e7c81b1`) ; dans `main` par la PR #70 (`8a858bedd`)
- [x] revue post-fusion (15/12/2026, `kitty-specs/personnel-droits-01M9R1ES/mission-review-report.md`, PASS WITH NOTES, aucun CRITICAL ni HIGH)
- [ ] relecture humaine des fichiers sensibles (liste dans le rapport de revue et la PR #70)
- [ ] **Suites de la revue post-fusion** (à faire avant ou avec la mission AU) : DRIFT-1 resserrer `user_reactivate` pour un acteur de la plateforme sans session de partenaire + test pgTAP (renforcement, OP-N344) ; DRIFT-2 **décision du porteur** : ouvrir `listVendors`/`getVendor` à `ORGANIZER_ADMIN` (droit élargi, règle 1) ou consigner ; RISK-1 miroir orphelin (`staff-mirror.ts`, ligne écrite avant l'appel Keycloak, erreur SQL non avalée) ; RISK-2 rattrapage de la réactivation dans le royaume `cashless` ; RISK-3 test du délai réseau du royaume des terminaux ; RISK-4 coupure à 2 s après validation dans `vendor-pin`

---

## Mission F — Versements et compensation (SPEC 2.0)

> **Regroupée dans la mission RS le 21/12/2026 (décision du porteur, ADR-412)** : ne pas la lancer seule. Ce qui suit reste la source de son périmètre et de ses dettes héritées, reprises par RS.

> **Tri du 18/12/2026 (D-045)** : à réécrire, après RV. Garder : versement préparé selon le délai du contrat, jours ouvrés, contestation, deux personnes (ADR-397), rapprochement de la redevance. Abandonner : compensation entre détenteurs et versements par bénéficiaire.

> **Audit UI/UX (15/12/2026)** : le lien « Justificatif » du versement unique (UX-023) est **passé à la mission AU** ; F garde le `403` opposé au `PLATFORM_ADMIN` (OP-N237) et le reste de son périmètre.
>
> Dépend de : C.

> **Hérité de la mission J (ADR-313, livré le 04/12/2026)** : en `PLATFORM`, **plus de
> compensation** entre détenteurs (`HOLDER_COMPENSATION*`, `A-COMP-TRANSIT`, `holder_position` ne
> valent que pour `LEGACY`) ; **un seul versement** de la plateforme au partenaire par événement
> (somme signée des droits nets, créance retenue, `CL055` si ≤ 0), justifié par
> `operator_payout_justification` ; la redevance de la plateforme reste à part. F reprend le
> calendrier, la validation et le blocage de ce versement. **Limites de J à lever ici ou à la
> mission P** : `getOperatorPayoutJustification` répond 403 à un `PLATFORM_ADMIN` (OP-N237) ; le
> bénéficiaire `LEGAL` n'est pas exprimable côté serveur (`PAYEE_KINDS`) alors que la base l'admet ;
> le message de refus de `create_payout_batch` ne cite que le partenaire et la plateforme.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : si la mission crée un SQLSTATE, il prend un numéro libre de `sqlstate-map.ts` (jamais `CL065` à `CL070`) et met à jour la cible.

> **Hérité de la 14i (08/12/2026, OP-N292, OP-N293, ADR-328)** : la redevance de la plateforme est suivie par `royalty_line` (sans écriture, paiement hors système) ; la créance `L-PLT-REDEV` / `PLT_TAX` reste ouverte au grand livre. **F rapproche** la ligne payée avec le versement `payout` au bénéficiaire `PLATFORM` et refuse un double paiement (test) ; `platform_fee_mode` n'est lu par aucune étape de clôture (une ligne naît aussi pour `INVOICED`) : à trancher avec G.

> **Calendrier des versements et jours fermés (vérification du 11/12/2026, demande du porteur)** : la SPEC §11.4 en
> vigueur (« manuels en V1 ») ne lie pas encore les versements aux jours ouvrés ; c'est l'ADR-295 (§5) que F doit
> appliquer : date = `ends_at` + délai (3 jours ouvrés par défaut, profil de législation), jamais avant `SETTLING` ;
> calendrier du pays de l'événement ; en jours calendaires, versement préparé le jour fermé, virement réel au jour
> ouvré suivant. La 14i a livré le calendrier par pays (`closed_day`, PLATFORM_ADMIN seul) **sans effet sur les
> versements**. Deux points à traiter par F : (1) **jours fermés propres à un partenaire** (prévus par l'ADR-295 §5,
> absents du code : `closed_day` ne connaît que le pays) ; (2) **règles de retrait d'un jour fermé** une fois le
> calendrier branché : aujourd'hui le retrait est une suppression définitive sans condition (réauthentification et
> audit `CLOSED_DAY_REMOVED` seulement) ; F doit au moins refuser le retrait d'un jour passé ou ayant servi à dater
> un versement préparé, et prévenir les bénéficiaires dont la date change (à soumettre au porteur au plan : règle
> du 13/10/2026 si un droit ou un contrôle change). Mettre §11.4 de la SPEC à jour en conséquence.

> **Reste hérité de la 14f (07/12/2026, OP-N282, OP-N283)** : ORG-18 sans Valider ni Bloquer ni onglets À valider / À payer / Payés (opérations absentes du contrat) ; `to_validate` du tableau de bord sur tous les événements ; `topups_today` sans déduction des remboursements du PSP.

- [ ] /spec-kitty.specify Versements préparés et compensation (SPEC 2.0 §11 ; ADR-295 à ADR-297, ADR-306) : versements préparés par le système (fin + délai, 3 jours ouvrés par défaut, calendriers par pays) ; cycle préparé → bloqué → validé → confirmé → échec ; celui qui paie valide (exceptions de l'ADR-306) ; contestation vers le haut ; compensation entre détenteurs par un compte de transit (`HOLDER_COMPENSATION`, `HOLDER_COMPENSATION_CONFIRMED`) ; réglages `payout_*`, `upward_dispute_mode`, `internal_payout_destination`.
- [ ] /spec-kitty.plan C. Reprend en partie la mission 9b. Point de sécurité §7.4 à soumettre : versement à soi-même confirmé par le système, sans validation humaine (ADR-305, ADR-306). Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : versements-compensation-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission G — Clôture à deux et rappels (SPEC 2.0)

> **Regroupée dans la mission RS le 21/12/2026 (décision du porteur, ADR-412)** : ne pas la lancer seule. Ce qui suit reste la source de son périmètre et de ses dettes héritées, reprises par RS.

> **Tri du 18/12/2026 (D-045)** : règlement et clôture à deux déjà livrés (ADR-373). Restent les rappels et l'escalade au partenaire, à regrouper avec les alertes d'astreinte (HE, ADR-405). `liaison_drift` sans objet.

> **Audit UI/UX (15/12/2026)** : les écrans des plafonds hors ligne du partenaire et de la politique de l'organisateur (UX-015) et le bloc « Terminaux à remonter » de la clôture ORG-17 (UX-019) sont **passés à la mission AU**, avec la règle à deux livrée par la reprise de la PR #68 (AU-1) ; G garde les rappels, l'escalade, `liaison_drift`, les alertes d'OPE-01 et recadre `EVENT_SETTLE`/`EVENT_CLOSE` sur ce que la PR #68 a livré.
>
> Dépend de : F.

> **Reporté de la mission E (plan du 13/12/2026, `DM-01M9R3AW0PA4QB2FAYBDA2VMR8`)** : l'action à deux personnes
> `OFFLINE_LIMITS_CHANGE` (migration, `setOfflineCeiling`, `setOrganizerOfflinePolicy`, `setEventOfflinePolicy`, SPEC 2.0
> §3.4) et les réglages `enrollment_max_failures_per_hour` et `enrollment_alert_failures_per_hour` (§4.2, ADR-285) sont à G.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : si la mission crée un SQLSTATE, il prend un numéro libre de `sqlstate-map.ts` (jamais `CL065` à `CL070`) et met à jour la cible.

> **Reste hérité de la 14f (07/12/2026, OP-N276)** : les alertes de retard de règlement manquent au tableau de bord du partenaire (OPE-01) ; G les ajoute à `getOperatorDashboard` (ajout rétrocompatible au contrat).

- [ ] /spec-kitty.specify Clôture par l'organisateur (SPEC 2.0 §12 ; ADR-305 R13, ADR-306) : `SETTLING` et `CLOSED` à deux (`EVENT_SETTLE`, `EVENT_CLOSE`) ; rappels 1 h, 6 h puis quotidiens, escalade au partenaire après 3, par e-mail et notification du back-office ; contrôle `liaison_drift` avant clôture ; clôture avec solde restant pour le seul compte légal.
- [ ] /spec-kitty.plan F. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : cloture-deux-rappels-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission H — Grand livre de l'app et modes par pays (SPEC 2.0)

> **Tri du 18/12/2026 (D-045)** : **suspendue jusqu'à l'avis écrit du juriste.** La contestation tardive (OP-N222) en sort : mission CT.

> **Audit UI/UX (15/12/2026)** : le message de `APP_USE_NOT_ALLOWED` (UX-040) et l'**écran** des actions à deux du grand livre de l'app dans OPE-12 (UX-024) sont **passés à la mission AU** ; H garde les **opérations du serveur** de ces actions, dont l'écran d'AU dépend.
>
> **Hérité de la 14m (10/12/2026, OP-N304, ADR-334)** : OPE-12 (liaisons et remboursements de l'app) reste à cette mission ;
> la 14m ne livre que le déblocage à deux `OPERATOR_ADMIN` des portefeuilles bloqués de l'app (`listBlockedAppWallets`,
> `requestWalletUnblock`, `ORGANIZER_ADMIN` écarté). **Les portefeuilles hors événement** (grand livre de l'app) arrivent ici :
> le balayage des gardes de rôle, les écrans et les tests figés sur le déblocage (`wallet-unblock.spec.ts`) s'étendent
> à eux sans rouvrir le droit à `ORGANIZER_ADMIN`.

> **Hérité de la 14f (plan du 07/12/2026, DM `01M985VN2K87QJVVQV7B0BMMCC` et `01M985VWF4Z94YNTKVV65W04TC`)** : la 14f livre `customer_app_mode` au catalogue des réglages (niveau `OPERATOR`, défaut `NONE`, plafond lu dans `jurisdiction_profile.rules.app_modes_allowed`, `NONE` seul en production) sans aucun contrôle d'usage, et un écran OPE-12 « partiel » lu sur `psp_topup` `CUSTOMER` et les anomalies `PSP_TOPUP_NOT_CREDITED`. Reste à H : contrôles d'usage (`APP_USE_NOT_ALLOWED`), `app_load_allowed` et `app_qr_allowed` par événement, défaut « le plus large permis par le pays » (SPEC 2.0 cible §17, au lieu de `NONE`), `app_modes_allowed` au profil du pays, liaisons et comptes `L-APP` dans `getOperatorAppLedger` (ajout rétrocompatible), « Noter le remboursement », arrêté mensuel.

> Dépend de : C, D, F, G.

> **Hérité de la mission J (ADR-313, livré le 04/12/2026)** : le portefeuille de l'app a le **même
> émetteur** : la plateforme. Le grand livre de l'app (`ledger.kind = APP`) doit adopter la
> conversion explicite (`C-CONVERSION`, mêmes gardes) et la couverture de l'émission
> (`issuance_coverage`, anomalie `ISSUANCE_COVERAGE_GAP`) ; la passerelle V2 doit répliquer
> `funds_model` (OP-N243). Les recharges PSP de bout en bout exigent une configuration PSP au nom de
> la plateforme, non créable par l'API (OP-N237).

> **Dette héritée de la mission B (OP-N222, ADR-309) — bloque la production, confirmé par le porteur le 02/12/2026** : depuis B, une contestation carte
> reçue après le verrouillage d'un grand livre d'événement n'est écrite nulle part (`CL003`, webhook brut en échec).
> H la lève : toute contestation s'écrit dans le grand livre de l'app (`CHARGEBACK`, `L-OPE-PERTES` au-delà du solde),
> avec un test. Tests de borne de B à lever : `tests_psp_topups.sql` (« contestation tardive : refusée (CL003, OP-N222) »),
> `tests_refund_removal.sql` (section 2) et `integration/chargebacks/late-chargeback-refused.spec.ts`.

> **Dette héritée de la mission A (OP-N219, ADR-308)** : collision des SQLSTATE entre `main` et la SPEC 2.0 cible (`CL065` à `CL069` pris sur `main`, `CL070` pris par la mission A) : la cible réserve `CL067` à `APP_WALLET_SCOPE` (ADR-302), déjà pris sur `main` par la 11b (0101, anomalie non classable) : choisir un numéro libre avant la migration et corriger la cible.

> **Restes hérités de la 14f (07/12/2026, OP-N272, OP-N273, ADR-324, ADR-325)** : OPE-12 partiel (liaisons et remboursements, aucune action) ; `customer_app_mode` réglable sans aucun contrôle d'usage (`NONE` seul en production ; une valeur inconnue en production est refusée par `catalog.enum` et non par `APP_MODE_NOT_ALLOWED_IN_PRODUCTION`) ; indicateurs approchés du grand livre de l'app (`failure_reason` en texte libre du PSP, `by_event` limité à 500).

- [ ] /spec-kitty.specify Grand livre de l'app et modes par pays (SPEC 2.0 §5, §6 ; ADR-302, ADR-303, ADR-305, ADR-306) : `ledger.kind = APP` par partenaire et devise ; `APP_SPEND`, `APP_PURCHASE`, `APP_LOAD`, `LIAISON_SETTLEMENT` (paires, `post_linked_pair`, `link_id`) ; liaison et invariant G10 ; `customer_app_mode` par pays (`NONE`, `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET`) ; configurations PSP et moyens de l'app du partenaire (`setAppPspSelection`, `customer_fee_mode`) ; arrêté mensuel avec redevance ; achat direct sur un bracelet.
- [ ] /spec-kitty.plan C, D, F, G. **Aucun mode autre que `NONE` en production sans l'avis écrit du juriste** (OP-B3). Points de sécurité §7.4 à soumettre : arrêté mensuel confirmé par le système ; achat direct payé trop tard remboursé à la main hors système ; achat dans l'app au-delà du plafond crédité ; compte de l'app avec un solde jamais anonymisé (ADR-305, ADR-306). Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : grand-livre-app-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission I — App festivalier (SPEC 2.0)

> **Tri du 18/12/2026 (D-045)** : à recadrer avec l'application festivalier, après l'avis du juriste. Garder : code PIN de paiement, messages, cinq langues, liste publique des événements. Abandonner ce qui dépend du portefeuille de l'app.

> Dépend de : H.

- [ ] /spec-kitty.specify Serveur de l'app festivalier 2.0 (SPEC 2.0 §6, §10 ; ADR-243 à ADR-251) : code PIN de paiement (`X-Customer-Pin`, création, changement, réinitialisation) ; QR payé par le portefeuille de l'app ou par le bracelet selon le mode ; envoi vers les seuls bracelets du compte ; quatre messages WhatsApp ou SMS ; cinq langues ; interrupteurs `app_load_allowed` et `app_qr_allowed` de l'organisateur ; `listPublicEvents`, `resolveClaimCode`.
- [ ] /spec-kitty.plan H. Recadre les missions 10b et 10c avant toute suite. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : partir des seules sections 2.0 de la mission dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés (générateurs, `scenario_reference.json`) ; contrat aligné (`contract-baseline.json` en citant ADR-307 pour les retraits ; équipes clientes prévenues avant la fusion) ; sections reportées dans `SPECIFICATION.md` dans la même PR ; points de sécurité du §7.4 soumis au porteur au plan, avant d'être codés (règle du 13/10/2026).
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : app-festivalier-2-0-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission K — Profil de l'utilisateur (besoin du porteur du 02/12/2026)

> Besoin du porteur du 02/12/2026, consigné avant tout `/spec-kitty.specify` (`CLAUDE.md`) : « les utilisateurs doivent
> pouvoir avoir un profil, date de naissance, sexe, numéro de téléphone, photo (non obligatoire)… ». Dépend de : I
> (compte de l'app festivalier 2.0), à confirmer.
>
> **Contradiction à signaler, sans choisir en silence (SPECIFICATION §0.3)** : la SPEC 2.0 §13.5 pose la
> minimisation (« un compte a un numéro de téléphone vérifié », et rien d'autre) ; date de naissance, sexe et photo
> l'élargissent. La SPEC 2.0 prime sur le PRD : il faut un ADR qui amende §13.5 avant le code.
>
> **Tranché par le porteur le 02/12/2026, avant le specify** : (1) profil pour **les festivaliers et le personnel** ;
> (2) la date de naissance sert à **tout** : contrôle d'âge (par exemple vente d'alcool refusée aux mineurs), statistiques
> anonymisées pour les organisateurs, information du profil ; (3) **téléphone vérifié, date de naissance et sexe
> obligatoires**, photo facultative ; (4) **adresse** ajoutée au profil (porteur, 02/12/2026 ; caractère obligatoire,
> format et finalité à trancher au specify). Conséquence : la minimisation de la SPEC 2.0 §13.5 est amendée (ADR au specify) ;
> un festivalier anonyme (bracelet sans compte) reste sans donnée personnelle. Le contrôle d'âge touche le terminal et
> le catalogue (produits soumis à un âge minimal) : à cadrer au plan.
>
> **Reste à trancher au specify** : (1) quels utilisateurs : festivaliers (compte de l'app), personnel (`user`), ou les deux ;
> (2) finalité de chaque champ (minimisation : un champ sans usage ne se collecte pas ; date de naissance pour un
> contrôle d'âge à la vente d'alcool ?) ; (3) champs obligatoires ou facultatifs, et la suite de la liste (« … ») ;
> (4) qui voit le profil (festivalier seul, organisateur, back-office) ; (5) photo : stockage chiffré, taille, effacement
> (même règle que les photos de reçu, §13.5) ; (6) conservation et anonymisation (`rules.retention_days`, OP-N12) ;
> (7) le téléphone reste vérifié par code à usage unique (10a, 10c). **Avis du juriste** (données personnelles, loi
> sénégalaise 2008-12 et CDP ; sexe et photo sensibles) avant la production. Ajouts au contrat seulement, soumis au
> porteur avant d'être codés (consigne du 05/11/2026).

> **Spécifiée le 12/12/2026** (`profil-utilisateur-01M9MNK0`, branche `feat/profil-utilisateur`, spec `e8defe3c4`), 9 décisions :
> festivaliers et personnel ; date de naissance, sexe (Femme, Homme, Ne souhaite pas répondre) et téléphone vérifié
> obligatoires, ville et quartier facultatifs, photo facultative ; téléphone du personnel vérifié par code ; profil
> demandé à chaque connexion, non bloquant ; lecture nominative par l'utilisateur, OPERATOR_ADMIN (son partenaire) et
> PLATFORM_ADMIN (partenaire désigné), journalisée ; statistiques anonymisées par événement au back-office, cases de
> moins de 5 masquées ; aucune condition d'âge à la création (juriste avant la production) ; **contrôle d'âge à la
> vente sorti de K** (mission KA ci-dessous).

- [x] /spec-kitty.specify Profil de l'utilisateur (besoin du porteur du 02/12/2026 ; SPEC 2.0 §10, §13.5 ; ADR à écrire qui amende la minimisation de §13.5) : un utilisateur [festivalier et/ou personnel, à trancher] consulte et modifie son profil : date de naissance, sexe, numéro de téléphone vérifié (changement par code à usage unique), adresse, photo facultative ; [champs restants à lister par le porteur] ; chaque champ a une finalité écrite ; lecture et modification par l'utilisateur lui-même (`/me`), lecture par [rôles à trancher] ; suppression de la photo à tout moment ; données anonymisées à l'échéance de `rules.retention_days` (OP-N12), sauf l'exception d'ADR-305.
- [x] /spec-kitty.plan I. Routes nouvelles seulement (ajouts rétrocompatibles au contrat, soumis au porteur avant d'être codés) ; photo stockée chiffrée hors de la base (clé dans KMS) [décidé le 12/12 : en base, ADR-354 ; puis S3 privé, ADR-417, mission PS], formats et taille bornés, jamais dans les journaux ; sexe et date de naissance jamais dans les journaux ni les exports non nécessaires ; droits de la base au plus juste (`post-roles.sql`) ; aucun faux de stockage en production. Méthode commune (ADR-307, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2) : chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés ; tout SQLSTATE nouveau prend un numéro libre (OP-N219). **Avis écrit du juriste exigé avant la production.** (12/12/2026, plan `910cdacd9` ; ADR-353 à ADR-355, OP-N326 à OP-N328)
- [x] /spec-kitty.tasks (12/12/2026, 10 lots WP01 à WP10)
- [ ] spec-kitty next --agent claude --mission profil-utilisateur-01M9MNK0
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission P — Accès de la plateforme aux partenaires (décision du porteur du 04/12/2026)

> Dépend de : J. Hérite de l'écart **OP-N237** (ADR-315), reporté par J : un `PLATFORM_ADMIN` n'a
> pas de partenaire de transaction sur `/ledgers/{id}/…` ni sur les décisions de
> `/approval-requests` (403). **Bloque la production** du modèle `PLATFORM` avec OP-B3 (à confirmer
> par le porteur). Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`) ; nom et rang
> de la mission à fixer par le porteur.  **Ce que la mission doit lever** : (1)
> `requestDeskDebtWriteoff` et la décision de `DESK_DEBT_WRITEOFF` par HTTP, par deux
> `PLATFORM_ADMIN`, avec un partenaire de transaction explicite et journalisé ; (2) `getDeskDebt`
> et `getOperatorPayoutJustification` pour un `PLATFORM_ADMIN` (le contrat les annonce déjà) ; (3)
> la création d'une configuration PSP au titulaire plateforme par un `PLATFORM_ADMIN` ; (4)
> `plateforme.demo` (`PLATFORM_ADMIN`, déjà dans le royaume Keycloak) semée sur l'API partagée
> (OP-N244) ; (5) la décision sur
> `/platform/cash-position` à plusieurs devises (OP-N238). Tests de borne à transformer en tests
> d'accès : `desk-debt.spec.ts` (« limite connue : un PLATFORM_ADMIN sans partenaire reçoit 403 par
> HTTP (droit non élargi) »), `operator-payout.spec.ts` (cas `PLATFORM_ADMIN` (403)),
> `platform-reads.spec.ts`, et les trois cas
> à ajouter à `x-roles-matrix.spec.ts`. Point de sécurité §7.4 à soumettre : toute extension de
> droits de la plateforme.
>
> **Hérite aussi de la 14h (08/12/2026)** : **OP-N286** (ADR-327) — `listAuditEvents` ne rend à un `PLATFORM_ADMIN` que les lignes de la plateforme (`operator_id IS NULL`) ; la lecture croisée des journaux des partenaires se décide ici, avec le même contexte de partenaire explicite et journalisé (aucune politique de base élargie sans décision du porteur ; test de borne de la 14h à transformer).

- [ ] /spec-kitty.specify Accès de la plateforme aux partenaires (ADR-313, ADR-315, OP-N237,
  OP-N244) : un `PLATFORM_ADMIN` agit sur les routes `/ledgers/{id}/…` et les décisions
  d'approbation d'un partenaire avec un partenaire de transaction explicite, journalisé et
  cloisonné ; passage en créance de la dette du guichet par HTTP (deux `PLATFORM_ADMIN`) ; création
  d'une configuration PSP au titulaire plateforme ; `plateforme.demo` semée sur l'API partagée
  (OP-N244) ; position de plateforme à plusieurs devises (OP-N238).
- [ ] /spec-kitty.plan J. Choix du mécanisme de contexte de partenaire (`IdentityTenantContext`) à
  soumettre au porteur avant d'être codé (règle 1 de `CLAUDE.md`) : aucun droit plus large que ceux
  de la liste ci-dessus ; fichiers à faire relire par une personne : contexte de partenaire, droits
  de la base.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : acces-plateforme-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission 14b — Back-office web, second lot : écritures à deux personnes (décision du porteur du 04/12/2026)

> Dépend de : mission 14 (`back-office-web-01M8W82D`, premier lot en lecture, dans `main` par la PR #36) ; J pour les
> types d'anomalie et la carte des rôles. Prévue par la décision 2 du 02/12/2026 et la contrainte C-005 du premier
> lot ; lancée par le porteur le 04/12/2026. Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`).
> **Périmètre** (écrans du dossier de design `docs/DOSSIER-DESIGN-BACKOFFICE.md`, opérations déjà servies par le
> contrat) : (1) **approbations** T4 : `approveApprovalRequest`, `rejectApprovalRequest` (note obligatoire au refus,
> la personne qui décide n'est jamais celle qui a demandé) ; (2) **identification** E17 : `createKycVerification`,
> `revokeKycVerification` ; (3) **révocation** : terminaux O11 (`suspendDevice`, `reactivateDevice`,
> `revokeDevice`) et bracelets E8 (`blacklistMedia`, `reportMediaLost`, `recoverMedia`,
> `requestMediaReinstatement`) ; (4) **configuration** : versions de configuration plateforme, partenaire et
> organisateur (P4, O5, O2 : `create*ConfigVersion`), configurations PSP O9 (`createPspConfiguration`,
> `requestPspConfigurationChange`) ; (5) **import de relevé et rapprochement** E20 : `importAccountStatement`,
> `listStatementLines`, `matchStatementLine`. Sécurité héritée du premier lot (ADR-310 à ADR-312, OP-N230 à
> OP-N232, revue post-fusion de la mission 14) : durée absolue de session, plafond des connexions, `id_token_hint`,
> défense en profondeur contre le XSS (CSP) — le second lot les lève ou les ressert, chaque limite épinglée par un
> test. **Hors périmètre** : personnel (mission E), guichet (C), versements (F), clôture (G), remboursements (retirés
> par B), écrans de la plateforme de J et accès de la plateforme aux partenaires (mission P). Points à soumettre au
> porteur au specify : ordre et découpage du lot (démontrable d'abord), écrans de saisie de configuration (formulaires
> ou JSON), qui voit quelles actions (carte `x-roles`). Règle 1 de `CLAUDE.md` : toute action plus large que le
> contrat ou les rôles déclarés est soumise avant d'être codée.

- [x] /spec-kitty.specify Back-office web, second lot (décision 2 du 02/12/2026, C-005 de la mission 14 ;
  SPECIFICATION §3.2, §7.7, §9.3, §11, §12 ; ADR-310 à ADR-312) : écritures à deux personnes depuis le back-office —
  décision des demandes d'approbation, identification d'un festivalier et sa révocation, suspension, réactivation
  et révocation des terminaux, liste noire, perte et récupération des bracelets, versions de configuration et
  configurations PSP, import de relevé et rapprochement ; français et anglais ; sur les routes déjà servies.
- [x] /spec-kitty.plan Même pile que la mission 14 (Next.js, relais côté serveur `openid-client`, Jest/Testing
  Library + Playwright, `docs/08-pile-logicielle.md`) ; actions par le relais côté serveur seulement, jeton
  jamais exposé au navigateur ; clé d'idempotence par action ; carte des rôles générée du contrat ; fichiers à
  faire relire par une personne : relais d'authentification, sessions, en-têtes de sécurité.
- [x] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission back-office-ecritures-01M90MS5
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

---

## Mission 14c — Back-office, refonte visuelle selon les maquettes PC v2 (décision du porteur du 04/12/2026)

> Dépend de : mission 14b (`back-office-ecritures-01M90MS5`, PR #41). Source : maquettes transmises par le supérieur du
> porteur le 04/12/2026, copiées dans `docs/maquettes-backoffice-v2/` (référence non normative, `README.md` du dossier).
> Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`). **Périmètre** : appliquer l'apparence des
> maquettes (jetons `tokens.json`, `styles.css`, polices Public Sans et Outfit, icônes Lucide) au back-office existant :
> coque par profil (barre latérale noire, sélecteur d'espace, barre du haut avec fil d'Ariane, sélecteur d'événement
> et son étape, langue), composants (carte, tableau, chiffres clés, onglets, états en mots colorés, bandeaux, piste
> des six étapes, talon à deux signatures pour la décision des demandes), formats (F CFA, dates). Uniquement sur les
> écrans et les opérations déjà servis (missions 14 et 14b). **Livrable annexe** : carte des 62 écrans face au contrat
> et au back-office actuel (servi, partiel, manquant ; routes absentes du contrat), pour découper les missions
> suivantes. **Hors périmètre** : toute route ou opération absente de `openapi.yaml` (C-001, consigne du 05/11/2026) ;
> écrans dont les données n'existent pas encore (signalés dans la carte) ; tablette et téléphone ; URL des maquettes
> (propositions : garder les routes actuelles sauf décision). **Entretien du 06/12/2026** : barre par profil, entrées non servies
> grisées ; icônes en SVG recopiés ; **thème Keycloak** de COM-01 et COM-02 ajouté au périmètre (apparence seule, flux
> et réglages du royaume inchangés, gabarits à faire relire par une personne). Sécurité : la refonte ne touche ni le relais, ni les
> sessions, ni la CSP (polices et icônes servies par l'application, aucune origine externe ajoutée à la CSP ; tout
> écart se soumet avant d'être codé, règle 1). Échéance du directeur : démontrable en fin de semaine du 04/12/2026.

- [x] /spec-kitty.specify (06/12/2026, `back-office-maquettes-v2-01M95XY3`, `fd6b149` ; DM : barre par profil, entrées grisées ; icônes SVG recopiées ; thème Keycloak dans la 14c) Back-office, refonte visuelle selon les maquettes PC v2 (`docs/maquettes-backoffice-v2/`) :
  jetons, polices, coque par profil, barre du haut, composants communs, talon à deux signatures et piste des étapes,
  appliqués aux écrans existants (missions 14 et 14b) sans route nouvelle ; carte des 62 écrans face au contrat.
- [x] /spec-kitty.plan (06/12/2026, `054790a2` ; DM : coque « Personnel » pour CASHIER et PERSONALIZER, thème livré dans `tools/keycloak` et appliqué au partagé par le porteur, suffixe FCFA d'ADR-275 gardé) Même pile (Next.js, Tailwind ou CSS du back-office actuel, `docs/08-pile-logicielle.md`) ;
  polices auto-hébergées (CSP inchangée) ; Lucide seulement si la dépendance est acceptée par le porteur (C-002) ;
  comparaison visuelle aux PNG par Playwright ; tests existants gardés verts.
- [x] /spec-kitty.tasks (06/12/2026, `2138fb6a` ; 11 lots, 50 sous-tâches, `interfaces.md` commun)
- [x] spec-kitty next --agent claude --mission back-office-maquettes-v2-01M95XY3 (06/12/2026 : 11 lots implémentés et relus par des agents distincts, WP03 et WP05 rejetés une fois puis approuvés)
- [x] /spec-kitty.review --mission back-office-maquettes-v2-01M95XY3 (11/11 approuvés ; captures et essai du thème faits le 06/12/2026)
- [x] /spec-kitty.accept --mission back-office-maquettes-v2-01M95XY3 (`5b299a74`, matrice 19/19 et 3 invariants négatifs)
- [x] spec-kitty consolidate --mission back-office-maquettes-v2-01M95XY3 (`809f44ca` sur `feat/back-office-maquettes-v2`, mission n° 17 ; reste : PR vers `main` après la #41, revue post-fusion)

---

## Mission 14d — Back-office, écrans du partenaire et de la plateforme (décision du porteur du 06/12/2026)

> Dépend de : mission 14c (`back-office-maquettes-v2-01M95XY3`, PR #42 empilée sur la #41). Source : carte des écrans
> `docs/maquettes-backoffice-v2/carte-ecrans.md` (écrans « manquants alors que les opérations existent ») et maquettes
> PC v2 (référence non normative). Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`).
> **Périmètre**, uniquement des opérations déjà au contrat :
> - plateforme : PLT-02 Partenaires (`listOperators`, `createOperator`), PLT-03 fiche d'un partenaire (`getOperator`,
>   `listPlatformContracts`), PLT-04 nouvelle version du contrat plateforme–partenaire
>   (`createPlatformContractVersion`, demande à deux, `202`), PLT-05 profils de législation (`listJurisdictionProfiles`,
>   `getJurisdictionProfile`), PLT-06 nouvelle version d'un profil (`createJurisdictionProfileVersion`, `202`) ;
>   PLT-01 réduit à la position de trésorerie (`getPlatformCashPosition`) si le porteur le retient ;
> - partenaire : OPE-02 Organisateurs (`listOrganizers`, `createOrganizer`), OPE-03 nouvel organisateur, OPE-04
>   fiche d'un organisateur (`getOrganizer`, `listOrganizerContracts`), OPE-05 nouvelle version du contrat
>   partenaire–organisateur (`createOrganizerContractVersion`, `202`), OPE-08 clés des bracelets (`listTagKeys`,
>   `getTagKey`, `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`, `listTagKeyJobs`, demandes à deux) ;
> - dans l'apparence de la 14c (coque, composants), entrées de la barre dégrisées par la carte des écrans.
> **Hors périmètre** : toute opération absente du contrat (PLT-07 redevance, PLT-08 jours ouvrés, PLT-09 identité et
> SMS, OPE-01 indicateurs, OPE-11 préférences, OPE-12 grand livre de l'app, journal d'audit) ; écrans organisateur
> (ORG) et clôture (missions suivantes). **Sécurité** : le relais du back-office n'accepte qu'une liste fermée
> d'opérations ; la mission l'étend aux opérations ci-dessus, chacune avec ses `x-roles` du contrat, et rien d'autre
> (écart à décrire, test qui échoue si la liste s'élargit au-delà) ; les écritures passent par `useWrite` et la
> réauthentification récente de la 14b ; aucune clé ni secret n'est affiché (clés des bracelets : métadonnées et
> état seulement). Fichiers à faire relire par une personne : liste du relais, écrans des clés des bracelets.

- [x] /spec-kitty.specify (06/12/2026, `back-office-prestataire-plateforme-01M96BW6`, `d1d759b9` ; DM : PLT-01 réduit à la trésorerie, `rules` des profils repris en lecture) Back-office, écrans du partenaire et de la plateforme (PLT-02 à PLT-06, OPE-02 à OPE-05,
  OPE-08) sur les opérations existantes du contrat, demandes à deux personnes pour les versions de contrat, les
  profils de législation et les clés des bracelets ; relais étendu à ces seules opérations.
- [x] /spec-kitty.plan (06/12/2026, `68daecdc` ; DM : premiers contrats et nouveau pays inclus ; relais +22, paramètre entier strict pour `key_index`) Même pile que la 14b et la 14c (`docs/08-pile-logicielle.md`) ; liste fermée du relais étendue
  avec test de borne ; `useWrite`, `WriteDialog`, réauthentification récente ; aucun ajout au contrat (C-001).
- [x] /spec-kitty.tasks (06/12/2026, `94093f78` ; 7 lots, 25 sous-tâches, `interfaces.md` commun)
- [x] spec-kitty next --agent claude --mission back-office-prestataire-plateforme-01M96BW6 (06/12/2026 ; 7 lots implémentés, lane finale lane-g `165e4daf`)
- [x] /spec-kitty.review --mission back-office-prestataire-plateforme-01M96BW6 (06/12/2026 ; 7 lots approuvés au 1er cycle ; ADR-319, OP-N256 à OP-N261 ; doc post-review `6c5c8448`)
- [x] /spec-kitty.accept --mission back-office-prestataire-plateforme-01M96BW6 (06/12/2026, `a5ca2a4a` ; matrice 18/18)
- [x] spec-kitty consolidate --mission back-office-prestataire-plateforme-01M96BW6 (06/12/2026, `9b1b66e3`, mission n° 18, sur `feat/back-office-prestataire` ; PR vers main après #41 et #42)

---

## Mission 14e — Back-office, cycle de l'événement de l'organisateur (décision du porteur du 06/12/2026)

> Dépend de : mission 14d (`back-office-prestataire-plateforme-01M96BW6`, PR #43 empilée sur la #42). Branche
> `feat/back-office-evenement`. Source : carte des écrans `docs/maquettes-backoffice-v2/carte-ecrans.md` et maquettes
> PC v2 (référence non normative). Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`).
> **Périmètre**, uniquement des opérations déjà au contrat :
> - ORG-01 « Nouvel événement » et ORG-02 assistant de création (`createEvent`) ;
> - ORG-03 vue d'ensemble de l'événement : conditions de clôture (`getEventStatusConditions`), chiffres clés à partir
>   des lectures existantes (`listEventSales`, `listAnomalies`, `listDevices`, `getEventRemainingBalances`), risque hors
>   ligne (`getEventOfflineRisk`) ;
> - ORG-04 réglages par onglets et ORG-20 réglages de l'app festivalier (`getResolvedEventConfig`, `updateEvent`) ;
> - ORG-05 politique hors ligne (`getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`,
>   `setDeviceOfflinePolicy`) ;
> - ORG-17 clôture (`listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`,
>   `transitionEventStatus`), demandes à deux là où le contrat les prévoit (`202`) ;
> - **exigence transversale du porteur** : partout où le back-office affiche un identifiant (anciens et nouveaux
>   écrans), le nom lisible de l'objet vient d'abord, concaténé à l'identifiant ; le nom n'est lu que par une opération
>   que le rôle a déjà le droit d'appeler, sinon l'identifiant reste seul.
> **Hors périmètre** : opérations absentes du contrat (audit, Mon compte, redevance, jours ouvrés, identité et SMS,
> indicateurs, grand livre de l'app, appels des stands, personnel bloqué) ; élargissement des droits (`x-roles` : SUP-03,
> SUP-04, MCH-06, MCH-08) ; écrans de la 14f. **Sécurité** : liste fermée du relais étendue aux seules opérations
> ci-dessus avec test de borne ; écritures par `useWrite` et réauthentification récente ; la résolution des noms
> n'ajoute aucun appel non autorisé et n'expose aucune donnée personnelle de plus. Fichiers à faire relire par une
> personne : liste du relais, écrans de clôture.

- [x] /spec-kitty.specify (06/12/2026, `back-office-cycle-evenement-01M96NC3`, `efcc769e` ; DM : « Nom · id abrégé », organisateur seul, chiffres de l'API seulement, aperçu puis confirmation à la clôture) Back-office, cycle de l'événement de l'organisateur (ORG-01, ORG-02, ORG-03, ORG-04, ORG-05,
  ORG-17, ORG-20) sur les opérations existantes du contrat, et noms lisibles devant les identifiants dans tout le
  back-office.
- [x] /spec-kitty.plan (06/12/2026, `5284e750` ; DM : noms des personnes si le rôle peut lister le personnel ; relais +14, 73 → 87) Même pile que la 14b à la 14d (`docs/08-pile-logicielle.md`) ; relais étendu avec test de borne ;
  `useWrite`, `WriteDialog`, réauthentification récente ; composant commun d'affichage « nom · identifiant » ; aucun
  ajout au contrat.
- [x] /spec-kitty.tasks (06/12/2026, `815cac5d` ; 9 lots, 39 sous-tâches, `interfaces.md` commun, fiche `docs/passation-bo14e/`)
- [ ] spec-kitty next --agent claude --mission back-office-cycle-evenement-01M96NC3
- [ ] /spec-kitty.review --mission back-office-cycle-evenement-01M96NC3
- [ ] /spec-kitty.accept --mission back-office-cycle-evenement-01M96NC3
- [ ] spec-kitty consolidate --mission back-office-cycle-evenement-01M96NC3

---

## Mission 14f — Back-office, mise en place et argent (décision du porteur du 06/12/2026, après la 14e)

> Dépend de : mission 14e. Même source et mêmes règles que la 14e. **Périmètre**, opérations déjà au contrat :
> ORG-06 et ORG-07 commerçants (`listMerchants`, `listParticipations`, `createMerchant`, `createParticipation`) ; ORG-08
> points de vente et catalogue (`listPointsOfSale`, `createPointOfSale`, `getCatalog`, `createCatalogItem`) ; ORG-09 et
> ORG-10 enrôlement des terminaux (`createDeviceEnrollmentCode`, `listDeviceEnrollmentCodes`) ; ORG-11 et ORG-12
> personnel (`listUsers`, `createUser`, `grantRole`, `revokeRole`) ; ORG-13 lots de bracelets (`listMediaBatches`,
> `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory`) ; ORG-16 détail d'une anomalie
> (`classifyAnomaly`) ; ORG-18 et OPE-09 actions sur les versements (`requestPayoutBatch`, `confirmPayout`,
> `exportPayoutBatch`, `listPayoutEntitlements`, `listPayouts`) ; ORG-19 relevés (`getPartyStatement`,
> `exportAccounting`) ; SUP-09 fermeture d'une session de caisse (`closeCashSession`) ; MCH-04 et MCH-05 vendeurs
> (`listVendors`, `createVendor`, `setVendorStatus`, `setVendorPin`) ; COM-04 onglets et filtres, COM-05 talon à deux
> signatures. **Hors périmètre et sécurité** : comme la 14e ; codes d'activation et PIN jamais journalisés ni gardés
> dans le navigateur au-delà de leur affichage unique.
>
> **Élargie le 07/12/2026 (décision du porteur) aux écrans restants du partenaire** : OPE-07 réglages des événements
> (clés du partenaire d'`updateEvent`, un envoi par rôle comme la 14e §3 bis), OPE-06 mode de l'app festivalier, et,
> **avec ajouts rétrocompatibles au contrat** (`openapi.yaml`, API, `x-roles`, `contract-baseline.json` avec la décision
> du porteur, garde `tools/contract-stability`) : OPE-01 tableau de bord du partenaire (indicateurs à définir au
> specify), OPE-11 préférences (compte d'envoi des e-mails), OPE-12 grand livre de l'app (lecture). Droits nouveaux :
> `OPERATOR_ADMIN` seulement sauf décision contraire ; migrations éventuelles par la série numérotée. Avant la PR :
> `check.mjs`, `check-baseline-decision.mjs`, tests `x-roles`, `gen:roles` et Jest du back-office.

- [x] /spec-kitty.specify (07/12/2026, `back-office-mise-en-place-argent-01M984P6`, branche `feat/back-office-mise-en-place`) Back-office, mise en place et argent (ORG-06 à ORG-13, ORG-16, ORG-18, ORG-19, OPE-09,
  SUP-09, MCH-04, MCH-05, COM-04, COM-05) sur les opérations existantes du contrat, et écrans restants du partenaire
  (OPE-06, OPE-07 ; OPE-01, OPE-11, OPE-12 avec ajouts rétrocompatibles au contrat et à l'API).
- [x] /spec-kitty.plan (07/12/2026, plan `92cf67184`, artefacts `0681d28a2` ; 6 DM au plan dont 4 après lecture du code : mot de passe SMTP par anneau de clés `SMTP_KEYRING` au lieu du KMS (écart accepté, DM `01M985VDHS3K4H731M0WV60XRA`), grand livre de l'app réduit à l'existant, `customer_app_mode` ajouté au niveau du partenaire (NONE seul en production), indicateurs approchés du tableau de bord ; relais 88 → 119)
- [x] /spec-kitty.tasks (07/12/2026, `49d33653e`, 13 lots : contrat, mode de l'app, chaîne API WP03→WP05, relais, 6 lots d'écrans, consignation ; interfaces et fiche commune `docs/passation-bo14f/`)
- [x] spec-kitty next --agent claude --mission <slug 14f> (07/12/2026, 13 lots implémentés ; garde de réauthentification côté API ajoutée en WP05 sur décision du porteur)
- [x] /spec-kitty.review --mission <slug 14f> (07/12/2026, 13 lots approuvés par des relecteurs distincts ; addendum doc `13444b106`)
- [x] /spec-kitty.accept --mission <slug 14f> (07/12/2026, `248cc2226`, matrice pass, 19 critères, 10 invariants)
- [x] spec-kitty consolidate --mission <slug 14f> (07/12/2026, squash `09f843eb7` sur `feat/back-office-mise-en-place`, 3e essai ; PR vers main à venir)

---

## Mission 14g — Back-office, restes servables sur l'existant (autonomie accordée par le porteur le 07/12/2026)

> Dépend de : mission 14f (PR #46, qui contient la #45). Branche `feat/back-office-restes`. Source : carte des écrans
> (`apps/back-office/src/lib/nav/screen-map.json`, `docs/maquettes-backoffice-v2/carte-ecrans.md`) et maquettes v2.1.
> Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`). Le porteur a demandé le 07/12/2026 d'avancer seul
> sur la complétude du back-office : ce lot ne prend que ce qui ne demande **aucune décision** de sa part.
> **Périmètre**, uniquement des opérations déjà au contrat et des droits déjà accordés :
> - MCH-02 ventes : filtres de l'API (`from`, `to`, `pos_id`, `vendor_id`, `status` de `listEventSales`) et export CSV
>   des ventes chargées, pour les rôles qui atteignent déjà la liste (organisateur, partenaire, superviseur) ;
> - MCH-03 détail d'une vente : lignes et vendeur tels que `getSale` les rend ;
> - ORG-03 vue d'ensemble : graphique des ventes et carte « À traiter » à partir des lectures déjà appelées ;
> - ORG-15 anomalies : chiffres clés de l'en-tête (ouvertes, résolues) par les filtres de `listAnomalies` ;
> - ORG-01 mes événements : chiffres clés par statut et rappel de l'étape suivante (`getEventStatusConditions`) ;
> - COM-05 détail d'une demande : blocs « conditions au moment de la demande » et « ce qui se passera » à partir de
>   `getApprovalRequest`, si l'opération porte ces informations (sinon écart consigné, sans ajout au contrat).
> **Hors périmètre** (décisions du porteur, listées à part) : écrans du commerçant sans `listEvents` (MCH-01, MCH-02 en
> impasse, MCH-06 à MCH-08), superviseur (SUP-01 à SUP-08, droits `x-roles`), audit (COM-06), Mon compte (COM-07),
> plateforme (PLT-01, PLT-07 à PLT-09), ajouts au contrat. **Sécurité** : aucune opération nouvelle au relais sauf
> lecture déjà permise au rôle, avec test de borne ; l'export CSV ne sort que ce que l'écran affiche, sans identifiant
> de festivalier ni donnée de paiement ; aucune écriture nouvelle.

- [x] /spec-kitty.specify (07/12/2026, `back-office-restes-servables-01M993VC`, `9adb0cc4e` ; découverte réduite, aucune DM) Back-office, restes servables sur l'existant (MCH-02, MCH-03, ORG-03, ORG-15, ORG-01,
  COM-05) : opérations et droits existants seulement, aucun ajout au contrat.
- [x] /spec-kitty.plan (07/12/2026 ; aucune DM, aucun écart de sécurité ; relais, contrat et droits inchangés) Même pile que la 14b à la 14f (`docs/08-pile-logicielle.md`) ; relais inchangé sauf lecture déjà
  permise ; export CSV côté navigateur, sans donnée personnelle de festivalier.
- [x] /spec-kitty.tasks (08/12/2026, `5ea8472a1` ; 5 lots : aides, ventes, événement, anomalies et demandes, carte ; fiche `docs/passation-bo14g/`)
- [x] spec-kitty next --agent claude --mission back-office-restes-servables-01M993VC (08/12/2026 ; 5 lots, relecteurs distincts, 1 correctif d'intégration `deec85707`)
- [x] /spec-kitty.review --mission back-office-restes-servables-01M993VC (08/12/2026 ; WP01 à WP05 approuvés, aucun bloquant)
- [x] /spec-kitty.accept --mission back-office-restes-servables-01M993VC (08/12/2026, `300c5b1da` ; matrice 25/25, NFR-002 mesuré en vrai)
- [x] spec-kitty consolidate --mission back-office-restes-servables-01M993VC (08/12/2026, squash `9af9cdd43`, n° 21, 1er essai)

---

## Mission 14h — Back-office, lectures et droits pour les écrans manquants (décision du porteur du 08/12/2026)

> Dépend de : mission 14g (PR #47, fusionnée). Branche `feat/back-office-ajouts-contrat`, PR vers `main`. Décisions
> du porteur du 08/12/2026 ; découpage décidé au specify : les domaines neufs avec écritures partent en **14i**.
> **Périmètre** (ajouts rétrocompatibles au contrat, un seul élargissement de droit) :
> - **Commerçant** (MCH-01, MCH-02, MCH-07) : lecture dédiée des événements où il participe (type `listMerchantEvents`),
>   tableau de bord tiré de ses ventes, ventes et relevés par événement.
> - **Superviseur** (SUP-01 sans les appels, SUP-03, SUP-04, SUP-07) : `listDevices` et `getDevice` en lecture,
>   bornées à l'événement de son rôle (`x-roles` + test de borne) ; vendeurs bloqués de son événement en **lecture
>   seule** (le déblocage reste au commerçant ou au partenaire, DM du 08/12/2026).
> - **Journal d'audit** (COM-06) : lecture paginée et filtrée, export CSV ; plateforme partout, partenaire sur son
>   périmètre ; valeurs avant et après affichées.
> - **Mon compte** (COM-07) : profil et rôles ; mot de passe, double authentification et sessions par la console de
>   compte Keycloak (aucun ajout au contrat).
> - **Plateforme** (PLT-09) : réglages d'identité en lecture, sans secret ; le compte SMS par partenaire n'existe pas
>   en base (manque nommé).
> **Hors périmètre** : mission 14i ; MCH-06, MCH-08, SUP-08 (à reposer au porteur). **Sécurité** : chaque lecture
> nouvelle a sa politique de tenant et son test de borne ; aucun secret ; relecture humaine des droits de la base.

- [x] /spec-kitty.specify (08/12/2026, `back-office-ajouts-contrat-01M99TK8` ; 4 DM résolues : découpage 14h/14i, appels par le terminal, superviseur en lecture seule sur les vendeurs bloqués, redevance en suivi sans effet comptable)
- [x] /spec-kitty.plan (08/12/2026, `2ceb96499`, artefacts `08c4188d8` ; DM : plateforme limitée à ses lignes d'audit ; aucune migration) Même pile que la 14b à la 14g ; migrations additives, `x-roles` et tests de borne ; contrat
  rétrocompatible (`tools/contract-stability`).
- [x] /spec-kitty.tasks (08/12/2026, `3b37bc311` ; 9 lots, 38 sous-tâches, lanes a à i ; interfaces et fiche `9b1efd07e`)
- [x] spec-kitty next --agent claude --mission back-office-ajouts-contrat-01M99TK8 (08/12/2026 : 9 lots implémentés, analyse `d7e32c639`)
- [x] /spec-kitty.review --mission back-office-ajouts-contrat-01M99TK8 (08/12/2026 : 9 lots approuvés par des relecteurs distincts ; addendum post-review `e1cf26b80`)
- [x] /spec-kitty.accept --mission back-office-ajouts-contrat-01M99TK8 (08/12/2026, `8e6e8fc4b`)
- [x] spec-kitty consolidate --mission back-office-ajouts-contrat-01M99TK8 (08/12/2026, squash `2074b5241` sur feat/back-office-ajouts-contrat ; PR #48 vers main ouverte le 08/12/2026, relecture humaine OP-N289 avant fusion)

---

## Mission 14i — Back-office, domaines neufs avec écritures : appels des stands, redevance, jours fermés (décision du porteur du 08/12/2026)

> Dépend de : mission 14h. Découpée de la 14h au specify du 08/12/2026. Ajouts rétrocompatibles au contrat,
> migrations additives, écritures avec réauthentification et audit.
> **Périmètre** :
> - **Appels des stands** (SUP-01, SUP-02) : une opération du **terminal** enregistre l'appel (motif court, stand,
>   terminal) ; le superviseur de l'événement le voit, le prend en charge et le clôt au back-office. Le bouton de
>   l'app terminal relève de la mission 12.
> - **Redevance** (PLT-07) : **suivi sans effet comptable** — une ligne par partenaire, devise et période calculée
>   depuis les écritures de redevance ; la plateforme la valide ou la bloque (motif obligatoire, réauthentification,
>   audit, une seule personne) ; aucune écriture d'argent, le paiement reste hors système.
> - **Jours fermés** (PLT-08) : table par pays et trois opérations `PLATFORM_ADMIN` (lister, ajouter, retirer ; fixe
>   ou à date variable), **sans effet sur les dates de versement** (branchement consigné pour la mission F).
> **Sécurité** : `x-roles` et politique de tenant par opération ; le terminal n'écrit que pour son propre stand ;
> test de borne ; relecture humaine des droits de la base.

- [x] /spec-kitty.specify (08/12/2026, `back-office-appels-redevance-01M9ATR7`, `b9d34ae34` ; 5 DM : cycle complet de la redevance avec contestation, une ligne par événement clôturé, le terminal appelle/lit/annule, jours fermés par pays, contestation avant paiement à délai réglable) Back-office, appels des stands (terminal puis superviseur), suivi de la redevance (valider
  ou bloquer, sans effet comptable), jours fermés par pays (sans effet sur les versements).
- [x] /spec-kitty.plan (08/12/2026, `10e363074` ; 4 DM : ligne séparée de `payout` rapprochée en F, première écriture du superviseur avec son nom au terminal, délai = durée maximale de contestation en table dédiée, naissance au `CLOSED` ; 19 opérations, migrations 0112-0114, ADR-328)
- [x] /spec-kitty.tasks (08/12/2026, `d7ee537a3` ; 9 lots, 42 sous-tâches, lanes a à i ; contrat validé par le porteur, DM `01M9AY8MW90Y7ZWDY4995H2V4Y`)
- [ ] spec-kitty next --agent claude --mission <slug-14i>
- [ ] /spec-kitty.review --mission <slug-14i>
- [ ] /spec-kitty.accept --mission <slug-14i>
- [ ] spec-kitty consolidate --mission <slug-14i>

---

## Mission 14j — Back-office, thème clair ou sombre (demande du porteur du 08/12/2026)

> Dépend de : mission 14h (même branche `feat/back-office-ajouts-contrat`, ajoutée à la PR #48). Lot léger hors des
> rituels Spec Kitty (missions de correction accélérées, 02/12/2026), front seul.
> **Périmètre** : préférence `système | clair | sombre` (défaut : système) dans Mon compte, section « Apparence »
> (absente de la maquette COM-07, dessinée ici) ; `data-theme` posé par le serveur depuis un cookie, thème système par
> `prefers-color-scheme` en CSS pur (aucun script, CSP inchangée) ; jetons sombres de `tokens.json` ; aucune couleur
> codée en dur ne doit rester claire en sombre ; QR sur fond blanc ; libellés fr, en, es, it, pt.
> **Sécurité** : cookie non sensible (`SameSite=Lax`, `Path=/`, valeur dans une liste fermée, toute autre valeur
> ignorée) ; aucun ajout au contrat ; CSP inchangée (test existant).

- [ ] Implémentation (sous-agent) : jetons sombres, lecture du cookie dans le gabarit racine, section Apparence, i18n
- [ ] Relecture par un agent distinct, contraste des deux thèmes, captures clair et sombre
- [ ] Ajout à la PR #48 (un seul push avec le correctif de la CI)

---

## Mission 14k — Back-office, finition : écrans des opérations déjà servies, cinq langues, listes de choix (14k et 14l fusionnées par le porteur le 09/12/2026)

> Dépend de : 14h et 14i dans `main` (PR #48, #49, 09/12/2026) ; PR #50 (cliquet des traductions). Ancienne
> mission 14l absorbée : une seule mission, une seule branche, une seule PR. Mission `back-office-finition-01M9DCFY`,
> branche `feat/back-office-finition` (specify `f2832d3e8`, 09/12/2026).
> **Contrat élargi au plan (décision du porteur du 09/12/2026, DM `01M9DD8DCXEVPTDNM68BQWG8GN`)** : quatre opérations
> ajoutées pour les écrans sans lecture : `listPlatformAdmins` et `revokePlatformAdmin` (`PLATFORM_ADMIN` ; retrait
> avec réauthentification, refus sur soi et sur le dernier administrateur), `listKycVerifications` (`OPERATOR_ADMIN` de
> son partenaire, `ORGANIZER_ADMIN` d'un événement de son organisateur ; champs du schéma existant, 4 derniers
> caractères de la pièce seulement), `listCashDeposits` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, grand livre de leur
> portée). Élargissement de lecture accepté (règle 1) : OP + ADR + tests de borne par le lot du contrat. Décisions du
> specify : listes d'audit générées du code, copie du catalogue des réglages tenue par un test, traductions relues par
> un agent (relecture native en point ouvert), configurations PSP distinguées par les champs existants ;
> `@axe-core/playwright` en dépendance de développement (DM `01M9DDQSB634H728VW9ED8KWXX`).
>
> **A. Écrans des opérations déjà servies** (ex-14k, inventaire du 08/12/2026, `docs/maquettes-backoffice-v2/carte-ecrans.md`) :
> PLT-10 (`grantRole`, `revokeRole` à la portée plateforme), PLT-11 (`getDeskDebt`, `requestDeskDebtWriteoff`), OPE-13,
> OPE-15 et ORG-21 (identifications des clients), OPE-16 et ORG-22 (rapprochement), OPE-17 (règles de frais), ORG-23
> (dépôts d'espèces en banque), SUP-10 (portefeuille d'un festivalier) ; SUP-04 : `waiveSeqGap` et
> `importDeviceJournal` au détail d'un terminal. Maquettes HTML et PNG dans `docs/maquettes-backoffice-v2/`.
> Ajout du porteur du 09/12/2026 : **choix de la configuration PSP de l'événement** (`getEventPspSelections`,
> `setEventPspSelection`, `ORGANIZER_ADMIN` ; deux personnes pendant `LIVE`, ADR-74) : opérations servies sans aucun
> écran, si bien que seule la configuration par défaut de l'organisateur sert aujourd'hui. Par moyen (Wave, Orange
> Money, carte) : configuration choisie ou « par défaut », liste limitée aux configurations `ACTIVE` du même
> organisateur dont le titulaire est le détenteur des fonds de l'événement ; explication du parcours (création et
> activation à deux par le partenaire, une seule par défaut, jamais de modification en place).
> **Distinguer les configurations PSP** (demande du porteur du 09/12/2026) : la liste montre aujourd'hui deux « Wave »
> actives identiques (moyen, fournisseur, statut, version, date). Afficher, sans ajout au contrat, ce qui les distingue
> déjà : titulaire des fonds par son nom (`holder_party_id`), nom de la référence du secret (dernier segment de
> `psp/<uuid>/<nom>`, rendu au seul `OPERATOR_ADMIN`), auteur et approbateur par leur nom, date de création, fin de
> validité, identifiant court ; un libellé libre saisi à la création serait un ajout au contrat (décision du porteur).
> **Hors périmètre** : OPE-14 (`requestWalletUnblock` réservée à `ORGANIZER_ADMIN` au contrat, contre la SPEC 2.0
> §3.4 : à trancher par le porteur) ; COM-08 notifications (aucune opération) ; MCH-06, MCH-08, SUP-08 (OP-N288).
>
> **B. Cinq langues complètes et listes de choix** (ex-14l, inventaire du 08/12/2026) :
> - **Langues** : es, it, pt à 6 % (`npm run i18n:status`) ; 35 fonctionnalités, 1 911 clés par langue (23 sans
>   fichier, 12 à fichiers vides `{}`) ; 78 libellés de menu fr/en seulement (`screen-map.json`) ; 3 énumérations
>   affichées brutes ; ~22 chaînes serveur (pages d'authentification, titres du BFF) ; 88 codes `ProblemCode` sur 101
>   sans message (`errors.*.json`) ; `fieldErrors[].message` de l'API en fr pour es/it/pt (traduire par code et pointeur).
>   Dates et montants : déjà à la locale. Fin : `i18n:status --strict` en CI.
>   **Cliquet posé le 09/12/2026** : la dette (1 888 clés par langue) est figée dans
>   `apps/back-office/scripts/i18n-dette.json` ; toute clé nouvelle non traduite fait échouer le jest du back-office.
>   La 14k traduit, solde (`npm run i18n:status -w @cashless/back-office -- --solder`), supprime le fichier vide et
>   passe es, it, pt dans `REQUIRED` (`scripts/i18n-lib.cjs`). Hors cliquet : libellés du menu (`screen-map.json`),
>   énumérations, pages serveur, messages d'erreur de l'API.
> - **Listes** : composant `Select` partagé (`src/components/ui`), pays ISO 3166 (5 champs, `Intl.DisplayNames`),
>   devise ISO 4217 (1), fuseau IANA (1), clé de réglage (1), identifiants tirés des lectures existantes (14 :
>   `listEvents`, `listOrganizers`, `listMerchants`, `listJurisdictionProfiles`, `listOrganizerContracts`,
>   `listMediaBatches`, `listParticipations` + `listPointsOfSale`, `listUsers`, `listAnomalies`, `listEventSales`) ;
>   restaient libres au 08/12 : révocation KYC sans liste, `issuer`, `source` (à justifier dans l'inventaire D) ;
>   filtres d'audit : voir C (demande du porteur du 09/12/2026).
>
> **C. Journal d'audit (COM-06), demandes du porteur du 09/12/2026** :
> - **Détail d'une ligne** : aujourd'hui une balise `<details>` dépliée DANS la cellule du tableau
>   (`features/audit/audit-screen.tsx`, `Detail`), avant et après en JSON brut dans une colonne étroite : peu visible.
>   L'afficher autrement : bouton « Voir » qui ouvre un panneau latéral (ou une boîte de dialogue), comparaison champ
>   par champ de l'avant et de l'après avec les champs modifiés mis en évidence, approbateur, demande et identifiant
>   de la ligne lisibles ; texte échappé par React (jamais de HTML), rien de caché.
> - **Filtres en listes de choix** : acteur (personnes tirées de `listUsers`), action et type d'objet (le contrat ne
>   les énumère pas : décision du porteur au specify entre une liste générée depuis les codes réellement écrits par
>   l'API et la base, tenue par un test, ou une lecture ajoutée au contrat, soumise au porteur avant tout code),
>   objet (recherche par nom selon le type choisi), dates par sélecteur de date.
>
> **E. Formulaire des configurations (versions plateforme, partenaire, organisateur), demande du porteur du
> 09/12/2026** : aujourd'hui clé, type et valeur saisis à la main (`features/config/settings-table.tsx`) alors que l'API
> n'accepte que les clés de son catalogue (`apps/api/src/configuration/settings-catalog.ts` : `spend_order`,
> `psp_fee_bearer`, `cash_refund_single_max_cap`, `customer_app_mode`, `wallet_scope`) et refuse toute autre
> (`catalog.unknown_key`). Formulaire guidé : la clé se choisit dans la liste des clés admises AU NIVEAU affiché, avec
> son libellé et une phrase d'aide dans les cinq langues ; le type n'est plus demandé (il vient du catalogue) ; la
> valeur se saisit selon le type (liste pour une énumération, cases pour un ensemble, montant dans la devise avec ses
> décimales, nombre avec ses bornes, interrupteur pour un booléen) ; le défaut, la valeur héritée du niveau supérieur et
> le plafond (`cappedBy`) sont affichés ; une valeur interdite en production (`customer_app_mode` ≠ `NONE`) est signalée.
> Source du catalogue côté back-office : décision du porteur au specify entre une copie tenue par un test qui la compare
> au catalogue de l'API, ou une lecture ajoutée au contrat (soumise au porteur avant tout code).
>
> **D. Tous les autres champs** (demande du porteur du 09/12/2026) : inventaire complet, écran par écran, des champs
> texte dont la valeur appartient à un ensemble connu (énumération du contrat, référentiel ISO, identifiant tiré d'une
> lecture existante, filtre) ; chacun devient une liste de choix, ou est justifié dans l'inventaire s'il reste libre.
> Inventaire tenu dans la mission et relu par un agent distinct ; un test empêche de réintroduire un champ texte libre
> sur un paramètre `enum` du contrat.
>
> **Sécurité** : aucun ajout au contrat ni élargissement de `x-roles` au-delà des quatre lectures décidées au plan ; une liste ne montre
> que ce que la lecture rend au rôle (aucun droit nouveau) ; écritures avec réauthentification et approbation à deux
> là où le contrat les exige ; aucune donnée personnelle de festivalier au-delà de ce que l'opération rend ;
> traductions sans HTML.

- [x] /spec-kitty.specify Back-office, finition : pages des écrans v2.1 dont les opérations existent (PLT-10, PLT-11,
  OPE-13, OPE-15, OPE-16, OPE-17, ORG-21, ORG-22, ORG-23, SUP-10), actions du détail d'un terminal (SUP-04) et
  choix de la configuration PSP de l'événement ; cinq
  langues complètes (écrans, menu, énumérations, pages serveur, messages par code d'erreur ; dette
  `i18n-dette.json` vidée, es, it, pt obligatoires) ; journal d'audit : détail en panneau lisible et filtres en
  listes ; formulaire des configurations guidé par le catalogue des réglages ; tout champ à valeur connue en
  liste de choix (inventaire complet), front seul. (fait le 09/12/2026, `f2832d3e8`)
- [x] /spec-kitty.plan (09/12/2026 : contrat élargi de quatre lectures, voir ci-dessus)
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission back-office-finition-01M9DCFY
- [ ] /spec-kitty.review --mission back-office-finition-01M9DCFY
- [ ] /spec-kitty.accept --mission back-office-finition-01M9DCFY
- [ ] spec-kitty consolidate --mission back-office-finition-01M9DCFY

> **Reports de la 14k à la consolidation (règle 3, 09/12/2026)** : ADR-330 et OP-N297 (lectures élargies, tests de
> borne : isolement et `x-roles`, base de stabilité du contrat) ; OP-N298 (relecture native es, it, pt : mission 13) ;
> OP-N299 (relecture humaine) ; ADR-331 et OP-N300 (plafond du relais à 256 Kio pour `importDeviceJournal`, test
> `apps/back-office/test/server/bff/route-write.test.ts` : mission 13) ; OP-N301 (devise du plafond de remboursement en
> espèces au niveau partenaire : aucune source au contrat). Limite fonctionnelle de WP09 : numéro manquant saisi à la
> main par le superviseur (gardée par le porteur). `limit` hors plage : `400` gardé, description du contrat alignée
> (09/12/2026). **WP20** (cohérence écrans et règles de l'API, hors runtime, décision du porteur du 09/12/2026) : audit
> fait, corrections après consolidation, relecture distincte ; voir `docs/passation-bo14k/wp20-coherence-droits.md`.
> **Fichiers à faire relire par une personne (règle 4)** : WP03 migration `0115_backoffice_finition.sql`,
> `post-roles.sql` § 21, `platform-admins.service.ts` ; WP04 `kyc-list.service.ts`, `cash-deposit-list.service.ts` et
> leurs contrôleurs ; WP05 `create-admin-dialog.tsx`, `revoke-admin-dialog.tsx` ; WP06 `grantRole`
> (`operator-admins-screen.tsx`) ; WP07 `features/identity-checks/*`, `features/cash-deposits/amount.ts` ; WP09 plafond
> 256 Kio ; WP13 `app/api/bff/[operation]/route.ts`, `app/auth/reauth/done/route.ts` ; WP15 `kyc-form.tsx`,
> `email-settings-form.tsx`.

---

## Mission 14m — Back-office, écrans manquants et partiels restants (décisions du porteur du 09/12/2026)

> Dépend de : 14k (acceptée le 10/12/2026 ; branche partie de la 14k, main fusionné après la PR #52). Slug à reporter au specify. Reprend les écrans laissés « à
> reposer au porteur » (OP-N288) et les partiels de la carte des écrans. Restent rattachés ailleurs : OPE-12 (mission
> H), COM-06 lecture croisée de l'audit (mission P), ORG-12 code d'activation (mission E).
>
> **Règles du porteur (CLAUDE.md, 13/10/2026), à rappeler à chaque lot** : (1) tout écart qui affaiblit la sécurité est
> soumis au porteur AVANT d'être codé ; (2) aucun faux en production ; (3) tout écart accepté a une entrée dans
> `docs/POINTS_OUVERTS.md`, un ADR dans `docs/DECISIONS_ADR.md`, un test qui échoue si la limite s'élargit, et un report
> ici et dans `PRD.md` ; (4) la revue post-fusion liste les écarts ouverts et signale les fichiers à faire relire par
> une personne (droits de la base, `x-roles`, cryptographie).
>
> **Écarts acceptés au cadrage (règle 1)** : (a) OPE-14, nouveau droit de `OPERATOR_ADMIN` sur un portefeuille contesté
> (déblocage à deux, `ORGANIZER_ADMIN` le perd) : ADR, OP si limite, test de non-élargissement (seul `OPERATOR_ADMIN`,
> seconde personne obligatoire), SPEC ou contrat corrigé ; (b) MCH-07, lecture élargie à `MERCHANT_ADMIN` des seuls
> versements dont il est bénéficiaire : ADR et test d'isolement ; (c) MCH-08, si une lecture limitée à son commerce est
> ajoutée : écart de lecture consigné. Tout autre écart : au porteur avant code.
>
> **Hérité de la 14k (revue post-fusion du 10/12/2026)** : OP-N302, règles de l'API recopiées par l'écran (WP20) sans
> test de dérive (`approvals/action-roles.ts`, droits à versement sur une page) ; tout nouvel écran qui masque une
> action selon une règle de l'API la prend dans la même source et ajoute le test de dérive. Dialogues modaux :
> `useModalFocus` (`components/ui/use-modal-focus.ts`) ou `WriteDialog`, jamais un dialogue sans piège de focus.
>
> **1. COM-08 Notifications** : rappels de clôture et escalades seulement (maquette v2.1). Canal : back-office (cloche,
> liste, lu ou non lu par personne), plus e-mail et SMS. Opérations à ajouter au contrat (lecture des notifications de
> la personne, marquage lu). E-mail par les réglages d'e-mail du partenaire existants ; SMS selon le compte SMS par
> partenaire (PLT-09, OP-N287). Au specify : quelles escalades, destinataires, préférences par personne, données
> personnelles envoyées (minimum).
> **2. OPE-14 Portefeuilles de l'app bloqués** : déblocage par `OPERATOR_ADMIN`, à deux personnes (demande puis
> approbation distincte) ; `ORGANIZER_ADMIN` perd ce droit. Contradiction contrat (`ORGANIZER_ADMIN`, qui prime selon
> SPEC §0.3) / SPEC 2.0 §3.4 (`OPERATOR_ADMIN`) tranchée par le porteur.
> **3. SUP-08 Annulation hors délai** : le stand demande l'annulation sur le terminal après le délai ; le superviseur voit
> la file et valide ou refuse au back-office ; validation = écriture `REVERSAL` liée à la vente (G4, inverse exact).
> Opérations à ajouter (demande côté terminal, liste et décision côté back-office) ; au specify : délai, qui demande,
> effet hors ligne, refus.
> **4. MCH-06 Catalogue du commerçant** : opérations existantes, aucun droit nouveau ; lecture ; ajout et modification
> si l'organisateur a activé `merchant_manages`, sinon lecture seule (« catalogue géré par l'organisateur »).
> **5. MCH-08 Administrateurs du commerçant** : liste seule, l'organisateur gère ; aucun droit d'écriture nouveau ;
> lecture limitée à son commerce possible (écart de lecture à consigner).
> **6. MCH-07 Versements du commerçant** : `MERCHANT_ADMIN` lit les versements dont il est bénéficiaire (montant,
> statut, date), jamais ceux des autres.
> **7. Partiels** : PLT-09 compte SMS par partenaire (OP-N287, requis aussi par COM-08) ; PLT-01 agrégats de la vue
> plateforme (contrôles en cours, redevance : lecture agrégée à ajouter) ; ORG-15 tuile du solde du compte d'attente
> des anomalies (lecture à ajouter).
> **8. Back-office complet (décision du porteur du 10/12/2026)** : aussi COM-06 (lecture croisée de l'audit, part écran
> de P), OPE-12 (liaisons et remboursements de l'app, part écran de H), ORG-12 (code d'activation du caissier, part
> écran de E), avec la seule partie serveur nécessaire à ces écrans ; le reste de E, H, P reste dans ces missions.
> Écarts de sécurité possibles (accès de la plateforme, connexion du personnel) : au porteur au specify.
> **9. Restes de la 14k** : OP-N302 (test de dérive, pagination des droits à versement), pagination des configurations
> de paiement actives, inventaire des champs étendu, piège de focus imposé à tous les dialogues.
>
> **Contraintes communes** : contrat élargi (ajouts rétrocompatibles, `contract-baseline.json` avec décision du
> porteur, `x-roles`), cinq langues sans dette (aucun fichier de dette depuis la 14k), listes de choix, inventaire des champs,
> accessibilité axe ; tout autre écart de sécurité soumis au porteur avant code.

> **Consigné par WP15 (10/12/2026, règle 3)** : écarts **OP-N303 à OP-N312** (ADR-332 à ADR-339, WP01 : OP-N303 SUP-08,
> OP-N304 OPE-14, OP-N305 et OP-N308 `notifier` et SMS, OP-N306 et OP-N307 compte SMS, OP-N309 audit, OP-N310 lectures,
> OP-N311 code du caissier, OP-N312 livraison) et **OP-N313 à OP-N315** (ADR-340) ; tests de borne cités dans chaque ADR et vérifiés par
> `apps/api/test/integration/invariants-cloture/consignation-14m.spec.ts`. **Point ouvert bloquant pour la production
> (OP-N313)** : aucun adaptateur SMS réel, donc tout processus qui charge `SmsModule` (le `notifier` et l'API publique)
> refuse de démarrer en production. Décisions : SUP-08 par une seule personne du personnel réauthentifiée (09/12, OP-N303,
> ADR-333) ; OPE-14 à deux `OPERATOR_ADMIN` (OP-N304, ADR-334). Limites : livraison « au moins une fois » (OP-N312), lien
> vers l'écran des notifications et langue `fr` seule (OP-N315), SELECT de `secret_sealed` non restreint et essai SMS sous
> verrou de ligne (OP-N314). Renforcements faits, sans dette : mot de passe géré de `cashless_notifier`, migration `0121`,
> empreinte du code du caissier liée à la personne. Variables de déploiement nouvelles : `CASHIER_CODE_HMAC_KEY`,
> `CASHLESS_NOTIFIER_PASSWORD`, `DATABASE_URL_NOTIFIER`, `NOTIFIER_BACKOFFICE_URL` (`docs/SERVICES-EXTERNES.md` § 2.24,
> `.github/CI.md`).

- [x] /spec-kitty.specify (10/12/2026, `back-office-ecrans-restants-01M9EW0F`, branche `feat/back-office-ecrans-restants`, points 8 et 9 ajoutés) Back-office, écrans manquants et partiels restants : (1) COM-08 Notifications, rappels de
  clôture et escalades seulement, cloche du back-office (liste, lu ou non lu par personne) plus e-mail et SMS, deux
  opérations au contrat (lecture des notifications de la personne, marquage lu), e-mail par les réglages d'e-mail du
  partenaire, SMS par le compte SMS par partenaire (PLT-09, OP-N287) ; à préciser : quelles escalades, destinataires,
  préférences par personne, données personnelles envoyées (minimum) ; (2) OPE-14 portefeuilles de l'app bloqués :
  déblocage par `OPERATOR_ADMIN` à deux personnes (demande puis approbation distincte), `ORGANIZER_ADMIN` perd ce droit,
  contradiction contrat / SPEC 2.0 §3.4 tranchée par le porteur, écart de sécurité accepté : ADR, point ouvert si une
  limite subsiste, test de non-élargissement, correction de la SPEC ou du contrat ; (3) SUP-08 annulation hors délai :
  le stand demande sur le terminal après le délai, le superviseur voit la file et valide ou refuse au back-office,
  validation = `REVERSAL` lié à la vente (G4, inverse exact), opérations à ajouter ; à préciser : délai, qui demande,
  effet hors ligne, refus ; (4) MCH-06 catalogue du commerçant : opérations existantes, lecture, ajout et modification
  si `merchant_manages`, sinon lecture seule « catalogue géré par l'organisateur » ; (5) MCH-08 administrateurs du
  commerçant : liste seule, aucun droit d'écriture nouveau, lecture limitée à son commerce éventuelle (écart de lecture
  à consigner) ; (6) MCH-07 versements du commerçant : `MERCHANT_ADMIN` lit les versements dont il est bénéficiaire
  (montant, statut, date), jamais ceux des autres, ADR et test d'isolement ; (7) partiels : PLT-09 compte SMS par
  partenaire, PLT-01 agrégats de la vue plateforme (contrôles en cours, redevance), ORG-15 tuile du solde du compte
  d'attente des anomalies. Contraintes : contrat élargi par ajouts rétrocompatibles (`contract-baseline.json` avec
  décision du porteur, `x-roles`), cinq langues sans dette, listes de choix, inventaire des champs, accessibilité axe,
  tout autre écart de sécurité soumis au porteur avant code.
- [x] /spec-kitty.plan (10/12/2026)
- [x] /spec-kitty.tasks (10/12/2026, 17 lots)
- [x] spec-kitty next --agent claude --mission back-office-ecrans-restants-01M9EW0F (17 lots implémentés, lanes a à p et planning)
- [x] /spec-kitty.review --mission back-office-ecrans-restants-01M9EW0F (17 lots approuvés)
- [x] /spec-kitty.accept --mission back-office-ecrans-restants-01M9EW0F (10/12/2026, `d52147088`, sans --force ni attestation ; matrice 22 critères dont FR-017 reporté à la mission E)
- [x] spec-kitty consolidate --mission back-office-ecrans-restants-01M9EW0F (10/12/2026, 1 essai, squash `edfeeff8e` sur feat ; code de feat identique à la tête testée `051b8a7fd`, retouches de WP17 reprises en `d2a5fbd5e`). PR à ouvrir avec accord du porteur.

---

## Mission 14n — Finition de la démonstration : marque, logos, UV, PSP en mode test (décisions du porteur du 10/12/2026)

> Demandes du porteur du 10/12/2026, avant la démo sur AWS : noms réalistes (faits par la recette WP17 de la 14m) ;
> retirer des écrans tout air de chantier (« sans effet avant la mission H », « bientôt »…) ; logo xaamga Ticket dans le
> back-office ; logos des PSP fournis par le porteur (Wave, Max it pour Orange Money, CB/Mastercard/Visa pour la carte,
> UV XAAMGA) ; UV présentes partout ; PSP en mode test pour la démo, sans dépense (« inclus les UV et tout »). Essais
> du 10/12/2026 (sans frais) : adaptateur Wave conforme (session créée, relue, expirée) ; Stripe : clé réelle d'un
> compte US, minimum 0,50 $ (l'essai à 100 XOF est refusé, 500 XOF accepté) : **monter le montant de l'essai Stripe** et
> la recharge minimale par carte ; clé de test `sk_test_` à fournir par le porteur. Wave et Orange Money n'ont pas de
> bac à sable utilisable : simulés en démo. Fichiers du porteur : logo `xaamga-ticket_logo_1-200.png`, logos dans
> `images (1).zip` (hors dépôt ; copies optimisées dans `apps/back-office/public/`). Branche après la fusion de la 14m.
> **PayDunya écarté de cette version** (décision du porteur du 10/12/2026) : adaptateur gardé, non configuré en démo.

- [ ] Lot unique accéléré (règle des missions de correction accélérées) : (1) textes de chantier retirés en cinq langues, entrées non servies masquées du menu, tests ; (2) logo et logos de paiement (`public/`, texte alternatif, aucun attribut `style`), thème Keycloak ; (3) UV comme moyen et conversion dans les écrans d'argent ; (4) `PSP_ADAPTERS` par PSP hors production (`fake` ou `real` par fournisseur), production inchangée, test de non-élargissement en production ; (5) montant de l'essai Stripe au-dessus du minimum ; (6) `tools/demo-back-office/demarrer.sh` charge aussi `seed-14m-demo.ts`. Relecture distincte, PR groupée avec la 14m si encore ouverte.

---


> **Amendement du 10/12/2026 (porteur, ADR-345, OP-N321)** : démo locale avec Stripe et Wave **réels** (clés de production de
> Xaamga Ticket, coffre fichier hors dépôt), essais de connexion sans paiement ; route de simulation limitée aux PSP simulés.
> Mission héritière : hébergement AWS de la démo, qui doit revenir à des clés de test et retirer les clés de production du poste.

## Mission 14o — Back-office, graphes détaillés d'un événement (demande du porteur du 21/12/2026)

> Demande : « modifier le back-office pour y ajouter des graphes détaillés au niveau des events ». Décisions du 21/12/2026 :
> **maintenant, avant MU** ; quatre familles : ventes et recharges dans le temps, commerçants et articles, recharges par moyen,
> terrain et soldes. L'accord vaut pour l'**ajout rétrocompatible de lectures** au contrat d'API. Aucune écriture, aucune règle
> d'argent. `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` lisent déjà ces données ; **le `MERCHANT_ADMIN` voit les graphes de ses propres
> ventes** (droit nouveau, borné à son commerce, décision du porteur). Export **CSV et Excel** de chaque graphe. **Lot unique rapide,
> hors boucle Spec Kitty** (décision du porteur), relecture complète du code avant la PR. Aujourd'hui la fiche n'a que
> les ventes par heure, calculées par le navigateur sur une liste bornée : les totaux passent au serveur.
>
> Ajout du porteur le même jour : **le nom au lieu de l'identifiant** partout où un objet a un nom (vendeurs de `/sales` d'abord).
> Le nom du vendeur est rendu à tous ceux qui voient la vente (ADR-410, OP-N377 : à soumettre au juriste, puis mission AF si besoin).

- [ ] /spec-kitty.specify Graphes d'un événement au back-office : ventes et recharges dans le temps (montant, nombre, annulations, panier moyen, heures de pointe) ; classement et évolution des commerçants, points de vente et articles ; recharges par moyen et paiements en ligne échoués ; UV vendues, dépensées et restantes, bracelets actifs, terminaux et ventes hors ligne, anomalies.
- [ ] /spec-kitty.plan Totaux calculés par l'API, jamais dans le navigateur ; heures dans le fuseau de l'événement ; annulations déduites ; aucune donnée personnelle ; requêtes bornées et mesurées sur un gros événement ; `contract-baseline.json` avec la décision du porteur ; graphes accessibles (tableau de repli, WCAG 2.1 AA), cinq langues, thème clair et sombre ; dépendance de graphes nouvelle à soumettre au porteur (ADR-78), sinon SVG comme `hourly-bars.tsx`.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : graphes-evenement-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Hors mission — Dette du guichet lue par la plateforme (décision du porteur du 11/12/2026)

> `getOperatorDeskDebt` (ADR-350) : la plateforme lit la dette par le chemin du partenaire ; l'écran PLT-11 l'affiche.
> **Reste à faire (OP-N237)** : passage en créance par HTTP pour la plateforme (approbations de niveau partenaire
> décidées par des personnes de la plateforme). Branche `fix/dette-guichet-plateforme`.

## Hors mission — Configuration de l'organisateur réglée par le partenaire (décision du porteur du 11/12/2026)

> Toutes les clés du niveau organisateur passent au partenaire (ADR-349, prolonge ADR-347) ; `createOrganizerConfigVersion`
> réservé à `OPERATOR_ADMIN` (contrat). Niveau événement inchangé, au choix du porteur. Branche
> `fix/config-organisateur-prestataire`.

## Hors mission — Identifiants PSP saisis dans le back-office (décision du porteur du 11/12/2026)

> Le porteur a choisi « secret saisi, coffre écrit » pour rendre la configuration PSP fonctionnelle : `storePspSecret`
> (ajout au contrat), dépôt par l'API dans le coffre, référence rendue ; titulaire des fonds choisi dans une liste.
> Écart de sécurité consigné : **ADR-348, OP-N323**. **À reprendre par la mission d'hébergement** (droit IAM
> `CreateSecret` restreint et audité, nettoyage des orphelins) **et la mission « connexion du personnel »**
> (réauthentification récente). Branche `feat/saisie-secret-psp`.

## Hors mission — Qui paie les frais PSP : le partenaire, pour chaque organisateur (décision du porteur du 11/12/2026)

> Relevé en recette (partenaire au niveau organisateur : « aucun réglage à ajouter »). `psp_fee_bearer` passe à
> `OPERATOR_ADMIN` (ADR-347) ; message du back-office qui nomme le rôle qui choisit les réglages restants. Branche
> `fix/frais-psp-prestataire`, sans changement du contrat.

## Hors mission — Création des comptes du personnel par le back-office (décision du porteur du 10/12/2026)

> Le porteur a demandé de ne pas ouvrir de mission Spec Kitty (« pas besoin de mission pour aller plus vite ») : travail
> mené directement sur la branche `feat/creation-comptes-personnel`, PR vers main avec son accord. Décisions : compte de
> service Keycloak « gérer les utilisateurs » ; opération ajoutée au contrat ; mot de passe provisoire affiché une seule fois
> (WhatsApp quand un modèle dédié sera approuvé par Meta). Écart de sécurité consigné : **ADR-346, OP-N322** (droit
> `manage-users` sur tout le royaume, secret en variable d'environnement). **À reprendre par la mission « connexion du
> personnel » (mission E) et la mission d'hébergement** : permissions fines limitées au groupe du personnel, secret au
> coffre, invitation à la place du mot de passe montré, essai `identity.keycloak-admin` consigné.

## Hors mission — Création des comptes du personnel pour tous les rôles d'administration (demande du porteur du 11/12/2026)

> « Vérifie cela pour tous les rôles du back-office et complète. » Écarts constatés entre `role-rules.ts` (API) et
> l'écran Personnel : (1) un `PLATFORM_ADMIN` n'a pas de partenaire, l'écran est bloqué (« Cet écran concerne le
> personnel d'un partenaire ») : il doit choisir un partenaire puis créer son administrateur (`createStaffAccount`
> + `grantRole OPERATOR_ADMIN`, seul rôle qu'il attribue) ; (2) `OPERATOR_ADMIN` ne peut pas attribuer `PERSONALIZER`
> dans l'écran alors que l'API l'admet. `ORGANIZER_ADMIN` : conforme. Aucun changement du contrat ni de l'API (l'API
> reste l'arbitre). Mission accélérée, branche `feat/personnel-tous-roles`.

## Mission W — WhatsApp réel par l'API Cloud de Meta : codes du festivalier et notifications (décision du porteur du 10/12/2026)

> **Décidée par le porteur le 10/12/2026** : « on va utiliser WhatsApp car on a un compte Meta développeur, c'est plus
> rapide ; fais les changements ou ajoute un module, en vérifiant les documentations ». Choix du même jour : **codes et
> notifications** (adaptateur réel pour le code du festivalier, et WhatsApp comme canal des notifications COM-08 avec un
> compte unique de la plateforme ; SMS en repli, toujours factice) ; **webhook signé** des accusés, ajout rétrocompatible
> au contrat. Démarre après la fusion de la 14m (le processus `notifier` et COM-08 en viennent), branche
> `feat/whatsapp-meta` depuis `feat/back-office-ecrans-restants` fusionnée.
>
> **Documentation lue le 10/12/2026** (`developers.facebook.com/documentation/business-messaging/whatsapp/`) : envoi
> `POST https://graph.facebook.com/v27.0/<PHONE_NUMBER_ID>/messages` (`Authorization: Bearer`, version à confirmer au
> plan) ; hors fenêtre de service de 24 h, seuls les modèles approuvés partent ; modèle d'authentification (corps
> imposé, bouton `copy_code`, code ≤ 15 caractères envoyé deux fois : corps et bouton, pas d'URL ni d'emoji, TTL 10 min
> par défaut) ; modèle « utility » (variables nommées, approbation PENDING puis APPROVED) ; webhook : vérification
> `hub.mode`/`hub.challenge`/`hub.verify_token`, signature `X-Hub-Signature-256: sha256=<HMAC-SHA256(corps, secret de
> l'app)>`, réessais sur 7 jours (doublons), TLS valide ; statuts `sent`, `delivered`, `read`, `failed` (+ `errors`) ;
> erreurs utiles 131026 (pas de WhatsApp), 131047 (fenêtre expirée), 132001 (modèle absent), 131056/130429 (débit),
> 190 (jeton expiré) ; numéros en E.164 avec `+` ; Sénégal = région « Rest of Africa ». Jeton permanent : utilisateur
> système (`whatsapp_business_messaging`, `whatsapp_business_management`). **Non vérifié, à confirmer au plan** : nombre
> de destinataires du numéro de test, durée du jeton temporaire, « handshake » requis avant un OTP, débit par numéro.

- [x] /spec-kitty.specify WhatsApp réel par l'API Cloud de Meta (SPECIFICATION §8.5, ADR-66, ADR-229 ; COM-08 de la 14m, ADR-335, ADR-340, OP-N313 ; 12b-1 pour la garde de production). (1) Adaptateur `OtpProvider` WhatsApp réel (modèle d'authentification, bascule SMS sur 131026 ou absence d'accusé à 10 s) ; (2) WhatsApp comme canal des notifications COM-08 par le `notifier`, compte unique de la plateforme, modèle « utility », préférence et numéro du destinataire (au specify : quels numéros du personnel, consentement, données minimales) ; (3) webhook public signé des statuts (ajout rétrocompatible au contrat, signalé au porteur le 10/12/2026 et accepté), corps brut stocké, idempotent ; (4) secrets par variables d'environnement, rien journalisé ; (5) refus en production jusqu'à l'essai réel consigné, commande d'essai. Écarts de sécurité éventuels soumis au porteur avant code.
- [x] /spec-kitty.plan Version Graph API épinglée, client HTTP existant (aucune dépendance nouvelle sans `docs/08-pile-logicielle.md`), vecteurs de signature et réponses tirés de la documentation Meta, serveur local simulé en test, aucun appel réseau en test ; variables `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID` (noms à fixer) dans `docs/SERVICES-EXTERNES.md` ; noms et langues des modèles (fr d'abord) ; ce qui lève (ou non) OP-N313.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

> **Réalisée en mission accélérée (un lot, sans rituel Spec Kitty), 10/12/2026**, branche `feat/whatsapp-meta` : adaptateur
> `OtpProvider` WhatsApp (modèle d'authentification, 131026 = bascule SMS), webhook public signé (GET de vérification, POST
> `X-Hub-Signature-256`, corps brut conservé 30 jours, doublons ignorés), canal `WHATSAPP` des notifications COM-08 (migration
> `0122`), variables `WHATSAPP_*`, commande d'essai `whatsapp`, garde de production, ADR-341 à ADR-343, OP-N316 à OP-N320.
> **À reporter aux missions héritières** : mission d'hébergement (coffre pour le jeton, OP-N317 ; purge, OP-N319), mission SMS
> (OP-N313/OP-N320 : le SMS reste factice), essai réel puis ajout de `whatsapp` à `PRODUCTION_ENABLED_SERVICES` par une PR
> relue (OP-N318), accusés partagés entre processus (OP-N316). Reste à faire par le porteur : faire approuver les deux
> modèles chez Meta (texte au § 2.13 de `docs/SERVICES-EXTERNES.md`).

## Mission AS — Activité simulée : base de démonstration remplie par une horloge simulée (décision du porteur du 11/12/2026)

> **Demande du porteur du 11/12/2026** : « que la base de données soit remplie avec des valeurs qui pourraient traduire
> une réelle activité du système ; toutes les règles du système devront être respectées ». Choix du même jour :
> **horloge simulée** (historique de plusieurs mois, pas tout daté du jour), **nouvelle base dédiée** (la base de
> l'API partagée `cashless_dev` n'est pas touchée ; bascule de l'API sur la nouvelle base à la demande du porteur),
> **volume** : 8 événements à différents stades (Dakar, Saint-Louis, Saly…) sur environ 6 mois ; volumes réduits par
> le porteur le même jour : **250 festivaliers, 1 500 ventes**. Menée en mission accélérée (un lot, sans rituel Spec Kitty).
>
> Contraintes tirées du code : le grand livre est immuable ; une vente en ligne est refusée à plus de 120 s de l'heure
> de la base (§9.6) ; une opération hors ligne antérieure au snapshot est ramenée à une borne (`CLOCK_SKEW`). Aucune
> date n'est donc corrigée après coup : la base et l'API embarquée vivent à l'heure simulée pendant la génération
> (PostgreSQL dédié sous `libfaketime`, `Date` simulée dans le processus Node), et **toute opération passe par les
> routes de l'API ou les fonctions de la base**, comme `seed-backoffice-demo.ts` et `seed-ventes-demo.ts`. PSP
> **simulés seulement** (aucun paiement réel, même si l'API partagée a des clés réelles). Données personnelles
> fictives (noms réalistes, numéros dans des plages non attribuées, e-mails `.example`). Garde de `seed-guard.ts`
> (règle 2 : refus en production) et test qui le prouve.

- [ ] /spec-kitty.specify Activité simulée de démonstration (SPECIFICATION §5, §6, §8, §9.6, §11, §12 ; scripts `tools/demo-data/` ; règle 2 du 13/10/2026) : générateur qui joue jour après jour, à l'heure simulée, la vie de 8 événements (création, contrats, profil de législation, commerçants et catalogues, terminaux, caisses, festivaliers anonymes et identifiés, recharges PSP simulées et espèces, ventes aux heures de pointe, ventes hors ligne synchronisées, annulations, remboursements, anomalies, demandes à deux personnes, clôture complète : casse, règlement, versements, redevance) ; base dédiée ; aucun INSERT direct dans le grand livre
- [ ] /spec-kitty.plan Conteneur PostgreSQL 17 dédié avec `libfaketime` (même image et mêmes extensions que `cashless-api-db-1`, port à part) ; `Date` simulée par `@sinonjs/fake-timers` (seulement `Date`) dans le processus du générateur ; avance de l'horloge seulement vers l'avant ; graine aléatoire fixe (relance reproductible) ; contrôles de fin : invariants du grand livre (`ledger_invariant`, `balance_drift`, `hot_account_side_check`), aucune anomalie `CLOCK_SKEW` non voulue ; garde de production éprouvée par un test
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Hors mission — Reprise de la PR #68 du collaborateur (audit UI/UX du back-office), après la mission E (décisions du porteur du 15/12/2026)

> **15/12/2026 : devient le lot 1 de la mission AU** (corrections issues de l'audit, plus bas). La liste ci-dessous fait foi pour ce lot.

> Le collaborateur a livré l'audit UI/UX du back-office (PR #69, fusionnée le 15/12/2026, `a6e553e3`,
> `docs/audit-ui-ux/`) et ses corrections en brouillon (PR #68, branche `fix/audit-au7-coque`, 20 commits : lots AU-1
> à AU-5 et début d'AU-7). Décisions du porteur du 15/12/2026 : **la mission E est fusionnée d'abord** ; la PR #68 est
> ensuite reprise **par l'agent sur la branche du collaborateur** ; **menu en 7 thèmes** de l'audit adopté (commit
> `2c60784`, la structure en 5 thèmes et ses maquettes sont abandonnées) ; écarts de sécurité **acceptés, avec la
> réactivation en plus**.

Travail à faire, dans l'ordre, une fois la mission E dans `main` :
- [ ] Rebaser `fix/audit-au7-coque` sur `main` (après E).
- [ ] **Renuméroter** ce que la PR #68 a pris à la mission E : ADR-358 à 361 → numéros libres après E ; OP-N331 à 333 →
  suivants libres ; migrations `0128_settle_close_offline_approvals.sql` et `0129_rename_deposit_cash_return_single_max.sql`
  → numéros après la dernière migration de E (`0131`). Mettre à jour toutes les références (ADR, OP, tests de
  consignation, `post-roles.sql`, commentaires).
- [ ] **Recouvrement avec la mission E (AU-3)** : désactivation, réactivation, invitation et renvoi d'accès existent dans
  E (règle « qui gère qui », `disableUser`, `enableUser`, ADR-359). Garder une seule implémentation : la désactivation
  de la PR #68 réutilise celle de E ; **réactivation obligatoire** (décision du porteur) pour tout compte désactivé
  par un `ORGANIZER_ADMIN` ; garder de la PR #68 ce que E n'a pas (invitation par lien envoyé par e-mail, ADR-360 de la
  PR), en respectant la règle « qui gère qui » de E.
- [ ] **Écarts acceptés à consigner sous leurs nouveaux numéros** (règle 3 de CLAUDE.md : OP, ADR, test qui échoue si la
  limite s'élargit) : règles à deux d'AU-1 (règlement, clôture, plafonds hors ligne) tenues par l'API, pas par la base ;
  désactivation par l'`ORGANIZER_ADMIN` de son seul personnel, réactivable ; renvoi d'invitation sans limite de
  fréquence, envoi par le SMTP de Keycloak à configurer avant le premier événement.
- [ ] **CI** : régénérer les types Dart (`npm run generate:dart -w @cashless/contracts`, job `ledger` rouge) ; test de
  consignation des OP (`invariants-cloture/consignation.spec.ts`, job `jest-api (4)` rouge) ; batterie complète.
- [ ] Recouvrement avec la **mission G** : AU-1 livre `EVENT_SETTLE` et `EVENT_CLOSE` à deux ; recadrer G (rappels,
  escalade, `liaison_drift`, alertes OPE-01) avant son specify.
- [ ] Relecture humaine des fichiers sensibles listés dans la PR #68 (droits générés, `roles.json`, `action-roles.ts`,
  migrations, `openapi.yaml`, `bff-client.ts`, `layout.tsx`) ; texte de l'écran « Session expirée » à valider.
- [ ] Fusion dans `main` sur accord du porteur.

Restes du plan de correction de l'audit (`docs/audit-ui-ux/PLAN_CORRECTION.md`), non couverts par la PR #68 : lot 4
(terminaux à remonter avant règlement, état de l'import de journal, justificatif du versement unique), lot 5 (réglages
sans écran : redevance, correspondances comptables, lots de bracelets, modèles de téléphone, clés, grand livre de l'app),
lot 6 (nettoyage : `APP_USE_NOT_ALLOWED`, BO-01 à BO-17, carte PDF), lot 7 (revérification sur un serveur réel, avec
captures). Questions de l'audit encore ouvertes : Q-C (sortie de liste noire), Q-E (autorité de débit), Q-F (branche
`feat/back-office-maquettes-v2`), Q-G (opérations du guichet au back-office) ; Q-D tranchée par CLAUDE.md (5 langues).

## Mission AU — Corrections issues de l'audit UI/UX du back-office (demande du porteur du 15/12/2026)

> **Demande du porteur du 15/12/2026** : une mission qui reprend **tout le travail de correction issu de l'audit** qui
> n'est pas encore fait, **y compris celui qu'on devait faire dans les missions restantes** (précision du porteur du même
> jour). Sources : `docs/audit-ui-ux/` (rapport `AUDIT_UI_UX_BACK-OFFICE.md`, `PLAN_CORRECTION.md`, `SCENARIOS_TEST.md`,
> `ecrans_manquants.json`), PR #69 (audit, fusionnée), PR #68 (corrections du collaborateur, en brouillon). Besoin
> consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`). **Dépend de** : mission E dans `main`.
> **Déjà fait, hors d'AU** : UX-029 (activation du caissier) et UX-045 (désactiver et réactiver une personne), livrés
> par la mission E ; UX-041 (langues) tranché : cinq langues (`CLAUDE.md`).
>
> **Lot 1 — Reprise de la PR #68** (la section « Hors mission — Reprise de la PR #68 » ci-dessus devient ce lot, sa liste
> fait foi) : rebase sur `main`, renumérotation des ADR, OP et migrations prises à E, recouvrement AU-3 / E (une seule
> désactivation, réactivation obligatoire), écarts acceptés consignés sous leurs nouveaux numéros, CI. Défauts levés :
> UX-001 à UX-004 et UX-012 (invitation et retrait des administrateurs, renvoi), UX-010 (Identité et SMS au menu),
> UX-011 (connexion perdue, session expirée), UX-013 (catalogue), UX-025 et une partie d'UX-026 (menu en 7 thèmes),
> UX-027 (noms au lieu d'identifiants), UX-044 (`deposit_cash_return_single_max`), UX-054 et UX-055 (lisibilité), et
> AU-1 de la PR (règlement, clôture et plafonds hors ligne à deux, tenus par l'API).
>
> **Repris des missions restantes** (ces défauts y étaient rattachés ; ils passent à AU, les missions gardent le reste
> de leur périmètre) :
> - **de G** : écrans des plafonds hors ligne du partenaire et de la politique de l'organisateur (UX-015, OPE-18 :
>   `getOfflineCeiling`, `setOfflineCeiling`, `getOrganizerOfflinePolicy`, `setOrganizerOfflinePolicy`, dans OPE-07 et
>   ORG-05, avec la règle à deux livrée au lot 1) ; bloc « Terminaux à remonter » dans la clôture ORG-17 avant la
>   demande de règlement (UX-019, `getEventDeviceSyncStatus`, CU-13). G garde les rappels, l'escalade, `liaison_drift`
>   et les alertes d'OPE-01 ;
> - **de F** : lien « Justificatif » du versement unique au partenaire dans OPE-09 et PLT-07 (UX-023,
>   `getOperatorPayoutJustification`, CU-16) ; le `403` opposé au `PLATFORM_ADMIN` (OP-N237) reste à F ou à P ;
> - **de H** : message de `APP_USE_NOT_ALLOWED` (UX-040) ; actions à deux du grand livre de l'app dans OPE-12 (UX-024,
>   CU-21) : **l'écran est à AU, les opérations du serveur restent à H** ; si AU passe avant H, ce lot attend H.
>
> **Le reste de l'audit, jamais rattaché à une mission** :
> 1. **Fiches modifiables** (UX-014, PLT-03b) : `updateOperator`, `updateOrganizer`, `updateMerchant`,
>    `updateParticipation`, `renamePointOfSale`, dans les fiches existantes, au rôle du contrat.
> 2. **Règles de redevance de la plateforme** (UX-016, PLT-12, nouveau) : `listPlatformFeeRules`,
>    `createPlatformFeeRule`, `getRoyaltyLine` ; la SPEC est muette sur les champs et l'approbation.
> 3. **Correspondances comptables** (UX-017, OPE-19, nouveau) : `listAccountMappings`, `createAccountMappingVersion`.
> 4. **Lots de bracelets** (UX-018, ORG-13b) : `updateMediaBatch`, `issueClaimCodeOrder`, `importClaimCodeAssociations`,
>    `catchUpBatchPreload`.
> 5. **Modèles de téléphone modifiables** (UX-020, BO-05) : `upsertPhoneModel`, `deletePhoneModel` (`PLATFORM_ADMIN`).
> 6. **Travaux de clé** (UX-021, OPE-08) : `retryTagKeyJob`, `listTagKeyCheckRuns`.
> 7. **Résultat de l'import de journal** (UX-022, SUP-04) : `getDeviceJournalImport`.
> 8. **Lectures de détail** (UX-046) : `getPayment`, `getVendor`, `getPspTopup`, `getParticipation`, `getPointOfSale`,
>    ouvertes depuis les listes qui les citent.
> 9. **Écrans hors maquette et doublons** (reste d'UX-026, UX-042, §4.4 du rapport) : BO-01 fondu dans les accueils des
>    rôles ; BO-06, BO-07, BO-08 fondus avec OPE-07, ORG-04, PLT-05 (un seul endroit par réglage) ; BO-16 fondu dans
>    ORG-20 ; BO-09 à BO-11 renommés « Prestataires de paiement » ; fiche `screens.json` et maquette pour chaque écran
>    gardé (BO-14, accueil du commerçant, compris) et pour chaque écran nouveau (PLT-12, OPE-19, ORG-13b).
> 10. **Sortie de liste noire** (UX-028) : selon Q-C.
> 11. **Autorité de débit** (UX-047) : selon Q-E (recommandation de l'audit : hors V1, consigné sans code).
> 12. **Mineurs** : montants « F » au lieu de « FCFA » (UX-048, à confirmer) ; carte PDF des écrans régénérée avec les
>     numéros d'ADR actuels (UX-043).
> 13. **Branche `feat/back-office-maquettes-v2`** : selon Q-F (recommandation : la fermer).
> 14. **Revérification** (lot 7 du plan) : tous les scénarios de `SCENARIOS_TEST.md` (CU-01 à CU-31) en Playwright, deux
>     comptes par rôle ; axe-core et clavier (focus, contraste AA) sur **tous** les écrans (aujourd'hui ceux de la 14k et
>     de la 14m seulement) ; captures `docs/audit-ui-ux/captures/UX-nnn.png` à chaque rupture ; rapport d'audit mis à
>     jour : chaque UX-nnn levé, ou porté par une mission nommée.
>
> **Suites de la revue post-fusion de la mission E** (décision du porteur du 15/12/2026 : « dans la mission AU » ;
> rapport `kitty-specs/personnel-droits-01M9R1ES/mission-review-report.md`) :
> - **DRIFT-2, décision du porteur du 15/12/2026 : ouvrir la lecture** : `listVendors` et `getVendor` ouverts à
>   `ORGANIZER_ADMIN` pour les vendeurs des commerçants internes de son organisateur (même borne que ses écritures
>   `createVendor`, `setVendorPin`, `setVendorStatus`), entrée de menu et écran des vendeurs pour le profil ORG ;
>   changement de `x-roles` (ajout rétrocompatible au contrat, accordé par cette décision) ; test d'isolement : un
>   autre organisateur ou un commerçant externe répond 404 ;
> - **DRIFT-1** : `user_reactivate` resserré pour un acteur de la plateforme sans session de partenaire (la borne
>   d'ADR-371 tenue en base seule), test pgTAP sans `app.operator_id` (renforcement, OP-N344) ;
> - **RISK-1** : miroir orphelin (`staff-mirror.ts`) : ligne écrite avant l'appel Keycloak ou compte retrouvé sur 409,
>   erreur SQL jamais avalée ;
> - **RISK-2** : rattrapage de la réactivation dans le royaume `cashless` (travailleur ou état « à synchroniser ») ;
> - **RISK-3** : test qui échoue si `timeout` disparaît de l'appel au royaume des terminaux ;
> - **RISK-4** : coupure à 2 s après validation dans le processus `vendor-pin` (réponse idempotente ou délai revu) ;
> - LOW L1 à L13 du rapport quand AU touche les fichiers concernés.
>
> **À trancher au specify** (§7 du rapport et points restés ouverts) : **Q-C** sortie de liste noire (A : fusion avec
> BO-02 et BO-04 gardée ; B : écran dédié) ; **Q-E** autorité de débit (A : hors V1) ; **Q-F** branche des maquettes v2
> (A : la fermer) ; **Q-G** opérations du guichet au back-office (A : terminal seulement) ; règles de redevance (champs,
> approbation à deux ou non) ; format des montants (« F » ou « FCFA ») ; ordre avec G, F et H si elles partent avant AU.
> Q-A, Q-B et Q-D sont tranchées (renvoi d'invitation par la PR #68, désactivation par E, cinq langues).
> **Contraintes** : contrat partagé stable (implémenter ce que `openapi.yaml` déclare ; tout ajout rétrocompatible soumis
> au porteur avant d'être codé) ; règle 1 de `CLAUDE.md` pour tout écart qui élargit un droit ; textes en fr, en, es,
> it, pt ; chaque écran a ses états vide, chargement, erreur, 409 et lecture seule ; aucun appel par URL tapée ; relecture
> humaine des fichiers sensibles listés dans la PR #68.

- [x] /spec-kitty.specify (15/12/2026, `corrections-audit-01M9XGQ7`, spec `b327b17b4` ; 6 DM du porteur : Q-C fusion gardée, Q-E hors V1, Q-F fermer la branche, Q-G terminal seulement, redevance comme le contrat, montants en FCFA ; 28 FR, 7 NFR, 7 C, 6 SC) Corrections issues de l'audit UI/UX du back-office (`docs/audit-ui-ux/`) : lot 1 reprise de la PR #68 ; suites de la revue de la mission E (DRIFT-1, DRIFT-2 lecture des vendeurs par l'organisateur, RISK-1 à RISK-4) ; défauts repris de G (UX-015, UX-019), de F (UX-023), de H (UX-024 écran, UX-040) ; reste de l'audit (UX-014, UX-016 à UX-018, UX-020 à UX-022, UX-026, UX-028, UX-042, UX-043, UX-046 à UX-048) ; revérification CU-01 à CU-31 ; questions Q-C, Q-E, Q-F, Q-G, redevance, format des montants posées au porteur
- [x] /spec-kitty.plan (15/12/2026, plan `d7b653bf3`, artefacts `138826b4c` ; 3 DM : reprise préalable de la PR #68, Playwright en local, recherche par identifiant à la place de `bruteForceStatus` ; ADR-377, ADR-378, OP-N348, OP-N349) Back-office Next.js existant (`apps/back-office`, `screen-map.json`, `nav-model.ts`, BFF `operations.ts`) ; lot 1 sur la branche du collaborateur `fix/audit-au7-coque` rebasée ; opérations déjà au contrat, x-roles inchangés sauf décision ; fiche `screens.json` et maquette avant le code de chaque écran nouveau ; Playwright des scénarios de `SCENARIOS_TEST.md` ; axe-core sur tous les écrans ; un lot par thème (reprise, réglages hors ligne et clôture, fiches, réglages de la plateforme, terrain, détails, nettoyage, revérification)
- [x] Reprise de la PR #68 (IC-00, 15/12/2026, `85ea7eacc` sur feat) : renumérotation (ADR-373 à 376, OP-N345 à 347, migrations 0132 et 0133), fusion avec E (désactivation et réactivation de E seules), renvoi d'invitation resserré à `can_disable`, consignation complétée (test `consignation-au.spec.ts`) ; relecture indépendante faite ; vert : typecheck, lint, contrat, types TS et Dart, back-office (189 suites), API unitaires (152), intégration ciblée (94 suites), pgTAP (sauf rôle local `cashless_bo_app`, préexistant) ; batterie complète à la CI de la PR
- [x] /spec-kitty.tasks (15/12/2026, `846869247` ; 15 lots, 70 sous-tâches, 14 lanes + planification ; `interfaces.md` et fiche `docs/passation-AU/` en `7ae9874b1`) : WP01 fiches et maquettes ; WP02 base `0134` ; WP03 comptes Keycloak ; WP04 PIN idempotent ; WP05 vendeurs pour l'organisateur (seul changement de contrat) ; WP06 relais du BFF (25 opérations) ; WP07 navigation ; WP08 accueils et réglages ; WP09 hors ligne et clôture ; WP10 fiches ; WP11 plateforme ; WP12 partenaire ; WP13 terrain ; WP14 et WP15 revérification Playwright locale, rapport, consignation
- [x] Décision du porteur (16/12/2026, WP03) : `staff_mirror_register_missing` à `cashless_maint` et audit `USER_KC_SYNC_RECOVERED` écrit par `app_user_clear_kc_sync` (retouche de `0134`, lane a, `2b36b2262`) ; marque posée dans la transaction de la réactivation gardée (ADR-379, OP-N350)
- [x] Décision du porteur (16/12/2026, WP10/T047) : MCH-08 par **opérations dédiées** `/merchants/{merchantId}/admins` (inviter, relancer, retirer ; `listMerchantAdmins` avec identifiants ; dernier administrateur protégé ; `404` sans oracle) dans un **lot WP16** de la mission AU (contrat + serveur + écran), dont dépendent WP07 et WP14 (ADR-380, OP-N351). WP04 : empreinte du cache `vendor-pin` réduite aux identifiants, rien qui dérive du PIN (interfaces §2.2)
- [x] Décision du porteur (16/12/2026, question A8) : la marque « à synchroniser » est **affichée** dans la fiche de la personne ; champ en lecture seule `StaffUser.kc_sync_pending` au contrat (ajout rétrocompatible, exception A16), lot **WP18** (ADR-381)
- [x] WP16 ajouté à la mission (`tasks/WP16-…`, `tasks.md`, dépendances de WP07 et WP14), implémenté, relu (approuvé le 16/12/2026)
- [x] Décision du porteur (16/12/2026, WP16) : **renforcement**, un commerçant interne (participation `INTERNAL`, aucune `EXTERNAL` ; sans participation : pas interne) n'a pas d'administrateur propre (ADR-284) : MCH-08 rend le même `404` qu'un inconnu ; reste `grantRole` et la garde en base, **à reprendre par une mission ultérieure** (OP-N352)
- [x] Décision du porteur (16/12/2026, WP07) : SUP-09 (CU-19) à 3 clics accepté comme dette de navigation ; **à reprendre par une mission ultérieure** : la coque ou SUP-01 connaît l'événement du superviseur (OP-N353)
- [x] WP07 approuvé (16/12/2026)
- [x] WP19 (16/12/2026) : OP-N352 a son ADR propre (**ADR-382**, règle 3) et son test (13 de `merchant-admins-write.spec.ts`) ; UX-013 et UX-047 rattachés à une mission nommée (rapport `docs/audit-ui-ux/`)
- [x] Revue post-fusion de AU (16/12/2026, PR #72, PASS WITH NOTES) : défauts du banc laissés ouverts consignés sous **OP-N367 à OP-N370**, à confier à une mission de finition ou à F ; rapport `kitty-specs/corrections-audit-01M9XGQ7/mission-review-report.md`
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty consolidate --mission [slug réel]

## Mission 13 — Recette V1

> **Audit (21/12/2026)** : critères et preuves dans SPECIFICATION §16 ; mesures à faire au §15 ; recette en environnement de recette
> (ADR-451) ; liste de ce qui bloque : `audit-spec/18_D17_synthese/avant_premier_evenement_reel.md`. Les dettes « mission
> d'hébergement » citées ci-dessous sont portées par la mission **HE**.

> **Hérité de la mission C (11/12/2026, ADR-351, ADR-352 ; OP-N324, OP-N325)** : **mission d'hébergement** : clé des photos
> de reçus « Autre » (`RECEIPT_KEYRING`) à passer sous KMS (OP-N324, écart de sécurité accepté) ; **recette** : durée maximale
> de garde d'une photo d'achat jamais rapproché, ou contre-passé (ADR-416), à fixer avec le juriste (OP-N325) ; relecture humaine de
> `0123_desk_other_payment.sql` et du coffre des photos.
>
> **Hérité de la mission K (12/12/2026, ADR-354 ; OP-N326, OP-N327, OP-N328)** : **mission d'hébergement** : clé des photos
> de profil (`PROFILE_KEYRING`) à passer sous KMS, à côté d'OP-N324 (OP-N326, écart de sécurité accepté) ; **avant la
> production** : avis écrit du juriste (OP-N327), anonymisation du compte festivalier (OP-N328, mission à fixer par le
> porteur) ; relecture humaine du coffre de la photo (`apps/api/src/profile/`). **Écart accepté le 13/12/2026
> (ADR-356, OP-N329)** : cinq routes du personnel hors de la garde RISK-2 ; mission à fixer par le porteur pour des
> fonctions dédiées sous la transaction de la plateforme, jusqu'à vider `RISK2_EXCEPTIONS`.
> **Revue post-fusion de K (13/12/2026, ADR-357, OP-N330)** : les fonctions `staff_*` et `customer_phone_apply`
> reçoivent l'identité de l'appelant de l'API ; à lever avec les `ops_*` (identité prouvée à la base). Clé des photos
> resserrée au processus public (ADR-354, garde `profile-keyring-scope.spec.ts`).

> **Audit du back-office, AU-3 (15/12/2026, ADR-374 remplacée par la mission E, OP-N346 sans objet)** : la
> désactivation et la réactivation sont celles de E ; relecture humaine de `users.service.ts` (`sendInvitation`) et de la
> référence du contrat.

> **Audit du back-office, AU-3 bis (15/12/2026, ADR-375, OP-N347)** : invitation par lien (UX-012) ; relecture humaine de
> `identity-accounts.ts`, `users.service.ts`, `users.controller.ts` et de la référence du contrat. À faire : configurer
> le SMTP du royaume Keycloak et essayer un envoi réel.

> **Audit du back-office, AU-4 (15/12/2026)** : UX-054, 055, 056, 060, 066, 067 faits et UX-027 en partie, sans
> changement de contrat ; restent UX-040 (mission H) et UX-046 (contrat à soumettre). UX-044 fait ensuite (ADR-376,
> migration `0133`) ; UX-013 (AU-5) fait. Le plafond du partenaire est renommé aussi (`deposit_cash_return_single_max_cap`).

> **Audit du back-office, AU-2 (15/12/2026)** : UX-051 et UX-068 faits, sans changement de contrat ; UX-053 retiré ;
> UX-052 à décider (contrat et API, sans effet tant que la mission H ne lit pas le mode de l'app).

> **Audit du back-office, AU-1 (14/12/2026, ADR-373, OP-N345)** : `EVENT_SETTLE`, `EVENT_CLOSE` et
> `OFFLINE_LIMITS_CHANGE` sont à deux, tenues par l'API ; relecture humaine de `0132`, `closing-actions.ts`,
> `offline-limits-action.ts`, `action-registry.ts` et de la référence du contrat.

> **Hérité de la 14k (09/12/2026, ADR-330 et ADR-331, OP-N297 à OP-N301)** : OP-N298 (relecture native des traductions
> es, it, pt avant la production : à jouer en recette) ; OP-N300 / ADR-331 (plafond du relais à 256 Kio pour la seule
> `importDeviceJournal`, déni de service possible sur le relais : lever par un import par flux ou un dépôt direct, ou
> accepter à la recette ; test de borne `apps/back-office/test/server/bff/route-write.test.ts`) ; OP-N301 (devise du
> plafond de remboursement en espèces au niveau partenaire). Essais humains SC-003 (une personne qui n'a jamais vu
> l'écran publie une configuration d'organisateur valide du premier coup) et SC-004 (retrouver en moins de 30 s ce qui a
> changé dans une ligne d'audit), reportés à la recette par le porteur le 10/12/2026 : à mener sur la démonstration
> et consigner dans `docs/essais/`.

> **Hérité de la 14f (plan du 07/12/2026, DM `01M985VDHS3K4H731M0WV60XRA`, écart de sécurité accepté par le porteur ; OP et ADR écrits par la 14f)** : le mot de passe SMTP des partenaires est scellé par un anneau de clés de la configuration du processus public (`SMTP_KEYRING`, comme les IBAN), pas par le KMS : à passer sous KMS (processus d'envoi dédié ou clé tenue par le KMS) avec la mission d'hébergement, à vérifier avant la recette ; essai réel du service `mail.smtp` à consigner (`docs/essais/`) avant son ajout à `PRODUCTION_ENABLED_SERVICES`.

> **Hérité de la 14m (10/12/2026, ADR-335, ADR-336, ADR-340 ; OP-N305, OP-N306, OP-N312 à OP-N315)** : **mission d'hébergement** :
> (1) l'anneau de clés `SMTP_KEYRING` est copié dans le processus `notifier` et scelle aussi le secret SMS (OP-N305,
> OP-N306) : secrets d'envoi sous KMS, anneau retiré du processus public et du `notifier`, SELECT de `secret_sealed` restreint
> par une fonction `SECURITY DEFINER` d'ouverture (OP-N314) ; (2) variables de déploiement nouvelles à poser :
> `CASHIER_CODE_HMAC_KEY` (32 octets au moins, distincte des autres secrets HMAC), `CASHLESS_NOTIFIER_PASSWORD` (`migrate`
> refusé en production sans lui), `DATABASE_URL_NOTIFIER` (obligatoire en production), `NOTIFIER_BACKOFFICE_URL` (https) ;
> (3) processus `notifier` à lancer. **Mission de recette** : **OP-N313 bloque la production** (aucun adaptateur SMS réel : le
> `notifier` et l'API publique refusent de démarrer en production tant que `sms.operator` n'a pas d'essai consigné) : choisir
> le fournisseur, essayer l'adaptateur, consigner `docs/essais/sms.operator.json`, puis ajouter `sms.operator` à
> `PRODUCTION_ENABLED_SERVICES` ; relecture native des cinq langues du back-office ; livraison « au moins une fois » (OP-N312)
> et lien des messages vers l'écran des notifications avec langue `fr` seule (OP-N315) à vérifier.

> **Hérité de la 14b (04/12/2026, ADR-317, OP-N246 ; décision du porteur du 04/12/2026 : bloquent la production)** :
> (1) adresse du client du back-office dépendante du proxy : topologie du proxy fixée, `BO_TRUSTED_PROXY_HOPS` réglé et
> vérifié en recette (démarrage déjà refusé en production à 0) ; (2) plafond global de 10 000 connexions en cours du
> back-office (flot de nombreuses adresses = connexions refusées 10 min) : limitation de débit en tête (proxy ou pare-feu
> applicatif) vérifiée en recette ; (3) clé de chiffrement des sessions du back-office dans la configuration du
> processus : levée par la mission d'hébergement (clé tenue par un KMS, après OP-N11), à vérifier avant la recette.

> **Hérité de la 12b-2 (30/11/2026, ADR-241 et ADR-242 ; classements décidés par le porteur le
> 01/12/2026)** : OP-N213 (écart C-006 : le processus public détient `kms:Sign` et
> `kms:GetPublicKey` sur les deux clés des terminaux ; ne bloque pas la production ; réexamen à
> l'audit de sécurité externe, SPEC §13.6 ; test de borne `architecture.spec.ts` (b) de WP02 et
> `public-process-ports.spec.ts` de WP06), OP-N214 (ne bloque pas : lever les limites de preuve du
> test d'architecture, graphe d'import complet pour l'import pour effet, l'`import()` dynamique et
> l'accès calculé par chaîne, et un test permanent de `DEVICE_CA_GUARD` sur le graphe public),
> OP-N215 (démarrage dégradé, clés : ne bloque pas ; `AccessDenied` et limitation de débit qui
> dégradent sont acceptés, **test à écrire en mission 13**), OP-N216 (mineurs : ne bloque pas), et
> **OP-N217 (clé retirée parce que compromise, sans borne codée : bloque la production)** : le code
> n'impose aucune durée à une clé retirée, qui reste acceptée tant qu'elle est dans le faisceau ou
> le JWKS ; à lever par une borne codée **ou** par la procédure de retrait (`quickstart.md` de la
> 12b-2, « Clé compromise ») jouée et testée en recette ; essais réels et levée des services `device-ca` et
> `device-token-signer` (porteur, avant la recette).

> **Hérité de la 12b-1 (27/11/2026, ADR-240 ; mission 13 décidée par le porteur le 27/11/2026 pour OP-N207, OP-N208, OP-N211)** :
> OP-N205 (mesurer à la recette, avec plusieurs instances, la borne « une relecture par recharge et par minute » ; **la décision
> sur un état partagé en base revient ensuite au porteur** ; aucune mission affectée), OP-N207 (durcir la garde réseau des tests : refuser
> `options.lookup` ou contrôler l'adresse résolue, **proposé, en attente du porteur** ; test `apps/api/test/unit/support/no-external-network.spec.ts`), OP-N208
> (litige Stripe relu : prouver l'absence de transaction ouverte pendant `resolvePaymentReference`, borne d'une résolution par
> minute face à la reprise des 24 h, mutation survivante de `expireUnmatchedDispute`), OP-N211 (mineurs des relectures).

> **Hérité de la 11b (25/11/2026, ADR-236)** : relevé des limites OP-N185 à OP-N198 : jouer la matrice `x-roles` complète
> et les trois recharges PSP non jouées, les 99 opérations sans rôle déclaré abouti en 2xx et le `SUPERVISOR` des
> approbations (OP-N187) ; mesurer NFR-001 de `listAnomalies`, `getWalletOverview`, `searchCustomerByPhone` et rejouer
> `searchMedia` hors `SKIP_LATENCY` (OP-N195) ; volumétrie de recette de la liste des ventes (`enable_sort = off`, chemin rapide
> des annulées, filtres combinés : OP-N193) ; ventes sans attribution invisibles du back-office (OP-N192) ; trois tests
> manquants et garde de consignation étendu (OP-N194, levé avant la fusion) ; reformatage des lignes de plus de 100
> caractères (OP-N198).

> **Hérité de la 9c (23/11/2026, ADR-234)** : relevé des limites OP-N173 à OP-N184 : mesurer le choix de l'index
> partiel `journal_transaction_partial_refund_idx` à volume réel (OP-N182) ; tests « paiement suivant accepté »
> et `VENDOR` explicite (OP-N180) ; fiabiliser le test de concurrence du verrou du solde payé, détecté 4 fois sur 5
> (OP-N181) ; filtre `p.amount > 0` sans test (OP-N183) ; recette des phases d'événement (OP-N179) ; décision sur la
> déduction d'un `REVERSAL` du cumul (OP-N173) ; reformatage des lignes de plus de 100 caractères (OP-N184).

> **Hérité de la 10a (20/11/2026, ADR-228, ADR-230, ADR-231)** : (1) exécuter
> `docs/procedure-rotation-codes-rattachement.md` **sur un lot réel** (rotation, réémission par la commande, ancien
> code refusé, nouveau code qui rattache le bracelet de sa ligne, fichier détruit) et figer par test le disque plein
> (`ENOSPC`) et le `COMMIT` d'issue incertaine de `reissue-claim-codes` (OP-N167) ; (2) passe réelle des délais de
> 10 s et 20 s de la chaîne d'envoi avec les fournisseurs de la 12b ; (3) confirmer ou affiner l'avis de solde
> provisoire (OP-N168) ; (4) mineurs OP-N169 (course `CL065`, ancien code à la personnalisation, `seed-demo` sans
> version de code, lignes de plus de 100 caractères) ; (5) rejouer `tests_10a_rights.sql` sur la base de recette.

> **Hérité de la mission 11a (19/11/2026, ADR-224)** : relevé des limites de relecture : atomicité
> de la session de vendeur après une API tombée (OP-N158), tests faibles de `vendor-pin` (OP-N159 :
> `23505` vers `409`, route non marquée en `401` ou `404`) et verrou des lots avant la RLS (OP-N161)
> ; balayage des droits de `cashless_pin` et de `cashless_app` (`tests_11a_rights.sql` rejoué sur la
> base de recette).
> Hérité aussi (OP-N153, mission 13 confirmée par le porteur le 19/11/2026) : retrait de
> `refund_deposit(uuid, uuid)` avec ses appelants (`refund_deposit_from_balance`, `gen_tests.py`,
> schéma de référence) ; test : `tests_11a_rights.sql` (« exécutable par aucun rôle ») reste vert.
> OP-N155 : voir la mission 12b (condition bloquante de production).

> **Hérité de la mission 9b (17/11/2026, OP-N149)** : balayage d'isolation entre organisateurs d'un même partenaire pour les 20
> opérations ajoutées au contrat (`isolation-9b.spec.ts` ne prouve que l'isolation entre partenaires) ; mutation : retirer un
> contrôle applicatif doit faire échouer le balayage.

> **Hérité de la mission 9b (17/11/2026, à proposer au porteur : mission à fixer)** : OP-N134 (`closing_balance` déclaré recoupé
> avec la somme des lignes) ; OP-N135 (règle « somme des lignes rapprochées <= montant de la transaction sur ce compte », règlement
> PSP en plusieurs virements) ; OP-N136 (`explained_by_anomalies` exposé au contrat, une ligne par anomalie) ; OP-N142 (pagination
> par numéro d'écriture sur plusieurs grands livres, traçage du relevé festivalier, double compte de l'export comptable) ;
> OP-N143 (`closing_balance` du relevé JSON, index couvrant `posting(account_id) INCLUDE (amount)`) ; OP-N144 (défaire un
> rapprochement à deux personnes, aucune voie de contournement du recrédit d'un `FAILED`) ; OP-N138 (règle voulue, rien à lever).

> **Hérité de la mission 7 (tâches du 30/10/2026, ADR-139, ADR-140)** : OP-N90 (trace `offline_batch_retry` : vérifier
> en recette qu'aucune trace ne reste ouverte plus de 24 h) et OP-N91 (droits ajoutés : `discard_offline_snapshot_draft`
> et `mark_offline_retry_alerted` au signataire, `device_journal_imports_processing` à `cashless_app`, identifiants
> seuls) : revoir les listes d'`EXECUTE` figées et décider s'ils restent permanents.

> **Hérité de la mission 7 (consignation de WP21, 04/11/2026, ADR-141 à ADR-147)** : OP-N86 étendu
> (l'`INSERT` direct sur `anomaly` est gardé pour `cashless_app` avec sept appelants,
> `open_offline_anomaly` ajoutée) ; OP-N92 (rotation de la clé de signature des snapshots à deux
> personnes, acteur vérifié, avec OP-N56 ; lectures de `cashless_keyadmin` et `cashless_snapsign` à
> revoir) ; OP-N93 (alarme et seuil sur les entrées de snapshot publiées sans mot de passe,
> référence de la clé d'emballage, reprise du brouillon scellé au démarrage) ; OP-N94
> (`reduce_offline_shortfall` appelée par l'annulation du back-office, contrôle d'appartenance de
> l'acteur et de l'approbateur d'un import en base, migration `0050`) ; OP-N95 (`413` au lieu de
> `500` au-delà de 100 ko ; le refus au démarrage d'un `DATABASE_URL_MAINT` propriétaire ou
> superutilisateur est déjà livré par WP21, 04/11/2026) ; OP-N96 (relire l'enveloppe
> `event_device_sync_status_api` de la migration `0051` et son `EXECUTE` à `cashless_app`, ADR-148) ; OP-N97 (relire l'exemption de garde `pwd_pack_enc` dans
> `offline-snapshots.service.ts`, ADR-150). Les clés de signature par partenaire
> (OP-N93 a) partent en 12b (confirmé par le porteur le 04/11/2026).
> OP-N98 (NFR-005 : changement ordinaire visible en 60 s plus la boucle de production, `DELTA_AFTER_MS` gardé à 60 s ;
> à lever en ramenant le délai à 55 s au plus ou en reformulant NFR-005, ADR-151).
> OP-N99 (FR-024 : câblage des refus `LEDGER_LOCKED` et `SYNC_DEADLINE_PASSED` depuis le lecteur de conformité à
> prouver par deux cas d'intégration, refus et aucune écriture).
>
> **Reclassé V2 par la mission A (02/12/2026, ADR-308)** : les points de la passerelle ci-dessous (OP-N100 à OP-N113) ne
> sont pas levés mais ne se lèvent plus en V1 : leur levée passe à la mission V2 de la passerelle.
>
> **Hérité de la mission 8 (05/11/2026, ADR-159, ADR-162 à ADR-165)** : OP-N104 (perte maximale `EDGE_ONLINE` : mesurer sur une passerelle
> hostile, ou relayer la signature du terminal) ; OP-N122 (le central croit `pack_verified` des ventes relayées sans pouvoir le vérifier : même
> levée qu'OP-N104, preuve signée du terminal relayée et vérifiée, ADR-188) ; OP-N107 (procédure de rétablissement après passerelle perdue) ; OP-N108 (avis écrit du
> juriste sur le dépassement temporaire d'un plafond réglementaire à la recharge espèces) ; OP-N109 (aligner §9 de `SPECIFICATION.md` :
> « mêmes modules ») ; OP-N110 (`STALE` d'une époque forgée à `epoch + 1` ou `+ 2`) ; OP-N111 (propriétaire des migrations de la base
> locale distinct du rôle d'exécution, ADR-166) ; OP-N112 (procédure de détention des clés de site vérifiée en recette, ADR-167) ; OP-N113 (mission 12b : poignée de main mTLS
> de la passerelle signée par le composant matériel, fournisseur OpenSSL/PKCS#11 ou proxy, ADR-168).

> **Hérité de la mission 6 (29/10/2026, WP14)** : OP-N83 (cause du blocage d'un portefeuille : corrigée en cycle 2
> par la migration 0042, à relire en recette, ADR-134), OP-N84 (anciennes signatures de caisse : levé en cycle 2,
> migration 0041, ADR-135) et OP-N85 (reprise de la caution due après un arrêt entre COMMIT et `afterCommit`).
> **Dettes de sécurité consignées le 29/10/2026 (revue post-fusion, ADR-136)** : OP-N86 (rôle dédié au `psp-poller` ;
> retrait à `cashless_app` de `psp_poll_candidates`, `psp_events_to_retry` et de l'INSERT sur `anomaly`, au profit d'une
> fonction de la base) et OP-N87 (rôle propriétaire de `posting_cash_desk_guard` contrôlé au déploiement, ou garde qui
> refuse si la recherche est impossible) ; tests de borne dans `tests_cash_psp_rights.sql`, à inverser.
> OP-N88 (porteur, 29/10/2026) : fonction SQL dédiée qui verrouille les comptes d'une écriture dans l'ordre des
> identifiants avant la lecture des soldes, utilisée par `CHARGEBACK` (aujourd'hui via `wallet_topup_headroom`) et
> `PURCHASE` (lecture sans verrou), avec un test déterministe pour `PURCHASE`.
> L'interblocage fermeture / recharges espèces est corrigé (migration 0040, test `cash-concurrency.spec.ts`) :
> à rejouer sous la charge de la recette.

> **Hérité de la mission 5a, OP-N65 (ADR-108 ; décision du porteur du 19/10/2026)** : au rafraîchissement d'un jeton
> d'appareil, une représentation du jeton consommé est tolérée 60 s pour le même terminal. Mesurer en recette les
> pertes de réponse réelles ; si la grâce ne sert pas, revenir au mode strict et lever la limite.
>
> **Hérité de la mission 5a, OP-N67 (ADR-110 ; décision du porteur du 19/10/2026)** : l'attestation Android lit
> `attestationApplicationId` dans `softwareEnforced` (seul champ). Relever sur les appareils cibles où ce champ est
> placé ; s'il est matériel, revenir à la lecture stricte, sinon décider d'une preuve d'intégrité de l'app
> complémentaire (Play Integrity) ou garder la limite. Essayer aussi `@peculiar/asn1-android` 2.10.0 sur de vrais
> appareils (balise KeyDescription inconnue : refus fermé probable, non vérifié), et App Attest avec un objet réel
> enregistré et la vraie racine Apple.
>
> **Hérité de la mission 5a, OP-N72 (ADR-117 ; confirmé par le porteur le 21/10/2026)** :
> `POST /v1/device-enrollments` (sans compte) n'a pas de limite en amont ; chaque refus d'un code inconnu écrit dans
> la chaîne d'audit de la plateforme, et un attaquant aux nombreuses adresses n'est borné que par /64. Poser une
> limite de débit au répartiteur (ou à la passerelle) sur cette route, la vérifier sur l'environnement de recette,
> puis lever la limite (bornes : `tests_enrollment_limits.sql` §3 et §5).
>
> **Hérité de la mission 5b, OP-N77 (ADR-125 ; décision du porteur du 23/10/2026)** : `loadConfig` est commun à tous
> les processus ; en production, `IDEMPOTENCY_HMAC_KEY`, `ENROLLMENT_CODE_HMAC_KEY`, `VENDOR_PIN_SECRET` et
> `VENDOR_PIN_IDEMPOTENCY_SECRET` (ADR-126, 26/10/2026) sont exigés
> aussi par les processus des clés et de personnalisation, qui ne s'en servent pas. Faire lire à chaque processus ses
> seuls secrets, le prouver par un test par processus, puis lever le point (borne : `config.spec.ts`).
>
> **Hérité de la mission 5b, OP-N78 (ADR-127 ; décision du porteur du 26/10/2026)** : `vendor_pin_check` n'a pas de
> purge. Ajouter une fonction de purge bornée à la fenêtre de comptage des essais, exécutée par un rôle dédié (comme
> OP-N75), avec un test pgTAP, puis lever le point.
>
> **Hérité de la mission 5b, OP-N80 (consigné par WP14, 26/10/2026 ; proposée par l'agent)** : le verrou d'essai de PIN
> (`SessionLock`) tient une connexion de son pool dédié pendant toute l'ouverture de session. Mesurer en charge
> (tous les terminaux d'un événement qui ouvrent ensemble), ajuster la taille du pool ou rendre `429` à la saturation
> (aujourd'hui `500` après 10 s d'attente), avec un test, puis lever le point. Consigne d'exploitation : exiger
> `VENDOR_PIN_SECRET` et `VENDOR_PIN_IDEMPOTENCY_SECRET` dans les manifestes de déploiement (aucun manifeste dans le
> dépôt à ce jour) ; la rotation du second invalide seulement les empreintes d'idempotence des routes à PIN.
>
> **Mise en production, consigne de la mission 5a (OP-N54, OP-N71 ; décision du porteur du 21/10/2026)** : purger
> par le propriétaire de la base les lignes `api_idempotency` antérieures au déploiement, à T + 720 h, et vérifier que
> leur compte est nul. Fixer aussi `DEVICE_REQUEST_AUTHORITIES` (autorités `host[:port]` de l'API, sans joker ;
> obligatoire en production, ADR-113).
>
> **Hérité de la mission 4 (bracelets-nfc)**, à lever avant la production :
>
> **OP-N61 (ADR-98, décision du porteur du 15/10/2026)** — NFR-008 non prouvé à l'échelle : prouver que la clôture d'un
> lot, le rattrapage du préchargement (au-delà d'une tranche de 500) et le rechiffrement vont au bout sur un lot de
> 5 000 bracelets, avec au moins une relance sans double effet ; durées dans le rapport de recette (prouvé aujourd'hui :
> 600 cautions, 1 200 bracelets en 3 tranches, préchargement sur 3 bracelets).
>
> **OP-N45 (ADR-83 ; mission confirmée par le porteur le 15/10/2026, ADR-101)** — décrire et
> vérifier l'aiguillage par chemin vers les trois processus (`x-process` du contrat) : `POST /media/auth-keys` et
> `/media-personalizations` n'atteignent que leur processus.

> **Dettes de sécurité héritées de la 14f (07/12/2026), à lever ou à accepter avant la production** : **OP-N271** (mot de passe SMTP scellé par `SMTP_KEYRING` sans KMS : rescellement sous KMS par la mission d'hébergement, **bloque la production**, ADR-322), **OP-N278** (garde anti-SSRF sans SIIT, `64:ff9b:1::/48`, `fec0::/10`, ADR-323), **OP-N279** (`mail.smtp` jamais essayé contre un vrai serveur, hors `PRODUCTION_ENABLED_SERVICES`, **bloque la production**), **OP-N275** (limite d'essais en mémoire du processus), **OP-N285** (levé le 07/12/2026 : essai de bout en bout `apps/back-office/e2e/demo/op-n285.spec.ts`, à rejouer en recette), **OP-N280** (relecture humaine des fichiers listés), **OP-N281** (captures de la 14f à produire et à relire), **OP-N284** (rouge pré-existant de la matrice `x-roles` : `registerPersonalizedMedia`, `associateClaimCode`). La recette contrôle que ces limites tiennent.

- [ ] /spec-kitty.specify Recette de la V1 selon les critères d'acceptation (SPECIFICATION §15, §16). Test de charge à deux fois la cible (400 terminaux, 100 ventes par seconde sur le site, 40 sur un stand, 30 minutes) sans interblocage, sans écart dans `balance_drift`, latence serveur seul p95 ≤ 200 ms et p99 ≤ 500 ms. Test de coupure : 10 terminaux hors ligne pendant 30 minutes puis synchronisation, zéro doublon, anomalies ouvertes, `S-ATTENTE` = somme des dépassements. Tests minimaux de `sync_protocol.md` §13 de bout en bout. Test automatisé de cloisonnement entre partenaires sur toutes les routes de l'API. Vérification que les deux suites pgTAP, les 19 cas du moteur, le scénario de référence et les vecteurs du format B passent partout. Rapport de recette.
- [ ] /spec-kitty.plan Environnement de charge proche de la production (PostgreSQL 17 RDS, région provisoire `eu-west-3`). Outils de charge au choix de la mission, justifiés. Le test d'intrusion externe (ADR-44) reste à mener par l'auditeur avant le pilote : hors de cette mission.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission recette-v1
- [ ] /spec-kitty.review --mission recette-v1
- [ ] /spec-kitty.accept --mission recette-v1
- [ ] spec-kitty merge --mission recette-v1

---

## Mission V2 — Passerelle locale (reprise)

> Mission **non planifiée en V1** : reprise de la passerelle locale quand la V2 sera décidée. Dépend de : mission A
> (ADR-304, ADR-308) et de la recette V1. À spécifier alors ; l'entrée ci-dessous porte la dette que la mission A lui
> transmet (règle 3 de `CLAUDE.md`). **Dette héritée de la mission B (OP-N223, ADR-309)** : `edge_counter_op` refuse
> toute recharge en espèces `EDGE_SYNC` (`ACCOUNT_MISSING`) ; la V2 la fait refuser proprement au plafond, test à
> l'appui (`tests_edge_fixes.sql`, `tests_edge_counter_ops.sql`, `tests_refund_drops.sql`).
>
> **Dette héritée de la mission A** : **OP-N218** (l'interrupteur `gateway_v2_switch` est ouvrable par le propriétaire de
> la base ; levée : suppression de l'interrupteur ou garde de production en base) ; **OP-N220** (scan Trivy de l'image de
> la passerelle retiré de la CI ; levée : scan rétabli en CI avant toute livraison de la passerelle) ; OP-N100 à OP-N113
> (reclassés V2, à lever ou à reprendre un à un).

- [ ] /spec-kitty.specify Reprise de la passerelle locale en V2 (SPEC 2.0 §9.7, ADR-304) : retrait de la garde `CL070` et de l'interrupteur `gateway_v2_switch` (ou garde de production en base, OP-N218), retrait des refus `GATEWAY_V2_ONLY` et de `x-release: V2`, retour du job `gateway-e2e` avec le scan Trivy de l'image (OP-N220), reprise des points OP-N100 à OP-N113.
- [ ] /spec-kitty.plan Mission A. Décider d'abord de la livraison de l'image de la passerelle ; aucune livraison sans scan en CI. Les tests de la passerelle gardés par la mission A (`apps/gateway/test/`, `test/integration/edge/`, `tests_edge_*.sql`) sont le point de départ.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : passerelle-v2-reprise-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

> **Décisions du 22/12/2026 (relecture de WP14)** : ADR-418 (redevance et casse légale à deux, `rejectPayoutResult`) ; OP-N381 (versement
> périmé ou résidu après préparation) à trancher avant le premier événement `PLATFORM` réel ; OP-N379 (ADR-419) : à lever
> par toute mission qui ajoute une route de contre-passation d'un achat « Autre ».
>
> **Décisions du 22/12/2026 (ADR-420, ADR-422)** : à reprendre par la mission **HE** : OP-N382 (seuil unique des codes d'enrôlement)
> et OP-N385 (comptage au back-office d'une caisse au terminal révoqué : revoir ce droit après le premier événement réel). Par la
> mission **PE**, avant le premier événement `PLATFORM` réel : OP-N384 (annulation d'une perte à deux personnes) et OP-N386
> (ADR-427 : rapprochement des autres achats d'une caisse en manque exigé avant une perte). Par une mission
> sur le compte du personnel : OP-N383 (langue préférée). **OP-N237 n'est levé qu'en partie** par RS : passer une dette de guichet en
> créance et créer la configuration PSP de la plateforme restent à livrer avant le premier événement `PLATFORM` réel.

---

## Mission RS — Rattrapage de la SPEC 2.0 : C, D, F, G et alignement sur la SPEC (décision du porteur du 21/12/2026)

> Décisions du porteur du 21/12/2026 : (1) R1 de la SPEC 2.0 adoptée, la SPEC prime sur les tests, qui s'alignent sur elle
> (ADR-411) ; (2) une seule mission pour les restes de C, D, F et G gardés par le tri du 18/12/2026 (ADR-408), **code
> compris** ; (3) **avant MU** (ADR-412, double écriture acceptée) ; (4) Spec Kitty complet, implémenteur et relecteur
> distincts par lot. H (juriste), I et les applications mobiles restent hors de RS. Le collaborateur prépare d'autres
> changements : ils passent après RS.
>
> Périmètre et dettes héritées : sections C, D, F et G ci-dessus (lire leurs encadrés « Hérité de… » et « Tri du 18/12 »).
> **C a déjà sa spécification et son plan** (`kitty-specs/guichet-deux-detenteurs-01M9K9KD/`, spec `a7e7301`, plan
> `7e907f8ad`, ADR-351, ADR-352, migration prévue `0123`, désormais prise : renuméroter) : les reprendre, sans refaire les
> décisions déjà prises. `PLATFORM` seul (ADR-313) : rien pour `LEGACY`, que MU retire.
>
> **Écart accepté au plan (21/12/2026, ADR-413, OP-N378)** : versement unique préparé par le système et validé par une
> seule personne de la plateforme ; levée par HE (second facteur, alertes) ou retour à deux ; test de borne au lot des versements.
>
> **Fichiers à faire relire par une personne** : migrations et fonctions du grand livre (`post_transaction`, comptes « Autre »,
> versements), chiffrement de la photo (`RECEIPT_KEYRING`), droits de la base.

- [ ] /spec-kitty.specify Rattrapage de la SPEC 2.0 (SPECIFICATION 1.4 ; ADR-408, ADR-411, ADR-412). Cinq parties : **(C)** guichet « Autre » : `createDeskTopup` (`CASH`, `OTHER`) à la place de `createCashTopup`, comptes « Autre » par moyen au nom du détenteur du guichet, preuve au-delà de 10 000, superviseur au-delà de 50 000, photo chiffrée effacée à 90 jours, comptage et fermeture de caisse par moyen, `TOPUP_OTHER` admis par la garde de conversion (ADR-292, ADR-293, ADR-298, ADR-351, ADR-352 ; spec de C reprise) ; **(D)** bracelet et caution : caution rendue en espèces seulement, mode C jamais rendu, `deposit_policy` figée après la publication, confirmation de casse vérifiée par le serveur au guichet de retour (OP-N225) (ADR-299, SPEC §7.9) ; **(F)** versements : versement unique préparé par le système à `ends_at` + délai du contrat, jamais avant `SETTLING`, jours ouvrés du pays et du partenaire, cycle préparé → bloqué → validé → confirmé → échec, deux personnes pour payé et échec, contestation vers le haut, rapprochement de la redevance, `getOperatorPayoutJustification` ouvert au `PLATFORM_ADMIN` (OP-N237), retrait d'un jour fermé borné (ADR-295 à ADR-297, ADR-385, ADR-389, ADR-397) ; **(G)** clôture : rappels 1 h, 6 h puis quotidiens, escalade au partenaire après trois, alertes de retard dans `getOperatorDashboard` (OP-N276), action à deux `OFFLINE_LIMITS_CHANGE`, réglages `enrollment_*_failures_per_hour` ; **(A)** alignement d'ADR-411 : inventaire des contradictions entre la SPEC et les tests, le schéma et le contrat, hors règles « à coder » d'une autre mission, chacune signalée puis alignée. Abandonnés : deux détenteurs, compensation, versements par bénéficiaire, « un bracelet = un événement » strict, borne.
- [ ] /spec-kitty.plan Partir de la SPEC 1.4 et, pour le détail des règles gardées, de `docs/archive/SPECIFICATION-2.0-CIBLE.md` (§5, §7.9, §8.5, §11, §12) ; reprendre le plan de C ; chaque règle entre par un test qui échoue ; migrations au premier numéro libre (après `0135`), sans reprise de données ; SQLSTATE au premier numéro libre de `sqlstate-map.ts` ; `.sql` générés jamais modifiés (`gen_tests.py`, `gen_golden.py`, `scenario_reference.json`) ; contrat : ajouts et retraits listés et soumis au porteur avant le code, `contract-baseline.json` avec « Décision du porteur » ; back-office en cinq langues ; points qui affaiblissent la sécurité soumis au porteur avant le code (retrait de `createCashTopup`, versement confirmé sans humain, jour fermé retiré) ; inventaire (A) livré en premier lot, ses alignements répartis ensuite ; SPEC mise à jour dans la même PR.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : rattrapage-spec20-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]
- [ ] revue post-fusion, relecture humaine des fichiers listés plus haut

## Mission AL — Alignement du code sur la SPEC (décisions du porteur du 21/12/2026, ADR-411 ; inscrite le 23/12/2026)

> **Pourquoi** : RS a livré l'inventaire (WP01, 49 lignes à décider) et son découpage (WP21, lots `L0` à `L20`, environ 27), mais aucun
> de ces lots n'a été lancé ni inscrit ici. Oubli constaté le 23/12/2026, après la fusion de RS.
>
> Dépend de : MU (ordre du porteur du 24/12/2026 : MU, AL, PE, puis collaborateur). À finir avant le premier événement réel.
> Sources : `kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md` (décisions en tête) et `alignment-plan.md` (lots, réserves au §9).
>
> **Déjà décidé** : 41 lignes corrigées selon l'inventaire ; AL-089 et AL-058 : corriger le code ; AL-046 et AL-057 (écritures manuelles au
> grand livre) : coder à deux personnes. **Déjà fait par RS** : AL-011 pour la recharge et la caution au guichet (`lock_own_cash_session`).
>
> **Mission créée le 26/12/2026** : `alignement-spec-01MAR4RK`, branche `feat/alignement-spec`. État des 49 lignes et décisions :
> `kitty-specs/alignement-spec-01MAR4RK/revalidation.md`.
>
> **Décisions du porteur du 26/12/2026** : écritures manuelles (AL-046, AL-057) à deux `OPERATOR_ADMIN`, montant calculé par le serveur,
> deux cas d'ajustement ; AL-055 (numéro de pièce complet) laissé aux changements du collaborateur ; AL-062, interdiction du guichet sur
> iOS gardée, SPEC corrigée ; AL-009, compte SMS du partenaire si la plateforme l'autorise ; AL-074, corps des webhooks refusés 64 Ko,
> 30 jours, plafonné ; AL-097, coupure des seuls rôles applicatifs ; AL-047, casse partagée selon le contrat (remplace OP-N227).
> OP-N405 (émetteur du grand livre) est repris par AL. Liste des changements du contrat **acceptée en
> entier par le porteur le 26/12/2026** (QR à 60 s compris). Vente tardive : « on suit la spec sur tout », donc portefeuille débité selon
> `spend_order` dans la limite du solde, reste à `offline_loss_bearer` (§12.1). Plan : 19 lots, fiche `docs/passation-AL/`.
>
> **Écarts de sécurité acceptés, consignés avant le code (WP01)** : OP-N407 (ADR-433, codé par WP07 et WP08), OP-N408 (ADR-434, WP13),
> OP-N409 (ADR-435, WP14), OP-N410 (ADR-436, WP15), OP-N412 (ADR-440, WP12) ; tous bloquent la production jusqu'à la relecture de leur
> code par une personne (porteur, 26/12/2026 ; étendu à OP-N412 par l'agent), OP-N409 aussi jusqu'à l'avis du juriste. Consigné sans mission : OP-N411 (montants relus en `Number`).
> **Ajouts du porteur du 26/12/2026** : lot WP20, frais d'activation (OP-N413, ADR-441) ; lot WP21, une clé de bracelets par partenaire
> (ADR-442) ; puis lot WP22, annulation exacte (ADR-447), et lot WP23, écriture de versement liée à son ordre (ADR-448), soit 23 lots
> au total. Écart accepté : OP-N414 (garde du profil de législation, ADR-443, WP06).
> **Clôture (29/12/2026)** : points laissés OP-N415 à OP-N435 (`docs/POINTS_OUVERTS.md` §21). Héritiers : mission FE (OP-N421 et ses
> compléments) ; mission du contrat v3 (OP-N430, **bloque la production** (porteur, 29/12/2026), retrait d'un événement accepté ; OP-N431) ; mission de la passerelle V2 (OP-N415,
> habilitations OP-N426, refus non réglables OP-N424) ; mission HE (**OP-N434, bloque la production**, avec OP-N133 ; OP-N429 et la
> limite de débit ; OP-N432) ; mission du fournisseur SMS réel (OP-N428). Sans mission désignée, au porteur : OP-N416, OP-N418,
> OP-N419, OP-N422 à OP-N427, OP-N433 ; consignes d'exploitation : `docs/passation-AL/exploitation-et-deploiement.md` (OP-N423).
> Relecture par une personne due : `docs/passation-AL/relecture-humaine.md` (OP-N417, OP-N420 en particulier). OP-N435 : suites.
>
> **À faire relire par une personne** : droits de la base (`L2`, `L13`, `L19`), clés (`L14`), grand livre (`L5`, `L7`, `L20`).

- [x] /spec-kitty.specify Alignement du code sur la SPECIFICATION (ADR-411) : revérifier d'abord les 49 lignes de l'inventaire dans le code actuel et noter pour chacune faite, à faire ou sans objet ; puis couvrir les lots `L0` à `L20` : identification, vendeurs habilités par point de vente, frais et version de configuration, profil de législation et comptes PSP, casse du partenaire, durée du QR, réglages et contraintes, preuves, relevé par article, vues en `security_invoker`, destruction programmée des clés, alignements qui affaiblissent la sécurité, écritures manuelles à deux personnes.
- [x] /spec-kitty.plan Partir d'`alignment-plan.md` ; migrations au premier numéro libre (après `0149`) ; chaque règle entre par un test qui échoue ; un seul modèle de fonds (MU) ; un seul lot à la fois sur `post-roles.sql` et sur le contrat ; `L0` avant `L15` à `L20`.
- [x] /spec-kitty.tasks (19 lots, 26/12/2026)
- [x] spec-kitty next --agent claude --mission alignement-spec-01MAR4RK (23 lots approuvés le 29/12/2026)
- [x] /spec-kitty.review --mission alignement-spec-01MAR4RK (23 lots approuvés le 29/12/2026)
- [x] /spec-kitty.accept --mission alignement-spec-01MAR4RK (29/12/2026, `e6638eca7`)
- [x] spec-kitty consolidate --mission alignement-spec-01MAR4RK (29/12/2026, squash `c3ddc118e`)
- [x] Fusion dans `main` par la PR #89 (29/12/2026, `10684d361`)

## Mission PE — Pertes « Autre » : rapprochement préalable et annulation à deux (écrite le 23/12/2026)

> Dépend de : AL (ordre du porteur du 24/12/2026 : MU, AL, PE, puis collaborateur). À livrer avant le premier événement `PLATFORM` réel.
> **Décisions du porteur du 29/12/2026** : (1) PE suit RE ; (2) plusieurs achats jamais reçus dans la même caisse et le même moyen passent en
> perte par **une seule demande groupée**, validée à deux, sous le plafond d'ADR-426 ; (3) ajouts au contrat autorisés s'ils sont ignorables par
> les applications actuelles et strictement nécessaires, sans retrait ni droit élargi ; liste exacte présentée avant toute fusion.
>
> **Fichiers d'argent à faire relire par une personne** : `other_payment_loss_room`, action `OTHER_PAYMENT_LOSS`, migration.
>
> **Laissé par la mission PE (30/12/2026)**, antérieur à PE : relecture en base de la demande approuvée d'une perte simple (OP-N470), confiée à la mission VQ. OP-N471 tranché : le total déclaré fait foi (ADR-478).

- [x] /spec-kitty.specify (30/12/2026) Pertes « Autre » (SPECIFICATION §3.4, §11.3 ; ADR-420, ADR-426, ADR-427 ; OP-N384, OP-N386) : dans une caisse fermée avec un manque, une perte est refusée en base tant que les autres achats de la même session et du même moyen ne sont pas rapprochés ; issue pour plusieurs achats jamais reçus dans la même caisse, qui ne doivent pas se bloquer l'un l'autre, soumise au porteur ; annulation d'une perte confirmée, à deux personnes et avec motif, quand l'argent arrive ensuite, suivie du rapprochement normal.
- [x] /spec-kitty.plan (30/12/2026) Chaque règle entre par un test qui échoue ; migration au premier numéro libre (après `0149`) ; plafond d'ADR-426 conservé ; `.sql` générés jamais modifiés à la main ; écrans du back-office en cinq langues.
- [x] /spec-kitty.tasks (30/12/2026)
- [x] spec-kitty next --agent claude --mission pertes-autre-01MB24S9
- [x] /spec-kitty.review --mission pertes-autre-01MB24S9
- [x] /spec-kitty.accept --mission pertes-autre-01MB24S9
- [x] spec-kitty merge --mission pertes-autre-01MB24S9

## Mission MU — Modèle d'argent unique (audit, D-043, ADR-407 ; écrite le 21/12/2026)

> Dépend de : phase 3 de l'audit. Mission créée le 24/12/2026 : `modele-unique-01MAMQCC`, branche `feat/modele-unique`.
>
> **Décisions du porteur du 24/12/2026** : (1) `funds_model` quitte le contrat d'API dans MU, sans attendre RV (ADR-428) ; (2) MU
> livre l'enregistrement du **virement PSP → banque** (`PSP_SETTLEMENT`), qu'aucune route n'écrit : demande et approbation par deux
> `PLATFORM_ADMIN` distincts (ADR-429, ADR-430, OP-N387) ; (3) ordre : MU, AL, PE, puis les changements du collaborateur. La liste exacte
> des retraits et ajouts du contrat est soumise au porteur au plan, avant le code ; la note aux équipes n'est envoyée que par lui.
>
> **Ajout du porteur du 24/12/2026** : le justificatif d'un versement refait après un échec garde son détail (ADR-431, OP-N389, WP07).
>
> **Fichiers d'argent à faire relire par une personne** : `post_transaction`, vues de position et de versement, générateurs.

> **État au 26/12/2026** : fusionnée dans `main` (PR #87, `5dd92410b`), relue par une personne (`docs/passation-MU/relecture-humaine.md`) ;
> preuves : `docs/passation-MU/preuves.md`. **Reportés** : à HE, création, activation et suspension d'une configuration
> PSP de la plateforme (OP-N237, ADR-432) ; à AL et PE, aucune règle, mais migrations après `0149` et un seul modèle ; à RV, le grand
> livre créé à l'acceptation s'ouvre au nom de la plateforme (garde de `0146`), et `funds_model` a déjà quitté le contrat. **Mission à choisir par le porteur, avant le premier événement réel** : OP-N393 (identités
> données par l'API), OP-N395 et OP-N397 (virement mal saisi ou tardif), OP-N398 (plusieurs devises). **Sans urgence** : OP-N390, OP-N394,
> OP-N396, OP-N399 à OP-N402, OP-N404, OP-N405, OP-N406. **Avant tout envoi à la démonstration en ligne** : OP-N403.

- [x] /spec-kitty.specify Retrait du modèle `LEGACY` et virement PSP → banque (ADR-407, ADR-428, ADR-429 ; SPECIFICATION §4.4, §5.2, §5.3, §5.8, §11.4, §12.1, §16) : un seul modèle de fonds, `PLATFORM` ; `scenario_reference.json` réécrit dans ce modèle et dans l'ordre de clôture d'ADR-309 ; `L-ESP-A-RENDRE` et autres restes retirés ; schéma consolidé produit depuis les migrations, en lecture seule, avec une étape de CI qui échoue s'il est périmé (ADR-400) ; base de démo régénérée.
- [x] /spec-kitty.plan Migration au premier numéro libre ; `.sql` générés jamais modifiés à la main (`gen_tests.py`, `gen_golden.py`, `scenario_reference.json`) ; prouver d'abord que le nouveau scénario échoue sur l'ancien ordre ; colonne `funds_model` : la retirer ou la figer à une valeur, à décider au plan ; aucune reprise de données (aucun événement réel).
- [x] /spec-kitty.tasks (16 lots, 24/12/2026)
- [x] spec-kitty next --agent claude --mission modele-unique-01MAMQCC
- [x] /spec-kitty.review --mission modele-unique-01MAMQCC
- [x] /spec-kitty.accept --mission modele-unique-01MAMQCC
- [x] spec-kitty merge --mission modele-unique-01MAMQCC (`consolidate`, squash `32a1fdfd7`)

## Mission RV — Revue v3 : contrat négocié, publication, hors ligne par événement (audit, D-006, D-030 ; écrite le 21/12/2026)

> Dépend de : MU. **Une seule version du contrat d'API**, annoncée aux équipes clientes ; liste :
> `audit-spec/07_D06_interfaces/changements_contrat.md` ; texte de départ au commit `c45dce665`. Grosse mission : la découper au plan.
>
> **Droits retirés, un test de refus pour chacun** (C-D01-007) : création d'événement par le partenaire ; politique hors ligne
> générale de l'organisateur ; code d'enrôlement par l'`OPERATOR_ADMIN` (D-010) ; frais `OPERATOR_CONTRACT` dès `LIVE`.
>
> **Hérité de RS (SPEC §7.9, FR-202)** : la caution d'un lot est figée dès la publication. La garde de RS (`0139`, `CL097`) se
> déclenche à la sortie de `DRAFT`, faute de publication en base ; l'étendre à `event.published_at` dans la migration qui le crée,
> avec un test : caution changée après publication et avant `LIVE` → refus.

- [ ] /spec-kitty.specify Règles marquées « à coder par la mission v3 » dans SPECIFICATION et `sync_protocol.md` : publication, acceptation et refus de l'événement, contrat négocié et modèles (ADR-383 à 391) ; grand livre créé à l'acceptation (§4.4) ; grand livre commun (§4.2, §12.1) ; remise à zéro annuelle `uv_deadline` ; hors ligne par événement avec reprise des plafonds (ADR-393) ; résultat d'un versement à deux personnes (ADR-397) ; acceptation par un seul administrateur réauthentifié et avertissement si un seul administrateur (ADR-398) ; statuts d'annulation d'une vente (§3.4) ; annulations hors ligne contrôlées et lignes de vente invalides (`sync_protocol.md` §7.2, §7.3) ; jeton d'approbation pour fermer une caisse au guichet (§3.4) ; version minimale de l'app des terminaux (§8.2) ; `REVERSAL_NOT_ALLOWED` en 422 (ADR-123) ; profils hors XOF et XAF refusés (§4.1).
- [ ] /spec-kitty.plan Contrat d'abord, avec `contract-baseline.json` et la décision du porteur ; version majeure de `info.version` ; une migration par sujet ; confirmer ADR-392 (encore « Proposée ») avant de coder ; tests de borne d'OP-N371 et OP-N372 ; écrans du back-office en cinq langues ; durée de réauthentification de 300 s à confirmer.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : revue-v3-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Mission HE — Hébergement et production (audit, D-035 ; écrite le 21/12/2026)

> Dépend de : région confirmée (mesure de latence depuis Dakar, OP-N11 ; avis du juriste). **Obligatoire avant tout argent réel.**
>
> **Dettes de sécurité levées, chacune avec son test** : OP-N41 et N73 (KMS des bracelets et des terminaux), N43 (identité du
> festivalier), N45 (aiguillage), N89 (signature des snapshots), N131 (copie externe des scellements), N133 (propriétaire des
> `ops_*`), N155 (IBAN), N271 (clé SMTP), N278 (anti-SSRF), N321 (clés réelles de la démo à retirer), N322 (compte de service
> Keycloak limité), N323 (droits du coffre), N324 et N326 (clés des photos). **Compartiment S3 des photos** (ADR-417) : privé, sans Object Lock ni versions, droits IAM séparés, essai réel avant `PRODUCTION_ENABLED_SERVICES`. Sans droit de lister, S3 répond 403 et non 404 pour un objet absent : le vérifier à l'essai réel. Tant que `photo-store` n'est pas essayé, les processus public et maintenance ne démarrent pas en production. Aussi : N132 (alertes) et N376 (recette en production).

- [ ] /spec-kitty.specify Mise en production (SPECIFICATION §2.3, §3.3, §12.2, §13, §15 ; ADR-402, ADR-403, ADR-405, ADR-451) : clés au KMS, coffre et droits IAM séparés ; aiguillage vers les 12 processus ; double authentification des administrateurs ; sauvegarde continue, base de secours et seconde région ; alertes critiques à deux personnes d'astreinte ; guide d'exploitation et fiches d'incident ; configuration PSP au nom de la plateforme : création, activation et **suspension** par un `PLATFORM_ADMIN`, impossibles aujourd'hui par l'API (OP-N237, OP-N392, ADR-432), avant le premier événement réel.
- [ ] /spec-kitty.plan Commencer par la liste des dettes et leur test de levée ; `PRODUCTION_ENABLED_SERVICES` service par service, après l'essai réel de chacun ; essai de restauration chronométré ; délai de connexion HTTP accordé avec le répartiteur (ADR-396) ; coût à soumettre au porteur avant toute ressource payante ; visibilité du dépôt à revoir.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : hebergement-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Mission CT — Contestation de carte tardive (audit, D-045 ; OP-N222 ; écrite le 21/12/2026)

> Dépend de : RV. Sortie de la mission H, qui est suspendue. Bloque la production si la carte est ouverte.

- [ ] /spec-kitty.specify Une contestation reçue après le verrouillage du grand livre n'est écrite nulle part (SPECIFICATION §12.1, OP-N222, ADR-309) : décider où elle s'écrit et qui la paie, sans rouvrir un grand livre `LOCKED`.
- [ ] /spec-kitty.plan Soumettre les options au porteur au plan (créance hors grand livre, grand livre de la plateforme) ; aucun webhook abandonné en silence.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : contestation-tardive-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Mission AF — Anonymisation des comptes festivaliers (audit, D-028, D-039 ; OP-N328, OP-N375 ; écrite le 21/12/2026)

> Dépend de : durées confirmées par le juriste (OP-N12) ; le code peut partir avec la valeur provisoire de 13 mois.
> Obligatoire avant le premier événement réel.

- [ ] /spec-kitty.specify Anonymiser le numéro et l'historique nominatif d'un compte à l'échéance, ou sur demande au support (SPECIFICATION §13.5, ADR-404) ; écritures gardées sans lien nominatif ; export des données d'une personne ; règle « aucune donnée personnelle dans `memo` ni `metadata` » avec son test ; purge des codes à usage unique.
- [ ] /spec-kitty.plan Tâche du processus `maintenance` ; ne jamais modifier une ligne scellée (§13.7) ; rejouer les anonymisations après une restauration ; procédure de support écrite ; vérifier les règles des magasins d'applications.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : anonymisation-festivaliers-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Mission EA — Événement annulé (audit, D-022, ADR-399 ; OP-N373 ; écrite le 21/12/2026)

> Dépend de : RV, **réponses du porteur et du juriste à OP-N373**. Ne pas lancer avant.

- [ ] /spec-kitty.specify Annuler un événement et rembourser les soldes payés hors du système, depuis une liste produite par celui-ci (SPECIFICATION §12.1, ADR-399).
- [ ] /spec-kitty.plan Nouveau statut et type d'écriture propre ; annulation à deux personnes ; ne pas rouvrir `WALLET_REFUND` ; liste des soldes sans donnée personnelle superflue ; bracelets anonymes selon la décision.
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel : evenement-annule-…]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

## Mission KA — Contrôle d'âge à la vente (sorti de la mission K par le porteur le 12/12/2026)

> Dépend de : K (`profil-utilisateur-01M9MNK0`, date de naissance au profil). Décision du porteur du 12/12/2026 au
> specify de K : « profil seul ; le contrôle d'âge à la vente (catalogue, terminal, hors ligne, bracelet anonyme) est
> une mission suivante ». Besoin consigné ici avant tout `/spec-kitty.specify` (`CLAUDE.md`).
> **Périmètre** : âge minimal par produit au catalogue (par exemple alcool, 18 ans) ; refus au terminal d'une vente
> d'un produit soumis à un âge quand le porteur du bracelet est trop jeune ; comportement hors ligne (l'âge doit être
> connu du terminal sans réseau : donnée au snapshot ou sur le bracelet, à trancher) ; **bracelet anonyme** (sans
> profil, donc sans âge : refus, contrôle visuel par le vendeur, ou autre, à trancher) ; profil incomplet, qui devient
> alors bloquant pour un achat soumis à un âge (décision de K : « le blocage viendra avec le contrôle d'âge »).
>
> **Hérité de K (12/12/2026, ADR-353)** : la date de naissance vient du profil de K (comptes festivaliers et personnel) ;
> KA rend le **profil incomplet bloquant** pour un achat soumis à un âge (K le demande à chaque connexion sans jamais
> bloquer). Un bracelet anonyme n'a ni profil ni âge.
> **À trancher au specify** : règle pour le bracelet anonyme ; seuil par pays (profil de législation `rules`) ou par
> produit ; donnée d'âge transmise au terminal (minimisation : un booléen « majeur » plutôt que la date) ; avis du
> juriste. Règle 1 de `CLAUDE.md` : toute donnée personnelle ajoutée au snapshot ou au bracelet est soumise au porteur
> avant d'être codée.

- [ ] /spec-kitty.specify Contrôle d'âge à la vente (SPEC 2.0 §5 catalogue, §9 hors ligne, §13.5 ; mission K) : âge minimal par produit ; refus au terminal, en ligne et hors ligne ; règle du bracelet anonyme ; profil incomplet bloquant pour un achat soumis à un âge
- [ ] /spec-kitty.plan Donnée d'âge minimale au terminal (booléen ou tranche plutôt que la date de naissance) ; snapshot hors ligne et format du bracelet inchangés sans décision du porteur ; tests de refus en ligne et hors ligne ; aucun faux en production
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission CP — Charte performance et sécurité (demande du porteur du 18/12/2026)

> Besoin : une charte des meilleures pratiques pour la vitesse et la sécurité du système, tirée de recherches sur l'état
> de l'art, domaine par domaine. **Première version écrite le 18/12/2026**, hors boucle Spec Kitty (document seul, aucun
> code) : `docs/10-charte-performance-securite.md`, 10 domaines, à valider par le
> porteur. Les lots ci-dessous appliquent ses constats ; aucun ne démarre sans son accord.
>
> **Constat principal (NODE-1)** : une coupure de PostgreSQL arrêtait le processus de l'API. Corrigé le 18/12/2026 (ADR-396).

- [x] Recherches et première version de la charte
- [ ] Validation de la charte par le porteur
- [x] Robustesse de l'API (charte NODE-1 à NODE-3, ADR-396) : faite le 18/12/2026 sur `feat/robustesse-api`, hors boucle Spec Kitty (petit lot, sans contrat ni règle d'argent) ; à relire et à fusionner
- [ ] /spec-kitty.specify Banc de charge et mesures (SPEC §15, ADR-45, ADR-60 ; charte MES-1 à MES-3) : test à débit imposé, métriques et traces, puis réponse aux points « à mesurer » de la charte
- [ ] /spec-kitty.plan Outil de charge et dépendances d'observabilité à soumettre au porteur (ADR-78) ; données de taille réaliste ; rôle applicatif ; machine sans autre activité
- [ ] /spec-kitty.specify Limite de débit générale (charte API-4 ; `docs/08-pile-logicielle.md` §4) : emplacement des compteurs partagés à décider par le porteur
- [ ] /spec-kitty.tasks, puis implement, review et accept pour chaque lot

---

## Mission PS — Photos de profil sur S3 (décision du porteur du 22/12/2026, ADR-417)

> Suite de la mission RS : reprend pour `profile_photo` le stockage livré pour les reçus (WP05, WP07). Aucun changement du
> contrat, des lecteurs ni des durées. Suppression à la demande de l'utilisateur : l'objet S3 est supprimé, avec reprise.

- [ ] /spec-kitty.specify Photos de profil dans le stockage S3 privé (SPEC §13.5 ; ADR-354, ADR-417) : envoi, lecture, remplacement, suppression à la demande et purge ; reprise des photos déjà en base (démonstration)
- [ ] /spec-kitty.plan Réutiliser le port de stockage des reçus ; objet remplacé ou supprimé effacé sans oubli ; `ciphertext` retiré de `profile_photo` après la reprise ; droits de la base et de S3 au plus juste
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission AR — Archivage des photos de reçus (demande du porteur du 22/12/2026 ; OP-N380)

> Besoin : à 90 jours, transférer la photo dans un stockage objet qui appartient à la plateforme au lieu de l'effacer, **si
> la loi le permet**. Dépend de : avis écrit du juriste, mission HE (compte de stockage, clé au KMS). Sans avis, rien ne
> change : effacement à 90 jours (ADR-352).
>
> Questions au juriste : finalité (litige, fraude, comptabilité) ; durée maximale de l'archive ; information du
> festivalier ; pays d'hébergement et formalités CDP ; photos sans échéance (OP-N325, ADR-416). La durée ne peut pas être
> illimitée sans son accord écrit.

- [ ] Avis écrit du juriste
- [ ] /spec-kitty.specify Archivage des photos de reçus (SPEC §13.5 ; ADR-352, ADR-416 ; ADR à écrire) : à l'échéance de 90 jours, copie chiffrée dans le stockage objet, vérifiée, puis effacement en base ; lecture sur demande motivée et auditée ; effacement définitif à la durée fixée par le juriste
- [ ] /spec-kitty.plan Stockage S3 privé, clé d'archive au KMS distincte de `RECEIPT_KEYRING`, règle d'expiration, aucune suppression en base avant contrôle de l'empreinte, reprise après panne sans perte ni doublon ; `@aws-sdk/client-s3` déjà dans la pile ; droits soumis au porteur
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission FE — Forme des écritures contrôlée par la base (décision du porteur du 28/12/2026, ADR-449)

> Besoin : aujourd'hui la base vérifie l'équilibre et certains types, pas les comptes admis pour chaque type. Une API compromise peut
> donc déplacer de l'argent, sans seconde personne, sous un type mal formé (OP-N421, prouvé pendant la mission AL).
> Dépend de : AL (annulations, ADR-447 ; versements, ADR-448). OP-N421 bloque la production (porteur, 29/12/2026).
>
> **Hérité d'AL** : le test qui fige la liste des types sans contrôle de forme ; elle DOIT finir vide, ou chaque exception être acceptée par
> le porteur. Aussi à fermer (OP-N421) : les clés
> d'idempotence construites par le serveur, hors versements, à réserver à leur type d'écriture après inventaire des appels à
> `post_transaction` ; la base n'impose pas qu'une recharge « Autre » soit rattachée à une session de caisse (lu, non essayé). **Limite qui restera** : une vente inventée mais bien formée. Voir aussi OP-N56 (la base n'authentifie pas les personnes).

- [ ] /spec-kitty.specify Contrôler en base la forme de chaque type d'écriture (SPECIFICATION §5.3, §5.4 ; ADR-449, OP-N421) : comptes et sens admis par type, objet métier exigé quand il existe (virement de PSP, créance du guichet, caution, clôture de caisse, contestation) ; refus par défaut d'un type sans forme
- [ ] /spec-kitty.plan Règles tirées du tableau de la SPEC §5.3, en une seule source ; contrôle au `COMMIT` ou dans `post_transaction` selon le coût mesuré sur une vente et une recharge ; aucune voie légitime cassée (en ligne, hors ligne, passerelle, PSP, clôture, démonstration) ; aucun droit nouveau ; relecture par une personne
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Modèle — mission non prévue dans le découpage initial

> Quand un nouveau besoin fonctionnel est décidé en cours de route plutôt que planifié ici dès l'origine, ajoute
> une entrée ici **et** enrichis la section correspondante de `PRD.md` dans le même geste, avant ou au moment du
> `/spec-kitty.specify` — pas après coup. Le skill `spec-kitty-docs-maintain` doit normalement te le rappeler le
> moment venu, mais ne compte pas uniquement là-dessus.

## Mission N — [nom de la mission]

- [ ] /spec-kitty.specify [besoin concret, sections de SPECIFICATION et ADR concernées]
- [ ] /spec-kitty.plan [contraintes techniques concrètes tirées de PRD.md et SPECIFICATION]
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission AE — Annulation d'un événement (décision du porteur du 22/12/2026, ADR-456)

- [ ] /spec-kitty.specify Annulation d'un événement de `PUBLISHED` à `LIVE`, par deux personnes : liste des remboursements, rapprochement avant `CLOSED`, bracelets anonymes au guichet (SPEC §18.1 ; ADR-456 ; OP-N436)
- [ ] /spec-kitty.plan Type d'écriture et état d'annulation à écrire dans la SPEC avant le code ; aucun code de la mission v3
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission BC — Commandes de bracelets (décision du porteur du 22/12/2026, ADR-468)

- [ ] /spec-kitty.specify Commande de bracelets par lot, statut demandée, acceptée, livrée, sans paiement dans le système ; alerte sous 10 % de bracelets non affectés ; bracelet défectueux déclaré (SPEC §18.13 ; ADR-468)
- [ ] /spec-kitty.plan Poste `PERSONALIZER` du partenaire ; code imprimé facultatif sur les lots `VIP` et `STAFF` (ADR-459)
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission BP — Bonus de recharge et pourboires (décision du porteur du 22/12/2026, ADR-461)

- [ ] /spec-kitty.specify Bonus de recharge par palier et pourboire par vendeur, **après la mission v3** (SPEC §18.6 ; ADR-461 ; OP-N441)
- [ ] /spec-kitty.plan Schémas d'écriture à écrire dans la SPEC avant le code ; enveloppe de crédits offerts imposée par la base
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission TP — Parc de terminaux, origine « apporté par » (décision du porteur du 22/12/2026, ADR-465)

- [ ] /spec-kitty.specify Liste, affectation, révocation et origine des terminaux (partenaire, organisateur, commerçant) (SPEC §18.10 ; ADR-465)
- [ ] /spec-kitty.plan Même enrôlement sécurisé que pour tout terminal ; inventaire et prêt hors périmètre (V2)
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]

---

## Mission RE — Annulation d'une recharge en espèces, à deux personnes (décision du porteur du 29/12/2026, ADR-471)

> Lève la première moitié d'OP-N430, qui bloque la production. Précisé par le porteur le 29/12/2026 : **corriger** (bonne recharge,
> plus petite, puis annulation de la mauvaise, en une opération) ou **annuler** en entier ; refus si le solde ne suffit pas ; caisse
> encore ouverte, même terminal, bracelet relu ; message WhatsApp ou SMS au festivalier qui a un compte (premier envoi aux
> festivaliers) ; espèces seulement.
> **Ajout du porteur le 29/12/2026 (soir), ADR-476** : dans tous les cas, notification dans une liste de l'application et alerte sur le
> téléphone (éteinte sans clés Firebase et Apple, OP-N457) ; renvoi si l'issue d'un envoi est inconnue ; champ `corrects_id` de l'historique.
>
> **Laissé par la mission RE (29/12/2026)**, détail dans `docs/POINTS_OUVERTS.md` §23 :
> - limite acceptée : la preuve du superviseur (OP-N456) ;
> - **HE** : p95 et pool (OP-N464), bail des envois et essai Firebase (OP-N465) ; **passerelle V2** : OP-N458 ;
> - **mission d'écrans** : filtres de la liste (OP-N461) ; **fermeture de compte** : jetons et messages (OP-N466) ;
> - **avant le pilote, à désigner** : numéros des routes de caisse (OP-N467, antérieur à RE) ;
> - **questions au porteur** : totaux des écrans (OP-N459), frais sur un achat « Autre » annulé (OP-N460), superviseur de
>   l'organisateur (OP-N462), réponses du guichet (OP-N463).

- [x] /spec-kitty.specify (29/12/2026, `annulation-recharge-especes-01MB1AQJ`, `056b0e6ac`) Recharge en espèces saisie par erreur : le caissier demande, un superviseur valide sur place, le festivalier est prévenu, écriture inverse exacte (SPEC §18.5 ; ADR-471 ; OP-N430, OP-N452)
- [x] /spec-kitty.plan (29/12/2026 ; ajouts au contrat acceptés par le porteur le même jour) Écrire d'abord dans la SPEC : solde déjà dépensé, session de caisse fermée, frais d'activation et caution prélevés ; étendre la liste fermée de l'ADR-447 en base ; relecture par une personne
- [x] /spec-kitty.tasks (29/12/2026, WP01 à WP08)
- [x] spec-kitty next --agent claude --mission annulation-recharge-especes-01MB1AQJ
- [x] /spec-kitty.review --mission annulation-recharge-especes-01MB1AQJ
- [x] /spec-kitty.accept --mission annulation-recharge-especes-01MB1AQJ
- [x] spec-kitty merge --mission annulation-recharge-especes-01MB1AQJ

---

## Mission VQ — Versement quotidien avec réserve (décision du porteur du 29/12/2026, ADR-472)

> À livrer avant le pilote. Règles d'argent acceptées par le porteur le 29/12/2026 (ADR-473).
>
> **Hérité de la mission PE (décision du porteur du 30/12/2026, ADR-478, sécurité)** : la base relit la demande approuvée, les deux personnes et leurs rôles pour une perte simple « Autre » (`record_other_payment_loss`), comme pour la perte groupée (OP-N470).
>
> **Décisions du porteur du 30/12/2026 (ADR-479)** : mode choisi avant `LIVE` ; montants les plus anciens payés d'abord ; un versement par jour de ventes, viré au jour ouvré suivant ; droit de place dû retenu en entier dès le début ; versement final validé par **une seule** personne (écart de sécurité consigné, OP-N378, test de borne à écrire ici). VQ reprend aussi OP-N467 (numéros du terminal dans les routes de caisse, avant le pilote) et OP-N469 (argent « Autre » arrivé après `RECONCILING`).

- [ ] /spec-kitty.specify Versement quotidien au choix de l'organisateur, réserve de 10 %, versement final à la clôture (SPEC §11.4, §18.5 ; ADR-472, ADR-473 ; OP-N440) ; relecture en base de l'approbation d'une perte simple « Autre » (SPEC §11.3 ; ADR-478 ; OP-N470) ; numéros du terminal enregistrés par les routes de caisse (OP-N467) ; voie tracée pour l'argent « Autre » arrivé après `RECONCILING` (OP-N469) ; décisions d'ADR-479
- [ ] /spec-kitty.plan Réécrire SPEC §11.4 avant le code ; étendre `payout` et sa garde (ADR-448) sans ouvrir de versement sans ordre ; compensation après versement (ADR-444) ; relecture par une personne
- [ ] /spec-kitty.tasks
- [ ] spec-kitty next --agent claude --mission [slug réel]
- [ ] /spec-kitty.review --mission [slug réel]
- [ ] /spec-kitty.accept --mission [slug réel]
- [ ] spec-kitty merge --mission [slug réel]
