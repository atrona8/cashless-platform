# Revue post-fusion, mission 14k `back-office-finition-01M9DCFY`

Consolidation `153f4715f` sur `feat/back-office-finition`, puis WP20 (`a147cde53`) et correctif de CI (`ae3debbe5`).
Revue faite le 10/12/2026 sur `ae3debbe5` (base `3a557c94e`) : lecture du code, des tests et de `git` par deux relecteurs
distincts (sécurité et serveur ; fidélité spec → code), synthèse et vérification des constats majeurs par
l'orchestrateur. Aucune suite rejouée par la revue : la preuve d'exécution est la CI de la PR #52 (run 48444784014).

Historique des lots : 19 lots, 5 rejetés une fois (WP06, WP09, WP11, WP12, WP15), 4 reprises après approbation avec
relecture courte distincte (WP01, WP12, WP13, WP14), aucune auto-approbation, aucun passage forcé hors retours de
relecture. WP20 hors runtime, relu par un relecteur distinct.

## Verdict : PASS WITH NOTES

Aucun constat BLOQUANT au sens de la règle 4 : les écarts acceptés (ADR-330/OP-N297, ADR-331/OP-N300) sont consignés,
avec ADR complet, test de borne existant et report PRD/PROMPTS ; aucun écart affaiblissant la sécurité non consigné.
Deux constats majeurs de processus et d'accessibilité (M1, M2) sont à solder avant la fusion dans `main`.

Les « gates » du dépôt Spec Kitty (contrats, architecture, E2E inter-dépôts) ne s'appliquent pas à ce projet ; leur
équivalent est la CI `ledger-tests`. Aucune `issue-matrix.json` (la spec ne cite aucun ticket GitHub).

## Constats par gravité

### Majeur

