# Recette de la mission 14m (WP17, 10/12/2026)

Mission `back-office-ecrans-restants-01M9EW0F`. Recette faite dans le worktree `lane-planning` (lanes o et p fusionnées),
sur la base neuve `cashless_wp17` (PostgreSQL Docker, port 5433). Les codes de sortie sont ceux des commandes, lus
directement (jamais à travers `| tail`).

## 1. Résumé

| Contrôle | Résultat |
|---|---|
| `npm run lint` | code 0 |
| `npm run typecheck` | code 0 |
| `node tools/contract-stability/check.mjs` et `check-baseline-decision.mjs` | code 0 (504 différences, toutes admises) |
| `npm run i18n:status -w @cashless/back-office` | code 0, 100 % en en, es, it, pt |
| Jest du back-office (`--maxWorkers=2`) | code 0, 167 suites |
| Jest de l'API (`SKIP_LATENCY=1 --maxWorkers=2`) | code 1 : 426 suites vertes sur 429, 3 instables connues (§ 3) |
| pgTAP (105 fichiers, 8148 tests) | échec limité aux 3 inventaires de rôles attendus hors CI (§ 3) |
| Semis de démonstration, deux passes | code 0 partout ; la seconde passe n'écrit rien |
| Playwright `ecrans-14m.spec.ts` (axe) et `nfr-005-14m.spec.ts` | verts : 0 violation critique ou sérieuse, p95 de 376 à 456 ms (§ 4) |

## 2. Critères de réussite

Les preuves sont des tests exécutables de la batterie ci-dessus, tous verts. Accessibilité et latence des écrans sont prouvées par les Playwright (§ 4).

| Critère | Preuve |
|---|---|
| **SC-001** 0 écran « manquant » ; seuls OPE-12 et ORG-12 restent « partiels » | `apps/back-office/src/lib/nav/screen-map.json` : 84 écrans « servi » et 7 « partiel », aucun « manquant ». Les 7 partiels sont COM-01, COM-02, COM-03 (écrans portés par Keycloak ou la coque) et les écrans déjà reportés (dont OPE-12, mission H, et ORG-12, mission E). Test `test/ui/nav/screen-map.test.ts` (vert). |
| **SC-002** annulation hors délai décidée en moins d'une minute | Parcours API complet : `apps/api/test/integration/sale-reversal-requests/sale-reversal-requests.spec.ts` (demande du terminal, validation par le superviseur réauthentifié, solde restitué, seconde validation en 409, refus avec motif) et `device-auth-cases/sale-reversal-requests-14m`. Latence de l'écran : § 4 (p95 456 ms). |
| **SC-003** premier rappel dans l'heure, escalade au troisième | `apps/api/test/integration/notifications/closing-reminders.spec.ts` et `test/unit/notifications/reminder-clock.spec.ts` (horloge avancée), migration 0121 couverte par pgTAP. Vert. |
| **SC-004** aucune donnée d'un autre commerçant, prestataire ou événement | Balayages `end-to-end/backoffice-isolation.spec.ts` (cas des lots 14m, dont le compte SMS ajouté par WP17), `isolation-sweep.spec.ts` et matrice `x-roles` (cas `*-14m.cases.ts`) : verts. |
| **SC-005** code d'activation du caissier affiché une fois, jamais retrouvé | `apps/api/test/integration/identity/cashier-access.spec.ts` (code rendu une seule fois, empreinte HMAC liée à la personne, absent des journaux, de l'audit et des réponses rejouées), `consignation-14m.spec.ts`. Vert. |
| **SC-006** lecture de l'audit d'un prestataire visible chez lui, avec le motif | `apps/api/test/integration/audit/operator-audit-read.spec.ts` (trace chez le prestataire, motif obligatoire). Vert. |

## 3. Batterie : détail, échecs, instabilités

### Constats corrigés par WP17 (commit `test(14m): batterie verte sur base neuve…`)

Aucun n'est un défaut de logique serveur ; ce sont des tests ou gardes laissés en retard par les lots :

1. `sqlstate-map.spec.ts` : la table attendue n'avait pas CL075 ni CL076.
2. `psp-production.spec.ts` et `offline-production.spec.ts` : `FakeSmsSender` n'avait aucune preuve de refus en production
   (règle 2). Cas ajouté dans `unit/notifier/notifier-production.spec.ts` ; les deux méta-tests lisent ce fichier aussi.
3. `enrollment.spec.ts` et `device-latency.spec.ts` : le graphe public exige en production `CASHIER_CODE_HMAC_KEY` (WP09)
   et un adaptateur SMS essayé (OP-N313). Clé de test, adaptateur neutre et `sms.operator` listé **dans ces fichiers
   seulement** ; le blocage de production d'OP-N313 reste entier.
