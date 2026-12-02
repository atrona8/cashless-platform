---
work_package_id: WP10
title: Documents normatifs, note aux équipes, consignation
dependencies:
- WP03
- WP09
requirement_refs:
- FR-014
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/retrait-remboursements. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/retrait-remboursements unless the human explicitly redirects the
  landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 4373e34d17f6e750ac55e644f3ec8bede376b405
created_at: '2026-12-02T19:10:56.603720+00:00'
subtasks: [T046, T047, T048, T049]
phase: Phase 4 - Documents
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent:
- docs/passation-B/note-equipes.md
execution_mode: code_change
model: sonnet
owned_files:
- docs/SPECIFICATION.md
- docs/POINTS_OUVERTS.md
- docs/DECISIONS_ADR.md
- docs/passation-B/note-equipes.md
- PROMPTS-A-ENVOYER.md
- PRD.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP10 : Documents normatifs, note aux équipes, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (ne la recopie pas), ce prompt, puis seulement :

- `<M>/spec.md` US6, FR-014, SC-001 ; `<M>/plan.md` (décisions D1 à D4, IC-08, « Fichiers à faire
  relire ») ; `<M>/contracts/api-changes.md` (le tableau des opérations et leurs remplacements) ;
  `<M>/data-model.md` ;
- `docs/SPECIFICATION-2.0-CIBLE.md` : **seulement** les passages de B : §2 (« pas de remboursement
  »), §6.5 règle 3, §7.9, §12.1, §12.2, §14.4 (repère-les par `grep -n`) ;
  `docs/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2 (méthode commune) ;
- `docs/POINTS_OUVERTS.md` : § 19 (OP-N222, OP-N223, l. ~3990-4040), OP-N155 (l. 145 et 2732), 9c
  (OP-N173 à OP-N184, l. 163-174 et 3211-3270) ; `docs/DECISIONS_ADR.md` : ADR-307, ADR-309 (l.
  ~5245) ;
- `PROMPTS-A-ENVOYER.md` : « Mission B » (l. ~1058), D (l. ~1113), H (l. ~1181) ; `PRD.md` l.
  ~655-690 ;
- modèles de forme : `docs/passation-A/note-equipes.md` et la mission A
  (`kitty-specs/passerelle-v2-01M8S54V/tasks/WP06-documents-normatifs.md`).
- **Ce qui a été réellement livré** : les comptes rendus et notes des lots WP01 à WP09. Lis le `git
  log --format=%B` des branches de lane de la mission (`git branch --list
  '*retrait-remboursements*'`), les notes de `move-task` (journal d'événements de la mission,
  `status.events.jsonl` dans `<M>`), le paragraphe « Consignes issues de l'analyse » de la fiche, et
  les extraits que l'orchestrateur te donne. **Ne consigne que ce qui existe** : un test cité a un
  nom réel (`grep`), un commit a un hachage réel.

## Objective

Les documents normatifs disent la même chose que le code livré : plus aucun remboursement de solde,
casse définitive, guichet de retour, cycle sans fenêtre de remboursement, recharge refusée au
plafond. Les équipes clientes ont la liste complète de ce qui disparaît (SC-001). La dette de
sécurité de la mission est consignée avec ses tests de borne et reportée aux missions qui en
héritent (règle 3 et 4 de `CLAUDE.md`).

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane.
- Dépend de WP03 et WP09 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>` avant de
  commencer.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission
  retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- **Seuls les passages de B** de la SPEC 2.0 cible sont reportés (ADR-307, méthode commune). Rien
  sur l'activation et la caution de mode D, le moyen « Autre » et la recharge (C), les modes par
  pays et le grand livre de l'app (H). Une contradiction trouvée entre la cible et le code livré :
  **signale-la** (compte rendu), ne choisis pas en silence (priorité des sources : tests > SQL,
  contrat > SPECIFICATION > PRD).
- Lignes de 120 caractères au plus dans les `.md` (convention des documents : vérifie).
- **Hors carte** : `docs/01` à `docs/09` et `docs/06-docs-status.md` (documentation transverse) : le
  déclencheur de `spec-kitty-docs-maintain` revient à l'orchestrateur après la revue ; ne les touche
  pas.
- La note est `docs/passation-B/note-equipes.md`, comme la mission A (plan aligné le 02/12/2026).
- Vérifie chaque numéro d'OP et d'ADR par `grep` avant de l'écrire ; ne réutilise aucun numéro pris.

## Subtask T046 — `SPECIFICATION.md` : passages 2.0 de la mission

- Reporte, section par section, le texte de la cible pour : **§2** (aucun remboursement de solde ;
  le reste non dépensé est de la casse définitive, décision du directeur), **§6.5 règle 3** (réseau
  limité : pas de retrait), **§7.9** (guichet de retour : caution rendue, crédits offerts expirés,
  solde payé en casse, restitution à solde nul), **§12.1** (cycle `… SETTLING → CLOSED`, casse en
  première étape du règlement, plus de fenêtre de remboursement), **§12.2** (listes et contrôles),
  **§14.4** (lignes de B). Recharge au guichet : refus au plafond, rien d'écrit, pas de découpage
  (`422 WALLET_LIMIT_EXCEEDED`).
