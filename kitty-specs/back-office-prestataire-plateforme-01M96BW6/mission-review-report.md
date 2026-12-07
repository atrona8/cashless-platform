# Mission Review Report : back-office-prestataire-plateforme-01M96BW6

**Relecteur** : agent de revue post-fusion (n'a écrit aucune ligne de ce code ; documente, ne corrige rien)
**Date** : 2026-12-06
**Mission** : `back-office-prestataire-plateforme-01M96BW6` (mission 14d), écrans du prestataire et de la plateforme
**Base** : `feat/back-office-maquettes-v2` (14c) ; diff mesuré par `git diff feat/back-office-maquettes-v2...feat/back-office-prestataire`
**Fusion** : acceptée `a5ca2a4a`, consolidée par le squash `9b1b66e3` ; HEAD à la revue `45257b7b8`
**Étendue** : 148 fichiers, 11 389 insertions, 83 suppressions ; code : 63 fichiers sous `apps/` (4 790 / 55)
**Lots relus** : WP01 à WP07 (comptes rendus `review-cycle-1.md` présents pour chacun)

## Verdict : PASS WITH NOTES (aucun constat bloquant)

## Gate Results

### Gate 1 : Contrat
- `git diff base...HEAD --stat -- packages` : **vide** ; `openapi.yaml` inchangé.
- `node tools/contract-stability/check.mjs` : `393 différence(s), 393 admise(s), 0 refusée(s)`, rc=0 (héritées de la référence).
- Résultat : **PASS**.

### Gate 2 : Sécurité et architecture
| Contrôle | Résultat |
|---|---|
| Relais : seuls `operations.ts` et `validate.ts` changent sous `src/server` ; `middleware.ts`, sessions, CSP inchangés | conforme |
| Opérations ajoutées au relais | exactement **22** (types.ts en liste 22, test `toHaveLength(73)`, liste en dur dans `operations-list.test.ts`) ; `listOrganizers` déjà présente |
| Entier strict `key_index` | `intParams` 0..65535, regex `^(0\|[1-9][0-9]{0,4})$` ; porté par `getTagKey`, `requestDekRotation`, `requestTagKeyRetirement` ; `validate-int.test.ts` (58 lignes) |
| Toute écriture ajoutée | via `post()` : `idempotent`, `write` donc réauthentification récente et clé d'idempotence ; aucune garde retirée du relais |
| Écrans : lectures sous `RequireOperation`, écritures par `useWrite` (clé stable, réauthentification) | 7 dialogues/formulaires d'écriture, tous `useWrite` ; aucun `fetch` direct, aucun `dangerouslySetInnerHTML`, aucun `style=` |
| Secret de clé | aucun champ de matériel de clé dans les types ni les écrans ; test « sans champ de clé de données » (`tag-keys.test.tsx:126`) |
| Dépendances | `package.json` inchangés |
| Tests ciblés (`jest test/server/bff` + `test/ui/{contracts,jurisdictions,operators,organizers,platform,tag-keys,nav}`) | 16 suites, **472 passés**, rc=0 |
| `npm run typecheck -w @cashless/back-office` | rc=0 |
- Résultat : **PASS**.

### Gate 3 : Captures
`captures-14d/` : 12 captures plus `index.md` ; la colonne « Écarts visibles » est vide (aucune relecture humaine, OP-N256). PLT-01 est en 404 faute de mission J sur l'API partagée (OP-N244). Je n'ai pas relancé le parcours Playwright. Résultat : **PASS WITH NOTES**.

### Gate 4 : Matrice des tickets
`issue-matrix.json` ne contient que deux lignes `not-applicable` (#41, #42). Rien d'ouvert.

## Écarts de sécurité ouverts (règle du porteur, 13/10/2026)
**Aucun.** ADR-319 et OP-N256 à OP-N261 le déclarent ; mes contrôles le confirment (aucun droit élargi, aucune garde retirée, contrat inchangé, aucun faux ajouté, aucun secret affiché). Aucun écart non consigné trouvé : pas de constat bloquant. Les restes consignés (OP-N256 à N261, OP-N244) sont cohérents avec le code ; `consignation.spec.ts` de l'API relève la borne à OP-N261 (modification de test, 2 lignes, sans effet sur l'API).
Le report vers `PROMPTS-A-ENVOYER.md` / `PRD.md` n'est requis que si une mission héritière est décidée (note de l'ADR) : sans objet pour l'instant.

