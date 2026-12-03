---
work_package_id: WP06
title: Documents normatifs et dette consignée
dependencies: [WP01, WP02, WP03, WP04, WP05]
requirement_refs:
- FR-008
- FR-009
- FR-011
- C-003
- C-006
- SC-005
- C-005
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
subtasks: [T023, T024, T025, T026]
phase: Phase 3 - Documents normatifs et consignation
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: [docs/passation-A/note-equipes.md]
execution_mode: code_change
model: sonnet
owned_files: [docs/sync_protocol.md, docs/SPECIFICATION.md, docs/POINTS_OUVERTS.md, docs/DECISIONS_ADR.md, PROMPTS-A-ENVOYER.md, PRD.md, docs/passation-A/note-equipes.md]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 : Documents normatifs et dette consignée

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §5 ; `<M>/spec.md` US5, FR-008, FR-009, FR-011, SC-005 ; `<M>/plan.md` (décisions, IC-06) ;
  `<M>/research.md` R-01, R-03, R-04 ; `<M>/data-model.md` (amendement par prestataire) ;
- `docs/SPECIFICATION-2.0-CIBLE.md` : **seulement** les passages sur la passerelle et le hors ligne (§1.2, §1.3,
  §2.1, §2.3, §9 « V1 sans passerelle », §9.7 ; repère-les par `grep -n -i "passerelle\|hors ligne"`) ;
- `docs/SPECIFICATION.md` : les sections correspondantes ;
- `docs/sync_protocol.md` : §5.4, §7.5, §8, §9, §11 cas 22 et 39 ;
- `docs/POINTS_OUVERTS.md` : OP-N100 à OP-N113 (l. ~82-95), un OP récent (OP-N215 à N217) comme modèle ;
  `docs/DECISIONS_ADR.md` : ADR-304, ADR-307 et un ADR récent comme modèle ;
- `PROMPTS-A-ENVOYER.md` « Mission A » (l. ~1032-1043) et les missions B à I qui suivent ; `PRD.md` : section de la
  refonte SPEC 2.0 (missions A à I) ;
