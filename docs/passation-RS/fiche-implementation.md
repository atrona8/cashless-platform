# Fiche commune — implémentation et relecture des lots (mission RS, rattrapage de la SPEC 2.0 : C, D, F, G et alignement)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `rattrapage-spec20-01MACG2E` (`<M>` = `<R>/kitty-specs/rattrapage-spec20-01MACG2E`).
- **Branche** : planification et fusion sur `feat/rattrapage-spec20`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission rattrapage-spec20-01MACG2E
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md` (D, F, G) ou `<M>/interfaces-guichet.md` (C, lots WP03 à WP11), qui **font foi** sur les noms, codes, messages, chemins et la répartition des
   fichiers communs (§3.2). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/rattrapage-spec20-01MACG2E-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord, **depuis la racine du dépôt**,
   `bash <R>/docs/passation-RS/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

Décisions du porteur du 11/12/2026 (ADR-351, ADR-352) : en modèle `PLATFORM` (ADR-313, mission J), le guichet vend des
UV payées **hors du système** (moyen « Autre » : Wave, Orange Money, carte sur TPE, virement, divers) sur les comptes
du détenteur du guichet. `createDeskTopup` (moyens `CASH`, `OTHER`) **remplace** `createCashTopup` (retirée du contrat,
changement en masse : `<M>/occurrence_map.yaml`). L'achat écrit `TOPUP_OTHER` (`A-AUTRE-<moyen>` → `C-CONVERSION` →
`L-WAL-P`), **en ligne seulement** ; au-delà du seuil de preuve (10 000) : photo du reçu ou 4 derniers caractères de
la référence ; au-delà du seuil du superviseur (50 000) : `X-Approval-Token` d'un superviseur distinct du caissier.
Le caissier déclare chaque moyen **au comptage, à l'aveugle** ; `CASH_CLOSE` met espèces et totaux « Autre » sur
`A-TRANSIT` (une seule dette du guichet, soldée par le dépôt existant, inchangé en droits). Relevés des comptes « Autre »
rapprochés par l'existant ; lecture des achats sans ligne ; perte confirmée à deux (`ADJUSTMENT`). Photo chiffrée en
base (`RECEIPT_KEYRING`), lisible par `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` seulement, effacée 90 jours après le
rapprochement. Les grands livres `LEGACY` ne changent pas ; ni `A-DETENTEUR`, ni G9, ni compensation.

