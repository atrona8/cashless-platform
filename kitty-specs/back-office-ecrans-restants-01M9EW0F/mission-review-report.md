# Revue post-fusion, mission 14m `back-office-ecrans-restants-01M9EW0F`

Baseline `262ac9944`, acceptation `d52147088`, consolidation (squash) `edfeeff8e`, reprise des retouches de WP17 `d2a5fbd5e`.
Revue faite le 10/12/2026 sur `a8019e534` (tête de `feat/back-office-ecrans-restants`, qui porte aussi 14n, W et UV :
hors périmètre de la 14m, signalés seulement quand ils touchent une promesse de la 14m). Méthode : lecture de la spec, du
plan, de `tasks.md`, des migrations 0116 à 0121, des services et contrôleurs de l'API, du processus `notifier`, des écrans
et gardes du back-office, de `acceptance-matrix.json`, des journaux d'événements et des documents de consignation.
Aucune suite de l'API ni pgTAP rejouée par la revue (base partagée) : la preuve d'exécution est la batterie de WP17
(tête `051b8a7fd`) et les contrôles de l'orchestrateur du jour (contrat, lint, typecheck, Jest du back-office 169 suites,
i18n, migrations rejouées jusqu'à 0122 sur Postgres 17 vierge : code 0).

Historique des lots : 17 lots, tous approuvés au premier passage (aucun rejet, aucun passage forcé, aucune
auto-approbation `ReviewerSelfApproval`). Les 17 fichiers `review-cycle-1.md` sont des gabarits de 11 lignes (« Approved
by claude ») sans constat ; les corrections de relecture (migration 0121, mot de passe de `cashless_notifier`, « reprises de
relecture » de WP16) vivent dans les commits, non dans les cycles. Voir M3.

## Verdict : PASS WITH NOTES

Aucun constat CRITICAL ni HIGH. Aucun écart de sécurité non consigné au sens de la règle 4 de `CLAUDE.md` : OP-N303 à
OP-N315 ont chacun une entrée de point ouvert, un ADR complet (ADR-332 à ADR-340), un test de borne existant et un report
`PRD.md` / `PROMPTS-A-ENVOYER.md`. **OP-N313 bloque la production** (aucun adaptateur SMS réel : l'API publique elle-même
refuse de démarrer) ; c'est un blocage connu et consigné, pas un défaut de la mission, mais il reste à lever avant tout
déploiement (fournisseur à choisir ; la mission W ne le lève pas, OP-N320). Quatre constats moyens (M1 à M4) sont à
solder ou à arbitrer par le porteur avant la fusion dans `main`.

## Résultats des contrôles (transposition des gates du skill)

| Gate du skill | Équivalent ici | Résultat |
|---|---|---|
| 1 Contrat | `check.mjs`, `check-baseline-decision.mjs`, tests node du contrat (orchestrateur, 10/12) | PASS (codes 0) |
| 2 Architecture | lint, typecheck (code de sortie lu directement), tests d'architecture de l'API (`notifier-architecture.spec.ts`) | PASS (lint 0, typecheck 0) |
| 3 E2E multi-dépôts | sans objet (un seul dépôt) ; équivalent : Playwright axe et NFR-005 de WP17, Jest back-office 169 suites, i18n complet | PASS (preuves de WP17, voir M1 pour le document) |
| 4 Matrice d'issues | `issue-matrix.json` absent ; la spec ne cite aucune issue GitHub | Sans objet |

## Constats par gravité

### CRITICAL, HIGH

Aucun.

### MEDIUM

