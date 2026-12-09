# WP20 (mission 14k) — Cohérence entre les écrans et les règles de l'API

Lot ajouté par décision du porteur du 09/12/2026, hors du runtime Spec Kitty (lanes déjà en service : un recalcul de
`lanes.json` casserait les worktrees). Piloté par l'orchestrateur : audit en lecture seule d'abord, corrections ensuite
sur `feat/back-office-finition` après la consolidation des lanes d'écrans (WP05 à WP15, WP13 compris), relecture par un
agent distinct, puis contrôles de WP19.

## Constat d'origine

Écran des versements : un `OPERATOR_ADMIN` voit le bouton « enregistrer le résultat » (`confirmPayout`) d'un versement
destiné à un commerçant ; l'API le refuse (403) car le rôle exigé dépend du bénéficiaire (ADR-204 : `ORGANIZER_ADMIN`
pour commerçants et organisateur, `OPERATOR_ADMIN` pour prestataire et plateforme). La ligne affiche l'identifiant du
bénéficiaire au lieu de son nom.

## Ce qu'on cherche dans TOUS les écrans du back-office

1. **Action proposée que l'API refusera à coup sûr** : bouton visible parce que `useStaff().can(op)` est vrai (le rôle
   figure dans `x-roles`), alors que l'API ajoute une règle plus fine connue d'avance : rôle selon le bénéficiaire ou la
   portée, état de l'objet (statut terminal, déjà décidé), soi-même (retrait de son propre rôle), même personne que
   l'auteur (deux personnes), date (avant ouverture), attribution de niveau insuffisant (ex. `ORGANIZER_ADMIN` de niveau
   `EVENT`), réglage désactivé. Correctif : masquer, ou désactiver avec la raison affichée.
2. **Identifiant brut affiché à la place d'un nom** alors qu'une lecture permise donne le nom (personne, commerçant,
   événement, organisateur, prestataire, terminal…). Correctif : nom lisible, identifiant court en second.
3. **Refus prévisible de l'API mal expliqué** : message générique au lieu de la raison (ex. 403 sur un versement de
   commerçant sans dire « réservé à l'organisateur »).

Hors périmètre : élargir un droit (règle 1 de `CLAUDE.md` : décrire, ne pas coder), modifier le contrat ou l'API.

## Livrables

- Audit : `docs/passation-bo14k/wp20-audit.md` (écran, fichier, opération, règle de l'API et source dans le contrat ou la
  SPEC, comportement actuel, correctif proposé, gravité).
- Corrections dans le back-office, un test par cas (le bouton absent ou désactivé avec sa raison ; le nom affiché).
- Textes nouveaux dans les cinq langues (fr, en, es, it, pt) directement, sans passer par la dette.
- Fragment d'inventaire si un champ est touché (format de WP14).

## Décisions du porteur (09/12/2026, après l'audit)

- **Approbations** : table « action → rôles » dans le back-office, avec un test qui la compare au tableau de la SPEC §3.2
  (toute dérive fait échouer le test). Aucun changement de contrat.
- **Versements** : bénéficiaire absent des droits nets (rôle non déterminable) → bouton désactivé avec la raison ;
  l'API reste juge. Aucun changement de contrat.
- **Avant de coder** : vérifier contre l'API (code de `apps/api`) les règles non établies de l'audit (retrait d'un rôle
  non attribuable sur une portée fine, statut des attributions retirées dans `listUsers`, transitions des bracelets).
- **Compléter l'audit** sur les lanes h (reconciliation), l (config), o (champs) et g (WP07) au moment des corrections.
