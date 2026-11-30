---
work_package_id: WP05
title: 'Contrat : `503 SERVICE_UNAVAILABLE` sur `enrollDevice` et `refreshDeviceToken` (D5)'
dependencies: []
requirement_refs:
- FR-009
- C-001
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: a960580c1c3c4be0937fd7a1688233839bc2bc5b
created_at: '2026-11-30T11:38:46.570076+00:00'
subtasks: [T021, T022, T023]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/unit/contracts/device-keys-503.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- packages/contracts/dart/lib/**
- tools/contract-stability/contract-baseline.json
- apps/api/test/unit/contracts/device-keys-503.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Contrat : `503 SERVICE_UNAVAILABLE` sur l'enrôlement et le renouvellement (D5)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`) :

- `<M>/interfaces.md` §7 (fait foi) ; `<M>/contracts/ports.md` § « Contrat d'API (D5) » ; `<M>/plan.md` D5 ;
- `packages/contracts/openapi.yaml` : `enrollDevice` l. 294-370 (réponses l. 359-385 environ), `refreshDeviceToken`
  l. 412-480 (la réponse `409` est locale, `'403'` finit le bloc), composant `ServiceUnavailable` l. 13442-13452 ;
  forme à imiter : `'503': $ref: '#/components/responses/ServiceUnavailable'` (l. 11139 et l. 2144) ;
- `packages/contracts/package.json` (scripts `generate`, `generate:dart`, `check`) ;
- `tools/contract-stability/check.mjs` (en-tête : codes de sortie), `check-baseline-decision.mjs`,
  `contract-baseline.json` (entrée `kind: "response"` de `revokeKycVerification`, `kind: "content"` de la 12b-1) ;
- modèle de test de gel : `apps/api/test/unit/contracts/receive-psp-webhook-12b1.spec.ts` (empreinte canonique).

## Objective

Ajout rétrocompatible au contrat partagé, décidé par le porteur le 30/11/2026 (D5, C-001) : la réponse `'503'`
(`SERVICE_UNAVAILABLE`, réessayer) sur `enrollDevice` et `refreshDeviceToken`. **Rien d'autre ne change** : ni
description, ni schéma, ni `x-roles`, ni l'autre opération. C'est l'engagement de l'API envers l'app terminal (équipe
déléguée) : WP03 et WP04 répondent déjà 503 quand les clés sont indisponibles (FR-009).

Dépendances : aucune. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` (une lane par lot, ou lane partagée selon le calcul) ; WP05 n'a aucune dépendance, donc pas de
`merge-deps.sh`. Ne change pas de branche et n'écris jamais dans le checkout principal.

## Subtasks

### T021 — `openapi.yaml` : deux réponses `'503'`

1. Dans `enrollDevice` (après la dernière réponse existante du bloc `responses`, par ordre croissant des codes) et dans
   `refreshDeviceToken` : ajoute exactement
   ```yaml
   '503':
     $ref: '#/components/responses/ServiceUnavailable'
   ```
   avec l'indentation voisine. Ne crée pas de composant : `ServiceUnavailable` existe (en-têtes `X-Request-Id` et
   `Retry-After`, corps `application/problem+json`).
2. **N'édite aucune description.** Le texte de `ServiceUnavailable` parle de « MÊME clé » (d'idempotence) : il est
   imprécis pour ces deux routes (ni l'une ni l'autre n'a d'`Idempotency-Key`) mais le modifier changerait un composant
   partagé par des dizaines d'opérations (C-001 l'interdit). Consigne l'imprécision dans la note de lane : c'est un
   point ouvert pour WP08 (la note aux équipes dit ce que « réessayer » veut dire ici : reprendre le même code
   d'enrôlement, ou le même jeton de renouvellement avec un nouveau nonce, voir `interfaces.md` §6).
3. Vérifie que `ProblemCode` décrit déjà `SERVICE_UNAVAILABLE` (503) : oui, aucune énumération à toucher.

### T022 — Types générés (TS, Dart) et `contract-baseline.json`

1. Régénère par les **scripts du paquet**, jamais à la main : `npm run generate -w @cashless/contracts`, puis
   `npm run generate:dart -w @cashless/contracts`. Sans SDK Dart local le script sort 0 en le disant : écris-le dans la
   note (la CI l'exige). Diff attendu : `generated/openapi.ts` (réponses des deux opérations) et `dart/lib/**` pour les
   seules réponses 503 si le générateur en produit. **Si le diff touche autre chose, arrête-toi** : c'est un effet de
   version d'outil, signale-le, ne le valide pas. `problem-codes.ts` et `problem-statuses.ts` ne doivent pas bouger.
2. `node tools/contract-stability/check.mjs` : les deux pointeurs
   `/paths/~1device-enrollments/post/responses/503` et `/paths/~1device-tokens~1refresh/post/responses/503` sont
   refusés tant qu'ils ne sont pas admis (code 2, pointeurs nommés).
3. Inscris-les dans `admitted_additions` de `contract-baseline.json`, **sur le modèle exact** de l'entrée
   `/paths/~1kyc-verifications~1{kyc_verification_id}~1revoke/post/responses/422` : `{ "pointer", "kind": "response",
   "sha256" }`, l'empreinte étant celle que `check.mjs` calcule (lis comment il la calcule ; ne la devine pas : fais
   afficher la valeur attendue ou calcule-la avec la même fonction). Deux entrées, pas une de plus, aucune plus large.
4. Complète le champ `_comment` du fichier par une phrase sur le modèle des précédentes : « Mission 12b-2 (autorité
   des terminaux et signataire des jetons sur AWS KMS), décision du porteur du 30/11/2026 (D5, ADR-241) : réponse 503
   facultative de enrollDevice et de refreshDeviceToken. Aucune description existante modifiée. » Le numéro d'ADR est
   celui que WP08 doit écrire (dernier ADR existant : ADR-240, donc **ADR-241**). Si WP08 en retient un autre, il
   corrigera la phrase : ce fichier est dans sa liste de relecture humaine.
5. `node tools/contract-stability/check.mjs` doit sortir 0. Puis
   `node --test tools/contract-stability/check.test.mjs tools/contract-stability/check-baseline-decision.test.mjs tools/contract-stability/x-roles/x-roles.test.mjs`
   (ou `npm run check:stability` à la racine) reste vert.

**Garde `check-baseline-decision.mjs`, à connaître (et à dire à WP08 dans la note de lane).** Le contrôle compare
`contract-baseline.json` à celui de `main` ; s'il diffère, il exige une ligne qui correspond à
`Décision du porteur : <date jj/mm/aaaa ou aaaa-mm-jj> ADR-<n>` **dans le dernier commit qui touche le fichier ou
n'importe où dans `docs/DECISIONS_ADR.md`** (première occurrence trouvée). Or `DECISIONS_ADR.md` contient déjà une telle
ligne (ADR-237, 26/11/2026) : le contrôle passera donc **même sans la ligne du 30/11**. Ce n'est pas une preuve de la
décision D5. Deux conséquences :
- ton commit peut porter la ligne `Décision du porteur : 30/11/2026 ADR-241` dans son message (le contrôle la lit
  d'abord) : fais-le, avec ce numéro ;
- WP08 écrit la même ligne seule sur sa ligne dans l'ADR de D1 à D5, et la cite dans un test (modèle
  `consignation.spec.ts` ligne 217 pour ADR-237).

### T023 — Test de l'ajout et contrôle de stabilité

`apps/api/test/unit/contracts/device-keys-503.spec.ts`, sur le modèle de `receive-psp-webhook-12b1.spec.ts` :
1. charge `openapi.yaml` (`yaml`) ; vérifie que `enrollDevice` et `refreshDeviceToken` déclarent `'503'` par
   `$ref: '#/components/responses/ServiceUnavailable'`, et que les deux ont encore toutes leurs réponses d'avant
   (`201`/`200`, `400`, `401`, `403`, `409`, `422`, `429` selon l'opération : lis la liste dans le contrat, ne la devine pas) ;
2. **empreinte figée** : SHA-256 de la forme canonique du contrat de `main` (`e47fd7d8`) privé des deux `'503'`,
   comparée à celle du contrat courant privé de ces deux réponses. Le test échoue si autre chose a changé (description,
   schéma, autre opération). Calcule la constante en retirant les deux clés du contrat de `main`
   (`git show e47fd7d8:packages/contracts/openapi.yaml`), puis colle-la dans le test avec un commentaire qui donne la
   base ;
3. `x-roles` des deux opérations inchangé (`[PUBLIC]` et `[DEVICE]`) ; aucune autre opération n'a gagné de `503` par
   cette mission (compte des `503` du contrat = compte de `main` + 2).

**Mutations à jouer et noter** (retiré, test rouge, remis) :
- retirer le `503` de `refreshDeviceToken` : le test 1 échoue ;
- modifier d'un caractère la description de `enrollDevice` : le test 2 échoue ;
- ajouter un `503` à une troisième opération : le test 3 échoue ;
- retirer une entrée de `contract-baseline.json` : `check.mjs` sort 2 en nommant le pointeur.

## Definition of Done

- Les trois sous-tâches faites ; fichiers limités aux `owned_files` (aucun autre chemin) ;
- `node tools/contract-stability/check.mjs` sort 0 ; les trois tests `tools/contract-stability/*.test.mjs` verts ;
  `npm run check -w @cashless/contracts` vert (ou Dart non vérifié, dit dans la note) ;
- `device-keys-503.spec.ts` vert avec `npx jest apps/api/test/unit/contracts/device-keys-503.spec.ts` (aucune base ni
  réseau requis) ; `contract-additions-9b.spec.ts` et `receive-psp-webhook-12b1.spec.ts` encore verts ;
- chaque contrôle ajouté a sa mutation notée ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres sur le test (les fichiers générés ne se reformatent pas à la
  main) ;
- note de lane : retouches hors carte (aucune attendue), écarts (aucun : l'ajout ne change aucun droit), imprécision du
  texte de `ServiceUnavailable`, ligne de décision à écrire par WP08, **`contract-baseline.json` à faire relire par une
  personne** (règle 4).

## Risks

- Une régénération qui réécrit des milliers de lignes (version d'outil) : diff à borner aux deux réponses, sinon
  arrêt.
- Une entrée de base trop large qui admettrait d'autres ajouts : un pointeur exact et une empreinte par entrée.
- Confondre « l'API répond 503 » (WP03 et WP04) et « le contrat le déclare » : ici, seul le contrat change.

## Reviewer Guidance

À casser : une autre opération modifiée ; une description touchée ; une entrée de base sans empreinte ou trop large ;
types générés non régénérés ou régénérés avec autre chose ; `x-roles` perdu ; la ligne « Décision du porteur :
30/11/2026 » absente de la note de lane ; un `503` déclaré avec un schéma local au lieu de la référence commune.
Relancer : `check.mjs`, `check-baseline-decision.mjs`, `x-roles.test.mjs`, `contract-additions-9b.spec.ts`,
`receive-psp-webhook-12b1.spec.ts`.

## Retouches hors carte permises

Seulement les retouches de compilation imposées par un changement de signature d'un lot antérieur (`interfaces.md`
§1), nommées dans la note de lane. Tout autre besoin : signale-le, ne le code pas.

## Points ouverts pour l'orchestrateur

- Le texte de `components/responses/ServiceUnavailable` (« réessayer avec la MÊME clé ») ne s'applique pas à ces deux
  routes ; non modifié (C-001). À dire dans la note aux équipes (WP08).
- `check-baseline-decision.mjs` lit la première ligne « Décision du porteur » trouvée dans tout `DECISIONS_ADR.md` :
  la ligne d'ADR-237 suffit déjà. La preuve de la décision du 30/11 repose donc sur un test de WP08, pas sur ce contrôle.

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- Le commit qui touche `contract-baseline.json` porte la ligne `Décision du porteur : 30/11/2026 ADR-241`. Le script la lit d'abord dans le dernier commit du fichier. WP08 écrira l'ADR-241.
- La faiblesse du script (n'importe quelle ligne de `DECISIONS_ADR.md` suffit) est antérieure à la mission : WP08 la note, ce lot n'y touche pas.
- Le texte « réessayer avec la même clé » de `ServiceUnavailable` : laisse-le, et décris dans la description de chaque opération que l'on réessaie l'enrôlement avec le même code, ou le renouvellement avec un nouveau nonce. WP08 le reprend dans la note aux équipes.