Mission RS (ADR-411, ADR-412, ADR-413) : la partie C ci-dessus est reprise de la mission C ; s'y ajoutent D (casse
confirmée par le serveur, caution de mode C jamais rendue, caution figée après la publication), F (versement unique
préparé par le système, validé par UNE personne de la plateforme, écart accepté OP-N378 ; résultat à deux ; calendrier
du pays et du prestataire ; redevance liée), G (rappels depuis l'entrée dans l'état, escalade après 3, alertes au tableau
de bord, enrôlement réglable de 3 à 10) et A (inventaire de l'alignement sur la SPEC, soumis au porteur).

- **SPEC d'abord** : WP02 (règles de C, D, F, G écrites dans `docs/SPECIFICATION.md`). **Inventaire** : WP01.
- **C** : base WP03 (`0136`) → WP04 (`0137`) → WP05 (`0138`, droits de C dans `post-roles.sql`) ; contrat WP06 (toute
  la mission) ; serveur WP07 (coffre) → WP08 (achat) → WP09 (fermeture), WP10 (perte) ; back-office WP11.
- **D** : WP12 (`0139`) → WP13 (API). **F** : WP14 (`0140`) → WP15 (API, travail planifié) → WP16 (back-office).
  **G** : WP17 (`0141`, API) → WP18 (back-office).
- **Passerelle et balayages** : WP19 (toute la mission). **Documents** : WP20.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés** : **OP-N236** (concentration des fonds, mission J), **OP-N324** (clé des photos dans la
  configuration du processus), **OP-N378** (versement validé par une seule personne de la plateforme, ADR-413). Aucun autre. La production reste fermée (OP-B3).
- **Aucun faux en production** (règle 2) ; les tests existants restent verts **sans changement d'attente**, sauf le
  renommage de `createCashTopup` (occurrence map) ; le modèle `LEGACY` ne change pas d'un octet.
- Migrations nouvelles seulement ; jamais de `.sql` généré modifié (`tests_grand_livre_cashless.sql`,
  `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`). **Aucune migration ne nomme un rôle
  `cashless_*`** (droits : `post-roles.sql` : WP05 pour C ; WP14 et WP17 ajoutent les leurs à la suite, après WP05).
- **Codes d'erreur** : CL093 et suivants : `interfaces-guichet.md` §1.5 pour C (CL093 à CL096), `interfaces.md` §1 pour D, F, G.
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Sources (ADR-411, depuis le 21/12/2026)** : SPECIFICATION > tests exécutables > schéma réel, `openapi.yaml`,
  `sync_protocol.md` > PRD. Un test existant qui contredit une règle de la SPEC voulue par ton lot se réécrit en citant
  l'ADR de la règle et ADR-411 ; signale-le dans ta note. Dans la mission, `interfaces.md` et `interfaces-guichet.md` font foi.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (SQL nouveau compris). **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan, jamais en tâche de fond) : sauvegarde, retire
  le contrôle, constate l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Photo** : jamais dans un journal, une réponse d'erreur, un message de commit ni un fichier de test en clair hors
  des fixtures minuscules générées (PNG 1×1).
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`, jamais à sa racine.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX` (relecture : `cashless_rvXX`). Vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste. Lanceur par `psql`, depuis la racine de la lane :
  `PGDATABASE=cashless_wpXX bash <R>/docs/passation-RS/scripts/pgtap.sh` (toutes les suites) ou
  `… pgtap.sh tests/<f>.sql` (chemin relatif à `packages/ledger-sql`). Il échoue sur un `not ok`, une erreur SQL ou un
  plan non tenu. `reset-db` avant pgTAP si Jest a tourné sur la base. Ne cherche pas à installer `pg_prove`.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_wpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Mode accéléré** (décision du porteur du 02/12/2026) : seulement les tests ciblés de ton lot ; la batterie complète
  est lancée une fois par l'orchestrateur avant la PR. **Interdits** : jamais de batterie complète, jamais de test en
  tâche de fond. Ne touche jamais à l'API partagée du porteur (ngrok, `exports/cashless-api`). Aucun `pkill`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`, `tests_event_ledger.sql` 63-66, `sync-pack-verified-bound.spec.ts` sous charge.

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   (et `-p apps/gateway/tsconfig.json` si tu touches la passerelle).
2. Dans la lane : `git add <tes fichiers>` (et `git rm` des fichiers supprimés), puis
   `git commit -m "feat(WPxx): …"`, message terminé par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
   Jamais de push. WP06 : le message contient aussi les lignes `Décision du porteur : 11/12/2026 ADR-351` et
   `Décision du porteur : 21/12/2026 ADR-413`.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission rattrapage-spec20-01MACG2E`.
4. `bash <R>/docs/passation-RS/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission rattrapage-spec20-01MACG2E
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; fichiers supprimés ; retouches hors carte ; écarts
   (renforcent ou affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ;
   preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : voir la section « Relecture : à tenter de casser (mission J) » ci-dessous.
- **Gardes transverses à relancer** selon le diff : `tests_execute_grants.sql`, `tests_definer_search_path.sql`,
  `tests_default_acl.sql`, `tests_platform_ledger.sql`, `tests_conversion_guard.sql`,
  `tests_platform_views_payout.sql`, `tests_desk_other_payment.sql`, `tests_cash_close_by_method.sql`,
  `tests_receipts_gaps_loss.sql`, suites `tests_edge_*.sql`,
  `apps/api/test/unit/errors/sqlstate-map.spec.ts`, `test/integration/transverse/errors.spec.ts`,
  `node tools/contract-stability/check.mjs`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission C)

Un achat « Autre » écrit sur un grand livre `LEGACY`, hors ligne, par la passerelle ou sans session ouverte de
l'auteur ; une UV « Autre » sans débit d'`A-AUTRE-*` ; un achat au-dessus d'un seuil accepté sans preuve ou sans
superviseur, ou validé par le caissier lui-même, ou avec un jeton rejoué, ou un jeton d'une autre requête ; un seuil
relevé au-dessus du plafond du prestataire ; une session fermée sans déclaration d'un moyen utilisé ; un comptage qui
révèle le théorique au caissier ; un `CASH_CLOSE` dont la dette ne vaut pas compté + déclarés ; une dette « Autre »
qui laisse passer `SETTLING` ; un dépôt au-delà de la dette ; une perte écrite par une seule personne, deux fois, sur
un achat rapproché, ou au-delà de la dette ; une photo lisible par un caissier, un superviseur, un autre prestataire,
ou après l'effacement ; une photo dans un journal ; un démarrage en production sans `RECEIPT_KEYRING` ; un fichier
non JPEG/PNG ou de plus de 2 Mio accepté ; `createCashTopup` encore servie ; un corps de fonction repris avec une
différence non annoncée ; un `.sql` généré modifié ; une migration qui nomme un rôle.

## Relecture : à tenter de casser (D, F, G)

Une restitution qui passe avec une casse confirmée différente du solde payé, ou sans montant alors qu'un solde reste ;
une écriture faite avant le refus ; une caution de mode C rendue ; une caution changée après la publication ; un
versement préparé par une personne, pour un événement pas encore en `SETTLING`, avant sa date, en double, nul ou négatif ;
une validation par un autre rôle que `PLATFORM_ADMIN`, au-delà du justificatif ; un résultat validé par la personne qui
l'a saisi ; un prestataire qui valide, bloque ou règle son propre versement ; un jour fermé passé ou déjà utilisé qui se
retire ; un jour fermé d'un autre prestataire lu ou écrit ; une redevance payée sans versement lié, deux fois, ou avec un
montant différent ; un justificatif d'un prestataire lu par un autre ; `cashless_maint` qui lit un montant ou écrit au
grand livre hors de sa fonction ; un rappel envoyé après `CLOSED`, avant son échéance, en double ; une escalade avant le
3e rappel ; un réglage d'enrôlement au-delà de 10 ; un texte manquant en es, it ou pt.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- Consignes héritées de l'analyse de la mission C (11/12/2026) : voir `docs/passation-C/fiche-implementation.md`, même
  section ; elles valent pour WP03 à WP11 (numéros de lot de RS : C-WP01→WP03, WP02→WP04, WP03→WP05, WP04→WP06,
  WP06→WP07, WP05→WP08, WP07→WP09, WP08→WP10, WP10→WP11, WP09→WP19, WP11→WP20).
- **Relecture de WP06 (21/12/2026)** :
  - **WP19** : corriger la description de `createDeskTopup` dans `openapi.yaml`, qui dit « Remplace `createDeskTopup` »
    au lieu de `createCashTopup`, puis régénérer avec `npm run generate` et `generate:dart`. Balayer aussi
    `/topups/cash` dans `tools/demo-data/seed-*.ts`, `tools/audit-ui/seed-activite.ts` et
    `tools/activite-simulee/generer.ts`.
  - **WP15** : dans le contrat, `confirmPayout` reste ouvert aux rôles du cas LEGACY. Le serveur réserve donc à
    `PLATFORM_ADMIN` le versement `PLATFORM`, et un test le prouve.
  - **WP11 et WP16** : `tsc` du back-office (`approvals/effects.ts` : `OTHER_PAYMENT_LOSS` ;
    `finance/payouts-tab.tsx` : `PREPARED`, `BLOCKED`) ; relais de `getOtherPaymentReceipt` dans le back-office (WP11) ;
    décomptes « 241 » (`operations.ts`) et « 235 » (`lib/api/types.ts`).
- **Pgtap complet** : `tests_9b_rights`, `tests_14k_rights` et `tests_refund_drops` échouent sur le cluster partagé, parce
  que le rôle `cashless_bo_app` y existe sans venir du dépôt. Ce n'est pas un défaut du lot. L'orchestrateur rejoue ces
  suites sur un cluster propre avant la PR.
- **Relecture de WP03 (21/12/2026)** :
  - **WP05** : `cashless_app` a encore `arw` sur `other_payment`, hérité du GRANT générique de `roles.sql`. WP05 pose le
    `REVOKE ALL ON other_payment FROM cashless_app`, et un test prouve que `cashless_app` n'a plus aucun droit direct.
  - **WP08** : `record_other_payment` ne lie pas `p_created_by` au caissier et n'impose pas l'usage unique de
    `approval_jti`. Des sondes l'ont montré : un `created_by` falsifié passe, et un même jeton est accepté deux fois.
    L'API passe donc le caissier authentifié, jamais une valeur du corps de la requête, et consomme le jeton d'approbation
    une seule fois. Un test couvre chacun des deux points. Si l'usage unique ne peut pas être garanti côté API, le
    signaler à l'orchestrateur avant de coder : une garde en base serait alors nécessaire.
- **WP19, suites rouges depuis le contrat de WP06** (constat de WP13) : `media-isolation`, `device-isolation` et
  `device-auth-matrix` (décompte « 50 opérations » et cas de route), `edge-routes-named`, `debit-authority` (liste des
  opérations) et `test/unit/contracts` (contrat 12b-1, `receivePspWebhook`). WP19 les aligne.
- **WP05, droits de WP04** : `GRANT EXECUTE` sur `record_other_counts` et `cash_session_other_totals` dans `post-roles.sql`.
- **Relecture de WP13 (21/12/2026)** : tests à ajouter dans WP19 pour la restitution :
  - un montant de casse confirmé non nul alors que le solde est nul : 409 `BREAKAGE_MISMATCH` ;
  - un portefeuille d'un autre grand livre qui garde un solde : `BALANCE_OUTSTANDING`, et rien n'est écrit ;
  - deux restitutions concurrentes du même bracelet : une seule casse est écrite.
- **Batterie pgTAP complète (22/12/2026)** : `PGDATABASE=cashless_wpXX PARTS=4 bash <R>/docs/passation-RS/scripts/pgtap-par.sh`
  depuis la racine de la lane, après `reset-db.sh`. Mêmes suites que `pgtap.sh`, réparties sur des copies de la base ; environ
  3 minutes. Une seule batterie à la fois, et aucun `reset-db.sh` pendant ce temps (les rôles sont communs au serveur). Sur ce
  serveur, seuls `tests_9b_rights` (3), `tests_14k_rights` (5) et `tests_refund_drops` (44) échouent, sur l'inventaire des rôles.
- **Veille du Mac** : capot fermé sur batterie, le poste s'endort et fausse les tests de durée (`tests_edge_media_to_pack` 38).
- **Constats de WP05 (22/12/2026)** :
  - **WP07** : `ciphertext` fait la taille du clair + 28 octets (iv 12, tag 16) ; un achat `PHOTO` sans photo est refusé à la
    validation de la transaction (`CL094`) : achat et photo s'écrivent dans la même transaction (WP07 et WP08).
  - **WP07** : la base ne contrôle pas le rôle du lecteur ; l'API le fait, un test le prouve pour chaque rôle refusé.
  - **WP10** : la base accepte une contre-passation après une perte confirmée (double correction) : la refuser, avec un test ;
    choisir le compte de pertes selon le contrat, jamais selon le corps de la requête.
  - **WP19** (ADR-416, OP-N325) : un test prouve que seuls un achat jamais rapproché et un achat contre-passé laissent
    `purge_after` vide ; rapproché ou en perte, l'échéance existe toujours.
- **Relecture de WP05 (22/12/2026)**, corrections en cours dans `0138` :
  - rapprocher un `TOPUP_OTHER` exige le même montant et le même sens (`CL047`) ; perte et contre-passation s'excluent
    (`CL082`) ; une contre-passation partielle est refusée. **WP10** traduit ces refus en erreurs du contrat, avec un test
    chacun ; la garde de la contre-passation après perte est en base, plus à écrire dans WP10.
  - **WP07** : `purge_receipt_photos` borne la date à l'heure du serveur : les tests ne simulent pas l'échéance par une date
    future, ils posent une échéance passée.
- **Constats de WP07 (22/12/2026)** :
  - **WP08** : `ReceiptsService.store(tx, otherPaymentId, operatorId, base64)`, dans la transaction de l'achat ; il lève
    `ReceiptRejectedError`, à traduire en `RECEIPT_INVALID`.
  - **WP11** : régénérer `audit-codes` du back-office (`RECEIPT_VIEWED`).
  - **WP20** : consigner dans OP-N324 et ADR-352 que l'anneau des photos est lu par le seul processus public
    (`receiptKeyringSettings()`, hors `loadConfig`) ; ajouter `RECEIPT_KEYRING` et `RECEIPT_ACTIVE_KID` à la configuration de
    production décrite pour l'hébergement.
- **Photos dans S3 (22/12/2026, ADR-417)** : `interfaces-guichet.md` §9 (E5) prime sur les consignes précédentes de WP05 et WP07 et
  sur leurs prompts. **WP08** : `prepare` avant la transaction de l'achat, `attach` dedans ; `record_other_payment` reçoit donc
  l'identifiant de l'achat en premier paramètre. Au rejeu, s'il rend un autre identifiant, ne pas appeler `attach` : l'envoi en trop
  est effacé après 24 heures.
- **Constats de WP14 (22/12/2026), pour WP15** : traduire `CL098` (aujourd'hui un `500`, 3 tests d'`operator-payout` rouges) ; appeler
  `enter_payout_result` et `validate_payout_result` ; `royalty_line_transition` a 7 arguments ; passer `operator_id` aux jours fermés du
  prestataire ; planifier `ops_prepare_due_payouts` ; `Payout` du contrat exige `approval_request_id` et `approved_by`, absents d'un
  versement `PREPARED` : le signaler à l'orchestrateur avant de toucher au contrat ; un versement préparé n'a ni IBAN ni destinataire.
- **Verrou du serveur de test (22/12/2026)** : `reset-db.sh`, tout rejeu de `roles.sql` ou `post-roles.sql` et toute mutation de droits
  passent par `bash <R>/docs/passation-RS/scripts/base-seule.sh <commande>` ; `pgtap-par.sh` prend ce verrou lui-même. Il attend son
  tour 9 minutes au plus (délai Bash de 600000 ms) ; code 75 : relancer. Il remplace la vérification par `pgrep`.
- **ADR-418 (22/12/2026)** : `interfaces.md`, dernière section, prime pour WP14, WP15 et WP16. **WP15** ajoute `rejectPayoutResult` au contrat,
  corrige la description de `requestPayoutBatch` (refus pour `OPERATOR` seulement) et met dans son commit la ligne
  `Décision du porteur : 22/12/2026 ADR-418`.
- **WP19** (OP-N379, ADR-419) : un test prouve qu'aucune route de l'API n'écrit de `REVERSAL` sur un `TOPUP_OTHER`.
- **WP14 → WP15** : les tests Jest qui préparent ou valident un versement `PLATFORM` doivent poser les six `closing_step` ;
  `validatePayoutResult` et `rejectPayoutResult` prennent `result_entry_no` (`interfaces.md`, dernière section).
- **WP08, contrat** : ajout du `503` (`interfaces-guichet.md` §9, dernier point) ; le commit porte la ligne
  `Décision du porteur : 22/12/2026 ADR-417`. **WP20** : réglages `PHOTO_STORE*` à décrire avec l'anneau.
- **WP07 approuvé (22/12/2026)** : `prepare` refuse à l'exécution d'être appelé dans une transaction `TenantTx` ou `PlatformTx`
  (`db/tx-scope.ts`). **WP08** : `settings-catalog.spec.ts` est rouge depuis le contrat de WP06 (deux seuils absents du catalogue) ;
  T038 le remet au vert. **WP19** : `prettier` signale `staff-accounts.spec.ts` et `notifier-production.spec.ts` (antérieurs à RS).
- **Constats de WP11 (22/12/2026)** :
  - **WP10** : enregistrer l'action `OTHER_PAYMENT_LOSS` avec `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` (`action-roles-drift` du back-office
    est rouge jusque-là) ; motif de 3 à 500 caractères (contrat).
  - **WP16** : ajouter `PREPARED` et `BLOCKED` au filtre des versements.
  - **WP19** : rejouer `settings-catalog.test` et `action-roles-drift` du back-office après la fusion de WP08 et WP10 ; corriger dans
    `openapi.yaml` la description d'`OtherPaymentProof` (« chiffrée en base » : la photo est dans S3, ADR-417).
  - **Avant la PR** : essai des écrans de WP11 dans un vrai navigateur, contre la vraie API (photo sous la CSP, contraste, clavier).
