# Fiche commune : implémentation et relecture des lots (mission MU, modèle d'argent unique)

- **Dépôt** (`<R>`) : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`.
- **Mission** (`<M>`) : `<R>/kitty-specs/modele-unique-01MAMQCC`. **Branche** : planification et fusion sur `feat/modele-unique`.

Ne relis pas `CLAUDE.md`, le README ni la SPECIFICATION en entier : l'essentiel est ici. Toute commande `spec-kitty` se lance
avec `LC_ALL=C LANG=C`.

## Ce que fait la mission

Un seul modèle d'argent : la plateforme émet les UV et tient la banque et les comptes PSP ; le détenteur du guichet tient les
caisses et le transit (ADR-407, ADR-313). L'ancien modèle `LEGACY` disparaît de la base, du serveur, du contrat (ADR-428), du
back-office, du scénario et de la démonstration. Une seule règle d'argent est ajoutée : le virement d'un PSP vers la banque, à
deux administrateurs de la plateforme (ADR-429). Le schéma complet est produit depuis les migrations (ADR-400).

Ordre : WP01 (contrat) et WP02 (garde en base) d'abord ; WP03 à WP06 et WP16 remettent les tests au vert ; WP07 et WP09 retirent les
doubles cas ; WP08, WP10, WP11 livrent le virement PSP ; WP12 la démonstration ; WP13 supprime la colonne ; WP14 et WP15 ferment.

## Démarrer

1. `cd <R>` puis `LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission modele-unique-01MAMQCC`
   (relecture : `… action review WPxx …`). Prends le lot avant ton premier commit. Lis ensuite `<M>/interfaces.md`, qui fait foi.
2. Travaille **uniquement** dans le worktree de ta lane. `cd <lane> || exit 1` avant toute commande.
3. Si ta lane dépend d'autres lanes : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` depuis la racine.
4. S'il manque `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` dans la lane : `mkdir -p node_modules/@cashless`,
   puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Règles

- **Sécurité** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret plus exposé, faux gardé)
  est décrit au porteur **avant d'être codé**, avec le risque et les options. Ne le code pas, continue le reste. Un renforcement
  se fait, puis se signale.
- **Aucune règle d'argent nouvelle** hors du virement PSP (C-001). Un montant ou un droit qui change pour un événement
  `PLATFORM` est un défaut, pas un choix.
- **Un test ne s'affaiblit pas pour passer.** Le montage du grand livre change ; l'attente ne change que si elle décrivait l'ancien
  modèle. Chaque attente changée ou test retiré va dans `docs/passation-MU/protection/WPxx.md` (modèle : `README.md` du dossier).
- **Test d'abord** : chaque règle nouvelle entre par un test qui échoue. Chaque contrôle ajouté a une mutation vérifiée au
  premier plan : retire le contrôle, constate l'échec, rétablis, compare avec la sauvegarde.
- Le schéma d'origine et les migrations déjà fusionnées (jusqu'à `0145`) ne se modifient pas. Les `.sql` générés
  (`tests_grand_livre_cashless.sql`, `scenario_reference_test.sql`) sortent de leurs générateurs. Aucune migration ne nomme un rôle.
- Reprendre une fonction SQL : partir de la définition réelle (`pg_get_functiondef` sur une base à jour), jamais d'une ancienne
  migration. Le corps repris ne diffère que des lignes annoncées ; `SECURITY`, `search_path`, volatilité et droits inchangés.
- Contrat : WP01 seul y touche. Aucun retrait hors de `<M>/contracts/contract-delta.md`.
- Fichiers : les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne. 100 caractères par ligne. Aucune
  dépendance nouvelle. Fichiers temporaires dans `<scratchpad>/wpXX/`.

## Base et tests