## Couverture FR / NFR
- **FR-001 à FR-018** : couverts (matrice `acceptance-matrix.json`, 18 critères, verdict `pass` ; tests UI présents pour chaque famille : prestataires, contrats, profils, organisateurs, clés, trésorerie, nav). FR-013 prouvé par le test de 73 opérations, FR-015 par les tests des bandeaux 202.
- **NFR-001** (relais borné) et **NFR-002** (aucun secret) : couverts par la matrice et par les tests.
- **NFR-003** (réauthentification, un test par famille) : preuve partielle, voir constat C1.
- **NFR-004** (API seule juge) : non prouvée de bout en bout, voir C2.
- **NFR-005** (textes fr/en) : couvert (`i18n-keys.test.ts`).
- **NFR-006** (non-régression) : mes tests ciblés passent ; la suite complète n'a pas été relancée ici.

## Constats

### Bloquant
Aucun.

### À corriger
- **C1, NFR-003 sans test par famille.** Seuls `contracts-panel.test.tsx` et `jurisdictions.test.tsx` exercent la réauthentification ; `operators`, `organizers` et `tag-keys` n'ont aucun test de ce cas dans l'UI. La garde est assurée par le relais (`route-write.test.ts`) et par `useWrite` commun, donc le risque est faible, mais le critère « un test par famille » n'est pas tenu à la lettre.
- **C2, matrice d'acceptation incomplète.** Elle ne porte que NFR-001 et NFR-002 en invariants ; NFR-003, NFR-004 et NFR-006 n'ont pas de ligne propre, et la preuve de i18n est étiquetée « NFR-004 » alors que la spécification la numérote NFR-005 (dérive de numérotation). NFR-004 (l'API seule juge) n'est prouvée que par les tests qui simulent le relais ; l'analyse (C1 de `analysis-report.md`) renvoyait à une démonstration avec un rôle sans droit lors des captures, qui n'est pas consignée dans `captures-14d/index.md`.

### Notes
- **N1** : OP-N256, relecture humaine des captures non faite (colonne vide) ; PLT-01 à refaire après redéploiement de l'API avec la mission J (OP-N244).
- **N2** : `last_error` des travaux de clé affiché tel quel (`tag-key-jobs.tsx:59`, OP-N257) ; le contrat ne garantit pas l'absence de contenu sensible.
- **N3** : retrait d'une clé `SHARED` proposé alors que l'API refuse en 409 (OP-N258) ; dialogues écrits à la main sans piège de focus (OP-N259). Consignés.
- **N4** : `nav-model.ts` ajoute `findParent` (une route sans entrée prend l'entrée du plus proche parent) : confort d'affichage seulement, sans effet de droit.

## Fichiers à faire relire par une personne (règle 4)
1. `apps/back-office/src/server/bff/operations.ts` et `validate.ts` (relais à 73 opérations, entier strict `key_index`).
2. `apps/back-office/src/features/tag-keys/` (`tag-key-requests.tsx`, `tag-key-jobs.tsx`, `tag-key-detail.tsx` : demandes de clé, rotation, retrait définitif, `last_error`) ; clés et cryptographie.
3. `apps/back-office/src/features/contracts/contract-form.tsx` et `src/features/jurisdictions/profile-form.tsx` / `profile-write.ts` (écritures à deux, contrats et législation).
4. `apps/back-office/src/features/organizers/create-organizer-dialog.tsx` et `operators/create-operator-dialog.tsx` (dialogues à la main, focus).
5. `apps/back-office/test/server/bff/operations-list.test.ts` et `validate-int.test.ts` (liste en dur qui garde le relais).
6. Captures `docs/maquettes-backoffice-v2/captures-14d/` (OP-N256).