- **M1. Mission ni acceptée ni dotée d'une matrice d'acceptation.** `acceptance-matrix.json` est le gabarit généré
  (`overall_verdict: pending`, 23 critères « Verify FR-0xx is satisfied », `evidence: null`), inchangé depuis le squash
  `153f4715f` ; aucun événement ni commit d'acceptation (la 14i avait `pass`, acceptée `e3a7a9990` avant consolidation).
  La matrice ne couvre ni NFR ni C. Action : la remplir à partir de la matrice ci-dessous (preuves = tests cités +
  CI de la PR #52), puis `spec-kitty accept`, avant fusion.
- **M2. Dialogues de PLT-10 sans piège ni retour du focus (NFR-003 partiel).**
  `features/superadmins/revoke-admin-dialog.tsx:48-58` et `create-admin-dialog.tsx:140` : `role="dialog"`,
  `aria-modal`, Échap, mais ni focus piégé ni focus rendu ; ce sont les dialogues du retrait d'un administrateur de la
  plateforme. Renvoyé à WP19 par le suivi (« WP05 approuvé »), non repris. axe ne le voit pas
  (`e2e/a11y/ecrans-14k.spec.ts:21` n'ouvre pas les dialogues) et aucun test clavier n'existe dans
  `superadmins.test.tsx`. Action : réutiliser le composant de dialogue commun (ou `SidePanel`) et ajouter un test
  Tab/Échap/retour du focus.

### Mineur

- **m1. `revoke_platform_admin` ne contrôle pas `scope_type`.** `0115_backoffice_finition.sql:35-37` lit la cible par
  `role = 'PLATFORM_ADMIN'` seul, alors que la liste filtre `scope_type = 'PLATFORM'`
  (`platform-admins.service.ts:57`). Probablement impossible par contrainte de table ; à confirmer à la relecture.
- **m2. Ordre des verrous.** `0115:21-25` : `ORDER BY a.id` ordonne les attributions, pas les lignes `app_user`
  verrouillées ; un interblocage avec une désactivation concurrente reste théorique (annulation par Postgres, sans
  perte d'intégrité).
- **m3. `revoked_reason` (texte libre) renvoyé par `listKycVerifications`** à `OPERATOR_ADMIN` et `ORGANIZER_ADMIN`,
  alors qu'ADR-330 n'énumère que type, pays, 4 derniers caractères et expiration. Lectures KYC non auditées (voulu :
  `kyc-list.spec.ts:233`). **À soumettre au porteur** (donnée personnelle possible).
- **m4. `id_last4` :** pas de test unitaire de `toKycListItem` sur une valeur longue ; la colonne est bornée à 4
  caractères (`0096_kyc_functions.sql:71`) et `kyc-list.spec.ts:161` vérifie la réponse en intégration.
- **m5. FR-010 partiel :** `psp-selection.tsx:112-115` ne lit que la première page des configurations ACTIVE (constat
  WP10 non soldé).
- **m6. FR-020 partiel :** `field-inventory/coverage.test.ts` compte par fichier, ne parcourt que `src/features/**` et
  quelques noms de composants.
- **m7. Constats mineurs de WP20 consignés seulement dans le suivi** (droits à versement paginés, `lotGate` sous filtre
  de statut, historique des attributions retirées, 15 lignes « API » de `approvals/action-roles.ts` sans test de
  dérive). Le dernier est un contrôle qui peut dériver sans alarme : à porter en point ouvert.
- **m8. `PRD.md:858-863` périmé** (« corrections en cours après la consolidation ») et sans les fichiers WP20 à faire
  relire.
- **m9. C-004 sans garde :** aucun test n'interdit une balise dans une traduction (risque faible, React échappe).
- **m10. OP-N301** (devise du plafond de remboursement) : sans ADR ni test, justifié par « aucun contrôle affaibli ».

### Information

- **CI de la PR #52 corrigée** (`ae3debbe5`) : `revoke_platform_admin` sans `pg_temp` en dernier (OP-N59, renforcé) et
  inventaire des rôles qui attendait `cashless_bo_app`. Le premier défaut aurait dû être vu par WP03.
- Droits : `revoke_platform_admin` DEFINER, `REVOKE ALL FROM PUBLIC`, EXECUTE à `cashless_platform` seul
  (`post-roles.sql:1373`), listes exactes `tests_14k_rights.sql` et `tests_execute_grants.sql:315-317` ; dernier
  administrateur (CL072), soi-même (CL071), audit dans la transaction.
- API : `@RequireRecentAuth` avant `@Idempotent` sur le retrait (`platform-admins-14k.spec.ts:121`), concurrence
  (`:197-250`) ; listes KYC et dépôts filtrées par prestataire, 404 neutre hors portée, cas d'isolement ajoutés ;
  `limit` hors plage → 400, aligné au contrat.
- Relais : liste fermée (155 opérations, comptées par test), plafond 256 Kio limité à `importDeviceJournal`
  (`route-write.test.ts:402-429`), 16 Kio ailleurs ; `style` retiré de `reauth/done`.
- Contrat : 4 opérations ajoutées, aucune retirée, figées par `mission-14k-strip.ts` et `contract-baseline.json` ; aucun
  faux ni bouchon (C-005).
- Cinq langues : `i18n-dette.json` supprimé, `i18n-complete.test.ts` sans dette.

## Matrice FR / NFR / C

| Exigence | Lot | Preuve | Verdict |
|---|---|---|---|
| FR-001 PLT-10 | WP03-05 | `superadmins.test.tsx` ; `platform-admins-14k.spec.ts:121-250` ; pgTAP `tests_14k_rights.sql` | OK |
| FR-002 PLT-11 | WP05 | `desk-debt.test.tsx:62-114` | OK |
| FR-003 OPE-13 | WP06 | `operator-admins.test.tsx:77-170` | OK |
| FR-004 OPE-15/ORG-21 | WP04, WP07 | `identity-checks.test.tsx` ; `kyc-list.spec.ts` ; `kyc-list.cases.ts` | OK |
| FR-005 OPE-16/ORG-22 | WP08 | `reconciliation.test.tsx:45-103` ; `statement-writes.test.tsx` | OK |
| FR-006 OPE-17 | WP06 | `fee-rules.test.tsx:53-147` | OK |
| FR-007 ORG-23 | WP04, WP07 | `cash-deposits.test.tsx:72-154` ; `cash-deposit-list.spec.ts` | OK |
| FR-008 SUP-10 | WP09 | `customer-wallet.test.tsx:60-142` | OK |
| FR-009 SUP-04 | WP09 | `supervisor-actions.test.tsx:36-156` ; `route-write.test.ts:402-429` | OK |
| FR-010 choix PSP | WP10 | `psp-selection.test.tsx:63-118` | Partiel (m5) |
| FR-011 | WP10 | `psp.test.tsx:113-152` | OK |
| FR-012 cinq langues | WP13-18 | `i18n-complete.test.ts:35`, `i18n-translations.test.ts` | OK |
| FR-013 | WP13 | `nav-labels.test.ts`, `server-strings.test.ts` | OK |
| FR-014 | WP13 | `problem-codes.test.ts:7-40` | OK |
| FR-015 glossaire | WP01 | `docs/i18n/glossaire.md` | OK (document) |
| FR-016 panneau d'audit | WP11 | `audit.test.tsx:143-186` | OK |
| FR-017 filtres d'audit | WP11 | `audit.test.tsx:61-103` ; `audit-codes.test.ts` | OK |
| FR-018 | WP12 | `config.test.tsx:101-211` | OK (plafond peu testé) |
| FR-019 | WP12 | `settings-catalog.test.ts:19-40` | OK |
| FR-020 inventaire | WP05-15 | `coverage.test.ts` | Partiel (m6) |
| FR-021 | WP14-15 | `field-inventory.test.ts:107-179` | OK |
| FR-022 | WP01 | `combobox.test.tsx:121-146` | OK |
| FR-023 menu et carte | WP13 | `i18n-complete.test.ts:52-57` ; `nav-model.ts:122-124` | OK |
| NFR-001 | WP16-18 | `i18n-complete.test.ts:35` | OK |
| NFR-002 | WP19 | `e2e/demo/nfr-002-14k.spec.ts:28` (p95 308 et 389 ms) | OK |
| NFR-003 | WP19 | `e2e/a11y/ecrans-14k.spec.ts` ; `side-panel.test.tsx` | Partiel (M2) |
| NFR-004 | WP04 | `kyc-list.cases.ts`, `cash-deposits.cases.ts`, `mission-14k.cases.ts` | OK (API) |
| C-001 | WP02 | diff `openapi.yaml` ; `mission-14k-strip.ts` | OK |
| C-002 | WP03-09 | tests « sans droit : aucun bouton » | OK |
| C-003 | WP10 | `psp.test.tsx:111-485` | OK |
| C-004 | WP13-18 | aucune balise, `audit.test.tsx:143` | Partiel (m9) |
| C-005 | WP02 | aucun faux dans le diff | OK |
| C-006 | tous | aucun écran 14m | OK |
| C-007 | WP01 | OP-N298, reports PRD/PROMPTS | OK |

## Écarts de sécurité ouverts (règle 4)

| Écart | POINTS_OUVERTS | ADR | Test qui échoue si la limite s'élargit | Report PROMPTS / PRD |
|---|---|---|---|---|
| Lectures élargies : KYC et dépôts (ADR-330) | OP-N297 (`:281`, `:4644-4655`) | ADR-330 (`DECISIONS_ADR.md:6135-6168`), mission « aucune », condition de levée donnée | `mission-14k-strip.ts`, `roles.json`, `kyc-list.cases.ts`, `cash-deposits.cases.ts`, `x-roles-cases/mission-14k.cases.ts` | `PROMPTS:1802`, `PRD.md:847` |
| Plafond du relais à 256 Kio pour l'import du journal, SUP-04 (ADR-331) | OP-N300 (`:284`, `:4657-4666`) | ADR-331 (`:6170-6194`), levée : mission 13 ou relais (dépôt direct) | `test/server/bff/route-write.test.ts:402-429` | `PROMPTS:1804`, `:1893-1896`, `PRD.md:848` |

OP-N301 (devise) n'est pas un écart de sécurité. Aucun écart non consigné trouvé.

## Fichiers à faire relire par une personne

- `packages/ledger-sql/migrations/0115_backoffice_finition.sql` (DEFINER, verrous, `scope_type`), `post-roles.sql` § 21,
  `tests/tests_14k_rights.sql`, `tests/tests_execute_grants.sql`
- `apps/api/src/identity/users/platform-admins.service.ts` et son contrôleur
- `apps/api/src/kyc/kyc-list.service.ts`, `kyc-list.controller.ts` (données d'identité, `revoked_reason`)
- `apps/api/src/cash-sessions/cash-deposit-list.service.ts` et son contrôleur
- `packages/contracts/openapi.yaml` (4 opérations), `tools/contract-stability/x-roles/roles.json`, `contract-baseline.json`
- `apps/back-office/src/server/bff/operations.ts`, `validate.ts`, `src/app/api/bff/[operation]/route.ts`,
  `src/app/auth/reauth/done/route.ts`
- Back-office : `features/superadmins/*-dialog.tsx`, `features/operator-admins/operator-admins-screen.tsx` (portée de
  `grantRole`), `features/identity-checks/*`, `features/cash-deposits/amount.ts`, `kyc-form.tsx`,
  `email-settings-form.tsx`
- WP20 : `approvals/action-roles.ts`, `payouts/payout-roles.ts`, `staff/role-scope.ts`, `media/action-statuses.ts`,
  `config/settings-catalog.ts`
- Traductions es, it, pt par des locuteurs (OP-N298).

## Rétrospective

`kitty-specs/back-office-finition-01M9DCFY/retrospective.yaml` existe. Leçon principale : la consolidation a précédé
l'acceptation (M1) et la suite pgTAP n'a été rejouée que sur la base partagée (défauts de CI corrigés le 10/12).

## Suites données (10/12/2026, orchestrateur)

- **M2 soldé** : hook commun `apps/back-office/src/components/ui/use-modal-focus.ts` (focus placé, Tab piégé, Échap,
  focus rendu à l'origine même après `autoFocus`) appliqué aux deux dialogues de PLT-10 ; test clavier ajouté
  (`test/ui/superadmins/superadmins.test.tsx`, retrait et ajout), vu en échec sur le retour du focus avant correction.
- **m7 soldé** : OP-N302 (`docs/POINTS_OUVERTS.md`), report `PRD.md` (14k) et `PROMPTS-A-ENVOYER.md` (14m).
- **m8 soldé** : `PRD.md` à jour (WP20 fusionné, fichiers WP20 à faire relire).
- **M1** : matrice d'acceptation et `spec-kitty accept` après la CI verte de la PR #52.
- **m3 soldé** (décision du porteur du 10/12/2026 : motif pour le prestataire seul) : `toKycListItem(row, withReason)`,
  `null` pour `ORGANIZER_ADMIN` ; test `kyc-list.spec.ts` (vu en échec sans la correction) ; ADR-330 et OP-N297 à jour.
