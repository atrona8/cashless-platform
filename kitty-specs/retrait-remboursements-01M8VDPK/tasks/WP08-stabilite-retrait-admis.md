---
work_package_id: WP08
title: Outil de stabilité - retrait admis
dependencies: []
requirement_refs:
- FR-013
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 7905df777aabd3fd9dc8d6a67fc03b9a2139913b
created_at: '2026-12-02T15:56:24.577227+00:00'
subtasks: [T038, T039, T040]
phase: Phase 3 - Contrat
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/contract-stability/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- tools/contract-stability/check.mjs
- tools/contract-stability/check.test.mjs
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 : Outil de stabilité - retrait admis

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles, mutations, fin d'implémentation : ne la recopie
pas), ce prompt, puis seulement :

- `<M>/interfaces.md` §5 (fait foi) ; `<M>/research.md` R-09 ; `<M>/contracts/api-changes.md` («
  Outillage » et la liste des retraits, pour savoir quelles formes le contrat réel demandera) ;
- `<M>/spec.md` FR-013, C-005 ;
- `tools/contract-stability/check.mjs` en entier (343 lignes : `diff`, `classify`, `loadPinned`,
  `parseArgs`) ; `tools/contract-stability/check.test.mjs` (modèle des cas : `candidate`,
  `expectRefused`, `runTool`) ; `tools/contract-stability/check-baseline-decision.mjs` (la règle «
  Décision du porteur » ne change pas) ;
- un extrait de `tools/contract-stability/contract-baseline.json` (formes `description`,
  `relaxation`, `enum-value`) ; `docs/DECISIONS_ADR.md` : forme des titres `## ADR-307 — …`.

## Objective

Aujourd'hui `classify()` refuse tout retrait et tout changement (« seul un ajout est admis »), et un
retrait au milieu d'un tableau (`enum`, `tags`, `required`) apparaît comme un `CHANGE` du tableau
entier, avec des indices qui glissent. La mission retire 13 opérations, 11 schémas, des champs et
des valeurs d'`enum` du contrat (ADR-307) : l'outil doit admettre **ces retraits, épinglés un par un
par empreinte et par décision, et eux seuls**. Tout retrait non déclaré reste refusé (code 2).

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane
  (`lanes.json`). Aucune dépendance : ce lot peut tourner dès le début, en parallèle de WP01 à WP03.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission
  retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- **Seulement `check.mjs` et `check.test.mjs`.** Ni `contract-baseline.json`, ni `openapi.yaml`
  (WP09). Les essais utilisent un fichier de référence **fabriqué dans un dossier temporaire**
  (option existante `--baseline-json`), jamais le vrai.
- **Garde affaiblie = écart de sécurité (règle 1).** Ce lot assouplit une garde : il ne le fait qu'à
  l'étroit, par entrée épinglée. Toute généralisation au-delà des formes ci-dessous (retrait par
  motif, par préfixe, sans empreinte, décision libre) est **interdite** : décris-la dans ton compte
  rendu, ne la code pas. Un renforcement (ex. refuser un `$ref` resté vers un schéma retiré) se
  fait, puis se signale.
- Les exports `canonical`, `sha256Hex`, `subtreeHash`, `classify`, `diff`, `EXIT_*` sont importés
  par `x-roles/apply.mjs` et par les tests : **signatures inchangées** (un paramètre facultatif en
  fin de liste est admis). Les 40 cas existants restent verts sans changement d'attente.
- Ordre des travaux : un test qui échoue avant le code (C-006), pour chaque refus.

## Subtask T038 — Forme « retrait admis » (`removal`)

- **Entrée** (tableau nouveau `admitted_removals` de `contract-baseline.json`, facultatif : absent =
  vide ; présent mais pas un tableau = panne code 1, comme `loadPinned` le fait pour les autres) :
  `{"pointer": "/paths/~1refund-requests", "kind": "removal", "sha256": "<empreinte>", "decision":
  "ADR-307"}`.
- **Empreinte** : `subtreeHash(sous-arbre de la RÉFÉRENCE au pointeur)` = SHA-256 hexadécimal de
  `canonical(sous-arbre)` (JSON sans espace, clés triées, `undefined` devenu `null`, encodé en
  UTF-8), le sous-arbre étant celui que `yaml.parse` donne pour la référence épinglée (jamais le
  texte YAML : l'ordre des clés et les commentaires ne comptent pas). **Documente cette
  sérialisation** dans l'en-tête de `check.mjs` (une phrase et un exemple d'une ligne) : WP09 et les
  relecteurs la recalculent à la main.