- Retire de `SPECIFICATION.md` les passages des missions **9a, 9b (partie tardive) et 9c** :
  demandes de remboursement, approbation, réclamation tardive, régularisation tardive, rendu
  partiel, espèces à rendre, frais de remboursement. `grep -n -i
  "remboursement\|refund\|tardi\|espèces à rendre\|REFUND_WINDOW"` avant et après ; chaque
  occurrence restante est soit la **caution**, soit une mention historique datée.
- Adapte les renvois d'ADR à la numérotation de `main` ; mentionne ADR-309 là où la cible parle de
  la garde sur l'historique en base. Aucune règle V1 retirée ne doit subsister (SC-001 côté texte).

## Subtask T047 — Note aux équipes clientes (`docs/passation-B/note-equipes.md`, nouveau)

Modèle : `docs/passation-A/note-equipes.md`. Date du jour, ADR-307 et ADR-309, « **à envoyer avant
la fusion de la mission** ». Contenu :

1. **Tableau des opérations retirées** : les 13 de `api-changes.md`, dans l'ordre, avec méthode,
   chemin, opération, remplacement (« aucun », ou le remplacement écrit dans `api-changes.md`).
   Recompte-les contre la sortie de WP09 : `git diff main -- packages/contracts/openapi.yaml | grep
   "^-.*operationId"` ; **13 et la même liste**, sinon signale l'écart (SC-001, no-op : non).
2. **Schémas, champs, valeurs et réglages retirés** : les 11 schémas ; tableau « champ ou valeur,
   schéma, remplacement ou aucun » repris de `api-changes.md` (dont `Wallet.refund`,
   `settle_balance`, `balance_refund_transaction_id`, `REFUND_WINDOW`, `refund_deadline`,
   `ProblemCode` retirés, `ApprovalAction`, `Anomaly.kind`, réglages `refund_policy` et
   `cash_partial_refund_allowed`).