- les comptes rendus et notes de lane de WP01 à WP05 (l'orchestrateur te donne leurs chemins ou les extraits utiles).

## Objective

Les documents normatifs disent la même chose que le code : V1 sans passerelle, autorité de débit toujours au central,
hors ligne des stands limité aux ventes et annulations, recharge en espèces hors ligne non permise. La dette et les
décisions de la mission sont consignées (règle 3 de `CLAUDE.md`).

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Dépend de WP01 à WP05 : `bash <R>/docs/passation-A/scripts/merge-deps.sh <lettre>` avant de commencer.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- **Seuls les passages de la passerelle et du hors ligne** de la SPEC 2.0 cible sont reportés (ADR-307, méthode
  commune) ; le reste de la 2.0 attend ses missions (B à I). Ne reporte rien sur les remboursements, les espèces à
  rendre, le guichet, le moyen « Autre », les droits du personnel (C-005).
- `sync_protocol.md` est au-dessus de la SPECIFICATION (priorité des sources) : il décrit ce que le code fait **après**
  cette mission. Les effets argent de la recharge hors ligne (cas 22, espèces à rendre) partent avec la mission B :
  ici, seulement « non permise en V1 », sans réécrire la mécanique d'argent.
- Une contradiction trouvée entre la SPEC 2.0 cible et le code livré se **signale** (compte rendu), sans choisir en
  silence.
- Lignes de 120 caractères au plus dans les `.md` (convention des documents existants : vérifie et suis-la).

## Subtask T023 — `sync_protocol.md`

- §5.4 et §7.5 : la recharge en espèces hors ligne n'est pas permise ; un `TOPUP_CASH` hors ligne dans un lot est
  rejeté `OFFLINE_NOT_ALLOWED` (détail `TOPUP_CASH`), sans écriture, les autres opérations du lot étant traitées.
- §8 : retirer la recharge en espèces des opérations hors ligne permises.
- §9 : marqué **V2** en tête (« Réservé à la V2 (SPEC 2.0, ADR-304) : en V1 la base refuse l'inscription d'une
  passerelle (CL070), l'API refuse la bascule (`422 GATEWAY_V2_ONLY`), les processus de la passerelle ne démarrent pas
  en production ») ; le texte de la V2 est gardé.
- §11 cas 22 et 39 : marqués non applicables en V1 (ou réécrits en refus), selon ce que dit la cible.
- Une ligne de suivi des changements si le document en tient une.

## Subtask T024 — `SPECIFICATION.md`

- Reporter les passages de la cible listés plus haut : périmètre (V1 sans passerelle), architecture (passerelle en
  V2), hors ligne (stands seulement, guichet, QR et app arrêtés pendant une coupure), §9.7. Adapter les renvois
  d'ADR à la numérotation de `main` (ADR 243 à 306, déjà renumérotés dans la cible).
- Mentionner l'interrupteur de test (ADR-308) là où la cible parle de la désactivation, sans en faire une fonction.

## Subtask T025 — ADR-308 et points ouverts

- **ADR-308** (forme des ADR récents : contexte, décision, conséquences, risque, condition de levée, mission qui le
  lève) : garde CL070 sur les trois enveloppes ; interrupteur `gateway_v2_switch` **par prestataire** (D1 du
  01/12/2026 et amendement du 02/12/2026 : raison, renforcement) ; ouvrable par le propriétaire de la base seul ;
  `422 GATEWAY_V2_ONLY` (D3) ; `cash_topup_offline` gardé et obsolète (D5) ; refus de démarrer ; job CI retiré (S3) et
  scan Trivy de l'image de la passerelle parti avec lui ; tests qui bornent l'écart (noms exacts des suites et cas de
  WP01, WP03, WP04).
- **OP-N218** : l'interrupteur est ouvrable par qui détient le compte propriétaire de la base de production ; risque
  accepté par le porteur le 01/12/2026 ; bloque la production : **non** (refus de démarrer en production gardé) ;
  levée : mission V2 de la passerelle (suppression de l'interrupteur ou garde de production en base) ; test de borne :
  cas « aucun rôle `cashless_*` n'écrit la table » de `tests_gateway_v2_guard.sql`.
- **OP-N219** : collision des SQLSTATE : CL065 à CL069 pris sur `main` (0097, 0101), CL070 pris par cette mission ;
  la SPEC 2.0 cible réserve CL066, CL067, CL068 à d'autres refus (ADR-298, 302, 305 après renumérotation) ; à régler
  par les missions B à H avant leurs migrations.
- **OP-N100 à OP-N113** : reclassés V2 (colonne de levée → « V2 de la passerelle (ADR-304) »), **non levés** ; une
  phrase en tête du bloc renvoie à ADR-308.
- Vérifie que ces numéros sont libres juste avant d'écrire (`grep`) ; sinon prends les suivants et dis-le.

## Subtask T026 — PROMPTS, PRD, note aux équipes

- `PROMPTS-A-ENVOYER.md`, mission A : cocher ce qui est fait, ajouter le report de dette (OP-N218 et la V2 de la
  passerelle ; OP-N219 pour les missions B à H : écrire la consigne dans **chacune** des entrées B à H concernées par
  un SQLSTATE).
- `PRD.md` : périmètre de la V1 sans passerelle (si ce n'est déjà écrit par l'étape 0), et la dette transmise.
- `docs/passation-A/note-equipes.md` (modèle : `docs/passation-12b-2/note-equipes.md`) : note aux équipes clientes sur
  les changements du contrat (opérations V2, `GATEWAY_V2_ONLY`, `cash_topup_offline` obsolète et toujours faux, job
  CI retiré) ; l'orchestrateur la fera envoyer **avant** la fusion (C-003).

## Validation

- SC-005 : `grep -n -i "passerelle\|recharge.*hors ligne\|TOPUP_CASH" docs/sync_protocol.md docs/SPECIFICATION.md`
  et relecture de chaque occurrence : aucune ne décrit une fonction V1. Colle le résultat résumé dans la note.
- Liens et numéros d'ADR/OP cohérents (`grep -n "ADR-308\|OP-N218\|OP-N219"` sur tout `docs/`).

## Definition of Done

- Six documents et la note commités ; aucun passage V1 de la passerelle ou de la recharge hors ligne ne subsiste.
- Compte rendu : contradictions trouvées entre la cible et le code ; liste des sections changées.

## Reviewer Guidance

- Refaire le `grep` de SC-005 et lire chaque occurrence.
- ADR-308 : risque, raison, mission qui le lève, condition de levée, tests de borne nommés et existants.
- Aucun passage hors périmètre de la mission A reporté depuis la cible.
