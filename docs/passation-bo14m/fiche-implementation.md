# Fiche commune : implémentation et relecture des lots (back-office, écrans restants, mission 14m)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-ecrans-restants-01M9EW0F`, notée `<M>` pour `<R>/kitty-specs/back-office-ecrans-restants-01M9EW0F`.
- **Branche** : planification et fusion sur `feat/back-office-ecrans-restants` (PR vers `main`).
- **Nature** : back-office **et serveur** : 19 opérations ajoutées au contrat, `requestWalletUnblock` passée à
  `OPERATOR_ADMIN` (décisions du porteur du 10/12/2026) ; 5 migrations (0116 à 0120) ; nouveau processus `notifier` et
  rôle de base `cashless_notifier`. Formes : `<M>/contracts/interfaces-lots.md`, `<M>/contracts/contract-additions.md`,
  `<M>/data-model.md`, `<M>/research.md`.
- **Règle 1 de `CLAUDE.md`** : tout écart qui élargit un droit, retire ou reporte un contrôle, expose un secret ou garde
  un faux plus longtemps que prévu n'est **pas codé** : il est décrit dans le rapport (risque, options) et
  l'orchestrateur le soumet au porteur. Les écarts **déjà acceptés** sont ceux du tableau « Écarts de sécurité à
  consigner » de `<M>/plan.md` ; rien d'autre.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici, dans
`interfaces-lots.md` et dans le prompt du lot. **Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.** Un
hook local recopie le début de chaque commande shell entre guillemets doubles : évite les guillemets doubles dans les
100 premiers caractères d'une commande (sinon `unmatched "`), passe par un petit script si besoin. Aucune boucle
`until … sleep`.

## Démarrer

1. `cd <R> && LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-ecrans-restants-01M9EW0F`
   (relecture : `review`). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-ecrans-restants-01M9EW0F-lane-x`.
   `cd <lane> || exit 1` avant toute commande. Aucun `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Lane dépendante d'autres lanes : depuis `<R>`,
   `MISSION=back-office-ecrans-restants-01M9EW0F FEAT=feat/back-office-ecrans-restants bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
4. Dans la lane : `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance ajoutée.**

## Base de test (API)