- **Règle** : un diff `REMOVE` est ADMIS si et seulement si (1) une entrée `removal` existe au
  **même pointeur exact** ; (2) `subtreeHash(d.before)` égale l'empreinte ; (3) `decision` désigne
  un ADR **présent** dans `docs/DECISIONS_ADR.md` (un titre `## ADR-<n> ` ; le chemin du fichier se
  règle par une option nouvelle `--adr-file`, défaut le fichier du dépôt, pour les essais) ; une
  décision vide, qui n'est pas de la forme `ADR-<n>`, ou dont le titre est absent : REFUSÉE. Sinon :
  REFUSÉE, avec une raison qui dit laquelle des trois conditions manque.
- Un retrait **plus large ou plus étroit** que l'entrée (pointeur parent ou enfant) est REFUSÉ :
  `diff` rapporte un sous-arbre retiré une seule fois, à sa racine, et la comparaison est au
  pointeur exact.
- La règle du haut de `classify` (« tableau `required` préexistant touché ») reste **absolue**, sauf
  pour la forme de T039 ci-dessous.
- **Aide en lecture seule** (renforcement, signalé) : option `--list-removals` : affiche en JSON,
  pour chaque retrait du candidat par rapport à la référence, `{pointer, kind, sha256}` sans
  `decision`, sans rien écrire ni rien admettre, code 0. WP09 s'en sert pour calculer les empreintes
  ; il compare ensuite la liste à `api-changes.md`, car l'aide ne dit pas ce qui est voulu.

## Subtask T039 — Retraits de valeurs de tableau, comparés par valeur

- **Entrée** : `{"pointer": "/components/schemas/TransactionType/enum", "kind": "enum-removal",
  "value": "WALLET_REFUND", "decision": "ADR-307"}` (une entrée **par valeur** ; pointeur du
  tableau, sans indice). `value` peut être une chaîne ou un objet JSON (cas de l'étiquette
  `Remboursements` dans `/tags`), comparé par `canonical`.
- **Règle** : quand `diff` signale, pour un même tableau, un `CHANGE` du tableau ou des `REMOVE`
  d'éléments en fin de tableau, l'outil calcule les valeurs retirées (différence de multiensembles,
  par `canonical`). Le tableau est ADMIS si et seulement si : chaque valeur retirée a son entrée
  `enum-removal` au pointeur du tableau avec une décision présente (même contrôle ADR qu'en T038) ;
  **aucune valeur n'est ajoutée** ; les valeurs restantes gardent leur **ordre** d'origine. Une
  valeur retirée sans entrée, une entrée sans retrait correspondant (inoffensive, mais inutile : ne
  l'invente pas en erreur), un ajout, un réordonnancement : REFUSÉE, le pointeur du tableau nommé.
- **`required`** : l'entrée `Wallet.refund` demande de retirer `refund` du `required` de `Wallet`
  (`api-changes.md`). Admets-le **seulement** si l'élément retiré est le nom d'une propriété dont le
  retrait est **lui-même admis** par une entrée `removal` de `.../properties/<nom>` du même schéma.
  Aucun autre retrait de `required` ne passe, et aucun `required` ne se **resserre** (un ajout au
  `required` garde son régime actuel). Règle portée par `interfaces.md` §5 (complété le
  02/12/2026) ; elle est encadrée, et un test la borne.
- Le décompte et l'ensemble des opérations `x-edge-available` (16) restent contrôlés : retirer une
  opération qui le porte reste REFUSÉ même si une entrée `removal` existe (aucune des 13 opérations
  ne le porte ; un test le prouve avec une des cinq routes `/edge/*`).
- Renforcement conseillé (se fait, puis se signale) : après les retraits admis, un `$ref` du
  candidat qui pointe vers un schéma ou un paramètre **absent** du candidat est REFUSÉ (`$ref`
  pendant).

## Subtask T040 — Tests de l'outil

Dans `check.test.mjs`, nouvelle série « WP08 retrait admis ». Chaque cas fabrique un candidat muté à
partir de la référence (`candidate(...)`), une référence épinglée **d'essai** avec ses
`admitted_removals` (empreintes calculées par `subtreeHash` sur la référence), un `--adr-file`
d'essai, et vérifie le code ET le pointeur nommé. Cas obligatoires (un test par ligne, avec sa
mutation) :

1. retrait admis d'une opération qui ne porte pas `x-edge-available` (par ex. une opération de
   `/payments`), avec entrée valide : code 0, ligne `ADMISE` ;