- **M1. Le document de recette cité comme preuve n'est pas sur la branche.**
  `docs/passation-bo14m/recette-14m.md` (WP17, T070) n'existe que dans le worktree `lane-planning`
  (`.worktrees/back-office-ecrans-restants-01M9EW0F-lane-planning/docs/passation-bo14m/recette-14m.md`, commit `051b8a7fd`).
  `consolidate` saute cette lane (le message de `d2a5fbd5e` le dit) et la reprise n'a recopié que le code. Or
  `acceptance-matrix.json` cite ce fichier dans les 22 `notes`, et `docs/06-docs-status.md` s'appuie sur la recette.
  `git ls-files | grep recette-14m` : vide. Les instabilités connues (3 suites de l'API, 3 inventaires de rôles pgTAP « hors CI »)
  et les 7 constats corrigés par WP17 ne sont donc consignés nulle part dans l'arbre suivi. Action : reprendre le fichier
  dans la branche (un seul commit de documentation).
- **M2. Matrice d'acceptation limitée aux FR.** `acceptance-matrix.json` : 22 critères, tous `FR-xxx`, `overall_verdict:
  pass`, aucune NFR, aucune contrainte C-001 à C-007, aucun SC. Les preuves sont des listes de fichiers de tests, sans
  lignes. NFR-003 (clavier des dialogues), NFR-004 (isolement), NFR-006 (secret d'activation) et C-004 (aucun faux en
  production) n'y sont pas. La table ci-dessous (FR/NFR/C) comble le manque pour cette revue ; la matrice elle-même reste à
  compléter.
- **M3. Relectures par lot sans trace.** `tasks/WP*/review-cycle-1.md` : 11 lignes chacun, « Approved by claude:
  approval:WPxx », `affected_files: []`. 17 approbations au premier passage alors que des défauts réels ont été trouvés
  en cours de route (0121 corrige deux défauts de WP02 relevés par la relecture de WP05 ; `6fccc3801` ajoute le mot de
  passe géré de `cashless_notifier` à la relecture de WP07 ; 7 tests ou gardes en retard corrigés seulement par WP17).
  Les relectures ont servi, mais leur contenu n'est pas gardé : un lecteur futur ne peut pas distinguer « rien à
  signaler » de « corrigé sans note ». Processus seulement.
- **M4. Champ des versements du commerçant plus large que la spec et l'ADR.**
  `apps/api/src/merchants/merchants.service.ts:44` et `:72` : `listMerchantPayouts` rend `external_reference` (et `method`).
  FR-011 énumère « montant, statut, date, événement » ; ADR-338 dit « sans IBAN ni contact ». `external_ref` est une
  référence saisie à la main par le personnel à la confirmation d'un versement
  (`apps/back-office/src/features/payouts/confirm-payout-dialog.tsx:39`) : texte libre, qui peut porter une référence
  bancaire ou un numéro. « Jamais d'IBAN » ne tient donc que si personne n'en tape un. Écart de lecture non consigné
  tel quel. **À soumettre au porteur** (règle 1) : retirer le champ, ou le consigner dans ADR-338 / OP-N310 avec un test.
  Si le porteur le juge plus large qu'accepté, c'est un écart non consigné et donc bloquant tant qu'il n'est pas traité.

### LOW

- **L1. Cas limite de la spec non réalisé : événement sans administrateur d'organisateur actif.** `spec.md` (Edge Cases) :
  « l'escalade part sans attendre ». `packages/ledger-sql/migrations/0118_closing_reminders.sql:171-177` n'escalade qu'au
  4e rappel, que `ops_notify_recipients` ait trouvé des destinataires ou non ; le compteur monte sans personne à prévenir
  (jusqu'à 1 h + 3 × 6 h avant l'escalade pour un événement tardif). Aucun test n'existe (`grep` sur « sans administrateur »
  dans `apps/api/test` et `packages/ledger-sql/tests` : aucun résultat). Le résultat est un rappel perdu, pas une fuite.
- **L2. Cadence « puis chaque jour » non suivie pour un événement qui reste LIVE.** FR-006 : 1 h, puis 6 h, puis chaque
  jour. `0118:178-180` : en `LIVE_OVERDUE` l'intervalle reste de 6 h indéfiniment ; le quotidien ne vaut qu'aux étapes
  suivantes (décision de `research.md` R3, non signalée comme écart à la spec).
- **L3. ADR-333 plus strict que le code.** ADR-333 : « valide ou refuse, réauthentifié (moins de 300 s) ».
  `sale-reversal-requests.controller.ts:48` pose `@RequireRecentAuth()` sur `validate` seulement ; `refuse` (`:60-62`) n'en
  a pas. La spec (FR-002, T018) ne l'exige que pour la validation, donc le code suit la spec ; corriger le texte de l'ADR
  ou ajouter la garde (renforcement).
- **L4. Carte des écrans inexacte pour ORG-12.** `apps/back-office/src/lib/nav/screen-map.json:695` : opération
  `createUser`, « le code est affiché une fois à la création » ; l'émission se fait par `resendCashierAccess` depuis l'écran
  du personnel (`features/staff/staff-screen.tsx:130`, `features/cashier-access/cashier-access-dialog.tsx`). PLT-01 (`:107`),
  COM-06 (`:62`) et ORG-15 (`:728`) ne listent pas `getPlatformOverview`, `listOperatorAuditEvents`,
  `getEventSuspenseBalance`, pourtant utilisés par `features/platform-overview`, `operator-audit`, `suspense-balance`.
- **L5. Garde de focus heuristique.** `apps/back-office/test/ui/components/dialog-focus-guard.test.ts:13` ne reconnaît un
  dialogue que par un `role="dialog"` ou `<dialog` écrit dans le fichier et compte les appels de `useModalFocus` ; un
  dialogue sans ce rôle (par exemple un `div fixed inset-0` sans rôle) ou construit par un composant tiers passe. FR-021
  est atteint pour les dialogues actuels, pas contre tous les futurs.
- **L6. Vue d'ensemble de la plateforme : coût et exactitude bornés par 200 prestataires.**
  `organization/platform/platform-overview.service.ts` : une transaction cloisonnée par prestataire, en série, à chaque
  ouverture ; au-delà de 200, `truncated: true` (affiché, donc non silencieux) mais les compteurs sont partiels. La recette
  a vu `platform-overview.spec.ts` instable parce que la base accumulée dépasse le plafond. Acceptable pour la démonstration,
  à revoir avec le volume.
- **L7. `ops_finish_delivery` ne vérifie ni le bail ni le travailleur.** `0119_notifier.sql:88-114` (repris par `0122`) :
  tout appelant du rôle `cashless_notifier` peut clore n'importe quelle livraison PENDING ; `claimed_by` n'est pas contrôlé.
  Le rôle est interne et sans droit de table, donc impact faible.
- **L8. Pgtap : 3 échecs « attendus hors CI » de la batterie de WP17** (`tests_14k_rights` test 3, suite des rôles du
  notifier test 5, `tests_refund_drops` test 44), expliqués par un rôle `cashless_bo_app` propre au poste. Non rejoués par la
  revue ; à confirmer vert dans la CI de la PR.
- **L9. Mesures non faites telles que formulées.** SC-005 (« moins de 30 s ») n'a pas de mesure ; SC-002 (« moins de
  1 min ») est prouvé par le parcours d'API, pas par un chronomètre. Sans effet sur la sécurité.

### Information (non bloquant)

- **Fusions ultérieures qui touchent une promesse de la 14m.** W ajoute un canal `WHATSAPP` aux livraisons de COM-08
  (`0122_whatsapp_channel.sql`, `ops_notify_recipients`) alors que la décision du porteur du 09/12 limitait COM-08 à la
  cloche, l'e-mail et le SMS : décision ultérieure du porteur (ADR-341), mais les numéros de téléphone du personnel partent
  désormais chez Meta. W conserve la correction de la 5e tentative de `0121` (`0122:61-63`, `:135`) et ne lève pas
  OP-N313 (OP-N320). 14n masque du menu les entrées non servies : OPE-12 reste présent (partiel, `screen-map.json`), aucune
  promesse de la 14m n'est cassée. UV : sans lien avec la 14m.
- Isolement : 404 neutre hors portée, deux barrières (RLS + filtre explicite) dans `merchants.service.ts`,
  `operator-audit-read.service.ts`, `sale-reversal-requests.service.ts` ; audit de la lecture croisée écrit dans la même
  transaction que la lecture (échec de la trace = échec de la lecture).
- Secrets : code du caissier tiré par `randomInt`, empreinte HMAC liée à la personne (`cashier-code.ts`), clé refusée si
  absente, de test ou égale à un autre secret en production ; jamais dans l'audit ni la réponse rejouée (route `transient`,
  `no-store`). Secret SMS scellé AES-256-GCM avec AAD propre (`sms-vault.ts`), jamais relu par l'API hors essai.
- Livraison : « au moins une fois » consignée (OP-N312) ; échecs fermés en codes, aucun texte de fournisseur journalisé.

## Matrice FR / NFR / C

| Exigence | Lot | Preuve | Verdict |
|---|---|---|---|
| FR-001 demande du terminal | WP02-03 | `sale-reversal-requests.spec.ts` ; `tests_14m_reversal_requests.sql` ; `0116` | OK |
| FR-002 file et décision | WP03, WP10 | `sale-reversal-requests.spec.ts` ; `sale-reversal-requests.test.tsx` ; `0116:decide` | OK (L3) |
| FR-003 pas hors ligne | WP03 | refus hors ligne dans `sale-reversal-requests.spec.ts` | OK |
| FR-004 portefeuilles bloqués | WP04, WP10 | `blocked-wallets.spec.ts` ; `blocked-wallets.test.tsx` | OK |
| FR-005 déblocage à deux | WP02, WP04 | `wallet-unblock.spec.ts` ; `0117` ; `tests_14m_rights.sql` | OK |
| FR-006 rappels et escalade | WP02, WP05 | `closing-reminders.spec.ts` ; `reminder-clock.spec.ts` ; `0118`, `0121` | Partiel (L1, L2) |
| FR-007 cloche | WP05, WP11 | `notifications.spec.ts` ; tests UI notifications | OK |
| FR-008 e-mail et SMS | WP07 | `dispatch.spec.ts` ; `notification-dispatch.worker.ts` | OK (SMS factice, OP-N313) |
| FR-009 catalogue | WP12 | `merchant-catalog` tests UI | OK |
| FR-010 administrateurs du commerçant | WP08, WP12 | `merchant-reads.spec.ts` | OK |
| FR-011 versements du commerçant | WP08, WP12 | `merchant-reads.spec.ts` | Partiel (M4) |
| FR-012 compte SMS | WP06, WP11 | `sms-vault.spec.ts` ; tests du compte SMS ; `0120` | OK |
| FR-013 agrégats plateforme | WP08, WP13 | `platform-overview.spec.ts` | OK (L6) |
| FR-014 compte d'attente | WP08, WP13 | `suspense-balance.spec.ts` | OK |
| FR-015 audit d'un prestataire | WP09, WP13 | `operator-audit-read.spec.ts` | OK |
| FR-016 code du caissier | WP02, WP09, WP13 | `cashier-access.spec.ts` ; `consignation-14m.spec.ts:166` | OK |
| FR-017 activation du caissier | mission E | reportée (amendement du plan) | Reporté, consigné |
| FR-018 dérive des règles | WP14 | test de dérive de `action-roles.ts` | OK |
| FR-019 pagination complète | WP14 | tests de pagination (PSP, droits à versement) | OK |
| FR-020 inventaire des champs | WP14 | `field-inventory` étendu | OK |
| FR-021 piège de focus | WP14 | `dialog-focus-guard.test.ts` | OK (L5) |
| FR-022 menu et carte | WP16 | `screen-map.json` | Partiel (L4) |
| NFR-001 cinq langues | WP10-16 | `i18n-complete.test.ts`, `i18n:status` code 0 | OK |
| NFR-002 délai des rappels | WP05 | `closing-reminders.spec.ts:290` (boucle de 5 s) | OK |
| NFR-003 accessibilité | WP16 | `e2e/a11y/ecrans-14m.spec.ts` (WP17 : 0 violation) ; garde de focus | OK |
| NFR-004 isolement | WP03-09 | cas `*-14m.cases.ts`, balayages | OK |
| NFR-005 rapidité | WP16 | `e2e/demo/nfr-005-14m.spec.ts` (p95 376 à 456 ms) | OK |
| NFR-006 secret d'activation | WP09 | `cashier-access.spec.ts` | OK |
| C-001 contrat par ajouts | WP01 | `mission-14m-strip.ts`, `contract-baseline.json`, ADR-332 | OK |
| C-002 écarts consignés | WP15 | `consignation-14m.spec.ts` | OK (M4 à arbitrer) |
| C-003 grand livre | WP02-03 | `assert_reversible` mode `SUPERVISOR_REQUEST` ; annulation liée via le moteur | OK |
| C-004 aucun faux en production | WP07 | `notifier-production.spec.ts` ; `consignation-14m.spec.ts:115` | OK |
| C-005 secrets | WP06, WP09 | coffre SMS, empreinte HMAC | OK |
| C-006 hors périmètre | tous | OPE-12, activation, mission E non touchés | OK |
| C-007 fichiers à relire | WP15 | liste ci-dessous | OK |

## Écarts de sécurité ouverts (règle 4)

| Écart | POINTS_OUVERTS | ADR | Test de borne | Report PROMPTS / PRD |
|---|---|---|---|---|
| OP-N303 : annulation hors délai décidée par un seul `SUPERVISOR` réauthentifié | `docs/POINTS_OUVERTS.md:287` | ADR-333 | `sale-reversal-requests.spec.ts`, `tests_14m_reversal_requests.sql` | `PROMPTS:1890`, `PRD.md:918` |
| OP-N304 : déblocage à deux `OPERATOR_ADMIN` (renforce) | `:288` | ADR-334 | `wallet-unblock.spec.ts`, `tests_14m_rights.sql` | idem |
| OP-N305, OP-N308 : anneau de clés copié dans `notifier`, SMS comme canal | `:289`, `:292` | ADR-335 | `notifier-architecture.spec.ts` | idem |
| OP-N306, OP-N307 : secret SMS scellé par l'anneau SMTP, compte réglé par la plateforme | `:290`, `:291` | ADR-336 | `sms-vault.spec.ts` | idem |
| OP-N309 : lecture de l'audit d'un prestataire | `:293` | ADR-337 | `operator-audit-read.spec.ts` | idem |
| OP-N310 : lectures élargies | `:294` | ADR-338 | `merchant-reads.spec.ts`, `suspense-balance.spec.ts`, `platform-overview.spec.ts` | idem (voir M4) |
| OP-N311 : code d'activation du caissier | `:295` | ADR-339 | `cashier-access.spec.ts`, `consignation-14m.spec.ts:166` | `PROMPTS:1221`, `PRD.md:918` |
| OP-N312 : livraison « au moins une fois » | `:296` | ADR-335 | `dispatch.spec.ts` | idem |
| **OP-N313 : aucun adaptateur SMS réel, bloque la production** | `:297` (colonne « bloque » à Oui) | ADR-340 | `notifier-production.spec.ts`, `consignation-14m.spec.ts:105-137` | `PRD.md:923`, `PROMPTS:1894`, `:2007` |
| OP-N314 : secret SMS relu par `cashless_platform`, essai sous verrou | `:298` | ADR-340 | `consignation-14m.spec.ts:139` | idem |
| OP-N315 : lien des messages, langue `fr` seule | `:299` | ADR-340 | `messages.spec.ts`, `consignation-14m.spec.ts:159` | idem |

Aucun écart non consigné trouvé, sous réserve de M4 (champ `external_reference`). ADR-332 couvre l'ajout de dix-neuf
opérations et le retrait du droit de `ORGANIZER_ADMIN` sur `requestWalletUnblock`. Règle 2 : le faux SMS, l'horloge des
rappels et le faux WhatsApp refusent le démarrage en production, avec preuve par test.

## Fichiers à faire relire par une personne

L'agent qui a écrit le code ne vaut pas relecture indépendante. Priorité haute en premier.

- Base et droits : `packages/ledger-sql/migrations/0116_sale_reversal_requests.sql` (surtout `assert_reversible` à 7
  paramètres et le mode `SUPERVISOR_REQUEST`, `sale_reversal_request_decide`), `0117_wallet_unblock_operator.sql`,
  `0118_closing_reminders.sql`, `0119_notifier.sql`, `0120_sms_account_cashier_code.sql`, `0121_reminders_fixes.sql`,
  `post-roles.sql` § 22, `roles.sql`, `packages/ledger-sql/src/migrate.ts` (mot de passe de `cashless_notifier`), et
  `0122_whatsapp_channel.sql` (reprend `ops_claim_deliveries`).
- Cryptographie et secrets : `apps/api/src/operator-settings/sms/sms-vault.ts`, `sms-account.repository.ts`,
  `sms-account.service.ts`, `apps/api/src/identity/cashier-access/cashier-code.ts`, `cashier-access.service.ts`.
- Processus d'envoi : `apps/api/src/notifier/notification-dispatch.worker.ts`, `deliveries.repository.ts`,
  `apps/api/src/db/notifier-role-guard.ts`, `apps/api/src/main.notifier.ts`.
- Lectures croisées et droits : `apps/api/src/audit/operator-audit-read.service.ts`,
  `apps/api/src/organization/platform/platform-overview.service.ts`, `apps/api/src/merchants/merchants.service.ts` (M4),
  `apps/api/src/sale-reversal-requests/sale-reversal-requests.service.ts`, `apps/api/src/chargebacks/wallet-unblock-action.ts`.
- Contrat : `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`,
  `packages/contracts/openapi.yaml` (dix-neuf opérations).
- Back-office : `apps/back-office/src/features/cashier-access/cashier-access-dialog.tsx` (affichage unique du code),
  `src/server/bff/operations.ts` et `src/app/api/bff/[operation]/route.ts` (en-tête `X-Audit-Reason`, `no-store`).

## Actions avant la fusion dans `main`

1. M1 : reprendre `recette-14m.md` dans la branche.
2. M2 : compléter la matrice (NFR, C, SC) avec des preuves précises.
3. M4 : décision du porteur sur `external_reference`.
4. Rappeler au porteur qu'OP-N313 bloque la production et que W (OP-N320) ne le lève pas.
5. L1 et L3 : décider de les corriger ou de les consigner (le cas « sans administrateur d'organisateur » est promis par la spec).

## Retrospective Reminder

La séquence post-fusion est : revue de mission, puis rédaction ou vérification de la rétrospective, puis remontée des
constats. `.kittify/missions/01M9EW0FB2T4P4ARTGB190QGYW/retrospective.yaml` n'a pas été relu par cette revue ;
`kitty-specs/back-office-ecrans-restants-01M9EW0F/retrospective.yaml` existe (commit `76fe28a84`). À faire :
`spec-kitty retrospect summary` (agrégation, lecture seule) et `spec-kitty agent retrospect synthesize --mission
back-office-ecrans-restants-01M9EW0F` (propositions, simulation par défaut). Si l'enregistrement manque,
`spec-kitty retrospect create`, sous `LC_ALL=C`.
