---
work_package_id: WP13
title: Compte SMS du prestataire, si la plateforme l’autorise
dependencies:
- WP01
- WP10
- WP11
requirement_refs:
- FR-024
- C-001
- C-005
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T057
- T058
- T059
- T060
- T061
phase: Phase 4 - Clés, sécurité et compléments
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/operator-settings/
create_intent:
- packages/ledger-sql/migrations/0156_operator_sms_policy.sql
- packages/ledger-sql/tests/tests_al_sms_policy.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0156_operator_sms_policy.sql
- packages/ledger-sql/tests/tests_al_sms_policy.sql
- apps/api/src/operator-settings/**
- apps/api/src/organization/platform/identity-settings.service.ts
- apps/api/test/integration/operator-settings/**
- apps/back-office/src/features/sms-account/**
- apps/back-office/src/features/platform-identity/**
role: implementer
tags: []
tracker_refs: []
---
# WP13 : Compte SMS du prestataire, si la plateforme l’autorise

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- ADR-434, ADR-336, ADR-288 ; `<M>/contracts/contract-delta.md` A7 à A9 ; `notifier/deliveries.repository.ts` : l’envoi lit déjà le compte actif

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

Fermé par défaut. Autorisé, l’administrateur du prestataire règle son compte ; retiré, ses SMS repartent par la plateforme.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP01, WP10, WP11 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T057 : Tests qui échouent d’abord

- `OPERATOR_ADMIN` refusé sous `PLATFORM_ONLY`, sur un autre prestataire, sans reconnexion ; secret absent de toute réponse, journal et audit.

## Sous-tâche T058 : Réglage de la plateforme

- Une ligne, défaut `PLATFORM_ONLY`. Le retrait désactive les comptes, garde leur contenu et avertit chaque prestataire.

## Sous-tâche T059 : Droits du prestataire

- Politiques de base bornées à sa ligne et au réglage ouvert ; activation après un essai réussi, comme aujourd’hui.

## Sous-tâche T060 : Envoi

- Prouve par quel compte part le SMS avant, pendant et après.

## Sous-tâche T061 : Écrans

- Réglage chez la plateforme, compte chez le prestataire ; cinq langues ; vrai navigateur.

## Definition of Done

- Test de limite d’ADR-434 : il échoue si un autre rôle écrit
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : droit nouveau sur un secret scellé.
- Aucun fournisseur payant, aucun envoi réel.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- Réglage fermé pendant l’enregistrement
- `operator_id` d’un autre prestataire dans le chemin