4. `backoffice-isolation.spec.ts` : pas de cas pour les 4 opérations du compte SMS (PLT-09). Fichier
   `backoffice-isolation-cases/sms-account-14m.cases.ts` ajouté.
5. `isolation-sweep.spec.ts` : le motif de chemin attrapait `resendCashierAccess` ; les opérations de
   `MISSION_14M_CONTRACT_OPERATIONS` sont écartées (preuves dédiées). Même défaut que la consigne seule du tableau de
   `CLAUDE.md` (listes d'exclusion à la main).
6. Back-office : `src/generated/audit-codes.ts` périmé, régénéré.
7. Back-office : `APPROVAL_ACTION_ROLES.WALLET_UNBLOCK` disait `ORGANIZER_ADMIN` alors que l'API exige `OPERATOR_ADMIN`
   (ADR-334). Table corrigée (elle ne fait qu'orienter l'écran, l'API reste l'autorité) et test `context.test.tsx`.

### Instabilités connues (consignées, sans boucle de relances)

- `media/claim-code-order.spec.ts` : dépassement de 5 s sous charge en fin de passe, verte seule (délai sous charge).
- `platform-overview/platform-overview.spec.ts` : `truncated` vaut `true` quand la base a accumulé les données des autres
  suites ; verte seule. Cause : données laissées par d'autres suites, pas un défaut de la lecture.
- `devices/rotation.spec.ts` : le test démarre sa propre API, qui lit la base par défaut `cashless_test` si
  `DATABASE_URL_APP` et `DATABASE_URL_PLATFORM` ne visent pas la base du lot (401 au lieu de 400). Avec ces deux variables,
  elle passe (4 tests, plus de 100 s). Erreur de l'environnement de recette, pas du code. À noter dans la fiche : poser
  ces deux variables en plus de `PGDATABASE` (comme `tests-database` le fait pour les autres URL).

### pgTAP

Passage propre sur base neuve : 105 fichiers, 8148 tests, trois échecs, tous des inventaires de rôles `cashless_*`
attendus hors CI (le poste porte le rôle `cashless_bo_app` des tests du back-office) : `tests_14k_rights` test 3,
`tests_9b_rights`/suite des rôles du notifier test 5, `tests_refund_drops` test 44. Un premier passage sur une base déjà
utilisée par Jest avait donné de nombreux échecs : à ne jamais lancer sans `reset-db`.

## 4. Parcours et Playwright (T068)

Sur la base neuve `cashless_wp17` semée (six semis), API de la lane sur le port 3000, back-office compilé sur le port 3300
(`BO_SESSION_STORE=memory`, `BO_E2E_CHANNEL=chrome`), Keycloak du poste. Le porteur a autorisé temporairement le retour
`http://localhost:3300/auth/callback` dans le client `cashless-back-office` (à retirer ensuite) ; je n'ai pas touché à
Keycloak, au port 80 ni au port 3100. Serveurs arrêtés par PID.

### Accessibilité (`e2e/a11y/ecrans-14m.spec.ts`, axe, dialogues ouverts) : 0 violation critique ou sérieuse

| Compte | Écrans contrôlés |
|---|---|
| superviseur.demo | SUP-08 liste, dialogue Valider, dialogue Refuser ; SUP-01 carte des demandes ; COM-08 notifications |
| presta.demo | OPE-14 liste et dialogue de demande de déblocage ; OPE-13 panneau « Attribuer un rôle » ; ORG-09 code d'enrôlement ; COM-08 |
| orga.demo | ORG-15 anomalies (tuile compte d'attente) ; COM-08 (rappel de clôture) ; ORG-11 « Nouveau membre » |
| plateforme.demo | PLT-01 vue d'ensemble ; PLT-09 identité et compte SMS ; COM-06 lecture du journal, dialogue ouvert |

Deux défauts des e2e des lots précédents, corrigés par WP17 (le serveur n'était pas en cause) : l'étape OPE-13 cherchait un
bouton « Nouveau membre » alors que l'écran propose « Attribuer un rôle » ; la mesure des notifications se faisait avec le
superviseur, dont la liste est vide (les rappels vont aux administrateurs de l'organisateur), elle se fait avec `orga.demo`.
La première passe avait échoué sur ces deux points ; la relance ciblée (un seul essai chacune) est verte.

### Latence (`e2e/demo/nfr-005-14m.spec.ts`, 20 ouvertures après chauffe, NFR-005 : p95 sous 1 s)

| Écran | p50 | p95 | max |
|---|---|---|---|
| SUP-08 demandes d'annulation | 361 ms | 456 ms | 460 ms |
| OPE-14 portefeuilles bloqués | 346 ms | 404 ms | 407 ms |
| PLT-09 identité et compte SMS | 264 ms | 448 ms | 461 ms |
| COM-08 notifications (orga.demo) | 327 ms | 376 ms | 383 ms |

Parcours interactifs bout en bout (annulation chronométrée de SC-002, création de compte) : non rejoués à l'écran ; leur
preuve reste celle des tests d'API du § 2. `tools/demo-back-office/demarrer.sh` ne lance pas encore `seed-14m-demo.ts` :
à ajouter pour que la démonstration montre les écrans de la 14m.

## 5. Écarts de sécurité ouverts (règle 4 de `CLAUDE.md`)

Tous consignés (`docs/passation-bo14m/suivi-consignation.md`, vérifiés par `consignation-14m.spec.ts`) :

| OP | ADR | Écart |
|---|---|---|
| OP-N303 | ADR-333 | SUP-08 : annulation hors délai décidée par une seule personne (`SUPERVISOR`), réauthentifiée |
| OP-N304 | ADR-334 | OPE-14 : déblocage à deux `OPERATOR_ADMIN` (`ORGANIZER_ADMIN` perd le droit : renforce) |
| OP-N305, OP-N308 | ADR-335 | `notifier` : anneau de clés copié ; SMS comme canal |
| OP-N306, OP-N307 | ADR-336 | Compte SMS réglé par la plateforme, secret scellé par l'anneau SMTP |
| OP-N309 | ADR-337 | Lecture de l'audit d'un prestataire par la plateforme (trace chez le prestataire) |
| OP-N310 | ADR-338 | Lectures élargies (commerçant, organisateur, file SUP-08) |
| OP-N311 | ADR-339 | Code d'activation du caissier |
| OP-N312 | ADR-335 | Livraison « au moins une fois » |
| **OP-N313** | ADR-340 | **Aucun adaptateur SMS réel : bloque la production** (`notifier` et API publique refusent de démarrer) |
| OP-N314 | ADR-340 | Coffre SMS : SELECT du secret non restreint, essai sous verrou, `SmsVaultError` en 500 |
| OP-N315 | ADR-340 | Lien vers l'écran des notifications, langue `fr` seule |

ADR-332 (contrat) est l'ADR des 19 opérations ajoutées. Renforcements faits sans dette : mot de passe géré de
`cashless_notifier`, migration 0121, empreinte du code du caissier liée à la personne.

Écarts propres à la recette : aucun droit élargi, aucun contrôle retiré. Les retouches de WP17 ajoutent une preuve de
refus (`FakeSmsSender`) et un cas d'isolement ; les listes `PRODUCTION_ENABLED_SERVICES` simulées dans deux tests ne
changent pas la liste réelle.

## 6. Fichiers à faire relire par une personne

L'agent qui a écrit le code ne vaut pas relecture indépendante. Liste de `suivi-consignation.md` :

- Base et droits : `packages/ledger-sql/migrations/0116` à `0121`, `post-roles.sql` (§ 22), `roles.sql`,
  `packages/ledger-sql/src/migrate.ts` ; fonctions `assert_reversible` et `unblock_wallet`.
- Cryptographie et secrets : `apps/api/src/operator-settings/sms/sms-vault.ts`, `sms-account.repository.ts`,
  `sms-account.service.ts`, `apps/api/src/identity/cashier-access/cashier-code.ts`, `cashier-access.service.ts`.
- Processus d'envoi : `apps/api/src/notifier/notification-dispatch.worker.ts`, `deliveries.repository.ts`,
  `apps/api/src/db/notifier-role-guard.ts`, `apps/api/src/main.notifier.ts`.
- Droits et lectures : `sale-reversal-requests.service.ts`, `audit/operator-audit-read.service.ts`,
  `organization/platform/platform-overview.service.ts`, `merchants/merchants.service.ts`.
- Contrat : `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`.
- Ajoutés par WP17 : les tests de garde de production modifiés (`notifier-production.spec.ts`, `enrollment.spec.ts`,
  `device-latency.spec.ts`) et `APPROVAL_ACTION_ROLES` du back-office.

## 7. Constats pour la suite

- **Point à signaler au porteur** : OP-N313, aucun adaptateur SMS réel ; l'API publique refuse de démarrer en production
  tant qu'un adaptateur n'a pas d'essai consigné.
- Les noms de la démonstration sont réalistes (commit `feat(démo): noms réalistes…`) ; le Keycloak déjà lancé garde les
  anciens noms tant que le royaume n'est pas réimporté.
- Les balayages d'isolement ont encore des listes d'exclusion à la main (consigne seule du tableau de `CLAUDE.md`) : la
  14m a recassé deux d'entre eux ; à remplacer par une source unique.
- Fiche de passation : pour les suites qui lancent leur propre API, poser aussi `DATABASE_URL_APP` et
  `DATABASE_URL_PLATFORM` vers la base du lot.