- Serveur : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`, conteneur `cashless-platform-pg17`. **Jamais les ports 5434 et 5435**
  (bases du porteur). `cashless_test` est réservée à l'orchestrateur. Chaque lot a sa base `cashless_muXX` (relecture :
  `cashless_murvXX`). Pose `PGDATABASE` pour toutes les commandes, tests unitaires compris.
- Remise à zéro, depuis la lane : `bash <R>/docs/passation-MU/scripts/base-seule.sh bash packages/ledger-sql/scripts/reset-db.sh`.
- pgTAP : `bash <R>/docs/passation-MU/scripts/pgtap.sh tests/<f>.sql`, ou toutes les suites en parallèle avec
  `PARTS=4 bash <R>/docs/passation-MU/scripts/pgtap-par.sh` (environ 3 minutes, base remise à zéro d'abord).
- Jest, depuis `apps/api`, dans le même appel : `export PGDATABASE=cashless_muXX; source ../../tools/dev-db/env.sh; SKIP_LATENCY=1
  npx jest <chemins> --maxWorkers=3 --forceExit`. Les suites de concurrence et de latence se jouent seules, avec `--runInBand`.
- Seulement les suites de ton lot ; l'orchestrateur lance la batterie complète. Lis le code de sortie, jamais à travers `| tail`.
  Aucun test en tâche de fond, aucun `pkill`.
- **Échecs connus, sans lien avec MU** : `tests_9b_rights`, `tests_14k_rights`, `tests_refund_drops` (un rôle de trop sur ce serveur) ;
  `claim-code-order.spec.ts` (délai de 5 s sous charge) ; `auth-keys`, `migrate-lock`, `vendor-pin-bounds` sous charge.
- **Rouge attendu entre lots** : après WP02, une suite reste rouge jusqu'au lot qui la possède (WP03 à WP06, WP16). Nomme-la dans ta note.

## Fin d'implémentation

1. `npx eslint` et `npx prettier --check` sur tes fichiers, `npx tsc --noEmit -p apps/api/tsconfig.json` (ou celui du back-office).
2. `git add <tes fichiers>` puis commit `feat(WPxx): …`, avec la ligne d'attribution donnée par ta session. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission modele-unique-01MAMQCC`.
4. `bash <R>/docs/passation-MU/scripts/align-lane.sh <lettre>`, puis `… move-task WPxx --to for_review --mission
   modele-unique-01MAMQCC --note "…"`. Pas de `--force` : si une garde bloque, signale-le.
5. Compte rendu de 25 lignes au plus : commits, retouches hors carte, écarts, points pour le porteur, fichiers à faire relire
   par une personne, preuves.

## Relecture (agent distinct de l'implémenteur)

