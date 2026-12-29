---
work_package_id: WP20
title: Frais d'activation prélevés
dependencies:
- WP02
- WP05
- WP17
requirement_refs:
- FR-032
- NFR-001
- C-002
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T085
- T086
- T087
- T088
- T089
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T19:00:00Z'
  by: claude
  action: ajouté en cours de mission, décision du porteur du 26/12/2026
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/activation-fee/
create_intent:
- apps/api/src/activation-fee/**
- apps/api/test/integration/activation-fee/**
- packages/ledger-sql/migrations/0160_activation_fee.sql
- packages/ledger-sql/tests/tests_al_activation_fee.sql
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/activation-fee/**
- apps/api/test/integration/activation-fee/**
- packages/ledger-sql/migrations/0160_activation_fee.sql
- packages/ledger-sql/tests/tests_al_activation_fee.sql
role: implementer
tags: []
tracker_refs: []
---
# WP20 : Frais d'activation prélevés

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-441, ADR-304 et ADR-305 ; SPEC §5.4, §5.5, §7.8, §7.9 ; OP-N413
- `buildActivationFee` (`promo.ts`), `desk-topup.service.ts`, `activation.service.ts`, `deposit.service.ts`, `fee-rule-applied.ts`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`.

## Décisions du porteur (T085 terminée)

La note `<M>/contracts/activation-fee-delta.md` est validée. Sa **section 0** donne les cinq réponses du porteur et prime sur la suite
de la note. Le code peut commencer à T086. Tests à ajouter : rattachement avec solde suffisant, insuffisant ou offert seulement ;
crédit PSP en `CLOSING` sans prélèvement ; ancienne caution `DUE` ; anciennes règles fermées par la migration.

## Objectif

Les frais d’activation, puis la caution de mode C, sont pris sur le premier crédit payé du rattachement. Un crédit qui ne couvre pas
les deux est refusé, sans rien écrire.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépendances : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP20 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T085 : Conception et changements du contrat

- Écris une note d’une page dans `<M>/contracts/activation-fee-delta.md`, **avant tout code**, et arrête-toi : l’orchestrateur la soumet
  au porteur. Elle donne le code d’erreur, ce que le terminal lit pour afficher le minimum avant la saisie, et règle les cas suivants.
- Crédit payé par le PSP : contrôle avant de lancer le paiement ; que faire d’un paiement déjà encaissé et trop faible (il ne se perd pas).
- Bracelet activé au guichet sans recharge, puis crédité ; caution déjà `DUE` avant ce lot ; second crédit ; annulation du premier crédit.
- Bracelet remplacé : aucun second prélèvement. Bracelet réattribué (`POOL`) : nouveau rattachement, donc nouveaux frais.
- Règle créée, changée ou fermée alors que des bracelets sont déjà actifs.

## Sous-tâche T086 : Tests qui échouent d’abord

- Montant au minimum, un franc en dessous, un franc au-dessus ; frais seuls, caution seule, les deux ; crédits offerts jamais utilisés.
- Deux premiers crédits simultanés : un seul prélèvement. Rejeu idempotent. Panne à chaque étape : tout ou rien.

## Sous-tâche T087 : Prélèvement

- Réutilise `buildActivationFee` ; version de configuration et règle de frais gardées sur les lignes (0152) ; ordre des verrous inchangé.

## Sous-tâche T088 : Règle de frais rouverte

- `APPLIED_FEE_RULES.EVENT` redevient acceptée pour ce qui est réellement prélevé, et rien d’autre ; une seule règle en vigueur par événement.

## Sous-tâche T089 : Textes et preuves

- SPEC §5.4, §7.8, §7.9 et OP-N413 levé, dans le même commit que le code ; scénario de référence : tout montant changé est expliqué.

## Definition of Done

- Aucune règle acceptée sans effet ; suites recharges, bracelets, caution, clôture et relevés vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** (écritures).
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Frais pris deux fois ou jamais, selon le chemin du premier crédit
- Paiement encaissé par le PSP puis refusé
