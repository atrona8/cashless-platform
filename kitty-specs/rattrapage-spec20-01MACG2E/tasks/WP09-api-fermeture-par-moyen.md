---
work_package_id: WP09
title: Comptage et fermeture par moyen
dependencies:
- WP04
- WP08
requirement_refs:
- FR-110
- FR-111
- FR-112
- NFR-001
- C-001
- SC-002
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: c5c5a012fb90b00369af51b8b6c7a6430328593e
created_at: '2026-12-22T13:37:13.645350+00:00'
subtasks:
- T042
- T043
- T044
- T045
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP07 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/cash-sessions/
create_intent:
- apps/api/test/unit/builders/closing/cash-close-others.spec.ts
- apps/api/test/integration/cash-sessions/count-by-method.spec.ts
- apps/api/test/integration/cash-sessions/close-by-method.spec.ts
- apps/api/test/integration/cash-sessions/desk-debt-other.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/cash-sessions/**
- apps/api/src/ledger/builders/closing/cash.ts
- apps/api/test/integration/cash-sessions/**
- apps/api/test/unit/builders/closing/cash-close-others.spec.ts
role: implementer
---
# Work Package Prompt: WP09 : Comptage et fermeture par moyen

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §1.2, §1.4 (lignes de `CASH_CLOSE`), §1.5 ; `<M>/research/guichet.md` R-08, R-09 ; `<M>/contracts/contract-delta-guichet.md`
  (section « Modifiée ») et, dans `packages/contracts/openapi.yaml` de ta lane, `CashSession`, `CountRequest`, `closeCashSession` ;
- la note de lane de WP04 (signatures **réelles** de la table `cash_session_other_count`, de `cash_session_other_totals` et de
  la fonction qui écrit les déclarations) et celle de WP08 (où vit le code de compte `A-AUTRE-<suffixe>`) ;
- `apps/api/src/cash-sessions/cash-sessions.service.ts` (l. 98-126 `count`, l. 135-220 `close`, l. 161-168 `begin_cash_close`,
  l. 176-191 appel du moteur), `cash-sessions.dto.ts` (l. 10-50 `CashSessionRow`/`toDto`, l. 106-130 `parseCount`),
  `cash-session-read.service.ts` (l. 29-38 `SELECT`, l. 96-109 `get`), `cash-sessions.controller.ts` ;
- `apps/api/src/ledger/builders/closing/cash.ts` l. 12-47 (`buildCashClose`), `apps/api/src/ledger/builders/festival/lines.ts`
  (`push`, `balanced`) ; test unitaire modèle `apps/api/test/unit/builders/closing/closing-builders.spec.ts` ;
- `apps/api/src/cash-sessions/desk-debt.service.ts` l. 74-118, `cash-deposit-action.ts` l. 36-45 (messages de refus SQL) ;
- tests modèles : `apps/api/test/integration/cash-sessions/{close,blind-count,cash-deposit}.spec.ts`,
  `cash-session-fixtures.ts` (`seedCash` l. ~315, `ready` l. ~358), `test/integration/platform-conversion/desk-debt.spec.ts`
  (`fundTransit`, l. 156).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Le caissier déclare, à l'aveugle, ce qu'il a reçu pour chaque moyen « Autre » en même temps que ses espèces comptées. Le
superviseur ferme la session : la fermeture est refusée tant qu'un moyen utilisé n'a pas de déclaration, puis une seule
écriture `CASH_CLOSE` arrête espèces et moyens sur `A-TRANSIT`, l'écart total au payeur des écarts de caisse. La dette du
guichet lue par `getDeskDebt` compte les comptes « Autre ».

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP04 (base `0137`) et de WP08 (achat « Autre », code des
  comptes, codes d'erreur) : `merge-deps.sh <lettre>` d'abord, puis `reset-db` sur `cashless_wp07`.
- Travaille dans le worktree de la lane qui porte WP09 (`lanes.json` de la mission).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- `owned_files` seulement. `sqlstate-map.ts` et `language.ts` sont à WP08 : le code `OTHER_COUNT_MISSING` et le mapping de
  `CL096` y existent déjà quand tu commences ; ne les retouche pas.
- **Écriture des déclarations** : `cashless_app` n'a pas `INSERT` sur `cash_session_count` (`post-roles.sql:678`), et
  `interfaces-guichet.md` §1.2 ne nomme aucune fonction qui écrive `cash_session_other_count`. Lis la note de WP04 : si une fonction
  `DEFINER` d'écriture existe, appelle-la dans la transaction du comptage. **Si elle n'existe pas, arrête-toi sur ce point**
  (n'écris jamais un `INSERT` direct ni un droit de table), décris-le dans ta note comme point soumis à l'orchestrateur, et
  continue le reste (builder, fermeture, dette).
- **`cash_session_other_count` se rattache à un comptage** : `cash_session_count` a pour clé `(cash_session_id, count_no)`
  (`0036:121-131`) et non un `count_id` ; suis la forme réelle de WP04 et signale l'écart avec `interfaces-guichet.md` §1.2.
- Le contrat est celui de WP06 : suis `openapi.yaml` pour les noms (`other_totals`, `other_lines`), pas ce prompt.
- **`getDeskDebt` ne change pas de forme** (aucun champ ajouté dans `contract-delta.md`) : ne renvoie pas `in_other_accounts`.
  `outstanding` vient déjà de la vue refaite par WP04.
- Un montant déclaré pour un moyen **non utilisé** dans la session est accepté (surplus, comme les espèces) : le builder
  l'écrit en crédit du payeur des écarts. Dis-le dans la note : l'orchestrateur peut préférer le refuser.

## Subtask T042 : `countCashSession`, déclarations par moyen

- **But** : `parseCount` accepte `other_totals` (facultatif, tableau de `{ other_method, amount }`) ; `count()` écrit les
  déclarations avec le comptage ; la vue `AGENT` reste aveugle.
- Renvois : `cash-sessions.dto.ts:106-130` (refuse tout champ inconnu : ajoute `other_totals` à la liste, 422 sinon) ;
  `cash-sessions.service.ts:112-115` (`count_cash_session` rend `count_no`, à rattacher aux déclarations).
- Validation : `other_method` dans `WAVE|ORANGE_MONEY|CARD_TPE|BANK_TRANSFER|OTHER`, un seul élément par moyen (doublon : 422),
  `amount` entier sûr ≥ 0, pas de `-0` (comme `counted_amount`), au plus cinq éléments.
- `toDto` : `other_lines` suit le contrat : pour `AGENT`, **jamais** de théorique ni d'écart par moyen, y compris après un
  comptage ; les déclarations que le caissier a lui-même saisies sont rendues telles quelles (son propre dernier comptage) ;
  pour `MANAGER`, théorique, déclaré et écart par moyen **seulement** une fois la session fermée.
- Cas à tester (`count-by-method.spec.ts`) : comptage avec deux moyens ; comptage sans `other_totals` (comportement actuel,
  réponse inchangée) ; doublon, moyen inconnu, montant négatif, `1.5`, `-0` : 422 et rien d'écrit ; **aveugle** : la réponse
  du comptage, la lecture `getCashSession` du caissier et la liste n'exposent ni théorique ni écart par moyen ; un second
  comptage remplace le premier pour la fermeture (seul le **dernier** compte, `interfaces-guichet.md` §1.2) ; rejeu de la clé
  `<série>:<seq>` : même réponse, une seule écriture.
- Piège : ne calcule jamais le théorique d'un moyen dans le chemin `AGENT` (même pas pour le jeter) : A27 interdit de lire un
  solde de compte de caisse dans cette lecture.

## Subtask T043 : `closeCashSession`, CL096 et `CASH_CLOSE` par moyen

- **But** : fermeture refusée sans déclaration d'un moyen utilisé ; une seule transaction `CASH_CLOSE`.
- Renvois : `cash-sessions.service.ts:161-195` ; `builders/closing/cash.ts:21-47`.
- Service : après `begin_cash_close` (la base refuse déjà : `CL096`), lis `cash_session_other_totals($1)` (théorique par moyen)
  et les déclarations du dernier comptage, **sous le verrou de la session**. Contrôle d'API avant d'écrire, pour le bon code :
  moyen utilisé sans déclaration → `OTHER_COUNT_MISSING` (409) ; les contrôles existants (session non ouverte, aucun comptage, fermeur = compteur) gardent leur ordre. Payload du moteur :
  `{ cashDesk, counted, expected, others: [{ method, expected, declared }] }`.
- Builder `buildCashClose` : lignes `A-TRANSIT` +(compté + Σ déclarés) ; payeur des écarts +(théorique + Σ théoriques moyens −
  compté − Σ déclarés) (`L-OPE-PERTES` si `cash_diff_bearer = OPERATOR`, sinon `L-ORG-PERTES`, `closing/cash.ts:40-44`) ;
  `A-CAISSE-<série>` −théorique ; chaque `A-AUTRE-<suffixe>` −théorique du moyen (code importé de WP08, jamais recopié).
  Un payload sans `others` produit **exactement** les lignes d'aujourd'hui (tests existants verts sans retouche). `push` omet
  les lignes nulles ; aucune écriture si tout est nul (le garde `compté === 0 && théorique === 0` s'étend aux moyens).
  Clé d'idempotence `cash-close:<session>` inchangée.
- Audit `CASH_SESSION_CLOSED` : ajoute le théorique et le déclaré de chaque moyen (montants seulement).
- Cas à tester (`cash-close-others.spec.ts`, unitaire ; `close-by-method.spec.ts`, intégration) : espèces seules (lignes
  identiques à l'instantané actuel) ; espèces + Wave + TPE, compté = théorique : `A-TRANSIT` = compté + Σ déclarés, comptes
  « Autre » et caisse à 0, aucune anomalie ; manque sur un moyen, surplus sur un autre : un seul écart net au payeur, payeur
  `ORGANIZER` puis `OPERATOR` (événements A et B des fixtures) ; moyen utilisé sans déclaration : 409, **session toujours OPEN,
  aucune transaction** ; achat d'un moyen après le dernier comptage : refusé de même ; contre-passation d'un achat « Autre »
  avant la fermeture : théorique réduit d'autant ; fermeture par le caissier compteur : 403 comme aujourd'hui ; `CLOSING` :
  la fermeture reste permise ; **NFR-001** : après chaque parcours, équilibre du journal, soldes en cache, comptes chauds,
  `issuance_coverage` à 0 (aides de `platform-fixtures.ts` de la mission J).
- Piège : l'écart se calcule sur le **total** ; ne le répartis pas par moyen sur le payeur (une ligne unique, `interfaces-guichet.md` §1.4).

## Subtask T044 : dette du guichet, lecture et message du dépôt

- **But** : la dette lue et le refus du dépôt disent la même chose que la base.
- Renvois : `desk-debt.service.ts:98-118` (la requête lit `desk_debt` : `outstanding` inclut déjà `A-AUTRE-*` après WP04, ne
  change donc que si une colonne manquait : vérifie par le test) ; `cash-deposit-action.ts:39` : le texte de `CL007`
  devient « Dépôt supérieur à la dette arrêtée du guichet. » (R-09). Aucun test existant n'asserte l'ancien texte.
- Cas à tester (`desk-debt-other.spec.ts`) : après la fermeture d'une session à espèces et un moyen, `getDeskDebt.outstanding` =
  compté + déclaré ; un événement avec une dette « Autre » **non fermée** refuse `SETTLING` (`DESK_DEBT_OPEN`, `CL019`) ;
  dépôt `CASH_DEPOSIT` de la totalité (deux personnes) accepté, d'un franc de plus : demande `FAILED` avec le nouveau texte ;
  deux dépôts simultanés dont la somme dépasse : un seul passe (modèle `cash-deposit.spec.ts:238`) ; droits du dépôt **inchangés**
  (le test existant de bornage des rôles reste vert) ; `LEGACY` : dette à 0, forme inchangée.

## Subtask T045 : tests

- Écrits avant le code et vus échouer ; ceux des sous-tâches ci-dessus sont les tests de ce lot. Garde en plus les suites
  existantes vertes **sans changement d'attente** : `close.spec.ts`, `blind-count.spec.ts`, `open-count.spec.ts`, `read.spec.ts`,
  `close-concurrency.spec.ts`, `cash-deposit.spec.ts`, `platform-conversion/desk-debt.spec.ts`, `unit/builders/closing`.

## Validation (base `cashless_wp07`)

- Jest ciblé : `test/integration/cash-sessions`, `test/integration/platform-conversion/desk-debt.spec.ts`,
  `test/unit/builders`, `test/unit/status-matrix.spec.ts`.
- **Mutations**, une par contrôle : refus `OTHER_COUNT_MISSING` retiré (la base `CL096` doit alors le refuser : constate
  laquelle des deux gardes rougit) ; somme des déclarés retirée de `A-TRANSIT` ; ligne `A-AUTRE` retirée ; écart calculé sur les
  espèces seules ; vue `AGENT` qui rend l'écart ; seul le premier comptage retenu ; texte du dépôt rétabli.

## Definition of Done

- Code et tests commités ; `eslint`, `prettier --check`, `tsc` verts sur tes fichiers ; retouches hors carte listées.
- Compte rendu : fichier à faire relire par une personne : `closing/cash.ts` (écriture d'argent) ; point d'écriture des
  déclarations (voir périmètre) ; montant déclaré d'un moyen inutilisé.

## Risques et points de sécurité

- Le caissier voit son propre total déclaré, jamais le théorique : une réponse qui trahit le théorique (même par un code
  d'erreur différent selon l'écart) fait échouer la revue.
- Le superviseur ne doit pas être le caissier compteur : le contrôle `counted_by` existant couvre aussi les déclarations
  (elles sont rattachées à un comptage).
- La dette « Autre » doit rester arrêtée avant `SETTLING` : ne retire aucune condition.

## Ce que le relecteur doit tenter de casser

Fermer sans déclarer un moyen utilisé (API et base), déclarer après la fermeture, fermer avec un moyen déclaré mais jamais
acheté ; lire le théorique d'un moyen avec le jeton du caissier (réponse, liste, erreur, audit) ; un `CASH_CLOSE` dont
`A-TRANSIT` ne vaut pas compté + déclarés, ou qui laisse un solde sur `A-CAISSE-*` ou `A-AUTRE-*` ; un écart imputé au mauvais
payeur ; une fermeture sans écriture alors qu'un moyen a un solde ; un dépôt au-delà de la dette ou par un rôle non prévu ;
`SETTLING` accepté avec une dette « Autre » ; une fermeture rejouée deux fois qui écrit deux fois ; un payload sans `others`
qui change une ligne d'un test existant.
