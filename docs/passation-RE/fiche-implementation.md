# Fiche commune : implémentation et relecture des lots (mission RE, correction de recharge)

- **Dépôt** (`<R>`) : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`.
- **Mission** (`<M>`) : `<R>/kitty-specs/annulation-recharge-especes-01MB1AQJ`. **Branche** : planification et fusion sur `feat/annulation-recharge-especes`.

Ne relis pas `CLAUDE.md`, le README ni la SPECIFICATION en entier : l'essentiel est ici et dans `<M>/interfaces.md`, qui fait foi sur les
noms, les numéros et les fichiers partagés. Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.

## Ce que fait la mission

Corriger ou annuler une recharge en espèces mal saisie, au guichet, à deux personnes. Les décisions du porteur du 29/12/2026 sont dans
`<M>/spec.md` et `<M>/plan.md` ; elles ne se rediscutent pas dans un lot.

## Démarrer

1. `cd <R>` puis `LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission annulation-recharge-especes-01MB1AQJ`
   (relecture : `… action review WPxx …`). Prends le lot avant ton premier commit.
2. Travaille **uniquement** dans le worktree de ta lane. `cd <lane> || exit 1` avant toute commande.
3. Si ta lane dépend d'autres lanes : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>`.
4. S'il manque `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` dans la lane : `mkdir -p node_modules/@cashless`,
   puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`. Pour le Jest du back-office, lier
   aussi les paquets d'`apps/back-office/node_modules` du dépôt principal.

## Règles

- **Sécurité** : tout écart au plan ou à la SPEC qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret plus
  exposé, faux gardé) est décrit au porteur **avant d'être codé**, avec le risque et les options. Ne le code pas, continue le reste.
  Un renforcement se fait, puis se signale. Aucun faux en production.
- **Un test ne s'affaiblit pas pour passer.** Une attente ne change que si elle contredit la SPEC : cite la section et l'ADR dans le
  compte rendu, ligne par ligne.
- **Test d'abord** : chaque règle nouvelle entre par un test qui échoue. Chaque contrôle ajouté a une mutation vérifiée au premier
  plan : retire le contrôle, constate l'échec, rétablis, compare avec la sauvegarde.
- Les migrations fusionnées (jusqu'à `0164`) ne se modifient pas. Les `.sql` générés sortent de leurs générateurs. Aucune migration ne
  nomme un rôle `cashless_*` : les droits vont dans `post-roles.sql`.
- Reprendre une fonction SQL : partir de sa définition réelle (`pg_get_functiondef`, base à jour), jamais d'une ancienne migration.
  Seules les lignes annoncées changent ; `SECURITY`, `search_path`, volatilité et droits restent.
- Contrat : WP03 seul y touche, dans les limites de `<M>/contracts/contract-delta.md`.
- Écran : montants affichés et jamais saisis quand le serveur les calcule, messages d'erreur compréhensibles, 390 px, cinq langues
  (fr, en, es, it, pt), vérification dans un vrai navigateur.
- Fichiers : les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne. 100 caractères par ligne. Aucune dépendance
  nouvelle. Fichiers temporaires dans `<scratchpad>/wpXX/`. Le dépôt est public : ni secret, ni donnée personnelle.
- N'arrête que les programmes que tu as lancés, par leur numéro. Jamais de `pkill`. Jamais de push.

## Base et tests

- Serveur : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **Jamais les ports 5434 et 5435** (bases du porteur). `cashless_test` et
  `cashless_demo` ne sont pas à toi. Chaque lot a sa base `cashless_reXX` (relecture : `cashless_rervXX`) ; les autres bases
  viennent d'autres missions. Pose `PGDATABASE` **avant** de sourcer `tools/dev-db/env.sh`, qui prend sinon `cashless_test`.
- Remise à zéro, depuis la lane : `bash <R>/docs/passation-RE/scripts/base-seule.sh bash packages/ledger-sql/scripts/reset-db.sh`.
  `check:schema` et les suites `migrate-*` touchent aux rôles du serveur : sous `base-seule.sh` aussi.
- pgTAP : `bash <R>/docs/passation-RE/scripts/pgtap.sh tests/<f>.sql`, ou toutes les suites avec
  `PARTS=3 bash <R>/docs/passation-RE/scripts/pgtap-par.sh` (quelques minutes, base remise à zéro d'abord).
- Jest, depuis `apps/api`, dans le même appel : `export PGDATABASE=cashless_reXX; source ../../tools/dev-db/env.sh; SKIP_LATENCY=1
  npx jest <chemins> --maxWorkers=3 --forceExit`. Concurrence et latence : seules, `--runInBand`, base remise à zéro.
- Découpe les longues suites en parts indépendantes lancées ensemble, chacune sur sa base, avec au plus 3 processus de test par agent
  (8 cœurs, 16 Go partagés). Aucun test retiré ni espacé pour aller plus vite.
- Un lot qui change un droit, une réponse ou une écriture joue aussi `scenario/` et `invariants-cloture/` en entier. L'orchestrateur
  lance la batterie complète. Lis le code de sortie, jamais à travers `| tail`. Aucune boucle d'attente.
- **Échecs connus avant RE** : `tests_9b_rights`, `tests_14k_rights`, `tests_refund_drops` 44 (un rôle de trop sur ce serveur) ;
  `claim-code-order`, `auth-keys`, `migrate-lock`, `vendor-pin-bounds` sous charge ; un `CL001` isolé sur `config_version` (OP-N390).
  Rejoue la suite seule et note-le.

## Fin d'implémentation

1. `npx eslint` et `npx prettier --check` sur tes fichiers, `npx tsc --noEmit -p apps/api/tsconfig.json` (ou celui du back-office).
2. `git add <tes fichiers>` puis commit `feat(WPxx): …`, avec la ligne d'attribution donnée par ta session.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission annulation-recharge-especes-01MB1AQJ`.
4. `bash <R>/docs/passation-RE/scripts/align-lane.sh <lettre>`, puis `… move-task WPxx --to for_review --mission
   annulation-recharge-especes-01MB1AQJ --note "…"`. Pas de `--force` : si une garde bloque, signale-le.