Lis la section « À tenter de casser » du lot, puis cherche aussi : un test dont l'attente a faibli sans ligne dans la table de protection ;
un corps de fonction SQL repris avec une différence non annoncée ; un droit accordé en plus ; un `.sql` généré modifié à la main ;
un reste de `LEGACY` ou de `funds_model` hors de l'historique ; un montant qui change pour un événement `PLATFORM`.
Gardes à relancer selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`,
`tests_platform_ledger.sql`, `tests_conversion_guard.sql`, `tests_platform_views_payout.sql`, `sqlstate-map.spec.ts`,
`node tools/contract-stability/check.mjs`. Verdict : `… move-task WPxx --to approved --note "…"`, ou `--to planned
--review-feedback-file <fichier>`. Compte rendu de 20 lignes au plus.

## Consignes ajoutées en cours de mission

- 24/12/2026 : le porteur accepte l'accès P10 (ADR-430, OP-N388), pour `PSP_SETTLEMENT` seule, `PLATFORM_ADMIN`, connexion récente.
- 24/12/2026 : bases de la mission `cashless_muXX` (relecture `cashless_murvXX`). Les bases `cashless_wpXX` et `cashless_rvXX`
  viennent d'autres missions : ne pas y toucher.
- 24/12/2026 : découper les longues suites en parts indépendantes, lancées ensemble, chacune sur sa base ; deux agents au moins
  se partagent la machine (8 cœurs, 16 Go) : au plus 3 processus de test par agent. Ne retirer aucun test pour aller plus vite.
- 24/12/2026 (WP02) : `tests_refund_drops.sql` (tests 25 et 26) revient aussi à WP03, en retouche hors carte ; son test 44 reste un
  échec connu. `offline_snapshot_source_no_stats` et `edge_media_to_pack` (38) cèdent sous charge : les rejouer seules.
- 24/12/2026 (WP02) : aucune route ne crée une configuration PSP au nom de la plateforme (OP-N237, mission HE). Les tests, la
  démonstration (WP12) et le parcours de WP14 l'insèrent en préparation, comme `platform-fixtures.ts`. `preuves.md` le dit :
  SC-003 est prouvé **à partir d'une configuration PSP déjà en place**.
- 24/12/2026 (WP06) : le scénario passe de 46 à 41 transactions et ses numéros changent. `statements-world` (WP16) cite encore les
  anciens numéros 30 à 46 ; `closing-order` et `accounting-export` sont à revoir (WP05, WP16). Avant WP05 et WP16, fusionner aussi
  la lane f : `merge-deps.sh e f`, une fois WP06 approuvé.
- 24/12/2026 (WP06) : `tests_event_ledger.sql`, « 24 comptes communs » passe à 25 (`C-CONVERSION`) dès que les lanes c et f se
  rejoignent. WP07 fait cette retouche hors carte ; WP03 n'y touche pas, son scénario est encore l'ancien.
- 24/12/2026 (WP06) : `calculator.ts` force encore `LEGACY` (WP09) ; README et SPEC citent `--from-xlsx`, retiré, et l'ancien état
  final du scénario (WP15).
- 24/12/2026 (relecture WP06) : rouges hors de la première liste. `refund-reversal-matrix` et `mini-fixture` : WP04.
  `event-selection`, `selection-action` et `psp-config-fixtures` (configuration PSP encore au nom de l'organisateur) : WP05.
  `accounting-export` FR-023 (lignes PSP désormais tenues par la plateforme) : WP16.
- 24/12/2026 (relecture WP06) : WP14 vérifie dans son parcours l'échec de versement refusé à la personne qui l'a validé (`CL041`),
  sorti du parcours de clôture et gardé dans `tests_payout_schedule`. OP-N389 (justificatif après échec) : ne rien corriger sans
  décision du porteur.
- 24/12/2026 (relecture WP03) : `tests_payouts.sql` vérifie `CL041` et les transitions sur `settle_payout_core` : WP07 et WP09 gardent
  ces contrôles. Pour WP13, `funds_model` ne reste, côté suites de la base, que dans `single_funds_model*`.
- 24/12/2026 (relecture WP03), retouches sans urgence, confiées à WP07 : `tests_payouts.sql:352`, préférer `"LEGAL"` + `85a002` pour le
  « bénéficiaire d'un autre prestataire » (presque un doublon aujourd'hui) ; ajouter à `protection/WP03.md` le test retiré « le grand
  livre recopie le modèle » (`tests_platform_ledger.sql`).
- 24/12/2026 (relecture WP04) : tout montage passe par `conforming-ledger.ts`. `fundWallet` exige `C-CONVERSION`, donc un grand livre
  ouvert par `open_event_ledger`, et date par défaut à l'horloge de l'hôte (0,19 s d'écart mesuré avec la base) : WP05 le fait dater
  par la base (`coalesce($n, now())`, retouche hors carte) ; pour une fenêtre de temps, passer `occurredAt` lu en base.
- 24/12/2026 (relecture WP04) : WP05 retire `fundsModel` et `usePlatformEvent` de `cash-fixtures.ts`, s'ils n'ont plus d'usage.
- 24/12/2026 (relecture WP04) : un `CL001` (422) isolé sur `config_version`, dont `idempotency.spec`, vient d'un recul d'horloge de la
  base (OP-N390), pas de MU : rejouer la suite seule et le noter. Les suites `migrate-*` touchent aux rôles : seules, en série, sous
  `base-seule.sh`. Suites de latence : `snapshot-latency` est restée bloquée et `device-latency` était rouge, sans comparaison avec le
  départ ; WP16 les joue seules et compare.
- 24/12/2026 (relecture WP05), pour **WP16** : `invariants-cloture/concurrency.spec.ts` garde 4 tests rouges, à réécrire sur des lignes
  `PLATFORM` et `LEGAL` : 50 validations d'un lot ; 50 saisies puis 50 validations d'un résultat (résultat contraire tardif refusé) ;
  50 rejeux d'une demande (filtrer par grand livre et montant) ; SC-002 : au-delà du droit, cumul de deux lots en parallèle, puis après
  `FAILED` recrédité (+1 refusé, lot exact accepté, 1 de plus refusé), auteur différent du valideur ; invariant 2.
- 24/12/2026 (relecture WP05), retouches confiées à **WP16** : `suspendPlatformConfig` sans couper les déclencheurs (un `UPDATE` simple
  passe) ; `payout-export.spec.ts`, ajouter « `OPERATOR_ADMIN` seul : 403 » sur le lot forgé ; `operator-payout.spec.ts` test 5, vérifier
  le motif et pas seulement `FAILED` ; `protection/WP05.md`, corriger « montage seul » (export) et « 403 partout » (OP-N391).
- 24/12/2026 (relecture WP05), pour **WP07** : garder `CL055`, `CL098`, `CL099`, `CL101` et leurs tests.
- 24/12/2026 (relecture WP05), pour **WP09** : corriger OP-N391 (retirer `ORGANIZER_ADMIN` de `PAYOUT_ROLES` et des bénéficiaires disparus ;
  test d'abord : 403 ou 404 à la lecture seule et absence de la liste ; `payout-mixed-visibility` fige aujourd'hui le 200, à inverser).
  Garder `OPERATOR_ADMIN` seul en lecture. Contrôle de rôle de l'export (`payouts.service.ts`, vers 267) : le garder. Attentes
  `funds_model` à reprendre : `events.spec.ts` 179 et 281-299, `platform-reads.spec.ts` 61-85, `cascade.spec.ts` 180-183.
- 24/12/2026 : OP-N392 (suspension d'une configuration PSP de la plateforme) est reportée à la mission HE par le porteur (ADR-432) :
  n'ouvrir aucun droit. WP09 vérifie qu'un test refuse la suspension à `OPERATOR_ADMIN` et à `PLATFORM_ADMIN` (403), sinon l'ajoute.
- 24/12/2026 : le porteur fait corriger OP-N389 dans MU (ADR-431) : **WP07**, sous-tâche T083. Vue de lecture seule, total inchangé,
  aucune écriture au grand livre modifiée. WP14 le vérifie dans son parcours d'échec ; WP15 le reporte dans la SPEC §11.4.
- 25/12/2026 (batterie et relecture de WP16) : `consignation.spec.ts:226` borne les **lignes de tableau** à OP-N388. OP-N389 à OP-N392
  sont en puces : si **WP15** les passe en tableau, il relève la borne dans le même commit, en citant chaque OP.
- 25/12/2026 (batterie de WP16) : jouer `payment-latency` et `statement-latency` seules, chacune sur une base remise à zéro : à la suite
  d'autres mesures sur la même base, elles rougissent (910 ms et 1 677 ms) sans régression. Les suites de la passerelle ne se jouent pas
  en même temps que celles de l'API (délais de 5 s).
- 25/12/2026 (relecture WP16), pour **WP09** : refuser le rôle avant la validation du corps (422 aujourd'hui, défaut antérieur à MU) sur
  `payout-batches.controller.ts:51` (`ORGANIZER_ADMIN`) et `payouts.controller.ts:33` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`) ;
  `payout-export.spec.ts:33-37` est à revoir avec OP-N391. Pour **WP10** : deux cas à `x-roles-matrix` (`listPspSettlements`,
  `requestPspSettlement`). Pour **WP14** : dans `topup-journey`, la configuration choisie en LIVE est posée en amorçage (OP-N237).
