# Fiche commune — implémentation et relecture des lots (mission AU, corrections de l'audit UI/UX)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `corrections-audit-01M9XGQ7` (`<M>` = `<R>/kitty-specs/corrections-audit-01M9XGQ7`).
- **Branche** : planification et fusion sur `feat/corrections-audit` (contient déjà la reprise de la PR #68, IC-00).

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission corrections-audit-01M9XGQ7
   ```
   Relecture : `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot. Lis aussi
   `<M>/interfaces.md`, qui **fait foi** (arbitrages A1 à A14, relais §1, serveur §2, écrans et routes §3, tests §4).
   **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de ta lane (`<R>/.worktrees/corrections-audit-01M9XGQ7-lane-x`) :
   `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Lane dépendante d'autres lanes : d'abord, depuis la racine du dépôt, `bash <R>/docs/passation-AU/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane : `mkdir -p
   node_modules/@cashless`, puis les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.
   Si `apps/back-office/node_modules` manque : lien vers celui du dépôt principal.

## Ce que fait la mission

AU sert au back-office ce que le contrat permet déjà et que l'audit du 15/12/2026 a trouvé impossible, introuvable ou en
double (`docs/audit-ui-ux/`), puis revérifie les 31 scénarios. Une seule règle nouvelle : l'`ORGANIZER_ADMIN` lit les
vendeurs de ses commerçants internes (ADR-377, OP-N348). Côté serveur : suites de la revue de la mission E (borne
d'ADR-371 en base, comptes Keycloak rattrapés, délai réseau testé, PIN idempotent ; ADR-378, OP-N349).

Lots : WP01 (fiches et maquettes) ; serveur WP02 (`0134`), WP03 (comptes Keycloak), WP04 (PIN) ; WP05 (vendeurs pour
l'organisateur, seul changement de contrat) ; WP06 (relais du BFF, avant tout écran) ; écrans WP08 à WP13 ; WP07
(navigation, après les écrans) ; WP14 et WP15 (revérification Playwright locale, rapport, consignation).

Décisions du porteur : `<M>/decisions/` (9 DM). Menu en 7 thèmes (Accueil, Événement, Personnes, Terrain, Argent,
Contrôle, Réglages). Hors périmètre : écran dédié de sortie de liste noire (Q-C), autorité de débit (Q-E), guichet au
back-office (Q-G), format des montants (« FCFA » gardé), règle à deux sur la redevance, rappels et escalade de la
clôture (G), serveur du grand livre de l'app (H), calendrier des versements et 403 du justificatif pour la plateforme
(F ou P).

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Écarts déjà acceptés pour AU** : ADR-373 (OP-N345), ADR-375 (OP-N347), ADR-377 (OP-N348), ADR-378 (OP-N349).
  **Aucun autre.** Chacun a un test qui échoue si la limite s'élargit : écris-le s'il est dans ton lot.
- **Contrat stable** (C-002) : les écrans implémentent `packages/contracts/openapi.yaml` tel quel ; seul changement admis,
  par WP05, `x-roles` de `listVendors`/`getVendor`. Un besoin de contrat se signale, ne se code pas.
- **Aucun faux en production** (règle 2) ; aucun faux nouveau prévu dans AU.
- **Secrets** : codes de rattachement, PIN, codes d'activation, jetons : jamais dans un journal, un état persistant du
  navigateur, une URL, un message d'erreur ou de commit (A11). Le processus `vendor-pin` ne garde jamais de PIN.
- **Sans oracle** (NFR-005) : hors périmètre et inexistant rendent le même code et le même corps (`404`).
- **Le back-office ne juge d'aucun droit** : il affiche ce que l'API autorise (`operation-roles.ts`, champs `managed`,
  `can_disable`…) ; jamais une règle recopiée.
- **Écritures du back-office** : réauthentification récente (`useWrite`, `needsReauth`), clé d'idempotence par action,
  `409` → message puis relecture de la fiche, `202` → « demande envoyée, en attente d'une seconde personne ».
- **Cinq langues** : toute clé nouvelle en fr, en, es, it, pt, valeur non vide (`npm run i18n:status -w @cashless/back-office`).
- **États d'écran** (NFR-004) : vide, chargement, erreur, `409`, lecture seule, chacun vérifié par un test d'interface.
- Migration nouvelle seulement (`0134`, WP02) ; jamais de `.sql` généré modifié ; aucune migration ne nomme un rôle
  `cashless_*` (droits : `post-roles.sql`) ; aucun SQLSTATE nouveau.
- Chaque règle nouvelle entre par **un test qui échoue avant le code**.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus. **Aucune dépendance nouvelle.**
- **Chaque contrôle ajouté a une mutation vérifiée** (au premier plan) : sauvegarde, retire le contrôle, constate
  l'échec, rétablis, `cmp` avec la sauvegarde, `git status --short` propre avant commit.
- **Keycloak** : jamais le Keycloak partagé du porteur (`exports/keycloak`) ni l'API partagée (ngrok) ; aucun `pkill`.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`.
- **Ne modifie jamais `spec.md`, `plan.md`, `tasks.md` ni `interfaces.md`** : l'analyse deviendrait périmée.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. Chaque lot utilise **sa** base, `cashless_auwpXX`
  (relecture : `cashless_aurvXX`). `cashless_test` et `cashless_au_*` sont à l'orchestrateur. Vérifie que `docker ps`
  montre `cashless-platform-pg17` ; sinon arrête-toi et signale-le.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_auwpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **pgTAP** : `pg_prove` est absent du poste ; lanceur `PGDATABASE=cashless_auwpXX bash <R>/docs/passation-AU/scripts/pgtap.sh
  tests/<f>.sql` (chemin relatif à `packages/ledger-sql`). Ne lance que tes suites et les gardes transverses
  (`tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`).
- **Jest de l'API**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  `export PGDATABASE=cashless_auwpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` (toutes les URL
  visent ta base), puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Droits réels** : jamais de GRANT sur une table ; une fonction SECURITY DEFINER étroite, EXECUTE au seul rôle utile
  dans `post-roles.sql`, plus un test pgTAP qui échoue si le droit direct revient.
- **Mode accéléré** : seulement les tests ciblés de ton lot. **Interdits** : batterie complète, test en tâche de fond,
  boucle `until … sleep` (une commande est tuée à 45 min), suites `*-latency.spec.ts`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `controls-alerts.spec.ts`, `media/release.spec.ts` (version de
  clé de code de rattachement modifiée par une suite parallèle) ; `vendor-pin-bounds.spec.ts` ; préexistants rouges en
  local : `tests_14k_rights`, `tests_9b_rights`, `tests_refund_drops` (rôle `cashless_bo_app`). `npx tsc --noEmit -p
  apps/back-office` : critère = aucune erreur hors de `test/` et aucune erreur nouvelle.

## Back-office

- Tests : depuis `apps/back-office` de la lane, `npx jest <chemins> --runInBand` ; i18n :
  `npx jest test/ui/i18n-translations.test.ts test/ui/i18n-complete.test.ts test/ui/i18n-keys.test.ts`.
- Modèles d'écran : `features/staff/entity-admins.tsx` (liste, actions selon l'API, dialogues), `features/fee-rules/`
  (formulaire de règle), `features/closing/device-sync.tsx` (bloc avec états) ; écritures par `useWrite` ; appels par
  `bff-client` (`callOperation`/hooks existants), **jamais** d'URL tapée.
- Droits affichés : `src/generated/operation-roles.ts` (généré, ne pas modifier à la main).

## Fin d'implémentation

1. `npx eslint <tes fichiers TS>`, `npx prettier --check <tes fichiers>`, `npx tsc --noEmit -p apps/api/tsconfig.json`
   et/ou `-p apps/back-office` (lis le **code de sortie**, jamais à travers `| tail`).
2. Dans la lane : `git add <tes fichiers>`, `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission corrections-audit-01M9XGQ7`.
4. `bash <R>/docs/passation-AU/scripts/align-lane.sh <lettre>` avant `move-task` ; si la garde `kitty-specs` bloque :
   **pas de `--force`**, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission corrections-audit-01M9XGQ7 --note "…"`
   (écran, route et rôles pour WP07 ; texte à consigner pour WP15 ; retouches hors carte ; mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts ; points soumis au
   porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- Tente de casser (section suivante et section du prompt). Relance les tests ciblés du lot et, selon le diff :
  pgTAP transverses, `node tools/contract-stability/check.mjs`, `npm run check -w @cashless/contracts`,
  `apps/api/test/unit/architecture.spec.ts`, tests i18n du back-office, `test/server/bff/*`.
- Verdict : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Relecture : à tenter de casser (mission AU)

Un bouton affiché pour une action que l'API refuse, ou caché pour une action permise ; un appel par URL tapée ; une
opération relayée hors du §1 ; un paramètre texte du relais qui laisse passer `/`, `..` ou un caractère de contrôle ;
une écriture sans réauthentification ni clé d'idempotence ; un `202` présenté comme un succès appliqué ; un `409` qui
écrase la saisie de l'autre ; un code de rattachement gardé dans l'état, l'URL, le stockage ou un journal ; le
justificatif visible pour le `PLATFORM_ADMIN` ; un vendeur d'un commerçant externe ou d'un autre organisateur lu par un
`ORGANIZER_ADMIN`, ou un `404` qui diffère de l'inexistant ; un `PLATFORM_ADMIN` qui réactive un profil mixte sans
session de prestataire ; un compte orphelin jamais retrouvé ; une réactivation Keycloak jamais rattrapée ; un délai
réseau retirable sans test rouge ; un PIN gardé par le processus `vendor-pin`, ou un rejeu qui compte un essai ; une
clé de texte absente dans une langue ; une route sans entrée de menu ni lien entrant ; une tâche fréquente à plus de
deux clics ; une violation axe-core grave ou critique.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **WP02 approuvé** (15/12/2026). `0134` : `app_user_mark_kc_sync_pending(p_user)` (à `cashless_app`), `app_user_clear_kc_sync`,
  `app_user_kc_sync_pending`, `staff_mirror_missing` (à `cashless_maint`) ; écriture directe de la marque refusée par le
  déclencheur `app_user_kc_sync_guard` (`CL001`). **Limite acceptée en relecture, à consigner par WP15** : la pose ne
  reçoit pas l'acteur ; en session de prestataire elle accepte toute personne `ACTIVE` du prestataire (effet : seulement
  `setEnabled(true)` dans Keycloak d'une personne déjà active en base). **WP03** : ne l'appelle que depuis la réactivation.
- **WP06 approuvé** (15/12/2026, cycle 1 : refus des valeurs faites uniquement de points). Relais : 230 opérations ;
  `textParams` (`manufacturer`, `model`) refusés en `404` sans appel amont ; `route.ts` rend `404` pour un paramètre texte
  refusé (les autres refus restent `400`). Les 25 opérations du §1 sont relayées : **aucun lot d'écran ne touche au relais**.
- **WP01 approuvé** (15/12/2026, cycle 1). `carte-ecrans.md` est **généré** (`node apps/back-office/scripts/gen-screen-map-md.mjs`,
  depuis `screen-map.json`) : ne jamais l'éditer à la main. Thèmes, écrans nouveaux et fusions :
  `docs/maquettes-backoffice-v2/carte-ecrans-au.md`. Identifiant des vendeurs de l'organisateur : **ORG-24** (WP05, WP07).
  **WP07** : `test/ui/nav/screen-map.test.ts` est rouge sur feat (attend 74 fiches dans `screens.json`, 95 maintenant) :
  adapter le test, étendre le générateur (colonne thème) et régénérer `carte-ecrans.md`. Les autres lots ne lancent pas ce test.
- **WP11** : `replaceFeeRule` (`x-roles` `[PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN]`, « redevance de plateforme :
  `PLATFORM_ADMIN` ») est l'opération de remplacement de PLT-12 ; **elle n'est pas relayée** par WP06 (absente du §1) :
  vérifie si elle l'est déjà au BFF ; sinon, signale-le à l'orchestrateur (ajout au relais par une retouche validée), ne
  l'ajoute pas toi-même. Un test d'intégration doit confirmer qu'une règle `PLATFORM_CONTRACT` se remplace par cette opération.
- **Décision du porteur du 16/12/2026 (ADR-379, OP-N350)** : retouche de `0134` dans la lane a (`2b36b2262`,
  `697b6072b`) : `staff_mirror_register_missing(p_user uuid, p_subject text)` (à `cashless_maint` seul, refus `CL001`
  hors `staff_mirror_missing`) et audit `USER_KC_SYNC_RECOVERED` écrit par `app_user_clear_kc_sync` elle-même.
  **WP03** : `merge-deps.sh b`, puis branche le travailleur dessus (aucune écriture d'audit côté API pour ce code).
  Marque posée dans la transaction de chaque réactivation : **gardée** (renforcement validé).
- **WP09 approuvé** (16/12/2026, cycle 1). Ajout de 4 identifiants à `BffOperationId` (`lib/api/types.ts`), hors carte
  mais admis : **les autres lanes qui étendent la même union auront un conflit à résoudre au merge** (garder les deux).
- **WP13 approuvé** (16/12/2026, cycle 1). Route nouvelle `topups/psp/[topupId]` (`getPspTopup`, lien entrant depuis
  une anomalie `PSP_TOPUP_*`) ; ORG-13b dans `batch-detail` ; SUP-04 dans la fiche d'un terminal `REVOKED` ; carte de
  paiement dans la fiche de vente. 6 identifiants de plus dans `BffOperationId` (même conflit que WP09 au merge).
- **WP03 approuvé** (16/12/2026, après correction accélérée) ; **WP04 approuvé** (16/12, après décision du porteur :
  le cache `vendor-pin` ne garde que `{status, code, scope, expiresAt}`, rien qui dérive du PIN) ; **WP10 approuvé**
  (16/12) **sans T047** : MCH-08 passe au **lot WP16** (opérations dédiées `/merchants/{merchantId}/admins`, ADR-380,
  OP-N351) ; **WP07 et WP14 dépendent de WP16**.
- **WP08, décision du porteur (16/12)** : le niveau de configuration ORGANIZER est publié depuis un onglet
  « Configuration » de **OPE-04** (fiche de l'organisateur, OPERATOR_ADMIN) ; ORG-04 l'affiche à l'organisateur ;
  `config/organizer[/id]` redirige vers `organizers/[organizerId]?onglet=config`. Corrige la fusion de BO-08 de
  `carte-ecrans-au.md` (**WP07** : en tenir compte dans `screen-map.json`).
- **WP05, WP08 approuvés** (16/12/2026). WP05 : la règle « commerçant interne » est recopiée dans `vendors.service.ts`
  (identique à `vendor_admin_allowed`, aucune seconde barrière en lecture) : **WP15** la consigne comme limite.
- **WP16 ajouté le 16/12/2026** (MCH-08, ADR-380, OP-N351 ; T047 de WP10 transféré ; lane-o après d, e, i ; WP07 en
  dépend). Exception A15 de `interfaces.md` : trois opérations au contrat et au relais. **WP14** ajoute un scénario MCH-08
  (inviter, relancer, retirer) aux scénarios du `MERCHANT_ADMIN`. **WP15** : ADR-379, ADR-380, OP-N350, OP-N351 sont
  déjà écrits ; les compléter, ne pas les dupliquer.
- **WP14 approuvé** (16/12/2026, cycle 2). Banc : 17 scénarios verts en série ; `--only` sur une sélection partielle
  échoue (scénarios chaînés) : lancer la suite complète. `BENCH_DB_ALLOWED` (`support.ts`) recopie la liste de
  `guards.sh` : **WP15** les garde identiques. **Décision du porteur du 16/12** : le message du lien d'invitation expiré
  (« Action expirée. », sans marche à suivre) est corrigé dans AU par **WP15, T080** (thème Keycloak, cinq langues,
  CU-03 strict ; `cu-03.spec.ts` transféré à WP15).
- **Décisions du porteur du 16/12/2026 sur le rapport de WP15** : les quatre défauts du back-office sont corrigés dans AU
  (**WP17**, MCH-06 compris) ; la marque « à synchroniser » est affichée (**WP18**, A16, ADR-381, champ
  `StaffUser.kc_sync_pending`) ; le banc reçoit une activité réelle et les scénarios partiels sont joués de bout en bout
  (**WP19**, passage final après WP17 et WP18). Pour mettre au point un scénario chaîné : copie de base figée avant lui
  et scénarios indépendants en parallèle ; la preuve reste le passage complet en série.
- **WP15 approuvé** (16/12/2026, cycle 1). Banc : `cashless_auwp15` et `cashless_aurv15` autorisées (`guards.sh` =
  `BENCH_DB_ALLOWED`, test de comparaison). Trois `test.fail` (OPE-13, CU-20 ×2 : bouton « Modifier », « {pct} ») :
  **WP17** corrige, **WP19** les retire. **À reprendre par WP19 (T093)** : UX-013 et UX-047 rattachés à une mission
  **nommée** (SC-005) ; **OP-N352 sans ADR propre** (règle 3) : écrire l'ADR et étendre son test au refus par `grantRole` ;
  UX-022 « levé » sur la seule foi du code : le prouver par un scénario avec terminal ; mutation de CU-03 à rejouer.
- **WP17 approuvé** (16/12/2026, cycle 1). `getCatalogVersion` relayée (236 opérations, `version` 1..99999) ;
  `write-dialog.tsx` rend le focus pour tous les dialogues. **WP19** : retirer les 3 `test.fail` (OPE-13, CU-20 ×2) ; et,
  **après fusion de toutes les lanes**, relancer `test/ui/sales/sales-filters*` (2 échecs, effet d'ADR-377 sur les
  vendeurs de l'organisateur) et `test/ui/field-inventory/coverage` (10 fichiers non inventoriés) : rouges sur la lane n
  avant WP17 ; s'ils le restent une fois tout fusionné, les corriger (retouche hors carte justifiée), la CI les lancera.
- **WP18 approuvé** (16/12/2026, cycle 1). `StaffUser.kc_sync_pending` (readOnly, hors `required` : garde de stabilité),
  ADR-381. Réserve : la réponse de `enable` (`user-lifecycle.service.ts`) décrit la personne **avant** la pose de la
  marque (rend `false`). **WP19** : vérifie si l'écran affiche cette réponse sans relire la fiche ; si oui, corrige
  (décrire après la pose, retouche hors carte justifiée, test) ; sinon, consigne-le dans la note.
