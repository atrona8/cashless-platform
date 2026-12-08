# Revue post-fusion — mission 14f `back-office-mise-en-place-argent-01M984P6`

Date : 7 décembre 2026. Revue faite par un agent qui n'a écrit aucun code de la mission. Périmètre :
`git diff 09f843eb7^ 09f843eb7` (256 fichiers, squash `09f843eb7`, base `b55a2d5d1`), branche `feat/back-office-mise-en-place`.
Sources : `spec.md`, `plan.md`, `tasks.md`, `acceptance-matrix.json`, `docs/passation-bo14f/fiche-implementation.md`,
comptes rendus `tasks/*/review-cycle-1.md`, OP-N271 à N285, ADR-321 à ADR-325.

## Verdict

**Conforme avec réserves.** Aucun constat bloquant ; aucun écart de sécurité non consigné. Les cinq points demandés sont
conformes. Les écarts qui affaiblissent la sécurité sont tous consignés (OP + ADR + test de borne) ; quatre bloquent la
production (OP-N271, N278, N279, N285) et ne sont pas levés.

Historique : 13 lots, 13 approbations au premier cycle, aucun rejet, aucun `--force` (journal `status.events.jsonl`). Seule
réserve de relecture : WP04 (réauthentification absente côté API), renforcée par le porteur et traitée par WP05. Le
« zéro rejet » est un signal faible : les relectures ont surtout nourri la consignation (WP13), peu de cycles de correction.

## Portes de la skill (adaptées au dépôt)

Les portes « contrat, architecture, E2E inter-dépôts » de la skill sont celles de Spec Kitty, pas de ce dépôt. Équivalents :

- **Contrat** : `tools/contract-stability/` modifié (base + `check.test.mjs`) ; la batterie complète est lancée par
  l'orchestrateur (non rejouée ici). Rouge connu et pré-existant de la matrice `x-roles` : OP-N284.
- **Back-office sans base, rejoué ici** : `test/server/bff` (9 suites, 462 tests verts) ; `test/ui/operator-preferences` et
  `test/ui/nav` (5 suites, 190 tests verts).
- **Matrice d'incidents** (`issue-matrix.json`) : une ligne `#44`, `not-applicable` (auto-classée) ; rien à signaler.

## Vérifications demandées