- 25/12/2026 (décision du porteur, ADR-431 précisé), **T083** : nouvelle vue de détail en lecture ; `operator_payout_justification` et
  `validate_payout` restent inchangées, contrairement au texte du lot. WP07 livre la vue, son droit `SELECT` et la lecture de la
  plateforme ; **WP09** fait lire la nouvelle vue à l'API, là où elle rend le justificatif.
- 25/12/2026 (WP07) : `settle_payout` refuse tout appel (`CL098`). **WP09** retire la branche morte de `payouts.service.ts` et les
  lectures de `funds_model` (`payout-action`, `payout-target`, `entitlements`). **WP08** part des corps de `0147` ;
  `tests_single_model_functions` fige la liste des fonctions `payout` ouvertes à `cashless_app`.
- 25/12/2026 (relecture WP07), retouches confiées à **WP08** : ajouter à `protection/WP07.md` la ligne de l'empreinte
  d'`open_event_ledger` (`tests_psp_configurations.sql:215`) ; ajouter à `tests_payout_justification_retry.sql` les cas « premier
  versement inchangé après l'échec du second », deux grands livres et échec après un versement confirmé (la mutation « sans
  `f.seq < me.seq` » doit rougir). Ne citer ni `funds_model` ni `LEGACY` dans `0148`, même en commentaire.
