---
work_package_id: WP11
title: 'Back-office : modèle unique et écran du virement PSP'
dependencies:
- WP10
requirement_refs:
- FR-012
- FR-014
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: baf4a0f40e8be79e43c9f26b9f1a7de306ffe705
created_at: '2026-12-25T19:04:24.548581+00:00'
subtasks:
- T055
- T056
- T057
- T058
- T059
- T060
phase: Phase 4 - Virement PSP
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/
create_intent:
- apps/back-office/src/features/psp-settlements/psp-settlements-screen.tsx
- apps/back-office/src/app/[locale]/(staff)/platform/psp-settlements/page.tsx
- apps/back-office/test/ui/psp-settlements/psp-settlements.test.tsx
- apps/back-office/test/ui/field-inventory/wpMU11.json
- apps/back-office/test/server/bff/added-mu.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/finance/**
- apps/back-office/src/features/payouts/**
- apps/back-office/src/features/royalty/**
- apps/back-office/src/features/approvals/**
- apps/back-office/src/features/audit/**
- apps/back-office/src/features/psp-settlements/**
- apps/back-office/src/app/**/platform/psp-settlements/**
- apps/back-office/src/generated/**
- apps/back-office/src/lib/api/types.ts
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/test/ui/finance/**
- apps/back-office/test/ui/payouts/**
- apps/back-office/test/ui/royalty/**
- apps/back-office/test/ui/approvals/**
- apps/back-office/test/ui/psp-settlements/**
- apps/back-office/test/ui/field-inventory/wpMU11.json
- apps/back-office/test/server/bff/added-mu.ts
role: implementer
---
# WP11 : Back-office : modèle unique et écran du virement PSP

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §6
- `src/features/cash-deposits/` et `src/features/desk-debt/` : modèle de demande, de liste et d'écran de la plateforme
- `src/features/finance/{finance-page,payouts-tab,statement-tab}.tsx`, `payouts/platform-payouts.tsx`, `royalty/royalty-dialogs.tsx` : lectures de `funds_model`
- `test/server/bff/added-rs.ts`, `test/ui/field-inventory/wpRS16.json`

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Les écrans d'argent montrent ce qu'ils montraient pour un événement `PLATFORM`, sans lire le champ retiré. La plateforme demande, suit et approuve un virement PSP depuis un écran, en cinq langues.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP10 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T055 : Retrait du champ

- Remplace chaque condition par sa branche `PLATFORM`. L'organisateur ne voit ni versements, ni droits, ni export ; le libellé « achat d'UV » devient constant ; la redevance est toujours liée au versement.
- Supprime textes et composants devenus morts, dans les cinq langues. Avant et après, compare les écrans pour les trois rôles sur le même jeu de données (FR-014).

## Sous-tâche T056 : Relais et génération

- Régénère `operation-roles` et `audit-codes` par leurs scripts. Ajoute `requestPspSettlement` et `listPspSettlements` à `operations.ts`, `types.ts` et `added-mu.ts` ; le corps passe entier ; clé d'idempotence comme pour le dépôt.

## Sous-tâche T057 : Écran du virement

- Choix de l'événement, solde de chaque PSP (`getPlatformCashPosition` si elle le donne ; sinon signale le manque, sans toucher au contrat), formulaire PSP, montant net, référence, confirmation avec le montant répété, liste avec filtre de statut.
- États : vide, chargement, erreur, demande en attente, exécutée, échouée. L'auteur ne voit pas le bouton d'approbation ; le refus du serveur reste affiché clairement. Reconnexion si `REAUTH_REQUIRED`.

## Sous-tâche T058 : Approbation et libellés

- `approvals/` : rôle, effet, résumé de la charge utile et type de cible de `PSP_SETTLEMENT`. `audit/` : libellé de `PSP_SETTLEMENT_REQUESTED`. L'approbation se fait depuis l'écran du virement ; vérifie le lien vers le détail.

## Sous-tâche T059 : Langues, navigation, inventaire

- Textes en fr, en, es, it et pt, naturels dans chaque langue ; `npm run i18n:status -w @cashless/back-office`. Entrée de menu, `screen-map.json`, inventaire des champs.

## Sous-tâche T060 : Vrai navigateur

- Lance l'API et le back-office sur une base jetable. Joue la demande, le refus de l'auteur, l'approbation, l'échec au-delà du solde ; clavier, contraste et petit écran compris. Jamais sur les bases du porteur ; ne recompile pas son back-office. Décris ce qui a été vu.

## Definition of Done

- Jest du back-office, lint et typecheck verts (code de sortie lu)
- `git grep -n funds_model apps/back-office` vide
- Essai dans un navigateur décrit dans la note
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- Un écran caché n'est pas un droit : le serveur décide.
- Le relais `operations.ts` est à faire relire par une personne.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Un organisateur qui atteint encore l'onglet des versements par l'URL
- Un double clic qui crée deux demandes
- Une langue avec un texte repris du français