| Point | Résultat |
|---|---|
| Garde `REAUTH_REQUIRED` côté API (`identity/recent-auth.guard.ts`) | Conforme. `isRecentAuthTime` : nombre fini requis, âge entre −60 s et 300 s, mêmes bornes que `reauth.ts` du relais ; absence = refus (jamais acceptation). `authTime` lu par `oidc-verifier.ts` sur les revendications **vérifiées** (jamais un en-tête). Garde de méthode posée sur `setOperatorEmailSettings` (`PUT`) et `sendOperatorTestEmail` (`POST`), donc avant l'intercepteur d'idempotence : aucune clé consommée, aucun effet. Tests : `recent-auth.guard.spec.ts`, `recent-auth.spec.ts` (intégration). |
| Relais : session gardée sur ce seul 401 (`route.ts` l. 157-171) | Conforme. Le relais garde la session seulement si `op.write` **et** corps 401 de l'API `code === 'REAUTH_REQUIRED'` (lu sur un `clone()`, jamais relayé) ; tout autre 401, 401 sans corps lisible ou 401 d'une lecture supprime la session (échec fermé : `catch → false`). Quatre tests dans `route-write.test.ts`. |
| Mot de passe SMTP jamais rendu ni journalisé | Conforme. API : DTO sans mot de passe (`password_set`, `password_set_at` seulement) ; audit `password: 'changed'` ; erreurs du coffre à message fixe ; erreur du serveur SMTP ni rendue ni journalisée (code seul) ; `logger: false`, `debug: false` ; `Buffer` mis à zéro. Empreinte d'idempotence en HMAC sous `IDEMPOTENCY_HMAC_KEY` (corps secret non retrouvable). Back-office : `no-secret-body-log.test.ts` (relais sans corps dans le journal) ; formulaire `type="password"`, `autoComplete="new-password"`, champ vidé. Limite connue : chaîne JS pour nodemailer, non effaçable (OP-N283). |
| Migration `0111` et `post-roles.sql` §19 | Conforme à la consigne : la migration ne nomme aucun rôle `cashless_*` (seulement `REVOKE ALL … FROM PUBLIC`) ; RLS `ENABLE` + `FORCE`, politique `tenant_isolation` sur `app.operator_id` ; contraintes `CHECK` (port, adresse sans espace ni saut de ligne, jeu mot de passe/date, code d'échec) ; aucun `.sql` généré touché. §19 nomme `cashless_app` seul : `REVOKE ALL` puis `SELECT, INSERT, UPDATE` (jamais `DELETE`) ; les autres rôles sont couverts par les `REVOKE ALL ON ALL TABLES` existants de `post-roles.sql`. pgTAP non lancé par les lots (OP-N283) ; à rejouer par l'orchestrateur. |
| Aucun faux en production (`mail.smtp`) | Conforme. `MAIL_SENDER` ajouté à `assertProcessIsSafe` ; `FakeMailSender` (`isFake`) refusé en production, `SmtpMailSender` (`service: 'mail.smtp'`) refusé tant que `PRODUCTION_ENABLED_SERVICES` ne le contient pas (liste vide) ; `trial/main.ts` refuse un essai de `mail.smtp`. Preuves : `test/unit/processes.spec.ts` (3 cas). Conséquence à connaître : tout processus qui charge `MailModule` refuse de démarrer en production tant qu'OP-N279 n'est pas levée (consigné « bloque la production : Oui »). `SMTP_KEYRING` absent ou clé de test refusés en production (`config.ts`). |

## Couverture des exigences

| Exigence | Preuve | Constat |
|---|---|---|
| FR-001 à FR-019 | Matrice d'acceptation : 19 critères tous `pass`, preuves nommées par lot | Voir réserves M-3 (matrice) et écarts d'écran OP-N273, N274, N282 |
| NFR-001 à NFR-004 | 11 invariants négatifs de la matrice (secrets uniques, mot de passe SMTP, réauthentification avant effet, cloisonnement, relais borné, etc.) | Couverts ; NFR-004 limité par OP-N277 (voir ci-dessous) |
| NFR-005 (p95 ≤ 1 s) | WP03 : p95 23,8 ms sur données de démonstration | Conforme |
| NFR-006 (fr/en) | Test des clés de la suite UI | Non rejoué isolément ici ; `test/ui` complet à la charge de l'orchestrateur |
| C-001 (contrat) | Ajouts rétrocompatibles : 5 opérations, codes de problème, `REAUTH_REQUIRED` ; base de stabilité et `x-roles` mis à jour | Conforme (relecture humaine de `contract-baseline.json` : OP-N280) |
| C-003 (aucun faux) | Voir tableau ci-dessus | Conforme |
| C-005 (relais borné) | 119 opérations (88 + 31), test de liste fermée avec contrôle positif (120e opération) | Conforme |
| SC-001, SC-002 | SC-001 sans captures (OP-N281) ; SC-002 : 20 écrans « servi » + 2 « partiels » (ORG-12, OPE-12) au lieu de 22 | Écart consigné (OP-N273, N274, N281) |

## Constats

### Bloquant

Aucun.

### Important

Aucun nouveau. Les risques importants sont déjà consignés et bloquent la production (voir « Écarts de sécurité ouverts »).

### Mineur

- **M-1. Commentaire d'en-tête périmé dans `apps/back-office/src/app/api/bff/[operation]/route.ts` (l. 1)** : « relais fermé vers
  l'API (88 opérations) » alors que le relais en compte 119. Le fichier est dans la liste de relecture humaine (OP-N280) ;
  le commentaire induit en erreur. À corriger.
- **M-2. Boucle possible de réauthentification (déjà couverte par OP-N285)** : le relais juge la fraîcheur sur le jeton
  d'identité, l'API sur le jeton d'accès. Si, après une réauthentification, seul l'un des deux est renouvelé, l'écriture est
  relayée puis refusée en `401 REAUTH_REQUIRED` sans fin (session gardée, l'utilisateur est invité à se réauthentifier). Pas de
  faille (échec fermé) mais un défaut d'usage. L'orchestrateur a prouvé la présence et l'identité d'`auth_time` dans les deux
  jetons sur Keycloak de démo (07/12) ; l'enregistrement du compte d'envoi **de bout en bout par le back-office** n'est pas
  fait. La ligne OP-N285 dit encore « vérification réelle non faite » (levée à faire après fusion, voir fiche).
- **M-3. Matrice d'acceptation limitée aux FR** : les critères sont FR-001 à FR-019 ; NFR, C et SC n'y sont pas, remplacés
  par 11 invariants négatifs qui couvrent la sécurité mais pas NFR-005, NFR-006, SC-001 à SC-005 (même défaut qu'aux
  revues 14d et 14e). Preuves existantes, non tracées.
- **M-4. Ordre des gardes** : `RecentAuthGuard` s'exécute avant le contrôle de rôle ; un compte sans droit mais avec un jeton
  ancien reçoit `401 REAUTH_REQUIRED` au lieu de `403`. Conforme à la décision du porteur et testé (« refus avant le rôle »),
  sans fuite ; à connaître pour le diagnostic.
- **M-5. Critère de l'invariant `INV-202-JAMAIS-SUCCES`** : cinq écrans testés ; les écrans sans test `202` dédié reposent sur
  `useWrite` et la règle `'approval_request_id' in r` (voir FR-018 de la matrice). Pas de test de reprise après
  réauthentification (enrôlement, PIN, réglages, mode de l'app) : OP-N282.

## Risques et cas silencieux

| Lieu | Condition | Résultat | Effet |
|---|---|---|---|
| `route.ts` `isUpstreamReauth` | corps 401 illisible | `false` → session supprimée | Échec fermé, sans risque |
| `operator-console.sql.ts` | `ends_at` nul | rendu à `now` | Chiffre approché (OP-N283) |
| `by_event` | plus de 500 événements | tronqué sans signal | Tableau incomplet (OP-N283) |
| `topups_today` | annulations, remboursements PSP | non déduits | Surestimation (OP-N283) |
| `failure_reason` du grand livre | texte libre du PSP | rendu tel quel | Contenu non maîtrisé à l'écran, échappé par React (OP-N283) |

Les secrets du navigateur (code d'enrôlement, PIN, mot de passe SMTP) : vérifiés par `no-secret-body-log.test.ts` et les tests
d'écran (`enrollment`, `vendors`, `operator-preferences`) ; aucun `localStorage`, `sessionStorage` ni `console` ajouté
dans les écrans relus.

## Écarts de sécurité ouverts (règle 4)

Tous sont consignés ; aucun n'est absent de `docs/POINTS_OUVERTS.md` ni de `docs/DECISIONS_ADR.md`.

| Écart | Sens | OP / ADR | Bloque la production |
|---|---|---|---|
| Mot de passe SMTP scellé par un anneau d'environnement, sans KMS | Affaiblit (accepté) | OP-N271, ADR-322 | Oui |
| Garde anti-SSRF incomplète (SIIT `::ffff:0:a.b.c.d`, `64:ff9b:1::/48`, `fec0::/10`) ; IP littérale ou `localhost` acceptés à l'enregistrement | Affaiblit (accepté) | OP-N278, ADR-323 | Oui, avant `mail.smtp` |
| Limite de 5 essais en mémoire du processus | Affaiblit (accepté) | OP-N275, ADR-323 | Non |
| Écritures du personnel (`createUser`, `grantRole`, `setVendorPin`, enrôlement…) gardées par le relais seul : un jeton volé utilisé sur l'API les exécute sans réauthentification | Affaiblit (accepté) | OP-N277, ADR-321 | Non |
| `mail.smtp` jamais essayé contre un vrai serveur | Limite | OP-N279 | Oui |
| Preuve `auth_time` de bout en bout par le back-office non faite | Limite | OP-N285 | Oui, avant le compte d'envoi |
| Réauthentification récente exigée par l'API sur les deux écritures du compte d'envoi | Renforce | ADR-321 | — |
| `customer_app_mode` sans contrôle d'usage, `NONE` seul en production | Limite | OP-N272, ADR-324 | Non |

Une limite d'élargissement est gardée par un test (bloc 14f de `consignation.spec.ts` : OP et ADR présents, OP-N271 et N279
bloquants, PRD citant la plage). Report dans `PROMPTS-A-ENVOYER.md` (+10) et `PRD.md` (+8) fait.

## Fichiers à faire relire par une personne

Conforme à OP-N280, à compléter par le point M-1 :

- Clés et cryptographie : `apps/api/src/operator-settings/smtp-vault.ts`, parseur `SMTP_KEYRING` de `apps/api/src/config/config.ts`.
- Droits de la base : `packages/ledger-sql/migrations/0111_operator_email_settings.sql`, `packages/ledger-sql/post-roles.sql` (§19) ;
  rejouer pgTAP (non lancé par les lots).
- Authentification : `apps/api/src/identity/recent-auth.guard.ts`, `oidc-verifier.ts` (lecture d'`auth_time`),
  `apps/back-office/src/app/api/bff/[operation]/route.ts` (relais, session gardée sur `REAUTH_REQUIRED`).
- Sortie réseau : `apps/api/src/operator-settings/mail/smtp-host-guard.ts`, `smtp-mail-sender.ts`, `test-email.service.ts`.
- Cloisonnement : `apps/api/src/operator-console/operator-console.sql.ts`, `phone-mask.ts`.
- Mode de l'app : `apps/api/src/configuration/customer-app-mode.ts`, `organization/tenant/config-versions.service.ts`.
- Contrat : `tools/contract-stability/contract-baseline.json`, `x-roles/roles.json`.
- Back-office : `src/server/bff/operations.ts`, `log.ts`, `test/server/bff/no-secret-body-log.test.ts`,
  `features/enrollment/enrollment-dialog.tsx`, `features/staff/role-scope.ts`, `features/vendors/pin-dialog.tsx`,
  `features/payouts/batch-request-dialog.tsx`, `features/operator-preferences/email-settings-form.tsx`,
  `features/app-mode/app-mode-screen.tsx`, `features/event-settings/diff.ts`.

## Suites proposées

1. Corriger le commentaire du relais (M-1) et lever OP-N285 après l'essai de bout en bout (accord du porteur pour le port 3100).
2. Compléter la matrice (NFR, C, SC) : M-3.
3. Rejouer pgTAP et la batterie complète (orchestrateur) ; faire la relecture humaine avant la fusion de la PR.
4. Reporter les OP bloquantes (N271, N278, N279, N285) dans la mission d'hébergement.

## Rappel de rétrospective

`retrospective.yaml` est présent dans le dossier de la mission (capturé à la fusion, commit `8acfe8c0d`). Surfaçage éventuel :
`spec-kitty retrospect summary` et `spec-kitty agent retrospect synthesize --mission back-office-mise-en-place-argent-01M984P6`
(sans `--apply` par défaut).

## Suites traitées par l'orchestrateur (07/12/2026, soir)

- **M-1** : en-tête du relais corrigé (119 opérations : 88 + 31).
- **M-3** : matrice d'acceptation complétée (NFR-001 à 006, C-001 à 007, SC-001 à 005 : 37 critères). SC-001 et SC-002
  restent « partiels assumés » (OP-N273, N274, N281).
- **Batterie complète rejouée sur feat** : contrat (3 étapes du job, 72/72), lint, typecheck, back-office (1610 tests),
  API (5346 tests ; `claim-code-order` instable connu, 18/18 seule après remise à zéro), pgTAP.
- **Régressions trouvées par la batterie et corrigées** (non vues aux relectures de lots, la batterie complète
  n'ayant pas été rejouée avant la consolidation) :
  - le faux `FakeMailSender` n'était pas connu des balayages « aucun faux en production » (missions 6, 7, 12b-2) :
    ajouté à `test/unit/production-guard.spec.ts`, aux graphes réels de `device-latency.spec.ts` et
    `enrollment.spec.ts`, avec un cas nouveau « sans remplaçant, le module pose le faux et la garde le refuse » ;
  - les tests de contrat figés des missions 9b, 11b, B, 12b-1 et 12b-2 voyaient les ajouts de la 14f : aide commune
    `test/unit/contracts/mission-14f-strip.ts` (retire les ajouts et lève une erreur si l'un manque) ;
  - la table `operator_email_settings` manquait à l'inventaire de `tests_offline_rights.sql` (la CI aurait échoué) :
    ajoutée, avec une suite de droits nouvelle `tests_14f_rights.sql` (droits exacts, RLS forcée, cloisonnement).
- **OP-N285 levé** (accord du porteur, port 3100) : essai de bout en bout fait le 07/12/2026 (accord du porteur, port 3100) : `apps/back-office/e2e/demo/op-n285.spec.ts`, Keycloak de démo réel, API et back-office de la branche sur une base de démo dédiée, aucune écriture en base ni recul d'horloge ; statuts du relais `[200, 401 REAUTH_REQUIRED, 200]` : enregistrement direct à la connexion, puis, après 5 min 10 s réelles, un seul refus, réauthentification `prompt=login&max_age=300`, mot de passe ressaisi (jamais conservé), un seul succès, sans boucle ; l'API a accepté le nouveau jeton d'accès (PUT 200).
- **Non traité ici** : relecture humaine (OP-N280). Deux échecs pgTAP locaux de décompte des rôles (14 au lieu de 13) viennent du rôle `cashless_bo_app` créé
  sur le cluster local par la 14b ; le cluster vierge de la CI ne l'a pas.