- 25/12/2026 (relecture WP07), pour **WP09** : `payouts.service.ts`, l. 153 lit `operator_payout_justification_detail`, avec un test
  côté prestataire après un échec ; branche `settle_payout` l. 329-360 ; `funds_model` l. 89, 92 et 318-329. Pour **WP13** : retirer
  l'exception `event_funds_model_frozen` de `tests_single_model_functions`. Pour **WP14** : détail après un et deux échecs, côté
  prestataire et côté plateforme. Dette connue : OP-N393 et OP-N394, à citer par WP15, rien à coder.
- 25/12/2026 (WP08), pour **WP10** : `record_psp_settlement` s'appelle après l'écriture, dans la même transaction, demande encore
  `APPROVED` ; charge `{ledger_id, channel, amount (nombre), bank_reference, scope_type, scope_id}`, clé `psp-settlement:<demande>`,
  source `BACKOFFICE`, exactement deux lignes. Codes : `CL103` référence prise, `CL104` demande ou écriture, `CL007` solde, `CL041`
  rôle, `23514` référence invalide, `P0002` hors prestataire ; ajouter `CL103` et `CL104` à `sqlstate-map`. NFR-004 (20 approbations
  simultanées) se prouve dans WP10, par un test versionné. Le chemin de l'API ne passe jamais par `post_transaction` seul (OP-N393).
- 25/12/2026 (WP08) : le solde d'un PSP n'était pas borné par `post_transaction` (compte « chaud ») : `record_psp_settlement` le borne.
  **WP15** corrige la phrase contraire de la documentation, s'il en reste une.
- 25/12/2026 (relecture WP08), pour **WP10** : la base ne contrôle pas le statut de l'événement ; appliquer `status-matrix` (`LIVE`,
  `RECONCILING`) et tester le refus. Tests versionnés à livrer : 20 approbations simultanées, même référence en parallèle, somme de deux
  virements au-delà du solde. Sans `CL103` et `CL104` dans `sqlstate-map`, pas de retour au point de sauvegarde en `FAILED`. Une clé
  absente de la charge donne `23502` : la valider avant. Lire `psp_settlement` sous `cashless_app` avec le prestataire. Pour **WP15** :
  citer OP-N395 et OP-N396.