- Base du lot : `PGDATABASE=cashless_wpXX` (XX = numéro du lot) ; `apps/api/test/support/db.ts` en déduit toutes les
  URL. Préparer : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`. Jamais `cashless_test`.
- **pgTAP** : sur la base partagée, des rôles de développement existent (`cashless_bo_app`) ; un inventaire de rôles ne
  les attend jamais. WP02 rejoue en plus sur un PostgreSQL neuf (`docker run --rm -p 55439:5432 postgres:17`).
- Tests du lot seulement, en série (`--runInBand`). L'orchestrateur lance la matrice `x-roles` complète, les balayages
  d'isolement complets et la CI (GitHub).

## Leçons des missions précédentes (à respecter)

- Toute fonction `SECURITY DEFINER` : `SET search_path = public, pg_temp` (pgTAP `tests_definer_search_path.sql`).
- Un nouveau chemin du contrat peut être attrapé par le motif d'un ancien balayage : WP01 les exclut tous.
- Une nouvelle réauthentification change la liste OP-N277 : WP01 la rend en sur-ensemble ; WP15 la vérifie.
- Un dialogue sans piège de focus est refusé (garde de WP14) : `WriteDialog`, `SidePanel` ou `useModalFocus`.
- Les règles de l'API recopiées par un écran ont un test de dérive (WP14) : ne pas en ajouter sans test.

## Règles communes

- API : NestJS existant ; requêtes paramétrées ; hors périmètre `ProblemException('NOT_FOUND')` (404 neutre) ; aucun
  nom de rôle `cashless_*` dans une migration ; aucun secret ni code journalisé ; codes SQL nouveaux mappés dans
  `sqlstate-map.ts` (jamais CL065 à CL070).
- Back-office : composants existants ; **aucun attribut `style`** (CSP) ; lectures par `useQuery` + `bffGet` ou
  `useCursorList` ; droits par `useStaff().can(op)` ; refus de l'API par `messageForFailure` ; listes de choix pour les
  valeurs connues ; fragment d'inventaire `test/ui/field-inventory/wpXX-14m.json` par lot d'écran.
- Langues : **cinq langues** pour toute clé nouvelle (fr, en, es, it, pt), aucune dette ; glossaire
  `docs/i18n/glossaire.md` ; aucune balise dans une traduction.
- Vérifie avant de rendre : `npx eslint <fichiers du lot>` depuis la racine de la lane ; `npm run typecheck -w <espace>` ;
  lis le **code de sortie**, jamais à travers `| tail`.
- Lot qui touche `openapi.yaml` (WP01 seul) : `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs`,
  `(cd tools/contract-stability && node --test check.test.mjs check-baseline-decision.test.mjs x-roles/x-roles.test.mjs)`.
- `align-lane.sh` (même préfixe `MISSION=… FEAT=…`) avant `move-task`, sans `--force`.
- Commit : messages en français, préfixe `feat(14m)`, `test(14m)`, `docs(14m)`, ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Numéros réservés

ADR-332 (contrat) · ADR-333 (SUP-08) · ADR-334 (OPE-14) · ADR-335 (COM-08, `notifier`, SMS comme canal) · ADR-336
(PLT-09) · ADR-337 (COM-06) · ADR-338 (lectures du commerçant, de l'organisateur, file SUP-08) · ADR-339 (ORG-12) ·
OP-N303 à OP-N312 (attribués par WP01 ; liste ajoutée ici par WP01).

## OP-N277 : chemins des nouvelles réauthentifications (fixés par WP01)

Le test de consignation attend exactement ces contrôleurs (sur-ensemble ; WP15 vérifie la liste finale) :
`apps/api/src/sale-reversal-requests/sale-reversal-requests.controller.ts` (WP03) ·
`apps/api/src/chargebacks/chargebacks.controller.ts` (WP04, existant) ·
`apps/api/src/operator-settings/sms/sms-account.controller.ts` (WP06) ·
`apps/api/src/audit/operator-audit-read.controller.ts` (WP09) ·
`apps/api/src/identity/cashier-access/cashier-access.controller.ts` (WP09).
Un autre chemin fait échouer `consignation.spec.ts`.

## Codes SQL nouveaux (fixés par WP02, à mapper dans `sqlstate-map.ts`)

CL075 : délai d'annulation non dépassé (passer par l'annulation ordinaire) · CL076 : demande déjà décidée ou
modification d'une demande décidée · CL077 : limite d'essais SMS (5 en 10 min) tenue en base. CL071 à CL074 sont pris
(0115). Les décisions concurrentes (`FOR UPDATE SKIP LOCKED`) ne sont prouvées en pgTAP que sur une session : WP03, WP05
et WP07 les rejouent à deux connexions en Jest. `ops_claim_deliveries` rend `locale = 'fr'` (pas de préférence en base).

## Constats de la relecture de WP02 (à traiter par les lots nommés)

- **WP05/WP07** : `ops_claim_deliveries` incrémente `attempts` à la prise ; une livraison dont le 5e essai plante reste
  PENDING sans être reprise (`attempts < 5`) ni passée en FAILED. Prévoir le passage en FAILED des baux expirés à 5
  essais (fonction ou balayage), avec test ; sinon le décrire dans le rapport.
- **WP05** : `NEXT_STEP_READY` ne lit que `closing_new_conditions`, pas `event_transition_conditions`
  (DEVICES_CAUGHT_UP, DEBIT_AUTHORITY_CENTRAL…) : confronter à research R3 ; si R3 attend les deux, corriger et tester.
- **WP06** (renforcement, à faire puis consigner) : `cashless_platform` lit toute la table `operator_sms_account`, y
  compris `secret_sealed`. Si l'API ne relit jamais ce secret par ce rôle, restreindre le SELECT par colonnes dans
  `post-roles.sql` § 22 et adapter `tests_14m_rights.sql`.
- Le pgTAP sur le cluster partagé voit 15 rôles `cashless_*` (rôle `cashless_bo_app` des tests du back-office) : 3
  échecs d'inventaire attendus hors CI (`tests_14k_rights` 5, `tests_9b_rights` 3, `tests_refund_drops` 44).

## Constats de WP06 (pour WP07 et WP15)

- Renforcement WP02 non applicable : l'API relit `secret_sealed` par `cashless_platform` (l'essai ouvre le secret pour
  l'envoyer). SELECT par colonnes non fait ; parade : secret seulement scellé (`enc:v1:`), jamais rendu. Option future :
  fonction `SECURITY DEFINER` d'ouverture ou d'envoi. **WP15** le consigne (point ouvert, rattaché à ADR-336).
- Le faux `FakeSmsSender` doit être refusé en production : test à écrire par **WP07** (garde de production).
- CL077 mappé sur `RATE_LIMITED` (429) ; fenêtre de 10 min recomposée en SQL (perte des microsecondes par `Date`).
- Relecture WP06 (approuvé) : l'essai envoie dans la transaction qui tient le verrou de ligne (verrou long avec un
  fournisseur réel lent) ; `SmsVaultError` à l'ouverture remonte en 500 générique. À reprendre avec l'adaptateur réel.

## Constats de WP09 (pour WP15 et le déploiement)

- Nouvelle variable `CASHIER_CODE_HMAC_KEY` (lue dans `identity/cashier-access/cashier-code.ts`, pas dans `config.ts`) :
  démarrage refusé en production si absente, < 32 octets, égale à la clé de test ou à un autre secret HMAC. **WP15** la
  reporte (déploiement, `docs/`), la mission E reprend `cashierCodeHash` pour vérifier l'activation.
- Relecture WP09 (approuvé) : empreinte liée à la personne, HMAC(clé, `user_id:code`), ajoutée en renforcement après
  relecture (commit de suite en lane-i). **WP15** le consigne (ADR rattaché à ORG-12, ADR-339) et reporte pour la mission E
  dans `PROMPTS-A-ENVOYER.md` et `PRD.md` : recherche par `user_id`, comparaison à temps constant, limite d'essais en
  base (`attempts`), un seul code ouvert de 72 h. Aucune limite d'essais n'est codée par WP09.
- `backoffice-isolation.spec.ts` échoue au 2e lancement sans `reset-db` (fixture `closed-days.cases.ts`, hors 14m).

## Constats de WP07 (pour WP15 et le déploiement)

- Mot de passe géré de `cashless_notifier` (renforcement, 6fccc3801) : `CASHLESS_NOTIFIER_PASSWORD`, `migrate` refusé en
  production sans elle ; `DATABASE_URL_NOTIFIER` obligatoire en production. **WP15** : reporter au déploiement et à
  `.github/CI.md`.
- Aucun adaptateur SMS réel : en production, tout processus qui charge `SmsModule` (API publique comprise) refuse de
  démarrer tant qu'aucun adaptateur réel n'a d'essai consigné (règle 2). **WP15** : point ouvert, signalé au porteur.
- Livraison « au moins une fois » (plantage entre envoi et marquage = renvoi) : point ouvert déjà au plan.
- Lien des messages vers `<NOTIFIER_BACKOFFICE_URL>/<locale>/notifications` (pas l'écran de clôture : `delivery_job` sans
  `event_id`) ; langue toujours `fr` (aucune préférence en base). **WP15** : reports pour une mission suivante.

## Oubli de WP01 corrigé hors lot

`requestWalletUnblock` (opération existante, passée à `OPERATOR_ADMIN`) manquait au relais BFF : ajoutée par WP10
(lane-j) à `operations.ts` et `BffOperationId`, décomptes du relais à 173. WP16 met à jour l'entrée OPE-14 de
`screen-map.json` (l'ancienne note « réservée à ORGANIZER_ADMIN » est obsolète).

## Petites reprises relevées en relecture (pour WP16, qui touche tous les écrans)

- WP11 : `notifications-screen.tsx`, l'échec de « Marquer comme lu » affiche `markRead.error` au lieu de
  `messageForFailure` ; aucun test ne prouve que `IdentityScreen` rend `SmsAccountSection` (mock dans
  `identity.test.tsx`) ; le champ expéditeur fait `trim()` à chaque frappe.
- WP10 : aucun test ne prouve la suspension de la file SUP-08 quand l'onglet est caché.
- WP12 : aucune assertion sur les paramètres de `getPartyStatement` (`party_kind`, `party_id`, `limit=1`).
- WP13 : le motif de `operator-audit-reader.tsx` est borné à 500 caractères, mais le relais refuse plus de 1 500
  caractères encodés en pourcentage : borner aussi la longueur encodée (message clair au lieu d'un 400 générique).
  `test/ui/audit/audit.test.tsx` a échoué une fois sous charge (vert seul) : à surveiller.
- WP14 : `enrollment-dialog.tsx`, Échap ne ferme pas l'écran du code ni « en attente » parce que `busy` reste à `true`
  au démontage du formulaire (par accident) : rendre ce blocage explicite (prop ou état « code affiché ») et le tester,
  sans permettre de fermer l'écran du code sans accusé. `new-member-dialog` : `busy` peut rester vrai après démontage de
  `CreateForm` (corrigé par `GrantRoleForm`). `coverage.test.ts` filtre par sous-chaîne (`src.includes(e.field)`).

## Rapport (fin de lot)

Fichiers touchés, tests lancés avec leur résultat (commande exacte et code de sortie), écarts au prompt ou à
`interfaces-lots.md` (avec la raison), points à relire par une personne, et tout écart de sécurité **non codé**.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Contrat (19 + 1), stabilité, `x-roles`, types, relais BFF, gardes figées, codes, audit, ADR-332 à 339, OP | — |
| WP02 | Base : migrations 0116 à 0120, `roles.sql`, `post-roles.sql` § 22, pgTAP | — |
| WP03 | API SUP-08 (terminal et personnel) | WP01, WP02 |
| WP04 | API OPE-14 | WP01, WP02 |
| WP05 | API rappels et notifications (travailleur de maintenance) | WP01, WP02 |
| WP06 | API compte SMS, coffre, port | WP01, WP02 |
| WP07 | Processus `notifier`, `sendMessage`, gardes de production | WP05, WP06 |
| WP08 | API lectures : versements et administrateurs du commerçant, compte d'attente, vue plateforme | WP01 |
| WP09 | API audit d'un prestataire, code du caissier | WP01, WP02 |
| WP10 | Écrans SUP-08, OPE-14 | WP01 |
| WP11 | Cloche, notifications, compte SMS | WP01 |
| WP12 | Écrans du commerçant | WP01 |
| WP13 | PLT-01, ORG-15, COM-06, ORG-12 (écrans) | WP01 |
| WP14 | Restes de la 14k (dérive, pagination, inventaire, piège de focus) | WP01 |
| WP15 | Consignation (test, reports PRD et PROMPTS) | WP03 à WP09 |
| WP16 | Menu, carte des écrans, axe, mesures, semis | WP10 à WP14 |
| WP17 | Recette de bout en bout | WP15, WP16 |