- **Constats de WP08 (22/12/2026, lot en relecture)** :
  - **WP19** : `device-key-offline.spec.ts` cite l'ancien `topups/cash/cash-topup.service.ts` (devenu `topups/desk/`) ; suites
    `end-to-end` `topup-*`, `cash-concurrency`, `cash-topup.cases`, `topups.cases` encore sur `/topups/cash` ; 12 rouges unitaires de
    contrats et de `sqlstate-map`, à attribuer un par un ; `event-charts.sql.ts` ignore `TOPUP_OTHER` (graphes de la 14o) : l'ajouter
    avec un test, ou dire pourquoi non.
  - **À consigner avant la PR** : un corps de plus de 100 ko sur les autres routes rend 500 au lieu de 413 (antérieur à RS).
  - `createDeskTopup` ajouté à la liste fermée du jeton de superviseur (SPEC §3.2 et §3.4, ADR-351 ; oubli de WP06) : ajout au
    contrat **confirmé par le porteur le 22/12/2026** (complément d'ADR-351) ; la
    ligne de décision du commit (ADR-417) ne couvre que le 503 : le prochain commit qui touche au contrat cite aussi
    `Décision du porteur : 22/12/2026 ADR-351`.
- **WP08 approuvé (22/12/2026)**. Une session de caisse n'appartient qu'à la personne qui l'a ouverte (SPEC §3.3, §5.3) :
  `lock_own_cash_session(p_session, p_actor)` (0136) le vérifie, ligne verrouillée, `CL029` → `409 CONFLICT_STATE`. **0136 a changé
  dans la lane f** : toute lane qui en dépend la reprend par `merge-deps.sh`. Même défaut ailleurs, antérieur à la mission, à fermer
  (renforcement, à dire dans le commit, test rouge d'abord) :
  - **WP09** : comptage (`cash-sessions.service.ts:98-115`, `count_cash_session` de 0036) : un `CASHIER` ne compte que sa session ;
    un `SUPERVISOR` de l'événement peut compter celle d'un caissier absent (contrat `countCashSession`).
  - **WP19** : caution rendue à la restitution (`media/lifecycle/release.controller.ts:92`, `release.service.ts:105` et `:230`), caution
    prise ou rendue (`deposit.controller.ts:77-88`), caution prise à l'activation (`activation.service.ts:89-93`).
  - **WP19** : `device-keys-503` compte les deux nouveaux 503. **WP20** : consigner ce défaut et sa correction.
  - Chaque agent et relecteur pose `PGDATABASE` pour TOUTES les commandes de test, unitaires compris (un passage a visé
    `cashless_test` par erreur).
- **WP10 approuvé (22/12/2026)**. **WP19** ajoute, test rouge d'abord, dans `apps/api/src/other-payments/` :
  - (renforcement, à dire dans le commit) une perte n'est demandée et exécutée que si la session de caisse de l'achat est `CLOSED`,
    sinon `409 CONFLICT_STATE` : la perte réduit la dette du guichet (SPEC §11.3), qui naît à la fermeture. Sans cela, une perte
    couverte par d'autres fonds d'`A-TRANSIT`, suivie d'un montant non déclaré à la fermeture, peut charger deux fois le payeur
    (raisonné par le relecteur, non sondé : le prouver par un test de bout en bout avec la fermeture de WP09) ;
  - le message « supérieure à la dette » trompe quand la dette est encore en `A-AUTRE-*` ;
  - tests manquants, mutations restées vertes : achat d'un autre grand livre (`other-payment-loss-action.ts:107`, 404 jamais asserté
    dans le cas LEGACY), portée et cible relues à l'exécution, demande échue, curseur tronqué à la milliseconde ; perte en
    `RECONCILING` et `SETTLING` ;
  - 500 au lieu d'un refus de validation : curseur forgé `t="1"` ou `"2026"` (`other-payment-gaps.service.ts:80`, même défaut dans
    `cash-deposit-list`), motif avec un caractère NUL ou un surrogate isolé (`reasonOf`).
  - une ligne de relevé arrivée après une perte confirmée : décidé, voir ADR-420 ci-dessous.
  - **Relecture humaine** : `other-payment-loss-action.ts`, `ledger/builders/closing/backoffice.ts`.
