# Fiche commune : implémentation et relecture des lots (mission AL, alignement sur la SPEC)

- **Dépôt** (`<R>`) : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`.
- **Mission** (`<M>`) : `<R>/kitty-specs/alignement-spec-01MAR4RK`. **Branche** : planification et fusion sur `feat/alignement-spec`.

Ne relis pas `CLAUDE.md`, le README ni la SPECIFICATION en entier : l'essentiel est ici et dans `<M>/interfaces.md`, qui fait foi sur les
noms, les numéros et les fichiers partagés. Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.

## Ce que fait la mission

Le code rejoint la SPEC (ADR-411) sur les lignes de l'inventaire de RS encore ouvertes (`<M>/revalidation.md`). La plus importante : un
écart hors ligne se résout enfin, à deux administrateurs du prestataire, et l'événement peut se clore. Les décisions du porteur du
26/12/2026 sont dans `<M>/revalidation.md` ; elles ne se rediscutent pas dans un lot.

## Démarrer

1. `cd <R>` puis `LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission alignement-spec-01MAR4RK`
   (relecture : `… action review WPxx …`). Prends le lot avant ton premier commit.
2. Travaille **uniquement** dans le worktree de ta lane. `cd <lane> || exit 1` avant toute commande.
3. Si ta lane dépend d'autres lanes : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>`.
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
- Les migrations fusionnées (jusqu'à `0149`) ne se modifient pas. Les `.sql` générés sortent de leurs générateurs. Aucune migration ne
  nomme un rôle `cashless_*` : les droits vont dans `post-roles.sql`.
- Reprendre une fonction SQL : partir de sa définition réelle (`pg_get_functiondef`, base à jour), jamais d'une ancienne migration.
  Seules les lignes annoncées changent ; `SECURITY`, `search_path`, volatilité et droits restent.
- Contrat : WP02 seul y touche, dans les limites de `<M>/contracts/contract-delta.md`.
- Écran : montants affichés et jamais saisis quand le serveur les calcule, messages d'erreur compréhensibles, 390 px, cinq langues
  (fr, en, es, it, pt), vérification dans un vrai navigateur.
- Fichiers : les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne. 100 caractères par ligne. Aucune dépendance
  nouvelle. Fichiers temporaires dans `<scratchpad>/wpXX/`. Le dépôt est public : ni secret, ni donnée personnelle.
- N'arrête que les programmes que tu as lancés, par leur numéro. Jamais de `pkill`. Jamais de push.

## Base et tests

- Serveur : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **Jamais les ports 5434 et 5435** (bases du porteur). `cashless_test` et
  `cashless_demo` ne sont pas à toi. Chaque lot a sa base `cashless_alXX` (relecture : `cashless_alrvXX`) ; les autres bases
  viennent d'autres missions. Pose `PGDATABASE` **avant** de sourcer `tools/dev-db/env.sh`, qui prend sinon `cashless_test`.
- Remise à zéro, depuis la lane : `bash <R>/docs/passation-AL/scripts/base-seule.sh bash packages/ledger-sql/scripts/reset-db.sh`.
  `check:schema` et les suites `migrate-*` touchent aux rôles du serveur : sous `base-seule.sh` aussi.
- pgTAP : `bash <R>/docs/passation-AL/scripts/pgtap.sh tests/<f>.sql`, ou toutes les suites avec
  `PARTS=3 bash <R>/docs/passation-AL/scripts/pgtap-par.sh` (quelques minutes, base remise à zéro d'abord).
- Jest, depuis `apps/api`, dans le même appel : `export PGDATABASE=cashless_alXX; source ../../tools/dev-db/env.sh; SKIP_LATENCY=1
  npx jest <chemins> --maxWorkers=3 --forceExit`. Concurrence et latence : seules, `--runInBand`, base remise à zéro.
- Découpe les longues suites en parts indépendantes lancées ensemble, chacune sur sa base, avec au plus 3 processus de test par agent
  (8 cœurs, 16 Go partagés). Aucun test retiré ni espacé pour aller plus vite.
- Un lot qui change un droit, une réponse ou une écriture joue aussi `scenario/` et `invariants-cloture/` en entier. L'orchestrateur
  lance la batterie complète. Lis le code de sortie, jamais à travers `| tail`. Aucune boucle d'attente.
- **Échecs connus avant AL** : `tests_9b_rights`, `tests_14k_rights`, `tests_refund_drops` 44 (un rôle de trop sur ce serveur) ;
  `claim-code-order`, `auth-keys`, `migrate-lock`, `vendor-pin-bounds` sous charge ; un `CL001` isolé sur `config_version` (OP-N390).
  Rejoue la suite seule et note-le. Attention, WP05 touche justement `config_version` : n'y range pas une vraie régression.

## Fin d'implémentation

1. `npx eslint` et `npx prettier --check` sur tes fichiers, `npx tsc --noEmit -p apps/api/tsconfig.json` (ou celui du back-office).
2. `git add <tes fichiers>` puis commit `feat(WPxx): …`, avec la ligne d'attribution donnée par ta session.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission alignement-spec-01MAR4RK`.
4. `bash <R>/docs/passation-AL/scripts/align-lane.sh <lettre>`, puis `… move-task WPxx --to for_review --mission
   alignement-spec-01MAR4RK --note "…"`. Pas de `--force` : si une garde bloque, signale-le.
5. Compte rendu de 25 lignes au plus : commits, retouches hors carte, écarts, points pour le porteur, fichiers à faire relire par une
   personne, preuves, tests non joués.

## Relecture (agent distinct de l'implémenteur)

Pars de « À tenter de casser », puis cherche : une attente affaiblie sans section de SPEC citée ; un corps de fonction repris avec une
différence non annoncée ; un droit accordé en plus ; un `.sql` généré modifié à la main ; un secret dans une réponse, un journal ou
l'audit ; une donnée d'un autre prestataire lisible ; une règle décidée dans le lot alors qu'elle revient au porteur.
Gardes selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`, `sqlstate-map.spec.ts`,
`x-roles-matrix`, `node tools/contract-stability/check.mjs`. Verdict : `… move-task WPxx --to approved --note "…"`, ou `--to planned
--review-feedback-file <fichier>`. Compte rendu de 20 lignes au plus. Un défaut antérieur à AL se consigne, il ne relance pas de cycle.

## Consignes ajoutées en cours de mission

- 26/12/2026 (porteur) : « on suit la spec sur tout » pour la vente tardive : portefeuille débité selon `spend_order` dans la limite du
  solde, reste à `offline_loss_bearer` (§12.1).
- 26/12/2026 (orchestrateur, analyse de cohérence, `<M>/analysis-report.md`) :
  - WP07, WP08 : l'écriture d'`anomaly_resolution` est facultative pour le seul cas `INDEMNITY` à la charge de `MERCHANT` sans défaut du
    logiciel ; une contrainte l'impose partout ailleurs, avec un test des deux sens. « Trois formes » a le sens d'`interfaces.md` §3.
  - WP12 : le numéro de migration `0159` lui est réservé ; s'il ne sert pas, le dire.
  - WP10 : WP04 passe `vendor` en droits par colonne ; accorder et tester la lecture de `pos_access`, elle seule.
  - WP10, WP19 : la mesure de départ (NFR-002) se prend sur `9dc17e226`, même machine et même séance que la mesure finale.
  - WP13 : avertir le prestataire par un canal de notification existant ; signaler s'il n'y en a pas.
  - WP19 (constats mineurs de la relecture de WP01) : ligne d'OP-N185 du tableau des points ouverts (neuf types restants, mission
    porteuse) ; `tools/nfc-bench` juge encore sur un p99 que la SPEC §15 ne demande pas : écart à consigner, sans changer le banc sans
    accord du porteur ; ADR-336 absente de l'index des ADR ; extension `.sql` des suites pgTAP citées, une fois les fichiers créés.
  - WP08 : quand les routes existent, nommer le rôle d'`ADJUSTMENT` et d'`ANOMALY_RESOLUTION` dans le tableau de la SPEC §3.4 et dans
    `action-roles.ts`, dans le même commit.
  - **Isolement (WP08, WP10, WP13, WP16)** : WP02 écarte des trois balayages d'isolement les opérations encore sans route
    (`apps/api/test/support/mission-al-operations.ts`). Le lot qui livre la route **retire son opération de cette liste** et écrit ses cas
    d'isolement et de rôles ; sans cela, il n'est pas approuvé. WP19 vérifie que la liste est vide et la supprime.
  - WP13 : le droit `OPERATOR_ADMIN` du compte SMS (A8) est au contrat, mais n'est servi qu'avec ce lot.
  - WP10 : la liste des vendeurs d'un terminal est bornée à 100 (liste acceptée) et `vendor-sessions.service.ts` ne borne rien. Un vendeur
    habilité au-delà du centième ne doit pas disparaître en silence : décrire le comportement proposé au porteur avant de le coder.
  - WP17 : `createCashTopup` n'est plus au contrat (ADR-351) ; seule `createDeskTopup` rend `media_activated`.
  - WP08, WP09 (relecture de WP03) : un agent sans téléphone reçoit un `403 FORBIDDEN` sans explication à l'identification. Aucun code
    nouveau au contrat ; dire pourquoi dans le `detail` si le format d'erreur le permet déjà, sinon le signaler.
  - WP19 (relecture de WP03) : OP-N163, la moitié « agent sans téléphone » est levée ; `tools/demo-data/seed-staff.ts` crée le personnel
    sans numéro, donc l'identification échoue en démonstration : ajouter des numéros fictifs.
  - Tous : poser `PGDATABASE` dans **chaque** appel, et lancer toute migration sous `base-seule.sh` (deux incidents sans effet le 26/12).
- 26/12/2026 (porteur, quatre réponses) : `kms:DescribeKey` gardé pour `key-admin` seul (ADR-440, OP-N412 ; test de limite dans WP12) ;
  plafond de 1 000 notifications refusées par jour et par compte confirmé (WP14) ; OP-N407 à N410 bloquent la production jusqu'à
  la relecture de leur code par une personne, N409 aussi jusqu'à l'avis du juriste (même règle appliquée à N412 par l'orchestrateur) ; `tools/nfc-bench` aligné sur la SPEC par WP19 (p99
  affiché, sans faire échouer un lecteur).
- 26/12/2026 (orchestrateur, relectures de WP05 et WP12) :
  - WP17, WP19 : le central ne prélève aucun frais d'activation ; règle de portée `EVENT` refusée (OP-N413). Ne pas en ajouter.
  - WP19, à consigner : le résolveur de frais ne lit pas `payer_purpose` (ancienne règle à autre payeur encore appliquée, double frais
    possible) ; anciennes règles non appliquées sans route de fermeture ; le back-office propose encore des portées, assiettes, payeurs
    et déclencheurs refusés ; version de configuration de 1970 sans audit ; OP-N228 à annoter.
  - WP19, à consigner : une clé désactivée avant 0159 n'est jamais programmée pour destruction ; une destruction reportée reste
    `RUNNING` sans alerte ; la recherche de clé partagée s'arrête au prestataire (décision du porteur attendue).
  - WP05, corrigé (dcc8bba19) : la reprise de 0152 complète aussi une base dont le propriétaire est soumis à la RLS (RDS) et échoue avec
    un message clair s'il reste un grand livre d'événement sans version.
- 26/12/2026 (porteur) : lots WP20 (frais d'activation, ADR-441) et WP21 (une clé par prestataire, ADR-442) ajoutés ; écart de WP06 accepté
  (ADR-443, OP-N414) ; alerte répétée après une contestation carte gardée. La SPEC en vigueur est `docs/SPECIFICATION.md` (1.6) ; la SPEC
  2.0 archivée ne vaut que pour ce que la SPEC ou un ADR en reprend.
- 26/12/2026 (orchestrateur) :
  - WP20 : T085 s'arrête sur la note de conception, soumise au porteur avant tout code ; elle dit ce que deviennent les cautions `DUE`.
  - WP21 : seule `tag_key.kms_key_ref` est gardée ; `wrapping_kms_key_ref` est commune par conception. Les montages de test qui posent la
    même référence chez deux prestataires s'adaptent, la garde ne s'affaiblit pas.
  - WP04 : `cashless_edge` perd sa lecture directe d'`edge_device_seq_acked`, inutilisée (décision de l'orchestrateur, droit en moins) ;
    WP19 le note dans l'ADR-439 et la SPEC §13.1.
  - WP19 : rejouer toutes les migrations sur une base neuve après la réunion des lanes. `tests_edge_replication` rougit si une transaction
    d'une autre base du serveur est en vol : à consigner. Le formulaire du back-office n'interdit pas une date de profil passée.
  - WP10 (relecture de WP04) : la liste « toutes sauf » de `post-roles.sql` accorde d'office la lecture d'une future colonne de `vendor`,
    même secrète. La remplacer par la liste exacte des colonnes lisibles, `pos_access` comprise (renforcement), avec un test qui échoue si
    une colonne ajoutée devient lisible sans y être inscrite.
  - Tous les lots suivants : fusionner les lanes dont ils dépendent dans leur dernier état ; `4777d4307` (WP03) et `dcc8bba19` (WP05) sont
    postérieurs à l'approbation de leur lot. Consolidation : ces deux lanes devront être réapprouvées (LANE_MOVED_AFTER_APPROVAL).
  - WP17 approuvé (8c2794f71). Ordre des verrous à suivre partout : terminal, bracelet, soldes, puis chaîne d'audit en dernier
    (`deferred-audit.ts`). Défauts antérieurs à AL, à consigner par WP19 dans `docs/POINTS_OUVERTS.md` s'ils ne sont pas corrigés avant :
    `release.service.ts` écrit l'audit avant `PROMO_EXPIRY` et `BREAKAGE` (risque de 40P01, lu, non reproduit) ;
    `POST /media/{id}/deposit` sans lecture embarquée ne verrouille pas le bracelet avant les soldes (lu, non reproduit) ;
    `activateMedia` au guichet refuse un UID ou une signature différents sur un bracelet neuf sans liste noire ni anomalie (SPEC §7.6).
  - WP17, à vérifier par WP19 : l'anomalie d'un bracelet neuf mis en liste noire n'a pas de grand livre ; dire si un écran la montre.
  - WP19 (relecture de WP06) : au guichet en `SETTLING`, le refus d'une restitution donne un message technique, peu clair.
  - Suites sensibles à la charge, à rejouer seules : `claim-code-order`, `end-to-end/identity-journey`.
- 26/12/2026 (porteur, cinq réponses pour WP20) : voir `<M>/contracts/activation-fee-delta.md`, section 0, et les précisions de l'ADR-441.
- 26/12/2026 (orchestrateur, relecture de WP21) :
  - WP21 : `tag_key_kms_key_ref_full_form` refuse aussi tout blanc dans la référence (renforcement).
  - WP19, à consigner : répliques multi-régions (`mrk-`) d'une même clé admises chez deux prestataires, l'application n'en crée pas ;
    `tools/demo-data/seed-demo.ts` de `main` donne la même clé à deux prestataires, donc 0161 s'arrête sur toute base de démo déjà
    amorcée. Écrire la procédure (recréer la base de démo) avant toute mise à jour de la démo, et prévenir l'équipe DevOps.
- 27/12/2026 (porteur, deux réponses pour WP07) : voir `<M>/tasks/WP07-resolution-base.md` et les précisions de l'ADR-433. WP08 et WP09 les
  affichent : la vente tardive d'un portefeuille bloqué montre 0 pris au festivalier.
  WP08 et WP09 montrent aussi le plafond de 50 000 XOF (vente tardive, indemnisation) : refus clair, avant la demande, sans code nouveau au
  contrat. WP19 : consigne d'exploitation pour relever ce plafond.
- 27/12/2026 (orchestrateur, WP20 vérifié après correction), à consigner par WP19 :
  - la garde du plafond anonyme (CL160) suit la règle de frais, la caution et le profil ; changer ensuite `psp_fee_bearer`, les frais d'un
    moyen PSP ou la configuration PSP active peut dépasser le plafond sans refus. Effet : premier paiement PSP refusé avant encaissement,
    guichet toujours possible. Accepté par l'orchestrateur, signalé au porteur ;
  - le détail du refus CL160 n'est qu'en français ;
  - fusion : conflits attendus sur `POINTS_OUVERTS.md` et `DECISIONS_ADR.md` entre `feat` et la lane s ; les textes de `feat` font foi.
- 27/12/2026 (orchestrateur, WP07), à consigner par WP19 dans `docs/POINTS_OUVERTS.md` :
  - `sql-config-resolver.ts` (vente ordinaire) et la résolution d'anomalie retiennent la règle de frais de plus basse version si deux sont en
    vigueur ; la SPEC §5.4 veut la plus récente. Sans effet par l'API, qui ferme l'ancienne ; possible par écriture directe en base. Corriger
    les deux endroits ensemble, avec une contrainte d'unicité en base ;
  - les refus venus de la passerelle (V2) ne sont pas réglables (ni résultat de lot ni faits) : à reprendre avec OP-N415, avant la V2.
- 27/12/2026 (orchestrateur, WP07 approuvé sur 07df74727) :
  - WP08 : demander le plan de résolution sous verrou (`lock=true`) à l'exécution ; ajouter les tests HTTP d'annulation d'un manque soldé.
  - WP08 : un seul des quatre tests de concurrence de WP07 dépend vraiment des verrous. Les 20 validations simultanées de T039 doivent
    échouer quand le verrou est retiré (mutation à noter).
  - WP19, à consigner : `record_offline_operation_fact` compare `recorded_at >= transaction_timestamp()` ; un recul d'horloge rendrait un 422
    et laisserait le lot `PROCESSING` jusqu'au renvoi (lu, non reproduit). Juger plutôt sur l'absence de ligne `offline_op_result`.
  - WP19, à consigner, antérieur à AL : une contre-passation aux lignes libres reste admise hors manque soldé.
- 27/12/2026 (porteur, WP10) : au plus 100 vendeurs actifs habilités par point de vente. Le serveur refuse clairement ce qui dépasserait
  (création, réactivation, habilitation, passage en `ALL`), compté sous verrou, sans code nouveau au contrat ni troncature de la liste d'un
  terminal. Dire ce que deviennent les points de vente déjà au-dessus. WP11 affiche ce refus.
- 27/12/2026 (orchestrateur) : le `CL001` intermittent de `offline/processing.spec.ts` a une cause probable, à prouver par un test :
  `record_offline_operation_fact` (0154) compare `recorded_at` (`clock_timestamp()`) à `transaction_timestamp()`, et l'horloge de Docker
  recule parfois. À corriger dans AL, avant la consolidation, et non plus seulement à consigner par WP19. Le nouveau contrôle garde la
  même force : aucune opération ancienne ne reçoit un montant après coup.
- 27/12/2026 (porteur, WP08) : vente tardive réglée après le versement unique : compensation à somme nulle et justificatif (ADR-444).
  Migration `0162` et codes à partir de `CL163` réservés à WP08. WP09 affiche ce que le prestataire doit payer au commerçant.
- 27/12/2026 (orchestrateur) : la correction du `CL001` intermittent (0154) est confiée à WP08. WP19, à consigner : après une
  contre-passation à deux au back-office, l'anomalie de manque reste ouverte sans résolution possible (antérieur à AL, clôture possible).
- 27/12/2026 (orchestrateur, relecture de WP10, rejeté sur 297e62fe8) :
  - WP10 : un QR se juge aussi au paiement (`lock_payment_request_for_pay`) : vendeur retiré, ou terminal passé à un autre point de vente.
  - WP10, renforcements à faire : `setVendorPosAccess` exige une connexion récente, comme `createVendor` ; l'activation d'un vendeur suit
    le point de vente du terminal, comme le dit le contrat.
  - WP19, à consigner, antérieurs à AL : `setVendorStatus` sans connexion récente ; vendeur désactivé en 409 à l'ouverture de session (SPEC
    §3.3 : 401) ; passerelle V2 sans contrôle d'habilitation ni réplication des habilitations (avec OP-N415) ; changement de PIN et
    déblocage au terminal jugés par commerçant, sans vente possible par là.
- 27/12/2026 (orchestrateur, WP10 contrôlé après reprise, 08c7f200f) :
  - WP11 : le détail du refus au-delà de 100 vendeurs (409 `CONFLICT_STATE`) n'est qu'en français : l'écran affiche son propre texte, dans
    les cinq langues. Le changement d'habilitation peut demander une reconnexion (401 `REAUTH_REQUIRED`).
  - WP19, à consigner : un commerçant sans point de vente peut créer plus de 100 vendeurs `ALL`, son premier point de vente est alors refusé ;
    les points de vente d'événements passés comptent aussi dans le plafond.
  - WP19 : mesure de latence à refaire au calme (4 essais du 27/12 sous charge : +5 % en moyenne, non concluant).
- 27/12/2026 (porteur, WP08) : l'indemnisation réglée après le versement est compensée comme la vente tardive (ADR-444) ; événement sans
  rien à verser : consigné seulement (OP-N418).
- 27/12/2026 (orchestrateur) :
  - Aucun champ de plus au contrat pour la compensation : WP09 renvoie au relevé du commerçant, qui porte la ligne « à payer hors système ».
  - `post-roles.sql` : la section 33 est à WP10, celle de WP08 devient la 34. Conflit attendu à la réunion des lanes g et i (WP11) :
    garder les deux sections.
  - Tous : `PGDATABASE` oublié une fois de plus (WP08, Jest sur `cashless_test`, lignes de test ajoutées, rien supprimé). Le poser dans
    chaque appel, mutations comprises.
- 27/12/2026 (relecture de WP08, rejeté sur 919975b6e ; retour `review-feedback-3.md`) :
  - porteur : annulation d'une vente tardive déjà réglée : refus gardé, correction hors du système (OP-N419). WP09 avertit, avant la
    demande, de ne régler qu'une fois le terminal entièrement synchronisé ;
  - orchestrateur : commission supérieure ou égale à la vente : la compensation s'écrit aussi (ADR-444 : tous les droits nés de la
    résolution reviennent à zéro). Net nul : rien à payer. Net négatif : le relevé dit que le commerçant doit ce montant, hors système ;
  - WP19 : `device-latency` (NFR-009) et `snapshot-latency` (NFR-004) ont échoué sous charge : à rejouer seuls, au calme.
- 27/12/2026 (orchestrateur, WP08 approuvé sur 7a51f6d8e, limites de WP09), à consigner par WP19 :
  - commission supérieure à une vente tardive réglée après le versement : le commerçant doit le net hors système, aucun recouvrement prévu ;
  - le contrat n'offre aucun aperçu : montant et parties débitées ne se voient qu'après la demande, avant toute validation ;
  - au-dessus du plafond, `resolvable` est faux sans motif : l'écran cite les causes possibles ;
  - ligne « Compensation après versement » du relevé et `failure_reason` en français seulement ;
  - écran de validation : devise lue dans les 500 anomalies les plus récentes, demande échouée cherchée dans les 100 premières.
- 27/12/2026 (orchestrateur, essai de WP18, 424c38938) :
  - défaut de WP07 (0154) : `manual_transaction_reversal_guard` verrouille les soldes avant le bracelet ; interblocage 40P01 (500) entre une
    annulation à manque et une vente du même bracelet, sans perte ni doublon après renvoi. Correction confiée à WP18, dans 0154 ;
  - WP19, à consigner : le lot d'une annulation arrivé avant celui de sa vente est refusé définitivement (`REVERSAL_TARGET_NOT_FOUND`, lu) ;
    des ouvertures de session simultanées d'un même vendeur sur 10 terminaux ont rendu 401 avec le bon PIN (cause non vérifiée).
- 27/12/2026 (orchestrateur, WP18 contrôlé, 974b3bbda) :
  - 0154 est complète dans la lane q (verrous terminal et bracelet avant les soldes) : la relecture par une personne se fait sur cette version ;
  - WP19, à consigner, antérieur à AL : 10 ouvertures de session simultanées d'un vendeur, avec le bon PIN, le bloquent durablement :
    `begin_vendor_pin_check` compte l'essai avant de le vérifier (voulu), mais la SPEC §3 ne bloque qu'après 5 PIN faux. Peu probable en
    usage réel ; décision du porteur attendue, rien à changer sans elle.
- 28/12/2026 (orchestrateur, WP09 approuvé sur d84c9de4c) :
  - WP11 : la lane j réunit g et i. Conflits attendus : `post-roles.sql` (garder les sections 33 et 34), `sqlstate-map.ts` (garder CL162,
    CL163 et CL170), `schema_consolide.sql` (régénérer, jamais fusionner à la main). Y fusionner aussi la lane q (0154 définitive).
  - WP19, à consigner : barre latérale fixe de 248 px, toutes les pages du back-office débordent à 390 px (antérieur à AL) ; écran d'une
    demande : une anomalie close entre-temps n'y est pas signalée, la validation échoue alors sans rien écrire.
- 28/12/2026 (orchestrateur, WP11 approuvé sur 668c22775) :
  - la lane j réunit g, h, i et q : WP13 part d'elle et de planning (WP01) ; les conflits déjà résolus ne se rejouent pas ;
  - WP19, à consigner : `setVendorPosAccess` n'a pas de version au contrat, donc deux modifications presque simultanées d'un même
    vendeur, la dernière l'emporte sans avertissement ; les points de vente d'un commerçant se lisent événement par événement
    (lent pour un prestataire à nombreux événements, non mesuré).
- 28/12/2026 (orchestrateur, WP13 approuvé sur 4ecc01f40) :
  - WP14, WP16 : partir de la lane l dans son dernier état. `post-roles.sql` : section 36 à WP14, 37 à WP15 ; WP16 n'en ouvre pas sans
    le signaler. `ops_claim_deliveries` est redéfinie dans 0156 : partir de cette version ;
  - en attente du porteur : le prestataire n'est pas averti du retrait, alors qu'ADR-434 le demande (aucun canal de notification) ; relais
    du back-office modifié (`recentAuthRead`), sans affaiblissement constaté par la relecture ;
  - WP19, à consigner, limites en SQL brut sous `cashless_app`, impossibles par l'API : activer un compte sans essai réussi (modèle
    d'ADR-336) ; déplacer le secret de la plateforme sous un autre fournisseur en trois étapes (l'en-tête de 0156 promet trop) ;
  - WP19, à consigner : un essai garde le verrou du réglage pendant l'envoi, un adaptateur réel lent retarderait le retrait (OP-N314) ;
    les SMS déjà pris au retrait partent par l'ancien compte ; aucun compte SMS réel de la plateforme pour les notifications, facturation
    d'ADR-288 non faite ; le retrait désactive aussi les comptes saisis par la plateforme et ne s'audite que sur sa chaîne ;
  - WP19, à consigner : réglage ouvert, la plateforme peut changer le fournisseur en gardant le secret du prestataire ; réglage fermé, elle
    reçoit un 409 générique sur un compte au secret saisi par lui ; une future fonction DEFINER écrivant ce compte passerait pour elle ;
  - WP19, à corriger : `own.closed` (`sms-account/messages.*.json`) dit que les SMS partent par la plateforme même si un compte dédié saisi
    par elle est actif ; `consignation.spec` doit inclure OP-N415 à N419 ; mettre à jour ADR-336, ADR-434 et OP-N307 ;
  - WP19, à vérifier (lu, non rejoué, antérieur à AL) : après 5 min, le détail d'une demande et les virements PSP fermeraient la session au
    lieu de demander une reconnexion.
- 28/12/2026 (porteur, WP15) : le propriétaire de la fonction de coupure est membre des seuls rôles de la liste, jamais de
  `pg_signal_backend` (précision de l'ADR-436). Réglage de déploiement, comme `pg_read_all_stats` (0087) : absent ou incomplet, alerte de
  configuration et aucune coupure. Test avec un propriétaire non superutilisateur : un rôle hors liste est refusé par PostgreSQL lui-même.
  WP19 : l'écrire dans la consigne de déploiement et la fiche DevOps.
- 28/12/2026 (porteur, WP14, après la relecture de 156a6db40) : file courte bornée et compteur des abandons ; corps illisibles ou trop gros
  comptés et gardés dans les mêmes limites (précisions de l'ADR-435). Corrigé dans la lane m, que WP15 refusionne avant sa fin.
- 28/12/2026 (orchestrateur) :
  - WP14, renforcements à faire dans la même correction : masque de l'empreinte PayDunya aussi pour une valeur en `%xx`, coupée par un
    blanc ou incomplète ; `keep()` ne rejette jamais, même si le journal lève.
  - WP19, à consigner : purge horaire des contenus refusés (plus stricte que « quotidienne ») ; statut « à coder » de l'ADR-435.
  - WP19, à soumettre au porteur : le contrat liste `PLATFORM_ADMIN` parmi les lecteurs de `getMerchantArticleStatement`, le serveur le
    refuse (403), comme pour `getPartyStatement` d'un commerçant. Refus gardé, plus strict (WP16).
- 28/12/2026 (orchestrateur, WP16 approuvé sur 42a5ef805), à consigner par WP19 :
  - relevé par article non paginé, comme le CSV de `getPartyStatement` : sur 33 000 ventes, environ 2 s seul et des 500 à 20 lectures
    simultanées (poste chargé), alors que le pool de connexions est partagé. Aucun seuil fixé pour les relevés (SPEC §15, docs/10) ;
  - vente tardive comptée dans le relevé par article, mais en « Autres mouvements » du relevé existant : les deux totaux diffèrent ;
  - après un changement de taux puis un renommage, l'ancienne ligne garde l'ancien nom ; deux points de vente peuvent donner deux lignes de
    même libellé (lu, non essayé) ;
  - bibliothèque CSV commune : un libellé qui commence par un saut de ligne ou par `＝` n'est pas neutralisé (antérieur à AL).
- 28/12/2026 (orchestrateur, WP15 implémenté sur f5be1f866) : WP19 écrit dans la consigne de déploiement le `GRANT` de chacun des 14 rôles au
  propriétaire, `WITH INHERIT TRUE, SET FALSE` ; `pg_read_all_stats` reste nécessaire pour signaler les autres sessions.
- 28/12/2026 (porteur, trois réponses pour WP16, après l'approbation de 42a5ef805), corrigées dans la lane o :
  - relevé par article chargé à la demande, et nombre de relevés lourds calculés en même temps limité par le serveur, CSV existant compris ;
  - taxe et hors taxe du net, par article (ADR-445) : ajout au contrat accepté, porté par WP16 ;
  - `PLATFORM_ADMIN` retiré des lecteurs au contrat ; le serveur ne change pas. Ce point n'est donc plus à soumettre par WP19.
- 28/12/2026 (porteur, WP14) : droit `EXECUTE` de `record_rejected_body_drops` accepté pour `cashless_app` (ADR-435).
- 28/12/2026 (orchestrateur, contrôle de WP14 sur 411cf215f) :
  - défaut bloquant : le masque de `rejected-body.ts` est quadratique (100 Ko de `%20` figent l'API 10,9 s) ; corrigé dans la lane m ;
  - WP15 refusionne la lane m après cette correction, remet sa base à zéro et régénère `schema_consolide.sql` (0157 a changé) ;
  - toute expression régulière appliquée à un contenu inconnu se mesure sur 100 Ko piégés, taille doublée comprise ;
  - WP19, à consigner : limites de la file et du plafond des notifications refusées (OP-N429), détail gardé hors dépôt ;
    `BODY_DROPPED` ne s'additionne pas aux refus.
- 28/12/2026 (orchestrateur, WP14 contrôlé sur b0b3a7336) :
  - masque linéaire (2 ms sur 100 Ko piégés, mesuré par l'orchestrateur) ; WP15 et WP19 partent de cette version de la lane m, à
    réapprouver à la consolidation (LANE_MOVED_AFTER_APPROVAL) ;
  - relecture par une personne : `rejected-body.ts`, `webhook-body.ts`, `webhook-intake.service.ts`, 0157, `post-roles.sql` section 36 ;
  - la suite `webhooks` suppose une base fraîche : elle échoue si les inconnus ont déjà 1 000 contenus dans la journée.
- 28/12/2026 (porteur, WP15 rejeté sur f5be1f866, retour `review-feedback-1.md`) : rôle dédié qui ne possède que les fonctions de coupure,
  seul membre des 14 rôles ; jamais le propriétaire du schéma. Compte trop puissant : alerte et aucune coupure (ADR-436). Ces deux points
  remplacent la consigne WP15 du même jour sur le propriétaire de la fonction et son `GRANT`.
- 28/12/2026 (porteur, WP16) : gros relevés, ADR-446 ; ajout du 503 au contrat accepté sur deux opérations.
- 28/12/2026 (orchestrateur), à consigner par WP19 :
  - le scellement tourne sous `cashless_maint`, déjà limité à 60 s et donc dans la liste, alors que la SPEC §13.7 lui prévoit un autre rôle ;
  - `application_name`, texte libre du client, part dans l'alerte et les journaux des transactions longues (antérieur à AL) ;
  - une transaction préparée n'est ni coupée ni signalée (`max_prepared_transactions` vaut 0 en développement).
- 28/12/2026 (orchestrateur, WP15 approuvé sur 26f6be857) :
  - relecture par une personne : 0158 et `post-roles.sql` section 37 (OP-N410) ;
  - `ledger_tx_cutter` est commun au serveur : les suites pgTAP d'une lane sans ce commit échouent s'il existe (`tests_10a_rights` 52,
    `tests_payment_rights` 137 et 138, `tests_11a_bounds` 19). Ce n'est pas une régression ; `post-roles.sql` le crée ;
  - batterie finale : rejouer `scenario/` et `invariants-cloture/`, joués sur f5be1f866 et pas depuis ;
  - WP19, à consigner : `ledger_tx_cutter` est hors du préfixe `cashless_`, donc hors des inventaires qui filtrent sur ce préfixe ; son
    inventaire exact est dans `tests_al_terminate`. Il hérite des droits des 14 rôles, sans connexion possible ;
  - WP19, à consigner avec OP-N133, antérieur à AL, **bloque la production** : sous un propriétaire ni superutilisateur ni `BYPASSRLS`,
    une base neuve ne migre pas (0061) et l'API n'identifie personne (`identify_person`) ; `post-roles.sql` écrit `NOSUPERUSER` sur des
    rôles (section 9a, entre autres), ce que PostgreSQL refuse à un exécutant ordinaire. Constaté par l'agent en local, à vérifier sur un vrai RDS.
    Droits de l'exécutant de la section 37 : `CREATEROLE`, `ADMIN OPTION` sur les 14 rôles et sur `ledger_tx_cutter`, propriétaire de la
    base. À reprendre dans la fiche DevOps.
- 28/12/2026 (orchestrateur, WP16 contrôlé sur 31dfafae6, après ADR-445 et ADR-446) :
  - lane o à réapprouver à la consolidation, comme la lane m ; relecture par une personne : `contract-baseline.json` (empreintes) ;
  - mesuré par l'agent, 66 000 lignes : 20 CSV identiques 20,0 s avant, 2,4 s après ; plus long blocage du fil principal 211 à 250 ms
    avant, 10 à 12 ms après ;
  - WP19, à consigner : bornes par processus (2 calculs, 40 demandes en attente) ; qui rejoint un calcul reçoit des données lues quelques
    secondes avant sa demande ; captures des nouveaux états « préparation en cours » non faites ;
  - WP19, à consigner, antérieur à AL : les réponses d'erreur n'ont pas `request_id`, exigé par le schéma `Problem` du contrat (il part
    dans `instance`).
- 28/12/2026 (porteur, trois réponses) :
  - WP13, ADR-434 : bandeau d'avertissement au back-office quand le compte SMS du prestataire est retiré ; contrat inchangé, sinon lui
    soumettre. Codé dans la lane l, à réapprouver à la consolidation ;
  - PIN vendeur : le blocage après des ouvertures simultanées au bon PIN est gardé. WP19 le précise dans la SPEC §3 et l'ajoute aux points
    ouverts (antérieur à AL) ;
  - OP-N417 : corrigé dans AL, lot **WP22** (ADR-447), numéro de migration `0163`. WP19 attend ce lot.
- 28/12/2026 (orchestrateur, bandeau SMS de WP13, lane l, `22f75b808` et `65b7df734`, relus) :
  - « retiré » = compte en 403 et un secret saisi par le prestataire dans son journal d'audit ; contrat, API et droits inchangés ;
  - lane l à réapprouver à la consolidation ; les lanes qui en dépendent (m, n, o, u) n'ont pas encore ces deux commits : WP19 part de la
    dernière version de l ;
  - WP19, à mesurer : deux lectures de plus à chaque accueil d'un `OPERATOR_ADMIN` sous le réglage fermé (journal sans index par action) ;
  - WP19, à consigner : au retrait, les SMS déjà pris par l'envoi (20 au plus) partent encore par le compte saisi ;
  - WP19, à corriger : `own.closed` ne dit plus par quel compte partent les SMS (point levé) ; le sous-titre `own.hint` invite encore à
    régler un compte quand c'est fermé ;
  - WP19 : captures et essai au navigateur du bandeau non faits ; `test/server` et préférences non rejoués depuis `65b7df734`.
- 28/12/2026 (orchestrateur, WP22 approuvé sur 534981cdd, et suites) :
  - WP22, lane u, deux trous voisins à fermer dans `0163` (SPEC §3.4, §9.6, §12.1) : résolution rejouée sans sa vente, casse annulée ;
    correction par le même agent, vérifiée par l'orchestrateur ; lane u à réapprouver à la consolidation ;
  - WP20, lane s, `b5580b998` : montages de `kyc/limits`, `kyc/revoke` et A33 alignés sur l'ADR-441 (précisions 2 et 8), relus. Garde du
    plafond à étendre à la création d'un événement (`0160`) et message du back-office à corriger ; lane s à réapprouver ;
  - porteur : la commission rendue par une annulation, mal classée dans les relevés (antérieur à AL), est corrigée dans AL, lane o ;
  - WP19, à consigner en point ouvert : une demande à deux de changement de plafond refusée par `CL160` finit `FAILED` avec
    `failure_reason` nul, sans motif pour le demandeur ni le valideur ;
  - WP19, à consigner : `fee_rule_id` et `memo` d'une annulation ne sont pas comparés par la base (aucun montant ne bouge) ; une requête de
    détection des annulations non exactes déjà écrites est à ajouter à la consigne d'exploitation ;
  - WP19, à corriger : la fusion de s dans u a gardé les textes de `feat`, la mention « Levé » d'OP-N413 est à remettre ; statut de
    l'ADR-447 et OP-N417 à mettre à jour ;
  - un essai qui valide réellement laisse ses rôles sur tout le serveur : les supprimer après usage.
- 28/12/2026 (orchestrateur, relectures de WP16 et WP22, décision du porteur) :
  - WP16, lane o, `24130ae92` (commission rendue) : relecture favorable, relevés 78/78 ; lane o à réapprouver à la consolidation ;
  - WP22, lane u, `9a04a6022` (chaînes d'annulations) : relecture favorable ; `0163` reste à relire par une personne ;
  - constat (antérieur à AL) : l'annulation d'autres écritures qu'une vente n'était pas assez contrôlée par la base ; vente en manque
    annulée puis rétablie : `S-ATTENTE` reste non soldé ;
  - **décision du porteur : liste fermée.** La base n'accepte que l'annulation d'une vente (avec la résolution de son manque) et d'un
    achat « Autre » (`TOPUP_OTHER`) ; tout le reste est refusé, annulation d'annulation comprise. À coder dans `0163`, lane u, après
    vérification qu'aucun parcours n'en a besoin ; puis relecture distincte ;
  - WP19, à consigner : ADR du classement de la commission rendue ; liste fermée dans l'ADR-447, OP-N417 et la SPEC (§5.3, §5.4) ;
    pertes du prestataire (`OPE_PERTES`) affichées en « Autres mouvements » dans son relevé, faute de catégorie « Pertes ».
- 28/12/2026 (orchestrateur, WP20, lane s, `ab2a99dff`) :
  - garde CL160 étendue à la création d'un événement et au changement d'organisateur ; message du back-office corrigé ; pas encore relu ;
  - **remplace la note du 27/12 sur les frais PSP** : l'écart accepté par l'orchestrateur contredit la précision 8 de l'ADR-441 (porteur) ;
    il est corrigé dans la lane s (`psp_fee_bearer`, frais et configuration PSP) et n'est plus à consigner par WP19 ;
  - verrou par organisateur contre deux changements simultanés, même lane ; puis relecture distincte de l'ensemble ;
  - à faire avant la clôture : écrans dans un vrai navigateur et à 390 px ; relecture de la garde de `0160` par une personne ;
  - `tests_10a_rights` 51, `tests_payment_rights` 137 et 138, `tests_11a_bounds` 19 rouges sur la lane s : cause probable, non prouvée,
    le rôle `ledger_tx_cutter` des lanes n et u sur le serveur partagé ; à rejouer une fois les lanes réunies.
- 28/12/2026 (orchestrateur, WP22, lane u, `d332f2f93`, liste fermée codée, relecture en cours) :
  - selon l'auteur, aucun parcours réel n'annule autre chose qu'une vente (et la résolution de son manque) ;
  - WP19, à consigner en point ouvert : une recharge en espèces saisie par erreur n'a pas de correction. Le cas est dans la spec de la
    mission J (`conversion-uv-01M8VE70`, « achat au guichet annulé »), sans route pour le faire ; il faudra une voie dédiée ;
  - WP19, à consigner pour la mission qui code le retrait d'un événement accepté (SPEC §4.3, D-020) : l'annulation des préchargements et
    des cautions demandera une voie dédiée ;
  - WP19, à corriger : `PRD.md` ligne 601, un versement `FAILED` recrédite par `PAYOUT_FAILED`, pas par `REVERSAL` ; statut « À coder »
    de l'ADR-447 ;
  - WP19, à consigner : `offline/anomaly-resolution.spec.ts` change le plafond `anomaly_settlement_max.XOF`, commun à toute la base, et fait
    rougir `anomaly-resolution-closing` en parallèle (`ANOMALY_SETTLEMENT_CAP`) ;
  - à trancher par la relecture : fermeture de caisse pendant l'annulation d'un achat « Autre ».
- 28/12/2026 (orchestrateur, WP20, lane s, `aec0ad6df`, relecture en cours) :
  - la garde CL160 suit aussi `psp_fee_bearer` (trois niveaux, dates futures), les règles de frais et l'activation d'une configuration PSP ;
    verrous par prestataire puis par organisateur ; `reason: FIRST_CREDIT_OVER_CAP`, sans changement du contrat (`Problem` est ouvert) ;
  - WP19, à consigner : `psp_fee_bearer` est lu dans la cascade `config_version`, la SPEC §4.2 et l'ADR-391 le placent au contrat (non codé) ;
  - WP19 : le refus CL160 d'une demande à deux remplit désormais `failure_reason` ; le point ouvert prévu à ce sujet n'est plus à créer ;
  - les lanes qui ont fusionné s, dont u, doivent reprendre `ab2a99dff` et `aec0ad6df` ; les bases qui ont joué 0160 sont à recréer.
- 28/12/2026 (porteur et orchestrateur, suites de la relecture de WP22) :
  - `d332f2f93` (liste fermée) : relecture favorable ; annulation d'un achat « Autre » après la fermeture de sa caisse à refuser dans la
    même lane, correction par le même agent, vérifiée par l'orchestrateur ;
  - **décision du porteur** : les écritures de versement se ferment dans AL, lot **WP23** (ADR-448, OP-N420, migration `0164`) ; les autres
    types vont à la mission FE (ADR-449, OP-N421). WP19 attend WP23 ;
  - WP19, à aligner : SPEC G4 (§5.1) et ligne `REVERSAL` (§5.3) avec la liste fermée ; titre de l'ADR-447 ;
  - `webhooks/retry` A33 rouge sur la lane u : `b5580b998` (lane s) y manque ; à rejouer après reprise de la lane s.
- 28/12/2026 (orchestrateur, WP22 complet sur `bbfe216e3`, WP23 lancé, lane v) :
  - un achat « Autre » ne s'annule plus hors d'une session de caisse `OPEN` (`CL029`), verrou de session d'abord ; vérifié par
    l'orchestrateur ; lane u à réapprouver à la consolidation ; `0163` à relire par une personne ;
  - mission FE, à reprendre : le lien entre une écriture `TOPUP_OTHER` et son achat « Autre » n'est pas imposé par la base ;
  - WP23 : contrôle par type ou par écriture, jamais par ligne (NFR-001) ; une seule personne pour un versement préparé par le système
    (ADR-413), deux ailleurs.
- 29/12/2026 (porteur et orchestrateur, WP23 approuvé sur `d14808432`, tests complétés dans `e752e08fb`) :
  - **décision du porteur** : les clés d'écriture des versements sont réservées aux types `PAYOUT_*`, en formes exactes (défaut antérieur
    à AL). Corrigé dans AL, `0164`, lane v. Relecture distincte ensuite ; lane v à réapprouver à la consolidation ;
  - WP19, à consigner pour la mission FE : les clés des autres familles d'écritures sont à réserver de même ; liste gardée hors dépôt ;
  - WP19, à consigner : la source, la date et les métadonnées d'une écriture de versement ne sont pas contrôlées par la base ; montants,
    comptes et personnes restent ceux de l'ordre ;
  - WP19, à consigner : un reste sur `L-VERS-ENCOURS` écrit avant `0164` sous un autre type n'est plus corrigeable et bloquerait la clôture
    (déduit, non joué) : le contrôler avant toute mise à jour d'une base existante ;
  - WP19, à corriger : `invariants-cloture/consignation.spec.ts` attend les OP jusqu'à N414, la doc va jusqu'à N421 ; ADR-448 encore
    « À coder » ; OP-N420 levé seulement après la relecture de `0164` par une personne.