2. même retrait, **sans entrée** : code 2, pointeur nommé ;
3. entrée présente, **empreinte fausse** (un caractère changé) : code 2 ;
4. entrée présente, **décision absente** du fichier d'ADR d'essai, ou `"decision": "porteur"`, ou
   vide : code 2 ;
5. retrait **plus large** (le chemin entier alors que l'entrée vise une méthode) et **plus étroit**
   : code 2 ;
6. retrait admis + **ajout hors liste blanche** dans le même candidat : code 2 (le retrait ne
   dispense de rien) ;
7. `enum-removal` : valeur épinglée retirée au **milieu** d'un `enum` : code 0 ; une **autre**
   valeur retirée en plus : code 2 ; valeur retirée sans entrée : code 2 ; une valeur **ajoutée** en
   même temps : code 2 ; l'ordre des valeurs restantes changé : code 2 ;
8. étiquette de `/tags` retirée (valeur objet) avec entrée : code 0 ; sans entrée : code 2 ;
9. `required` : retrait de `refund` avec entrée `removal` de la propriété : code 0 ; retrait du même
   élément **sans** retrait admis de la propriété : code 2 ; retrait d'un autre élément de
   `required` : code 2 ;
10. retrait d'une opération `x-edge-available` avec entrée valide : code 2 (décompte) ;
11. `$ref` pendant après un retrait admis : code 2 ;
12. `--list-removals` : code 0, n'écrit rien, liste le pointeur et l'empreinte attendus
    (`subtreeHash`) ;
13. `admitted_removals` absent : les cas existants (T1 à T14, ADR-215...) passent sans changement.

**Mutations de l'outil** (fiche commune, au premier plan, sauvegarde puis `cmp`) : (a) comparaison
de l'empreinte neutralisée : le cas 3 rougit ; (b) contrôle de la décision neutralisé : le cas 4
rougit ; (c) `enum-removal` qui ignore `value` : le cas 7 rougit ; (d) `REMOVE` toujours admis : les
cas 2, 5, 10 rougissent ; (e) garde `required` ouverte à tout élément : le cas 9 rougit. Consigne
les cinq dans la note.

## Validation

- `node --test tools/contract-stability/check.test.mjs
  tools/contract-stability/check-baseline-decision.test.mjs
  tools/contract-stability/x-roles/x-roles.test.mjs` (aucune base nécessaire).
- `node tools/contract-stability/check.mjs` sur le dépôt **sans** `admitted_removals` : même verdict
  qu'avant le lot (le contrat du moment n'a aucun retrait).
- `npx prettier --check` et `npx eslint` sur les deux fichiers ; lignes de 100 caractères au plus.
- Aucune dépendance nouvelle (modules `node:` et `yaml` déjà présents).

## Definition of Done

- `check.mjs` admet les trois formes de retrait et elles seulement ; la sérialisation de l'empreinte
  est documentée dans son en-tête ; `--list-removals` et `--adr-file` documentés dans l'en-tête.
- `check.test.mjs` : treize cas et cinq mutations vérifiées ; anciens cas verts.
- Compte rendu : forme exacte retenue pour chaque entrée ; règle `required` (§5) ; garde
  assouplie (liste) ; **fichier à faire relire par une personne :
  `tools/contract-stability/check.mjs`** (garde de sécurité du contrat, l'agent qui l'a écrit ne
  vaut pas relecture indépendante).

## Reviewer Guidance

- **Tente de faire passer un retrait non déclaré** : retire une opération, un champ, une valeur
  d'`enum`, un élément de `required` sans entrée ; reprends une entrée valide en changeant le
  pointeur d'un cran, le sous-arbre d'un octet, la décision d'un chiffre ; cache un ajout dans le
  même candidat ; retire une opération `x-edge-available`. Tout doit sortir en code 2, pointeur
  nommé.
- Relis `classify` : aucune branche `REMOVE`/`CHANGE` n'admet sans entrée ; la garde `required` n'a
  qu'une porte étroite ; l'ordre des vérifications ne laisse pas un retrait admis court-circuiter le
  reste.
- Rejoue les cinq mutations de la note ; `git diff` : aucun autre fichier touché.