- **ADR-420 (22/12/2026), décisions du porteur** ; elle prime sur les prompts et les interfaces.
  - **WP15** : points 2, 7 et 8, avec les corrections de sa relecture ; le commit du contrat porte `Décision du porteur : 22/12/2026 ADR-420`.
  - **WP19** : point 3 (garde de rapprochement dans `0138`, à la main et à l'import) ; point 4 (`SETTLING` dans `0141`) ; test de borne du point 1,
    et commentaire « aucun oracle » d'`enrollment_code_limit` (`0141`) à corriger.
- **WP17 approuvé (22/12/2026)**. **WP19** : `enrollment.spec.ts:969`, ajouter dans `compile`
  `.overrideProvider(PHOTO_ACCESS).useValue({ isFake: false })` (`PHOTO_ACCESS` de `security/port-tokens`) ; `notifier/messages.ts`,
  « pendiente de el cierre » devient « del cierre » ; commentaire périmé de `purge.spec.ts` ; tests pgTAP qui tombent si `0141` n'appelle
  plus `ops_reminder_realign` ou n'abandonne plus les SMS et WhatsApp en attente ; description de `payout-overdue.worker.ts`.
  **WP20** : précontrôle d'essais non atomique (seuil 3, 40 essais simultanés : 37 réponses 400), antérieur ; SPEC §3.4 omet
  `setOrganizerOfflinePolicy` ; `setDeviceOfflinePolicy` reste immédiat (ADR-373) contre FR-403 ; comptage d'une session d'autrui fermé
  par l'API seule (WP09), pas par la base. **WP18** : textes des trois alertes en cinq langues, deux réglages d'enrôlement au catalogue ;
  le contrat des alertes n'a que `kind`, `count` et `event_id` : ne pas l'étendre.
- **WP15 vers WP16** : garder le corps de `validatePayoutResult` au relais (lane i a `'none'`) ; ne pas grouper les versements par
  `approval_request_id` quand il est nul ; l'échec validé par le valideur du versement rend `403` générique : proposer refuser puis ressaisir.
- **Relecture humaine en plus** : `0140`, `0141`, `post-roles.sql` §29-30, `payouts/payout-target.ts`, `payouts/payouts.service.ts`,
  `identity/identity-tenant-context.ts`, `closing/cash.ts`, `cash-sessions.service.ts`.
- **WP09 et WP18 approuvés (22/12/2026)**. **WP19** :
  - `topup-journey`, `device-auth-matrix`, `topup-isolation` : passer à `/topups/desk` avec `method: 'CASH'` (essayé : `topup-journey` 9/9) ;
  - `x-roles-matrix` : 8 cas manquants, 1 orphelin, et 5 rôles déclarés refusés en `403` dans la lane g (`closed-days` pour
    `OPERATOR_ADMIN`, `listPayouts` et `confirmPayout` pour `PLATFORM_ADMIN`). La lane g n'a pas WP15, qui sert ces routes : cause
    probable, à prouver après fusion de la lane m ; sinon, défaut du code et non du test ;
  - dates en portugais illisibles (« 2 03, 05:00 », `formatDateTime` de `apps/back-office/src/lib/format`), antérieur à RS ;
  - avec WP15 fusionné : le motif d'un versement bloqué s'affiche au tableau de bord (`listPayouts?status=BLOCKED`).
  - vente faite après le dernier comptage : décidé, fermeture refusée (**ADR-421**), à coder par WP19.
- **WP15 approuvé (22/12/2026)**. **WP16** : `approvals/payload-summary.tsx:211` montrerait le compte légal comme le prestataire (la demande
  porte son identifiant avec `beneficiary_kind: LEGAL`) : lire `beneficiary_kind` d'abord, texte « Compte légal » ; `payouts-tab.tsx` ne
  compile plus (`approval_request_id`, `approved_by`, `beneficiary_party_id` nullables) ; l'organisateur reçoit `403` sur les versements,
  les droits et l'export en `PLATFORM` : ne pas lui montrer ces écrans dans ce modèle. **WP19** : `x-roles-matrix` est verte sur la lane m ;
  description de `listPayouts` (organisateur refusé en `PLATFORM`) ; `reject_payout_result` (`0140`) journalise sans IP (SPEC §13.3).
  **Relecture humaine en plus** : `payouts/payout-action.ts` (ligne `LEGAL`), `operator-payout-justification.controller.ts`.
  Destination d'un versement : reste masquée pour la seconde personne (décision du porteur du 22/12/2026, ADR-420, risque 8) ; rien à coder.
- **WP16 approuvé (22/12/2026)**, retouches en cours dans la lane n (redevance au-delà de 50 parties, textes, déconnexion). **Orchestrateur**, après
  fusion des lanes n et q : rejouer `action-roles-drift` et la suite du back-office. **WP20** : le contrat ne dit pas qui a saisi un résultat de
  versement (l'écran s'en remet au 409 de l'API) ; le solde du compte légal n'est pas exposé ; nouvel écran BO-18 (`/platform/payouts`).
  **Relecture humaine en plus** : `apps/back-office/src/server/bff/operations.ts`.
- **WP19, relecture (22/12/2026)**, trois points bloquants corrigés : migrations `0143` (ADR-423) et `0144` (ADR-422), commentaire
  d'`occurrence-map-c`. **Lot après la fusion des lanes i, n, p, q** (aucun code avant, ces lanes modifient le même écran) :
  - écran `cash-session-page.tsx` : comptage au back-office si le terminal est révoqué (espèces et moyens « Autre »), message de fermeture qui
    dit de recompter ; cinq langues ; opération au relais (`operations.ts`) et dans `screen-map.json` (SUP-09) ;
  - `exportPayoutBatch` : connexion récente (ADR-424), test rouge d'abord, description du contrat, relais et reconnexion à l'écran.
  **Relecture humaine en plus** : `0142`, `0143`, `0144`, `cash-sessions.service.ts`. **WP20** : ADR-422 à 424.
  Session d'un collègue : la passerelle l'acceptait pour les espèces et les cautions, le central la refusait déjà ; corrigé
  (`requireUsableSession`, SPEC §3.3). Relecture humaine : `counter-common.ts`.

- **22/12/2026, 21 lots approuvés**, lanes réunies dans la lane r (`9311d5974`). Faits : écran du comptage (ADR-422), connexion récente de
  l'export (ADR-424), documents et notes (WP20, rejeté une fois puis corrigé). pgTAP sur un serveur neuf : 119 suites sur 120 vertes, la
  dernière (`tests_edge_media_to_pack`, borne à une seconde) verte rejouée seule. **Reste** : intégration complète de l'API, passerelle, suites
  de latence, essai des écrans dans un navigateur, accept, puis accord du porteur avant tout envoi.
  **À signaler au porteur (contrat, non modifié)** : `note` d'un comptage annoncée à 500 (API : 200) ; rôle de `confirmPayout` en `PLATFORM` ;
  `payout_id` de `confirmRoyaltyPayment` exigé en `PLATFORM` seulement ; `setOrganizerOfflinePolicy` au contrat alors que SPEC §3.4 l'omet.