3. **Comportements nouveaux** (vérifie chacun dans le code ou les tests livrés, cite le test) :
   recharge au guichet au-delà du plafond : `422 WALLET_LIMIT_EXCEEDED`, rien d'écrit ; pile au
   plafond : acceptée ; `releaseMedia` : rend la caution seulement, passe le solde payé en casse,
   ordre caution, crédits offerts, casse, restitution ; **routes retirées : `404`** (vérifie ce que
   l'API répond réellement à une route inconnue et écris cela) ; contestation sur grand livre
   verrouillé : webhook gardé, aucune écriture (OP-N222) ; un événement ne passe plus par
   `REFUND_WINDOW`.
4. **Par équipe** : app festivalier (retirer écrans et appels de remboursement, `refund` de `GET
   /me/wallets`, régénérer le client), back-office (demandes, approbations, rendu partiel, espèces à
   rendre, réglages), terminal (guichet : plus de découpage ni d'espèces dues). Les routes
   `/customer-auth` (OTP de connexion) et la caution ne changent pas.
5. **À faire relire par une personne** (règle 4) : la liste exacte de la fin de `<M>/plan.md` («
   Fichiers à faire relire ») complétée par ce que les comptes rendus des lots ont ajouté (`0104`,
   `0105`, `post-roles.sql`, `contract-baseline.json`, `check.mjs`...).

## Subtask T048 — Points ouverts

- **OP-N222 et OP-N223** (§ 19) : complète chaque fiche avec ce qui est livré : noms **réels** des
  tests de borne (suite pgTAP, cas, fichier Jest), hachages des commits, résultat. Le paragraphe
  d'intro (« les tests de borne sont écrits par les lots… ») est remplacé par la date de
  consignation. OP-N222 reste « bloque la production : oui, tant que H n'est pas livrée » ; OP-N223
  « non ».
- **OP-N155** (IBAN `refund_request` `NOT VALID`) : la table `refund_request` est supprimée.
  **Vérifie le second volet** : la `CHECK` de `payout` existe-t-elle encore, toujours `NOT VALID` ?
  Oui : n'écris pas « levé » en entier ; écris « levé pour `refund_request` (table supprimée par
  `0105`) ; reste le volet `payout` » et **signale-le** (l'orchestrateur tranche). Non : « levé »,
  avec la raison.
- **9c, OP-N173 à OP-N184** : un par un (`grep -n "OP-N17[3-9]\|OP-N18[0-4]"`), colonne de levée : «
  Sans objet (mission B : domaine retiré, ADR-309) » avec **une phrase de raison propre à chaque
  point** (ex. N174 : les espèces dues n'existent plus). Exception : OP-N184 (lignes de plus de 100
  caractères) est déjà levé et sans lien avec le domaine : laisse-le tel quel. Ne supprime aucune
  ligne ; le détail en bas de fichier (§ 3211-3270) reçoit une phrase de tête « Domaine retiré par
  la mission B ».
- **9a et 9b** : `grep -n -i "refund\|remboursement\|tardi\|late\|cash_due\|espèces dues"` sur le
  fichier ; pour chaque OP qui concerne un domaine retiré (candidats : OP-N123 à N130, N138 à N147,
  N200, N201 ; **lis-les, ne te fie pas à cette liste**), classe « sans objet (mission B) » avec la
  raison, ou laisse-le ouvert si le point survit à B (caution, relevés, paiements) en le disant.
  Fais la liste dans le compte rendu.
- **Règle 4** : liste les écarts de sécurité ouverts à la fin de la mission : OP-N222 et OP-N223,
  plus ce que les comptes rendus des lots ont déclaré. Un écart déclaré dans un compte rendu et
  absent d'ici : tu le **ajoutes** (numéro libre, forme des fiches du § 19) et tu le signales. Un
  écart que tu trouves non consigné nulle part : constat bloquant, tu le dis en tête de ton compte
  rendu.

## Subtask T049 — ADR-309, PROMPTS, PRD

- **ADR-309** : ajoute un paragraphe « **Livré** » (la forme des ADR récents) : ce qui est livré par
  lot (`0104`, `0105`, scénario, serveur, contrat, outil de stabilité), les tests de borne par nom,
  ce qui a changé par rapport au plan (écarts annoncés dans les comptes rendus, y compris la forme
  `required` de l'outil de stabilité), les fichiers à faire relire. Garde « Statut : Acceptée ».
  Dans le tableau de tête de `DECISIONS_ADR.md`, ajuste le statut d'ADR-233 et ADR-234 : « Acceptée
  ; retirée par la mission B (ADR-307, ADR-309) » ; même ajustement pour tout ADR dont **toute** la
  décision a disparu (vérifie un par un ceux que cite la § « Références » d'ADR-309 : ne marque pas
  ceux dont la caution ou les relevés survivent).
- **`PROMPTS-A-ENVOYER.md`**, mission B : coche ce qui est fait (`tasks`, `next`) avec la date ;
  **ne coche pas** `review`, `accept`, `consolidate` (non faits) ; ajoute en tête une ligne « Livrée
  le <date> : lots WP01 à WP10 (ADR-309), revue post-fusion à faire ». **Vérifie les reports** :
  mission D (l. ~1117, casse en tête du règlement, `RETIRED` après elle, guichet réduit aux
  cautions) et mission H (l. ~1185, OP-N222, bloque la production) sont présents et exacts ;
  complète-les s'il manque le test de borne à lever ; mission C : ajoute, si absent, que
  `createCashTopup` hérite du refus `422 WALLET_LIMIT_EXCEEDED` et du retrait du découpage ; V2 de
  la passerelle : OP-N223.
- **`PRD.md`** : l'entrée B (l. ~661) passe en « livrée » avec la même date, l'état réel du
  périmètre (aucun remboursement de solde, casse définitive, guichet de retour, recharge au
  plafond), la dette transmise (OP-N222 vers H, OP-N223 vers la V2 de la passerelle) ; vérifie que
  le périmètre ne décrit plus aucun remboursement de solde ailleurs dans le fichier (`grep -n -i
  "remboursement"`).

## Validation

- `grep -n "ADR-309\|OP-N222\|OP-N223" PROMPTS-A-ENVOYER.md PRD.md docs/POINTS_OUVERTS.md
  docs/DECISIONS_ADR.md docs/SPECIFICATION.md docs/passation-B/note-equipes.md` : numéros cohérents,
  tests cités existants (`grep` de chaque nom de test dans le dépôt).
- `grep -n -i "WALLET_REFUND\|REFUND_WINDOW\|refund_request\|settle_balance" docs/SPECIFICATION.md`
  : seulement des mentions historiques datées. SC-001 : chaque opération retirée du contrat est dans
  la note.
- Aucune ligne de plus de 120 caractères dans les six fichiers modifiés (hors tableaux déjà longs) ;
  aucune ligne supprimée de `POINTS_OUVERTS.md` (`git diff --stat` : ajouts et modifications).

## Definition of Done

- Quatre documents, PROMPTS, PRD et la note commités ; OP-N222 et OP-N223 complétés avec des tests
  réels ; OP-N155, 9a, 9b, 9c reclassés avec raison ; ADR-309 complété.
- Compte rendu : contradictions entre la cible et le code ; liste des OP reclassés ; écarts de
  sécurité ouverts ; doute OP-N155 ; sections de `SPECIFICATION.md` changées ; fichiers à faire
  relire.

## Reviewer Guidance

- Refais les `grep` de la validation et lis chaque occurrence. Compare la note à `git diff main --
  packages/contracts/openapi.yaml` : 13 opérations, aucune oubliée.
- ADR-309 et OP-N222/N223 : risque, raison, mission qui lève, condition de levée, tests de borne
  nommés et **existants** (lance-les : ce sont des tests des lots précédents).
- Cherche un écart de sécurité absent des documents : constat bloquant. Aucun passage hors B
  reporté.