- 25/12/2026 : le porteur a relu `0147`, `0148`, leurs droits et les quatre fichiers de versement de WP09
  (`docs/passation-MU/relecture-humaine.md`). Un lot qui retouche un de ces fichiers le dit dans son compte rendu : la différence est à
  relire.
- 25/12/2026 (relecture WP09), pour **WP10** : `media-isolation.spec.ts` compte 51 routes au lieu de 50 (`listPspSettlements`), à
  reprendre avec les deux cas de `x-roles-matrix`. Pour **WP11** et **WP12** : l'organisateur ne demande ni ne lit plus aucun versement,
  aucun bénéficiaire commerçant, résultat saisi par la plateforme seule, justificatif à plusieurs lignes après un échec. Pour **WP14** :
  jouer `closing-journey` et le détail après échec. Un lot qui change un droit ou une réponse joue `scenario/` et `invariants-cloture/`
  en entier : deux suites rouges avaient échappé à WP09.
- 25/12/2026 (tous) : poser `PGDATABASE` **avant** de sourcer `tools/dev-db/env.sh`, qui prend sinon `cashless_test` par défaut. Une remise à
  zéro de WP10 l'a visée par erreur (refusée par la garde de `0146`, base intacte). `x-roles-matrix` se joue sans `SKIP_LATENCY`.
- 25/12/2026 (WP10), pour **WP11** : liste `listPspSettlements` sans connexion récente, par grand livre, seul endroit où trouver une demande
  en attente ; demande, lecture par identifiant et décision avec connexion récente (gérer 401) ; motif d'échec par `getApprovalRequest` ;
  `channel` = suffixe d'`A-PSP-*` ; avertir si l'événement n'est ni `LIVE` ni `RECONCILING` (la demande passe, l'exécution échoue).
  Pour **WP12** : deux `PLATFORM_ADMIN`, PSP alimenté avant, événement `LIVE` ou `RECONCILING` avec son contrat. Pour **WP14** : demande,
  auto-approbation refusée, seconde personne, `FAILED` au-delà du solde, puis rapprochement des deux relevés par l'`OPERATOR_ADMIN`.
- 25/12/2026 (relecture WP11), pour **WP14** : comparer à l'écran, pour les trois profils, les écrans d'argent avant et après MU (FR-014), ce
  que WP11 n'a prouvé que par les tests. Pour **WP15** : citer OP-N398, OP-N399 et OP-N400 ; relire la SPEC §3.4 (ligne `PAYOUT` et
  paragraphe sur `confirmPayout`), retouchée par WP11.
- 25/12/2026 (WP11, cycle 2), pour **WP15** : citer OP-N401 ; SPEC §11.4 (point 5) parle encore de `LEGACY` ; ADR-397 se dit encore « pas
  encore codée » ; la note d'ADR-204 et ADR-296 (point 2) disent la redevance validée par la plateforme, ce qu'ADR-418, postérieur,
  remplace par `OPERATOR_ADMIN` à deux.
- 25/12/2026 (tous), Jest du back-office dans une lane : lier aussi les paquets d'`apps/back-office/node_modules` du dépôt principal
  (`@testing-library`…), sinon aucun test ne se charge. Trois parts en parallèle (`--shard=n/3 --maxWorkers=1`) : 80 s environ.
- 25/12/2026 (relecture WP12), pour **WP14** : partir d'une base neuve ; `cashless_demo` (5433, `demarrer.sh`) contient encore des grands
  livres `LEGACY` et appartient au porteur, n'y pas toucher. Pour **WP15** : citer OP-N402.
- 25/12/2026 (WP12), pour **WP15** : citer OP-N403 ; aucun envoi vers la démonstration en ligne avant la décision du porteur.
- 25/12/2026 (relecture WP13), pour **WP15** : citer OP-N404. Tous : lancer `check:schema` sous `base-seule.sh` si un autre agent teste.
