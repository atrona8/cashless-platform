---
work_package_id: WP02
title: "La SPEC d'abord : règles de C, D, F et G"
dependencies: []
requirement_refs:
- FR-501
- FR-118
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T006
- T007
- T008
- T009
phase: Phase 0 - SPEC
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: []
execution_mode: planning_artifact
model: sonnet
owned_files:
- docs/SPECIFICATION.md
- docs/archive/SPECIFICATION-2.0-CIBLE.md
role: implementer
---
# Work Package Prompt: WP02 : La SPEC d'abord : règles de C, D, F et G

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : aucune.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Écrire dans `docs/SPECIFICATION.md` (version 1.4) **toutes** les règles que RS va coder, avant le code (FR-501,
ADR-411 : la SPEC prime). Les lots de code citent ensuite la section de la SPEC qu'ils appliquent.

## Sources
- `<M>/spec.md`, `<M>/plan.md`, `<M>/data-model.md`, `<M>/interfaces.md`, `<M>/data-model-guichet.md`,
  `<M>/contracts/contract-delta.md`, `<M>/contracts/contract-delta-guichet.md`.
- Pour le détail des règles gardées : `docs/archive/SPECIFICATION-2.0-CIBLE.md` §5, §7.9, §8.5, §11, §12 (prendre
  seulement ce que le tri du 18/12/2026 a gardé : ADR-408 ; jamais deux détenteurs, compensation, versements par
  bénéficiaire, borne).
- Style : celui de la SPEC (phrases courtes, « DOIT », renvois aux ADR, codes d'erreur entre accents graves).

## Subtasks

### T006 — C : guichet « Autre » (§5, §8.5, §11)
- `TOPUP_OTHER`, comptes `A-AUTRE-<moyen>`, `createDeskTopup` (remplace `createCashTopup`), en ligne seulement,
  seuils de preuve (10 000) et de superviseur (50 000) réglés sous plafond du prestataire, photo chiffrée effacée à
  90 jours (ADR-352, OP-N324), déclaration par moyen au comptage, fermeture par moyen, dette du guichet, perte
  confirmée à deux (`OTHER_PAYMENT_LOSS`). Ajouter `OTHER_PAYMENT_LOSS` au tableau des actions à deux (§3.4).
  **Attention** : `apps/back-office/test/ui/approvals/action-roles.test.ts` lit ce tableau ; le signaler à WP11.

### T007 — D : caution et casse (§7.9 et « Guichet de retour »)
- Remplacer « le serveur ne le vérifie pas (OP-N225) » par la règle : le terminal envoie `confirmed_breakage`, le serveur
  le compare au solde payé réel sous verrou et refuse (`409 BREAKAGE_MISMATCH`) sans rien écrire.
- Mode C jamais rendu (`409 DEPOSIT_NOT_REFUNDABLE`) ; mode D en espèces seulement (déjà codé : retirer la mention
  « à coder » périmée) ; caution d'un lot figée dès que l'événement quitte `DRAFT` (`CL097`).

### T008 — F : versements (§4.2, §4.3, §11.4)
- Délai `payout_delay` et `payout_day_type` au contrat de l'organisateur, défauts et maximum au profil ; date = fin +
  délai, jours ouvrés du pays moins jours fermés du prestataire, jamais avant `SETTLING`.
- Cycle `PREPARED` → (`BLOCKED`) → `INITIATED` → `CONFIRMED` | `FAILED` ; préparation par le système ; validation par
  **une** personne `PLATFORM_ADMIN` (ADR-413, OP-N378) ; blocage avec motif ; résultat saisi et validé par deux
  personnes (ADR-397 : retirer la mention « à coder par la mission v3 ») ; le prestataire lit seulement.
- Jours fermés du prestataire ; retrait borné (`CL100`). Redevance liée à un versement `PLATFORM` (`CL101`).

### T008 (suite) — G : rappels et enrôlement (§12, §8, §4.2)
- Rappels 1 h, 6 h, puis chaque jour après l'entrée dans l'état ; escalade aux `OPERATOR_ADMIN` après 3 ; arrêt à
  `CLOSED` ; e-mail et notification du back-office ; cinq langues.
- Réglages `enrollment_max_failures_per_hour` (3 à 10, 6) et `enrollment_alert_failures_per_hour` (5 à 200, 20) ;
  alertes `CLOSING_LATE`, `PAYOUT_BLOCKED`, `ENROLLMENT_FAILURES` au tableau de bord du prestataire.

### T009 — Historique et cible archivée
- Ligne de l'historique des versions : « 1.4 (suite) : règles de la mission RS (C, D, F, G) ».
- `docs/archive/SPECIFICATION-2.0-CIBLE.md` : en tête, une note « les règles gardées sont reportées dans la SPEC 1.4 par
  la mission RS ; ce fichier reste une archive ». Ne pas réécrire le reste.
- Commit `docs(WP02): règles de la mission RS dans la SPEC (ADR-411, ADR-412, ADR-413)`.

## Definition of Done
- Chaque FR de `<M>/spec.md` a une phrase de la SPEC qui la porte (tableau de correspondance dans la note du lot).
- Aucune règle abandonnée (ADR-408) n'est réintroduite ; aucune mention « à coder » ne reste pour une règle de RS.
- `apps/api` et `apps/back-office` : aucun fichier touché. Signaler à l'orchestrateur que le Jest du back-office
  (`action-roles.test.ts`) doit être relancé après ce lot.

## Pour le relecteur
- Comparer chaque ajout à `interfaces.md` (noms, codes) et aux décisions du porteur citées ; refuser toute règle
  plus large que la décision (ex. validation du versement par un autre rôle).