5. Compte rendu de 25 lignes au plus : commits, retouches hors carte, écarts, points pour le porteur, fichiers à faire relire par une
   personne, preuves, tests non joués.

## Relecture (agent distinct de l'implémenteur)

Pars de « À tenter de casser », puis cherche : une attente affaiblie sans section de SPEC citée ; un corps de fonction repris avec une
différence non annoncée ; un droit accordé en plus ; un `.sql` généré modifié à la main ; un secret dans une réponse, un journal ou
l'audit ; une donnée d'un autre prestataire lisible ; une règle décidée dans le lot alors qu'elle revient au porteur.
Gardes selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`, `sqlstate-map.spec.ts`,
`x-roles-matrix`, `node tools/contract-stability/check.mjs`. Verdict : `… move-task WPxx --to approved --note "…"`, ou `--to planned
--review-feedback-file <fichier>`. Compte rendu de 20 lignes au plus. Un défaut antérieur à RE se consigne, il ne relance pas de cycle.

## Consignes ajoutées en cours de mission

- 29/12/2026 (relecture de WP01) :
  - WP04 : aucune exception à la SPEC §7.9 (`take_deposit` après un `TOPUP_CASH` sur une ancienne caution `DUE`). La recharge erronée l'a
    déjà prise si elle suffisait ; la bonne recharge, plus petite, ne suffirait pas non plus. Test : aucune caution prise deux fois.
  - WP08 : SPEC §18.11 (actions à deux personnes) à compléter ; OP-N456 à reporter dans `PRD.md` et `PROMPTS-A-ENVOYER.md`.
- 29/12/2026 (relectures de WP02 et WP03) :
  - Tous : jouer `npx jest test/unit` en entier dans `apps/api`, et toutes les suites pgTAP si un objet de la base change. Un contrôle
    masqué par un second se teste seul.
  - WP04 : ajouter l'opération à `approval-binding.ts`, `approval-grant-bounds.spec.ts` et `debit-paths.ts` ; refus
    `DEBIT_AUTHORITY_EDGE` et `STALE_AUTHORITY_EPOCH` ; `503` si l'identité est indisponible. Bonne recharge avant l'annulation.
  - WP04 : à prouver, non joués par la relecture de WP02 : correction contre `begin_cash_close`, contre un changement de statut de
    l'événement et contre le passage de l'autorité de débit ; plafond mensuel.
  - WP05 : l'historique a `reverses_id` et `reversed_by_id`, mais aucun champ ne lie la bonne recharge à la mauvaise. Accepté par
    le porteur le 29/12/2026 : `corrects_id`, facultatif, ajouté par WP06 (ADR-476), pas par WP05.
- 29/12/2026 (relecture de WP05, approuvé), à consigner par WP08 dans `docs/POINTS_OUVERTS.md` :
  - Passerelle (V2) : `edge_replication_page` (`topup_month_paid`) et `desk-topup.service.ts` d'`apps/gateway` comptent encore une recharge
    annulée ; plafond trop strict en V2, aucun effet en V1.
  - Recharge en ligne : la console prend le brut payé, les graphiques le net crédité quand le client paie les frais (antérieur à RE).
  - Question au porteur : un achat « Autre » annulé reste dans l'assiette des frais (SPEC §5.6), alors que la console et les graphiques l'excluent.
  - À dire au porteur : la console affichait le double des recharges en espèces avant WP05 ; le chiffre affiché change.
  - Une correction faite après minuit compte la bonne recharge sur le nouveau jour.
  - `test/support/cash-correction.ts` (WP05) fabrique une correction par la base : à réutiliser.
- 29/12/2026 (relecture de WP07, approuvé après correction), à consigner par WP08 :
  - Au-delà de 200 corrections, certaines personnes ne sont plus proposées dans les filtres, et « Liste des personnes partielle. » ne dit pas pourquoi.
  - Si la lecture des noms échoue, l'écran ne propose que « Tous », sans le dire.
  - Constat hors mission, à vérifier : un superviseur rattaché à l'organisateur reçoit 404 sur les demandes d'annulation de vente.
  - Relecture par une personne : `cash-corrections-list.service.ts` (portée, noms du personnel).
- 29/12/2026 (relecture de WP04, approuvé). **À corriger par WP08**, test d'abord :
  - `desk-correction.service.ts`, `balance_after` : calculé avant la prise d'une caution encore due, donc trop haut dans ce cas.
  - `wallet_topup_headroom` (`0165`) : aucun test ne tombe si l'une de ses deux lignes nouvelles saute ; ajouter un pgTAP pour chacune.
- À consigner par WP08 :
  - Recharge d'un autre événement du même partenaire : `409` au lieu de `404` ; révèle son existence à qui a déjà l'identifiant et un jeton
    de superviseur.
  - Rejouer une correction réussie avec un jeton expiré : `403` et une trace « refusée » trompeuse (garde commune) ; avec un jeton neuf, `201` rejoué.
  - 50 demandes au même instant : attente du pool (10 connexions, 3 s), commune à `createDeskTopup` (2,2 s) ; la correction (4,1 s) l'atteint avant.
  - NFR-001 : p95 à mesurer poste au calme ; l'assertion < 1 s peut rougir en CI.
  - Relecture par une personne : `desk-correction.service.ts`, `correction-refusal.filter.ts`, `approval-binding.ts`, `0165_cash_topup_correction.sql`.
- 29/12/2026 (relecture de WP06, approuvé après correction) :
  - Corrigé : un téléphone retiré pendant une correction la faisait échouer (`500`) ; test `customer-push.spec.ts`. Issue tardive d'un canal
    abandonné ignorée. La lane e contient la lane f ; les rôles du back-office y sont régénérés.
  - Ne jamais jouer Jest et pgTAP en même temps sur la même base : interblocages (`40P01`) sans rapport avec le code.
- À consigner par WP08 :
  - Bail de 2 minutes pour un lot traité en série : double envoi possible avec deux instances et un fournisseur lent (doublon rare accepté).
  - Aucune fermeture de compte n'existe (ADR-453) : l'annulation des messages et le retrait des jetons suivent la suppression de
    `customer_identity` ; un compte sans numéro vérifié n'a pas ce déclencheur. À reprendre par la mission qui code la fermeture.
  - Alerte : suit le dernier compte connecté sur un téléphone, tous partenaires confondus ; qui connaît le jeton d'autrui peut le prendre
    (texte général seulement).
  - Essai Firebase : `push.fcm` bloque le démarrage de production avec des clés tant qu'il n'est pas essayé ; commande d'essai à écrire.
- Note aux équipes : à la déconnexion, l'application appelle `deleteMyPushToken`.
- Relecture par une personne : `0166`, `0167`, `post-roles.sql` sections 42 et 43, `my-notifications.service.ts`, `fcm-push-sender.ts`, `config.ts`.
